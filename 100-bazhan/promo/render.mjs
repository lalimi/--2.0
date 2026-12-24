// Збирає ролик: node promo/render.mjs [куди.mp4]. Потрібні Chromium із Playwright і ffmpeg.
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), to = path.resolve(process.argv[2] || 'sto-bazhan.mp4'), FPS = 30, HANDS = 4, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'film-'));
const TYPE = { js: 'text/javascript', html: 'text/html; charset=utf-8', woff2: 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(root, path.normalize(decodeURIComponent(q.url.split('?')[0]))); try { r.setHeader('content-type', TYPE[f.split('.').pop()] || 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch { r.statusCode = 404; r.end(); } }).listen(0, '127.0.0.1');
await new Promise(ok => server.on('listening', ok)); const url = `http://127.0.0.1:${server.address().port}/promo/film.html`;
const page = async () => { const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => { console.error(e.message); process.exitCode = 1; }); await p.goto(url); await p.evaluate(() => window.film.ready); return [b, p]; };
const total = 32 * FPS, size = Math.ceil(total / HANDS);
const strip = async h => {
  const [b, p] = await page(), out = path.join(tmp, `${h}.mp4`), end = Math.min(total, (h + 1) * size);
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', FPS, '-i', '-', '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-threads', '1', '-video_track_timescale', '15360', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', code => code ? no(new Error('ffmpeg ' + code)) : ok()));
  for (let i = h * size; i < end; i++) { const jpg = Buffer.from(await p.evaluate(t => { window.film.frame(t); return document.getElementById('film').toDataURL('image/jpeg', .97).slice(23); }, i / FPS), 'base64'); if (!ff.stdin.write(jpg)) await new Promise(ok => ff.stdin.once('drain', ok)); }
  ff.stdin.end(); await done; await b.close(); return out;
};
const sound = async () => { const [b, p] = await page(), raw = path.join(tmp, 'a.f32'), b64 = await p.evaluate(async () => { const u = await music(); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }); fs.writeFileSync(raw, Buffer.from(b64, 'base64')); await b.close(); return raw; };
const [raw, ...parts] = await Promise.all([sound(), ...[...Array(HANDS)].map((_, h) => strip(h))]); server.close();
fs.writeFileSync(path.join(tmp, 'list.txt'), parts.map(f => `file '${f}'`).join('\n'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'list.txt'), '-f', 'f32le', '-ar', '48000', '-ac', '2', '-i', raw, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.2:LRA=9', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', to], { stdio: 'inherit' });
fs.rmSync(tmp, { recursive: true }); console.log(to);
