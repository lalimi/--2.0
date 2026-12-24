// Справжній застосунок усередині Telegram: вхід, сервер, тема, вібрація.
// Поза Telegram вимкнений, і тоді сторінка показує приклад.
window.Live = (() => {
  const tg = window.Telegram?.WebApp, root = document.documentElement;
  const pass = tg?.initData || new URLSearchParams(location.hash.slice(1)).get('tgWebAppData') || '';
  const can = v => !!tg?.isVersionAtLeast?.(v);
  if (!pass) {
    // Сторінку відкрили в браузері: даємо дорогу до бота.
    const live = { on: false, link: '' };
    live.ready = fetch('api/bot').then(r => r.json()).then(({ name }) => { if (/^\w+$/.test(name || '')) live.link = `https://t.me/${name}`; }).catch(() => {});
    return live;
  }
  root.classList.add('live');

  /* ---------- Вигляд ---------- */
  const dress = () => {
    if (tg?.colorScheme) root.dataset.theme = tg.colorScheme;
    const night = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches, cloth = night ? '#4d0920' : '#ffbfd2';
    if (can('6.9')) tg.setHeaderColor(cloth);
    if (can('6.1')) tg.setBackgroundColor(cloth);
    if (can('7.10')) tg.setBottomBarColor(night ? '#2a0412' : '#ffffff');
  };
  if (tg) { dress(); tg.expand?.(); if (can('7.7')) tg.disableVerticalSwipes(); tg.onEvent?.('themeChanged', dress); }
  // Клавіатура. Telegram на iPhone підтискає саме вікно, а деінде вона лягає поверх сторінки.
  // Тож віднімаємо лише те, чого вікно не віддало саме: --keys. Клас typing тримається, поки клавіатура відкрита.
  const vv = window.visualViewport, field = () => document.activeElement?.matches?.('input, textarea') ? document.activeElement : null;
  let full = 0, wide = 0, left = 0, up = false;
  const lift = () => {
    if (!vv || vv.scale > 1.01) return;
    const stage = document.querySelector('.stage'), box = stage.getBoundingClientRect(), now = field(); if (now) left = Date.now();
    if (wide !== box.width || !now && Date.now() - left > 900) { wide = box.width; full = box.height; }
    full = Math.max(full, box.height);
    const given = full - box.height, keys = Math.max(0, Math.round(box.bottom - vv.offsetTop - vv.height - given)), was = up;
    up = given > 80 || keys > 80;
    root.style.setProperty('--keys', keys > 80 ? `${keys}px` : '0px'); root.classList.toggle('typing', up);
    if (up && now && now !== lift.at) { lift.at = now; now.scrollIntoView({ block: now.id === 'query' ? 'start' : 'nearest' }); }
    if (!up) lift.at = null;
    // Safari сам прокручує сторінку до поля. У нас прокручуються лише списки, тож решту повертаємо на місце.
    if (up || was) { if (scrollY) scrollTo(0, 0); for (const el of [stage, document.getElementById('phone'), document.getElementById('app'), document.getElementById('sheet')]) if (el.scrollTop) el.scrollTop = 0; }
  };
  const settle = () => { lift(); for (const ms of [60, 180, 360, 700, 1000]) setTimeout(lift, ms); };
  if (vv) {
    vv.addEventListener('resize', lift); vv.addEventListener('scroll', lift); addEventListener('resize', lift); tg?.onEvent?.('viewportChanged', lift);
    document.addEventListener('focusin', settle); document.addEventListener('focusout', settle);
    const watch = () => { new ResizeObserver(lift).observe(document.querySelector('.stage')); lift(); };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', watch) : watch();
  }
  const buzz = ms => {
    if (!can('6.1')) return;
    if (Array.isArray(ms)) tg.HapticFeedback.notificationOccurred('success'); else tg.HapticFeedback.impactOccurred(ms > 10 ? 'medium' : 'light');
  };
  let leave = null;
  const back = fn => { if (!can('6.1')) return; if (!leave) tg.BackButton.onClick(() => leave?.()); leave = fn; fn ? tg.BackButton.show() : tg.BackButton.hide(); };

  /* ---------- Сервер ---------- */
  const ask = async (path, { body, method = body ? 'POST' : 'GET', keepalive } = {}) => {
    const stop = AbortSignal.timeout?.(15000);
    const r = await fetch(`api/${path}`, { method, keepalive, signal: stop, headers: { Authorization: `tma ${pass}` }, body: body instanceof Blob ? body : body && JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || r.status), { status: r.status });
    return data;
  };

  /* ---------- Бажання ---------- */
  // base = те, що вже є на сервері. Усе, що відрізняється від нього, ще треба надіслати.
  const NEW = { pic: null, done: null, why: '', note: '', near: 0 }, FIELDS = ['id', 'n', 'text', 'thread', 'pic', 'made', 'done', 'why', 'note', 'near'];
  const pack = w => Object.fromEntries(FIELDS.map(f => [f, w[f] ?? NEW[f]])), str = w => JSON.stringify(pack(w));
  const me = (() => { try { return JSON.parse(new URLSearchParams(pass).get('user')).id; } catch { return 0; } })(), KEY = `sto-bazhan-${me}`;
  const kept = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s?.state?.wishes)) return s; } catch {} return null; })();
  const state = kept?.state || { wishes: [], sound: true, draft: {} };
  let base = kept?.base || {}, settings = kept?.settings || { remind: true, day: 0, hour: 19 }, shot = '', known = false, changed = () => {}, trouble = () => {};
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify({ state, base, settings })); } catch {} };

  const diff = () => { const have = new Set(state.wishes.map(w => w.id)); return { put: state.wishes.filter(w => str(w) !== base[w.id]).map(pack), del: Object.keys(base).filter(id => !have.has(id)) }; };
  const dirty = () => { const d = diff(); return d.put.length + d.del.length > 0; };
  // Зводить докупи серверне й місцеве: ще не надіслані зміни з телефона важливіші.
  const merge = rows => {
    const was = JSON.stringify(state.wishes.map(pack)), mine = new Map(state.wishes.map(w => [w.id, w])), own = new Set(state.wishes.filter(w => str(w) !== base[w.id]));
    const dropped = new Set(Object.keys(base).filter(id => !mine.has(id)));
    base = Object.fromEntries(rows.map(r => [r.id, str(r)]));
    const next = rows.filter(r => !dropped.has(r.id)).map(r => { const w = mine.get(r.id); return !w ? r : own.has(w) ? Object.assign(w, { n: r.n }) : Object.assign(w, r); });
    const got = new Set(next.map(w => w.id)), taken = new Set(next.map(w => w.n));
    for (const w of own) if (!got.has(w.id)) { if (taken.has(w.n)) { let n = 1; while (taken.has(n)) n++; if (n > 100) continue; w.n = n; } taken.add(w.n); next.push(w); }
    state.wishes = next; return was !== JSON.stringify(next.map(pack));
  };

  let lane = Promise.resolve(), timer, fails = 0;
  const line = job => { const run = lane.then(job); lane = run.catch(() => {}); return run; };
  const send = keepalive => line(async () => {
    const d = diff(); if (!d.put.length && !d.del.length) return;
    const { moved = {}, refused = [] } = await ask('wishes', { body: d, keepalive });
    for (const w of d.put) base[w.id] = str({ ...w, n: moved[w.id] || w.n });
    for (const id of d.del) delete base[id];
    for (const w of state.wishes) if (moved[w.id]) w.n = moved[w.id];
    if (refused.length) { for (const id of refused) delete base[id]; state.wishes = state.wishes.filter(w => !refused.includes(w.id)); trouble('full'); }
    store(); if (refused.length || Object.keys(moved).length) changed();
  });
  const push = async () => {
    clearTimeout(timer);
    try { await send(); fails = 0; if (dirty()) later(); else picture(); }
    catch (e) { if (e.status === 401) return trouble('old'); if (!fails++) trouble('net'); timer = setTimeout(push, Math.min(60000, 2000 * 2 ** fails)); }
  };
  const later = (ms = 700) => { clearTimeout(timer); timer = setTimeout(push, ms); };
  const save = () => { store(); if (dirty()) later(); };

  let last = 0;
  const load = () => line(async () => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const r = await ask(`wishes?tz=${encodeURIComponent(tz)}`); last = Date.now(); known = true;
    settings = r.settings; shot = r.shot; const fresh = merge(r.wishes); store(); if (fresh) changed();
  });
  const sync = async () => { await load(); if (dirty()) await push(); else picture(); };
  addEventListener('online', push);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (dirty()) { clearTimeout(timer); send(true).catch(() => later()); } }
    else if (Date.now() - last > 5000) sync().catch(() => {});
  });

  /* ---------- Полотно для щотижневого повідомлення ---------- */
  let paint = null, painting;
  const markOf = () => { const t = state.wishes.filter(w => w.done).sort((a, b) => a.done - b.done).map(w => w.thread[0]).join(''); let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt()) >>> 0; return t && `${t.length}-${h.toString(36)}`; };
  const jpeg = (canvas, quality) => new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', quality));
  const picture = () => {
    clearTimeout(painting); if (!paint || !known) return;
    painting = setTimeout(async () => { const mark = markOf(); if (!mark || mark === shot || document.hidden) return; try { await ask(`shot?mark=${mark}`, { body: await jpeg(paint(), .82) }); shot = mark; } catch {} }, 4000);
  };

  return {
    on: true, cached: !!kept, state, save, sync, buzz, back,
    get settings() { return settings; },
    get stories() { return can('7.8') && ['ios', 'android', 'android_x'].includes(tg.platform); },
    ready: () => tg?.ready?.(),
    hook: h => { ({ changed, trouble, paint } = h); },
    set: async patch => { const old = settings; settings = { ...settings, ...patch }; store(); try { settings = (await ask('settings', { body: patch })).settings; store(); } catch (e) { settings = old; store(); throw e; } },
    card: async (canvas, to) => {
      const image = await jpeg(canvas, .9);
      if (to === 'story') { const { link } = await ask('card?to=story', { body: image }); return tg.shareToStory(link); }
      try { await ask('card', { body: image }); }
      catch (e) { // бота ще не запускали: просимо дозвіл писати і пробуємо ще раз
        if (e.status !== 409 || !can('6.9') || !await new Promise(ok => tg.requestWriteAccess(ok))) throw e;
        await ask('card', { body: image });
      }
    },
    forget: () => line(async () => { await ask('forget', { method: 'POST' }); clearTimeout(timer); base = {}; shot = ''; settings = { remind: true, day: 0, hour: 19 }; state.wishes = []; state.draft = {}; store(); }),
  };
})();
