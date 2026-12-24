// Піднімає сервер із порожньою базою і підставний Telegram, який записує всі виклики.
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const TOKEN = '123456:TEST-not-a-real-token';
const hmac = (key, text) => createHmac('sha256', key).update(text);
export const secret = hmac(TOKEN, 'webhook').digest('hex');
export const sign = (id, { at = Date.now() / 1000 | 0, token = TOKEN } = {}) => {
  const data = { auth_date: String(at), query_id: 'AAE', signature: 'xyz', user: JSON.stringify({ id, first_name: 'Тест', language_code: 'uk' }) };
  const text = Object.keys(data).sort().map(k => `${k}=${data[k]}`).join('\n');
  return new URLSearchParams({ ...data, hash: hmac(hmac('WebAppData', token).digest(), text).digest('hex') }).toString();
};

export const boot = async (port, { keep = false } = {}) => {
  const calls = [], fail = new Map(), files = new Map(), ai = {}, heard = [], dir = mkdtempSync(join(tmpdir(), 'bazhan-')), root = new URL('..', import.meta.url).pathname, tgPort = port + 1000;
  const tg = createServer((req, res) => {
    let b = ''; req.on('data', x => b += x).on('end', () => {
      if (req.url.startsWith('/file/')) return files.has(req.url.split('/').pop()) ? res.end(files.get(req.url.split('/').pop())) : (res.statusCode = 404, res.end());
      if (req.url.startsWith('/@cf/')) { const name = req.url.slice(1), input = JSON.parse(b), out = ai[/whisper/.test(name) ? 'hear' : 'split']?.(input); heard.push({ name, input }); if (out === undefined) res.statusCode = 500; return res.end(JSON.stringify(out ?? {})); }
      const method = req.url.split('/').pop(), body = b[0] === '-' ? { form: b.length } : JSON.parse(b || '{}'), bad = fail.get(`${method}:${body.chat_id}`); calls.push({ method, body });
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(bad ? { ok: false, ...bad } : { ok: true, result: method === 'getMe' ? { id: 1, first_name: 'sto_test_bot', username: 'sto_test_bot' } : method === 'getFile' ? { file_path: `voice/${body.file_id}` } : { message_id: calls.length } }));
    });
  }).listen(tgPort);
  const bin = join(root, 'node_modules/.bin/wrangler'), env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' };
  execFileSync(bin, ['d1', 'execute', 'sto-bazhan', '--local', '--file', 'schema.sql', '--persist-to', dir], { cwd: root, env, stdio: 'pipe' });
  const dev = spawn(bin, ['dev', '--port', String(port), '--inspector-port', String(port + 2000), '--persist-to', dir, '--test-scheduled', '--local', '--var', `AI_API:http://127.0.0.1:${tgPort}`, '--var', `BOT_TOKEN:${TOKEN}`, '--var', `TG_API:http://127.0.0.1:${tgPort}`], { cwd: root, env, detached: true });
  let out = ''; dev.stdout.on('data', x => out += x); dev.stderr.on('data', x => out += x);
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; ; i++) { try { if ((await fetch(base + '/words.js')).ok) break; } catch {} if (i > 100) throw new Error(out); await new Promise(r => setTimeout(r, 200)); }
  const wait = async (test, ms = 4000) => { for (const end = Date.now() + ms; Date.now() < end;) { const x = calls.find(test); if (x) return x; await new Promise(r => setTimeout(r, 25)); } throw new Error('не дочекались: ' + JSON.stringify(calls.map(c => c.method)) + out.slice(-800)); };
  let step = 0;
  const update = async (body, key = secret) => { calls.length = 0; return fetch(base + '/tg', { method: 'POST', headers: { 'X-Telegram-Bot-Api-Secret-Token': key }, body: JSON.stringify({ update_id: ++step, ...body }) }); };
  return {
    base, calls, fail, files, ai, heard, wait, update, log: () => out,
    say: async (id, text, more = {}) => { await update({ message: { message_id: ++step, date: 1, chat: { id, type: 'private' }, from: { id, is_bot: false }, text, ...more } }); return (await wait(c => /^send(?!ChatAction)/.test(c.method))).body; },
    press: async (id, data, text = '') => { await update({ callback_query: { id: 'q', from: { id }, data, message: { message_id: 5, chat: { id, type: 'private' }, text } } }); await wait(c => c.method === 'answerCallbackQuery'); await new Promise(r => setTimeout(r, 120)); return calls.slice(); },
    api: async (id, path, { method = 'GET', body, auth = sign(id) } = {}) => { const r = await fetch(`${base}/api/${path}`, { method, headers: { Authorization: 'tma ' + auth }, body: body instanceof Uint8Array ? body : body && JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; },
    sql: text => JSON.parse(execFileSync(bin, ['d1', 'execute', 'sto-bazhan', '--local', '--json', '--command', text, '--persist-to', dir], { cwd: root, env, stdio: ['ignore', 'pipe', 'ignore'] }).toString())[0].results,
    cron: at => fetch(`${base}/__scheduled?cron=*/15+*+*+*+*${at ? `&time=${at}` : ''}`),
    stop: () => { try { process.kill(-dev.pid); } catch {} tg.close(); tg.closeAllConnections(); if (!keep) rmSync(dir, { recursive: true, force: true }); },
  };
};
