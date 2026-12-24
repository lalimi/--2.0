// «100 бажань»: один сервер для застосунку, чату й нагадувань.
import { getUser, setUser, getWishes, putWishes, putImage, getImage, forget, zone } from './store.js';
import { call, whoIs, fromTelegram, connect } from './telegram.js';
import { onUpdate, remindAll, soundOf } from './bot.js';
import { file } from './files.js';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const isJpeg = b => b.length > 100 && b[0] === 0xff && b[1] === 0xd8;
const readJson = async (request, most = 200_000) => { const t = await request.text(); if (t.length > most) return null; try { return JSON.parse(t); } catch { return null; } };
const readImage = async (request, most) => { if (Number(request.headers.get('content-length')) > most) return null; const b = new Uint8Array(await request.arrayBuffer()); return b.length <= most && isJpeg(b) ? b : null; };

const api = async (request, env, url, origin) => {
  const path = url.pathname.slice(5), way = `${request.method} ${path}`;
  if (way === 'GET bot') { const bot = await connect(env, origin).catch(e => (console.error('connect', e.message), null)); return json({ name: bot?.name || null }); }

  const id = await whoIs(env, request.headers.get('Authorization'));
  if (!id) return json({ error: 'auth' }, 401);
  const db = env.DB, view = u => ({ remind: !!u.remind, day: u.day, hour: u.hour });

  if (way === 'GET wishes') {
    const user = await getUser(db, id, url.searchParams.get('tz'));
    const [wishes, shot] = await Promise.all([getWishes(db, id), db.prepare("SELECT mark FROM images WHERE user = ? AND kind = 'shot'").bind(id).first()]);
    return json({ wishes, settings: view(user), shot: shot?.mark || '' });
  }
  if (way === 'POST wishes') {
    const body = await readJson(request); if (!body) return json({ error: 'body' }, 400);
    const put = Array.isArray(body.put) ? body.put.slice(0, 100) : [], del = Array.isArray(body.del) ? body.del.filter(x => typeof x === 'string').slice(0, 100) : [];
    const { moved, refused } = await putWishes(db, id, put, del); return json({ moved, refused });
  }
  if (way === 'POST settings') {
    const body = await readJson(request, 1000) || {}, user = await getUser(db, id), patch = {};
    if (typeof body.remind === 'boolean') patch.remind = body.remind ? 1 : 0;
    if (Number.isInteger(body.day) && body.day >= 0 && body.day < 7) patch.day = body.day;
    if (Number.isInteger(body.hour) && body.hour >= 0 && body.hour < 24) patch.hour = body.hour;
    if (zone(body.tz)) patch.tz = body.tz;
    return json({ settings: view(await setUser(db, user, patch)) });
  }
  if (way === 'POST shot') { // полотно для щотижневого повідомлення
    const image = await readImage(request, 500_000); if (!image) return json({ error: 'image' }, 400);
    await getUser(db, id); await putImage(db, id, 'shot', image, (url.searchParams.get('mark') || '').slice(0, 60)); return json({ ok: true });
  }
  if (way === 'POST card') { // листівка: у чат або адресою для сторіз
    const image = await readImage(request, 1_500_000); if (!image) return json({ error: 'image' }, 400);
    const link = `${origin}/i/${await putImage(db, id, 'card', image)}.jpg`;
    if (url.searchParams.get('to') === 'story') return json({ link });
    try { await call(env, 'sendPhoto', { chat_id: id, photo: link }); return json({ ok: true }); }
    catch (e) { if (e.code === 403 || e.code === 400 && /chat not found/.test(e.message)) return json({ error: 'start' }, 409); throw e; }
  }
  if (way === 'POST forget') { await forget(db, id); return json({ ok: true }); }
  return json({ error: 'path' }, 404);
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), origin = env.TG_API ? url.origin : `https://${url.host}`, path = url.pathname;
    try {
      if (path === '/tg') {
        if (request.method !== 'POST' || !await fromTelegram(env, request)) return new Response('no', { status: 403 });
        const update = await readJson(request, 1_000_000);
        if (update) {
          const work = onUpdate(env, origin, update).catch(e => console.error('update', e.message)); ctx.waitUntil(work);
          if (soundOf(update.message)) await work; // розшифровка довша: тримаємо з'єднання, щоб її не обірвало
        }
        return new Response('ok');
      }
      const image = /^\/i\/([0-9a-f]{32})\.jpg$/.exec(path);
      if (image) { const data = await getImage(env.DB, image[1]); return data ? new Response(data, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600', 'x-robots-tag': 'noindex' } }) : new Response('Немає', { status: 404 }); }
      if (path.startsWith('/api/')) return await api(request, env, url, origin);
      return file(request);
    } catch (e) { console.error(path, e.message); return json({ error: 'server' }, 500); }
  },
  async scheduled(event, env, ctx) {
    const bot = await connect(env); if (!bot) return;
    await remindAll(env, bot.origin, event.scheduledTime);
    await env.DB.prepare("DELETE FROM images WHERE kind = 'card' AND made < ?").bind(event.scheduledTime - 864e5).run();
  },
};
