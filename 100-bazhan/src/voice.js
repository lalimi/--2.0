// Голосове → слова → окремі бажання. Запис ніде не зберігається.
import { meta } from './store.js';
import { call } from './telegram.js';

const EAR = '@cf/openai/whisper-large-v3-turbo', MIND = '@cf/google/gemma-4-26b-a4b-it';
// Межі тримають бота в безкоштовній частці Cloudflare: 10 000 «нейронів» на добу, хвилина звуку коштує близько 47, поділ на бажання до 8, тобто ще 10 секунд.
export const LIMIT = { once: 180, person: 600, all: 9000 };

const model = async (env, name, input) => {
  if (!env.AI_API) return env.AI.run(name, input);
  const r = await fetch(`${env.AI_API}/${name}`, { method: 'POST', body: JSON.stringify(input) }); if (!r.ok) throw new Error(`ai ${r.status}`); return r.json(); // підставна модель у перевірках
};
const base64 = buffer => {
  const b = new Uint8Array(buffer); if (b.toBase64) return b.toBase64();
  let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s);
};

/* ---------- Скільки вже наговорено сьогодні ---------- */
const today = () => new Date().toISOString().slice(0, 10), key = id => `voice:${id}`;
const used = async (db, id) => { const [day, sec] = (await meta.get(db, key(id)) || '').split(' '); return day === today() ? Number(sec) || 0 : 0; };
const spend = (db, id, sec) => db.prepare("INSERT INTO meta (key, value) VALUES (?1, ?2 || ' ' || CAST(?3 AS INTEGER)) ON CONFLICT (key) DO UPDATE SET value = ?2 || ' ' || (CAST(?3 AS INTEGER) + CASE WHEN substr(value, 1, 10) = ?2 THEN CAST(substr(value, 12) AS INTEGER) ELSE 0 END)").bind(key(id), today(), sec);

/* ---------- Слова ---------- */
// На тиші модель дописує титри, яких навчилася з відео.
const NOISE = /^[\s.,!?…–-]*(?:(?:дуже )?дякую(?: вам)?(?: за (?:перегляд|увагу))?|субтитри[^.]*|редактор субтитрів.*|продовження (?:буде|наступне).*|до зустрічі.*)?[\s.,!?…–-]*$/iu;
const download = async (env, file) => {
  const { file_path } = await call(env, 'getFile', { file_id: file.file_id });
  const r = await fetch(`${env.TG_API || 'https://api.telegram.org'}/file/bot${env.BOT_TOKEN}/${file_path}`); if (!r.ok) throw new Error(`file ${r.status}`); return r.arrayBuffer();
};
export const hear = async (env, sound) => {
  const out = await model(env, EAR, { audio: base64(sound), language: 'uk', vad_filter: true });
  const text = (out.text || '').replace(/\s+/g, ' ').trim(); return NOISE.test(text) ? '' : text;
};

/* ---------- Бажання ---------- */
const RULES = `Ти готуєш список бажань із розшифровки голосового повідомлення. Відповідай лише JSON-масивом рядків, без пояснень.
Правила:
- Кожне окреме бажання стає окремим рядком. Одне бажання з подробицями не ділити.
- Починай із дії в неозначеній формі, без «хочу», «мрію», «було б добре». Якщо названо лише річ, лиши саму річ.
- Зберігай слова, імена, місця, дати й числа людини. Нічого не додумуй і не прикрашай.
- Прибирай вагання, повтори та звертання. Якщо людина себе виправила, бери останнє.
- Виправляй явні помилки розпізнавання й відмінки. Пиши мовою людини, до 100 знаків, без крапки в кінці.
- Розповідь без жодного бажання дає [].
Приклад: «Ну, хочу з'їздити в Париж, ні, краще в Рим, і ще, мабуть, велосипед» → ["З'їздити в Рим","Велосипед"]`;
// Якщо модель не відповіла, ділимо самі: за реченнями й «ще хочу».
export const rough = text => text.split(/(?<=[.!?…])\s+|[,;]?\s+(?:(?:а|і|й|та)\s+)?ще\s+(?=хочу\s)/iu)
  .map(x => x.replace(/^[\s,–-]*(?:(?:ну|отже|а|і|й|та|ще|також|я|дуже|мені)[\s,]+)*(?:хочу|хотіла б|хотів би|хочеться|мрію)?[\s,]*/iu, '').replace(/[\s.,;!…]+$/u, '').trim()).filter(x => /\p{L}{2}/u.test(x));
export const split = async (env, text) => {
  try {
    const out = await model(env, MIND, { messages: [{ role: 'system', content: RULES }, { role: 'user', content: text }], chat_template_kwargs: { enable_thinking: false }, temperature: 0.1, max_tokens: 1500 });
    const say = out.choices?.[0]?.message?.content ?? out.response ?? '', list = Array.isArray(say) ? say : JSON.parse(say.slice(say.indexOf('['), say.lastIndexOf(']') + 1));
    if (Array.isArray(list)) return list.filter(x => typeof x === 'string').map(x => x.replace(/\s+/g, ' ').replace(/[\s.;]+$/u, '').trim()).filter(Boolean).slice(0, 100);
  } catch (e) { console.error('split', e.message); }
  return rough(text);
};

// Повертає { text, list } або { say }, коли записувати нічого.
export const listen = async (env, id, sound) => {
  const sec = Math.max(1, Math.ceil(sound.duration || 0));
  if (sec > LIMIT.once || sound.file_size > 15e6) return { say: `Запис задовгий. Вмістися у ${LIMIT.once / 60} хвилини або надішли кілька коротших.` };
  const [mine, all] = await Promise.all([used(env.DB, id), used(env.DB, 'all')]);
  if (mine + sec > LIMIT.person || all + sec > LIMIT.all) return { say: 'На сьогодні голосових уже досить. Завтра слухатиму знову, а зараз напиши бажання словами.' };
  let text;
  try { text = await hear(env, await download(env, sound)); await env.DB.batch([spend(env.DB, id, sec), spend(env.DB, 'all', sec + 10)]); }
  catch (e) { console.error('hear', e.message); return { say: 'Не вдалося розшифрувати запис. Спробуй ще раз за хвилину або напиши бажання словами.' }; }
  if (!text) return { say: 'У записі не чути слів. Спробуй ще раз, ближче до мікрофона.' };
  return { text, list: await split(env, text) };
};
