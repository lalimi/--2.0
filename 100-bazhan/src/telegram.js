// Розмова з Telegram: виклики, перевірка підпису, підключення бота.
import { meta } from './store.js';

const bytes = s => new TextEncoder().encode(s);
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const hmac = async (key, text) => crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', typeof key === 'string' ? bytes(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), bytes(text));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

export const call = async (env, method, body = {}) => {
  const r = await fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}/${method}`, body instanceof FormData ? { method: 'POST', body } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({ ok: false, error_code: r.status }));
  if (!data.ok) throw Object.assign(new Error(`${method}: ${data.error_code} ${data.description || ''}`), { code: data.error_code, wait: data.parameters?.retry_after });
  return data.result;
};

// Застосунок показує рядок, підписаний ключем бота. Підробити його без ключа не можна.
export const whoIs = async (env, header, most = 3 * 86400) => {
  if (!env.BOT_TOKEN || !header?.startsWith('tma ')) return null;
  const q = new URLSearchParams(header.slice(4)), hash = q.get('hash') || ''; q.delete('hash');
  const text = [...q].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  if (!same(hex(await hmac(await hmac('WebAppData', env.BOT_TOKEN), text)), hash)) return null;
  if (Date.now() / 1000 - Number(q.get('auth_date')) > most) return null;
  try { const { id } = JSON.parse(q.get('user')); return Number.isSafeInteger(id) ? id : null; } catch { return null; }
};
export const hookSecret = async env => hex(await hmac(env.BOT_TOKEN, 'webhook'));
export const fromTelegram = async (env, request) => !!env.BOT_TOKEN && same(request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '', await hookSecret(env));

// Підключає бота до цієї адреси. Робиться само, коли з'являється або змінюється ключ.
const VERSION = '2';
let known = null;
export const connect = async (env, origin, again = false) => {
  if (!env.BOT_TOKEN) return null;
  const print = `${VERSION}:${(await hookSecret(env)).slice(0, 12)}`;
  if (!again) {
    if (known?.print === print) return known;
    const saved = JSON.parse(await meta.get(env.DB, 'bot') || 'null');
    if (saved?.print === print) return known = saved;
  }
  if (!origin) return null;
  const me = await call(env, 'getMe');
  await call(env, 'setWebhook', { url: `${origin}/tg`, secret_token: await hookSecret(env), allowed_updates: ['message', 'callback_query', 'my_chat_member'], max_connections: 20 });
  // Назву ставимо лише тоді, коли бота ніяк не назвали: Telegram показує замість неї адресу.
  if (me.first_name === me.username) await call(env, 'setMyName', { name: '100 бажань' });
  await Promise.all([
    call(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Відкрити полотно' }, { command: 'ask', description: 'Питання, з якого почнеться бажання' }, { command: 'remind', description: 'Щотижневе нагадування' }, { command: 'help', description: 'Як це працює' }] }),
    call(env, 'setChatMenuButton', { menu_button: { type: 'web_app', text: 'Полотно', web_app: { url: `${origin}/` } } }),
    call(env, 'setMyShortDescription', { short_description: 'Сто бажань, які вишиваються, коли збуваються.' }),
    call(env, 'setMyDescription', { description: 'Запиши сто бажань, великих і дрібних. Коли якесь збувається, голка вишиває його картинку, а на полотні з’являється хрестик. З хрестиків виростає орнамент, якого більше ні в кого немає.' }),
  ]);
  // Аватар: не критично, тож помилка тут нічого не зупиняє.
  try {
    const form = new FormData(); form.set('photo', JSON.stringify({ type: 'static', photo: 'attach://face' }));
    form.set('face', new Blob([(await import('./files.js')).body('/avatar.jpg')], { type: 'image/jpeg' }), 'avatar.jpg');
    await call(env, 'setMyProfilePhoto', form);
  } catch (e) { console.error('avatar', e.message); }
  known = { print, origin, name: me.username };
  await meta.set(env.DB, 'bot', JSON.stringify(known));
  return known;
};
