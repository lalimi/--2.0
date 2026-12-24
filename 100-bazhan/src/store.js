// Усе, що стосується бази: люди, бажання, зображення.
import '../public/words.js';
const { THREADS } = globalThis.Words;

export const DAY = 864e5, TOTAL = 100;
export const FIELDS = ['id', 'n', 'text', 'thread', 'pic', 'made', 'done', 'why', 'note', 'near'];

/* ---------- Коли нагадати ---------- */
const offset = (t, tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(t).map(x => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000;
};
export const zone = tz => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return tz && tz.length < 60 ? tz : null; } catch { return null; } };
export const nextAt = (now, { tz, day, hour }) => {
  const here = now + offset(now, tz), d = new Date(here);
  let t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (day - d.getUTCDay() + 7) % 7, hour);
  if (t <= here) t += 7 * DAY;
  return t - offset(t - offset(t, tz), tz);
};

/* ---------- Люди ---------- */
export const getUser = async (db, id, tz) => {
  let user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  if (!user) {
    const fresh = { tz: zone(tz) || 'Europe/Kyiv', day: 0, hour: 19 };
    await db.prepare('INSERT INTO users (id, tz, day, hour, next_at, made) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING').bind(id, fresh.tz, fresh.day, fresh.hour, nextAt(Date.now(), fresh), Date.now()).run();
    return db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  }
  if (zone(tz) && tz !== user.tz) return setUser(db, user, { tz });
  return user;
};
export const setUser = async (db, user, patch) => {
  const next = { ...user, ...patch };
  next.next_at = nextAt(Date.now(), next);
  await db.prepare('UPDATE users SET tz = ?, remind = ?, day = ?, hour = ?, next_at = ?, blocked = ? WHERE id = ?').bind(next.tz, next.remind, next.day, next.hour, next.next_at, next.blocked, user.id).run();
  return next;
};
export const forget = (db, id) => db.batch(['wishes', 'images'].map(t => db.prepare(`DELETE FROM ${t} WHERE user = ?`).bind(id)).concat(db.prepare('DELETE FROM users WHERE id = ?').bind(id), db.prepare('DELETE FROM meta WHERE key = ?').bind(`voice:${id}`)));

/* ---------- Бажання ---------- */
export const getWishes = async (db, user) => (await db.prepare(`SELECT ${FIELDS.join(', ')} FROM wishes WHERE user = ? ORDER BY n`).bind(user).all()).results;

const line = (x, most) => typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, most) : '';
const block = (x, most) => typeof x === 'string' ? x.trim().slice(0, most) : '';
const time = x => Number.isSafeInteger(x) && x > 0 ? x : null;
export const clean = w => {
  if (!w || typeof w.id !== 'string' || !/^[\w-]{8,40}$/.test(w.id)) return null;
  const text = line(w.text, 120); if (!text) return null;
  return {
    id: w.id, n: Number.isInteger(w.n) && w.n >= 1 && w.n <= TOTAL ? w.n : 0, text, thread: THREADS.some(t => t.id === w.thread) ? w.thread : 'home',
    pic: typeof w.pic === 'string' && /^[a-z]{2,16}$/.test(w.pic) ? w.pic : null, made: time(w.made) || Date.now(), done: time(w.done),
    why: block(w.why, 240), note: block(w.note, 280), near: time(w.near) || 0,
  };
};
// Записує зміни одним запитом. Якщо номер уже зайнятий (бажання прийшло з чату), дає вільний.
export const putWishes = async (db, user, list, drop = []) => {
  const now = await getWishes(db, user), gone = new Set(drop), have = new Map(now.filter(w => !gone.has(w.id)).map(w => [w.id, w.n]));
  const put = new Map(list.map(clean).filter(Boolean).map(w => [w.id, w])), moved = {}, refused = [];
  const taken = new Set([...have].filter(([id]) => !put.has(id)).map(([, n]) => n));
  for (const w of [...put.values()].sort((a, b) => have.has(b.id) - have.has(a.id))) {
    if (!w.n || taken.has(w.n)) { let n = 1; while (taken.has(n)) n++; if (n > TOTAL) { put.delete(w.id); refused.push(w.id); continue; } moved[w.id] = w.n = n; }
    taken.add(w.n);
  }
  const jobs = [];
  if (gone.size) jobs.push(db.prepare('DELETE FROM wishes WHERE user = ?1 AND id IN (SELECT value FROM json_each(?2))').bind(user, JSON.stringify([...gone])));
  if (put.size) jobs.push(db.prepare(`INSERT INTO wishes (user, ${FIELDS.join(', ')}) SELECT ?1, ${FIELDS.map(f => `value ->> '${f}'`).join(', ')} FROM json_each(?2) WHERE true
    ON CONFLICT (user, id) DO UPDATE SET ${FIELDS.slice(1).map(f => `${f} = excluded.${f}`).join(', ')}`).bind(user, JSON.stringify([...put.values()])));
  if (jobs.length) await db.batch(jobs);
  return { moved, refused, saved: [...put.values()] };
};

/* ---------- Зображення ---------- */
export const putImage = async (db, user, kind, data, mark = '') => {
  const token = crypto.randomUUID().replace(/-/g, '');
  const jobs = [db.prepare('INSERT INTO images (token, user, kind, mark, data, made) VALUES (?, ?, ?, ?, ?, ?)').bind(token, user, kind, mark, data, Date.now())];
  if (kind === 'shot') jobs.unshift(db.prepare("DELETE FROM images WHERE user = ? AND kind = 'shot'").bind(user));
  await db.batch(jobs); return token;
};
export const getImage = async (db, token) => { const row = await db.prepare('SELECT data FROM images WHERE token = ?').bind(token).first(); return row && new Uint8Array(row.data); };

export const meta = {
  get: async (db, key) => (await db.prepare('SELECT value FROM meta WHERE key = ?').bind(key).first())?.value ?? null,
  set: (db, key, value) => db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(key, value).run(),
};
