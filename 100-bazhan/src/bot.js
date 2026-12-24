// Чат: написане стає бажанням, раз на тиждень приходить полотно.
import '../public/words.js';
import { DAY, TOTAL, getUser, setUser, getWishes, putWishes, nextAt } from './store.js';
import { call } from './telegram.js';
import { listen } from './voice.js';
const { THREADS, ASKS, guess, plural } = globalThis.Words;

const DAYS = ['неділю', 'понеділок', 'вівторок', 'середу', 'четвер', 'п’ятницю', 'суботу'], SHORT = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], HOURS = [10, 19];
const threadName = id => THREADS.find(t => t.id === id)?.name;
const wishes = n => `${n} ${plural(n, 'бажання', 'бажання', 'бажань')}`;
const short = (t, most) => t.length > most ? t.slice(0, most - 1).trimEnd() + '…' : t;
const app = (origin, text = 'Відкрити полотно', wish) => ({ text, web_app: { url: `${origin}/${wish ? `?wish=${wish}` : ''}` } });
const rows = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
const anyAsk = () => ASKS[Math.floor(Math.random() * ASKS.length)][0];

/* ---------- Список із повідомлення ---------- */
// Кожен рядок = бажання. Нумерація, тире й галочки на початку зайві.
export const parse = text => text.split('\n').map(x => x.replace(/^\s*(?:\d{1,3}\s*[.)]|[-–—•*·☐☑✅▫️]+)\s*/u, '').replace(/\s+/g, ' ').trim()).filter(x => /[\p{L}\p{N}]/u.test(x)).map(x => x.slice(0, 120));

const added = (w, origin) => ({
  text: `Записано під № ${w.n}, нитка «${threadName(w.thread)}».\nНе та нитка? Обери іншу.`,
  reply_markup: { inline_keyboard: [...rows(THREADS.filter(t => t.id !== w.thread).map(t => ({ text: t.name, callback_data: `t|${w.id}|${t.id}` })), 2), [app(origin)], [{ text: 'Скасувати', callback_data: `u|${w.made}` }]] },
});

const full = origin => ({ text: 'Усі сто місць зайняті. Час щось здійснити!', reply_markup: { inline_keyboard: [[app(origin)]] } });
const quote = text => `«${short(text, 700)}»\n\n`;
const write = async (env, origin, user, text, ask, heard = '') => {
  const lines = parse(text), now = await getWishes(env.DB, user.id), room = TOTAL - now.length;
  if (!lines.length) return { text: 'Напиши бажання словами, і воно з’явиться на полотні.' };
  if (!room) return full(origin);
  const quoted = heard && quote(heard), made = Date.now(), have = new Set(now.map(w => w.text.toLowerCase())), fresh = [...new Set(lines)].filter(x => !have.has(x.toLowerCase())), taken = new Set(now.map(w => w.n));
  if (!fresh.length) return { text: quoted + (lines.length > 1 ? 'Усі ці бажання вже є на полотні.' : 'Таке бажання вже є на полотні.'), reply_markup: { inline_keyboard: [[app(origin)]] } };
  const free = () => { let n = 1; while (taken.has(n)) n++; taken.add(n); return n; };
  const list = fresh.slice(0, room).map(x => ({ id: crypto.randomUUID(), n: free(), text: x[0].toUpperCase() + x.slice(1), thread: guess(x, lines.length === 1 && ask || 'home'), made, done: null }));
  const { saved } = await putWishes(env.DB, user.id, list);
  if (saved.length === 1 && fresh.length === 1) { const one = added(saved[0], origin); return heard ? { ...one, text: `${quoted}${saved[0].text}\n${one.text}` } : one; }
  const left = fresh.length - saved.length, skip = lines.length - fresh.length, total = now.length + saved.length;
  return {
    text: quoted + (heard ? saved.map(w => `№ ${w.n}. ${w.text}`).join('\n') + '\n\n' : '') + `Записано ${wishes(saved.length)}. Тепер на полотні ${total} зі 100.` + (skip ? `\nПовторів пропущено: ${skip}.` : '') + (left > 0 ? `\nНе вмістилося: ${left}. Місць лише сто.` : ''),
    reply_markup: { inline_keyboard: [[app(origin)], [{ text: 'Скасувати', callback_data: `u|${made}` }]] },
  };
};

/* ---------- Нагадування ---------- */
const settings = (user, say = '') => ({
  text: say + (user.remind ? `Полотно приходить щотижня у ${DAYS[user.day]} о ${user.hour}:00. Обери інший день чи час або вимкни.` : 'Щотижневе нагадування вимкнене.'),
  reply_markup: { inline_keyboard: user.remind
    ? [[1, 2, 3, 4, 5, 6, 0].map(d => ({ text: d === user.day ? `· ${SHORT[d]} ·` : SHORT[d], callback_data: `d|${d}` })), HOURS.map(h => ({ text: `${h === user.hour ? '· ' : ''}${h === 10 ? 'Зранку, 10:00' : 'Увечері, 19:00'}${h === user.hour ? ' ·' : ''}`, callback_data: `h|${h}` })), [{ text: 'Вимкнути', callback_data: 'r|0' }]]
    : [[{ text: 'Увімкнути', callback_data: 'r|1' }]] },
});
export const weekly = (list, origin, shot, now = Date.now()) => {
  const done = list.filter(w => w.done), open = list.filter(w => !w.done), week = done.filter(w => w.done > now - 7 * DAY).length;
  const own = open.filter(w => w.near).sort((a, b) => a.near - b.near), near = (own.length ? own : [...open].sort((a, b) => a.made - b.made)).slice(0, 3);
  const off = [{ text: 'Не нагадувати', callback_data: 'r|0' }];
  if (!list.length) return { method: 'sendMessage', text: `Полотно ще чисте. Почни з одного бажання, просто напиши його сюди.\n\n${anyAsk()}`, reply_markup: { inline_keyboard: [[app(origin)], off] } };
  const text = `${done.length ? `На твоєму полотні ${done.length} ${plural(done.length, 'стібок', 'стібки', 'стібків')}` : 'Полотно чекає на перший стібок'}${week ? `, з них за тиждень ${week}` : ''}.${open.length ? ` Попереду ${wishes(open.length)}. Може, якесь уже збулося?` : ' Усе записане збулося! Час загадати нове.'}`;
  const reply_markup = { inline_keyboard: [...near.map(w => [app(origin, `Збулося: ${short(w.text, 40)}`, w.id)]), [app(origin)], off] };
  return shot && done.length ? { method: 'sendPhoto', photo: `${origin}/i/${shot}.jpg`, caption: text, reply_markup } : { method: 'sendMessage', text, reply_markup };
};
// Раз на чверть години: по 15 людей, щоб уміститися в безкоштовний тариф.
export const remindAll = async (env, origin, now = Date.now()) => {
  const users = (await env.DB.prepare('SELECT * FROM users WHERE remind = 1 AND blocked = 0 AND next_at <= ? ORDER BY next_at LIMIT 15').bind(now).all()).results;
  if (!users.length) return 0;
  // Спершу переносимо час: якщо щось обірветься, людина не отримає те саме двічі.
  const later = users.map(u => ({ id: u.id, at: nextAt(now, u) }));
  await env.DB.prepare("UPDATE users SET next_at = (SELECT value ->> 'at' FROM json_each(?1) WHERE value ->> 'id' = users.id) WHERE id IN (SELECT value ->> 'id' FROM json_each(?1))").bind(JSON.stringify(later)).run();
  const ids = JSON.stringify(users.map(u => u.id));
  const [all, shots] = await env.DB.batch([
    env.DB.prepare('SELECT user, id, text, made, done, near FROM wishes WHERE user IN (SELECT value FROM json_each(?))').bind(ids),
    env.DB.prepare("SELECT user, token FROM images WHERE kind = 'shot' AND user IN (SELECT value FROM json_each(?))").bind(ids),
  ]);
  const blocked = []; let sent = 0;
  for (const u of users) {
    const { method, ...body } = weekly(all.results.filter(w => w.user === u.id), origin, shots.results.find(s => s.user === u.id)?.token, now);
    try { await call(env, method, { chat_id: u.id, ...body }); sent++; }
    catch (e) { if (e.code === 403) blocked.push(u.id); else console.error('weekly', e.message); }
  }
  if (blocked.length) await env.DB.prepare('UPDATE users SET blocked = 1 WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(blocked)).run();
  return sent;
};

/* ---------- Повідомлення й кнопки ---------- */
const HELP = 'Напиши бажання одним повідомленням, і воно з’явиться на полотні. Можна надіслати цілий список: кожен рядок стане окремим бажанням. А можна наговорити голосовим, я розділю його на бажання.\n\nКоли щось збувається, відкрий полотно, вибери бажання і тримай палець на картинці. Голка її вишиє.\n\n/ask  питання, з якого почнеться бажання\n/remind  щотижневе нагадування';

export const soundOf = m => m?.voice || m?.audio || m?.video_note;
export const onUpdate = async (env, origin, update) => {
  const seen = update.my_chat_member;
  if (seen) { if (seen.chat.type === 'private') await env.DB.prepare('UPDATE users SET blocked = ? WHERE id = ?').bind(seen.new_chat_member.status === 'kicked' ? 1 : 0, seen.chat.id).run(); return; }
  if (update.callback_query) return onButton(env, origin, update.callback_query);
  const m = update.message; if (!m || m.chat.type !== 'private' || m.from?.is_bot) return;
  const say = body => call(env, body.photo ? 'sendPhoto' : 'sendMessage', { chat_id: m.chat.id, ...body });
  const user = await getUser(env.DB, m.from.id); if (user.blocked) await setUser(env.DB, user, { blocked: 0 });
  const text = m.text || m.caption || '', command = /^\/(\w+)/.exec(text)?.[1];
  if (command === 'start') return say({ photo: `${origin}/hello.jpg`, caption: 'Привіт! Тут живуть твої сто бажань.\n\nНапиши будь-яке просто сюди, і воно з’явиться на полотні. Можна надіслати цілий список або наговорити голосовим, я розкладу все на окремі бажання. Коли щось збудеться, голка вишиє його картинку.\n\nРаз на тиждень я надсилатиму твоє полотно.', reply_markup: { inline_keyboard: [[app(origin)], [{ text: 'Дай питання для початку', callback_data: 'q|' }]] } });
  if (command === 'ask') return say({ text: anyAsk(), reply_markup: { force_reply: true, input_field_placeholder: 'Хочу…' } });
  if (command === 'remind') return say(settings(user));
  if (command) return say({ text: HELP, reply_markup: { inline_keyboard: [[app(origin)]] } });
  const ask = ASKS.find(([q]) => q === m.reply_to_message?.text)?.[1], sound = soundOf(m);
  if (sound) {
    if ((await getWishes(env.DB, user.id)).length >= TOTAL) return say(full(origin));
    await call(env, 'sendChatAction', { chat_id: m.chat.id, action: 'typing' }).catch(() => {});
    const got = await listen(env, user.id, sound), under = { reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } };
    if (got.say) return say({ text: got.say, ...under });
    if (!got.list.length) return say({ text: `${quote(got.text)}Бажання тут не чути. Скажи, чого хочеться, або напиши словами.`, ...under });
    return say({ ...await write(env, origin, user, got.list.join('\n'), ask, got.text), ...under });
  }
  if (!text) return say({ text: 'Я розумію текст і голосові. Напиши або наговори бажання.' });
  return say(await write(env, origin, user, text, ask));
};

const onButton = async (env, origin, q) => {
  const [act, a, b] = (q.data || '').split('|'), from = q.from.id, m = q.message, done = text => call(env, 'answerCallbackQuery', { callback_query_id: q.id, ...(text ? { text } : {}) });
  const edit = body => call(env, 'editMessageText', { chat_id: m.chat.id, message_id: m.message_id, ...body }).catch(e => { if (!/not modified/.test(e.message)) throw e; });
  if (!m || m.chat.type !== 'private') return done();
  if (act === 'q') { await done(); return call(env, 'sendMessage', { chat_id: m.chat.id, text: anyAsk(), reply_markup: { force_reply: true, input_field_placeholder: 'Хочу…' } }); }
  if (act === 't' && threadName(b)) {
    await env.DB.prepare('UPDATE wishes SET thread = ? WHERE user = ? AND id = ?').bind(b, from, a).run();
    const w = (await getWishes(env.DB, from)).find(x => x.id === a); await done(w ? '' : 'Цього бажання вже немає');
    return w && edit({ text: `№ ${w.n} на полотні, нитка «${threadName(b)}».\n${w.text}`, reply_markup: { inline_keyboard: [[app(origin)], [{ text: 'Скасувати', callback_data: `u|${w.made}` }]] } });
  }
  if (act === 'u') {
    const { meta } = await env.DB.prepare('DELETE FROM wishes WHERE user = ? AND made = ? AND done IS NULL').bind(from, Number(a) || 0).run(), n = meta.changes;
    await done(n ? '' : 'Тут уже нічого скасовувати'); return n && edit({ text: n === 1 ? 'Скасовано, бажання прибрано з полотна.' : `Скасовано, прибрано ${wishes(n)}.` });
  }
  if ('rdh'.includes(act) && act) {
    const user = await getUser(env.DB, from), value = Number(a);
    const patch = act === 'r' ? { remind: value ? 1 : 0 } : act === 'd' && value >= 0 && value < 7 ? { day: value } : act === 'h' && HOURS.includes(value) ? { hour: value } : {};
    const next = await setUser(env.DB, user, patch);
    if (/^Полотно приходить|^Щотижневе/.test(m.text || '')) { await done(); return edit(settings(next)); }
    await done(); return call(env, 'sendMessage', { chat_id: m.chat.id, ...settings(next) }); // натиснули під самим полотном: воно лишається
  }
  return done();
};
