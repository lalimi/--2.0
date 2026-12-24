{
const $ = id => document.getElementById(id);
const phone = $('phone'), DAY = 864e5, TOTAL = 100;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const night = matchMedia('(prefers-color-scheme: dark)');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pl = Words.plural;
const live = window.Live?.on ? window.Live : null; // у Telegram; інакше це приклад
const days = n => `${n} ${pl(n, 'день', 'дні', 'днів')}`;
// Довге бажання набирається дрібніше, щоб не витісняти нитку й кнопки.
const size = t => t.length > 80 ? 's' : t.length > 44 ? 'm' : 'l';
const midnight = t => new Date(t).setHours(0, 0, 0, 0);
const gap = (a, b) => Math.round((midnight(b) - midnight(a)) / DAY);
const IN = ['січні', 'лютому', 'березні', 'квітні', 'травні', 'червні', 'липні', 'серпні', 'вересні', 'жовтні', 'листопаді', 'грудні'];
const NAME = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
const date = t => new Date(t).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
const ease = p => 1 - (1 - p) ** 3;
const buzz = ms => { try { live ? live.buzz(ms) : navigator.vibrate?.(ms); } catch {} };

/* ---------- Дані ---------- */
const KEY = 'sto-bazhan-1';
const sample = () => SAMPLE.map(([text, thread, made, done, note], i) => ({
  n: i + 1, text, thread, made: Date.now() - made * DAY, done: done === null ? null : Date.now() - done * DAY,
  why: done === null ? note : '', note: done === null ? '' : note, demo: 1, near: NEAR.indexOf(text) + 1,
}));
let state = live ? live.state : (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s?.wishes)) return s; } catch {} return { wishes: sample(), sound: true, draft: {} }; })();
state.draft ??= {};
if (!state.wishes.some(w => 'near' in w)) state.wishes.forEach(w => { if (w.demo) w.near = NEAR.indexOf(w.text) + 1; });
Sound.on = state.sound !== false;
const save = () => { if (live) return live.save(); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
const done = () => state.wishes.filter(w => w.done).sort((a, b) => a.done - b.done);
const open = () => state.wishes.filter(w => !w.done).sort((a, b) => a.n - b.n);
// Найближчі: до трьох бажань, які завжди під рукою. Якщо нічого не вибрано, це ті, що чекають найдовше.
const kept = () => open().filter(w => w.near).sort((a, b) => a.near - b.near).slice(0, 3);
const handy = () => { const own = kept(); return own.length ? own : open().sort((a, b) => a.made - b.made).slice(0, 3); };
// Пошук за всіма словами в будь-якому порядку. Закінчення не важить: «говерла» знайде «на Говерлу».
const plain = t => t.toLowerCase().replace(/[’'`ʼ]/g, '');
const seek = (list, q) => { const words = plain(q).split(/\s+/).filter(Boolean).map(x => x.length > 4 ? x.slice(0, -1) : x); return list.filter(w => { const t = plain(`${w.text} ${thread(w.thread).name}`); return words.every(x => t.includes(x)); }); };
const layout = () => Stitch.settle(done(), open());
const find = n => state.wishes.find(w => w.n === n);
const freeNumber = () => { for (let n = 1; n <= TOTAL; n++) if (!find(n)) return n; return 0; };
const free = () => TOTAL - state.wishes.length;

/* ---------- Кольори ---------- */
const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : night.matches; };
const thread = id => THREADS.find(t => t.id === id) || THREADS[0];
const color = id => thread(id)[dark() ? 'night' : 'day'];
const look = () => dark()
  ? { cloth: '#4d0920', hole: 'rgba(0,0,0,.42)', lit: 'rgba(255,190,210,.05)', dim: 'rgba(255,190,210,.022)', shade: 'rgba(0,0,0,.1)', seam: '#ffd3e0', pencil: 'rgba(255,200,215,.36)', pencilAlpha: .6, number: '#ff9dbb' }
  : { cloth: '#ffbfd2', hole: 'rgba(120,10,50,.22)', lit: 'rgba(255,255,255,.3)', dim: 'rgba(255,255,255,.13)', shade: 'rgba(170,20,80,.05)', seam: '#5a0725', pencil: 'rgba(122,12,51,.4)', pencilAlpha: .8, number: '#e0142f' };
const DAYLOOK = { cloth: '#ffbfd2', hole: 'rgba(120,10,50,.22)', lit: 'rgba(255,255,255,.3)', dim: 'rgba(255,255,255,.13)', shade: 'rgba(170,20,80,.05)', seam: '#5a0725', pencil: 'rgba(122,12,51,.4)', pencilAlpha: .8, number: '#e0142f' };
// Тло свята й текст на ньому. Тло завжди інше, ніж край нашивки, щоб вона не губилася.
const PARTY = {
  love: ['#7a0c33', '#ffe6ee'], travel: ['#ffb000', '#3b0716'], home: ['#d3122e', '#ffffff'],
  work: ['#2a3fd0', '#ffffff'], skill: ['#ff8fb2', '#3b0716'], body: ['#1a1f7a', '#ffffff'],
};
const slots = (day = false) => layout().map(w => w && { color: day ? thread(w.thread).day : color(w.thread), done: !!w.done });

/* ---------- Картинки бажань ---------- */
const guessPic = (text, id) => PICS.find(([, re]) => re.test(text.toLowerCase()))?.[0] || PIC_OF[id];
const picOf = w => SCENES[w.pic] ? w.pic : guessPic(w.text, w.thread);
const sharp = () => Math.min(3, devicePixelRatio || 1);
// Записане бажання = ескіз на тканині, здійснене = вишита нашивка з краєм кольору своєї нитки.
const pic = (w, size = 52) => `<canvas class="pic" data-pic="${picOf(w)}" data-hem="${w.thread}" data-done="${w.done ? 1 : 0}" data-size="${size}" style="width:${size}px;height:${size}px;--bg:${w.done ? SCENES[picOf(w)].bg : 'var(--cloth)'}" aria-hidden="true"></canvas>`;
const sketches = new Map();
const sketch = (id, hem, px) => {
  const key = id + hem + px + dark(); if (sketches.has(key)) return sketches.get(key);
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), r = px / 2, L = look(), thin = px / sharp() < 90;
  Satin.sketch(g, id, r, r, r * .9, L.cloth, dark() ? 'rgba(255,214,226,.6)' : 'rgba(90,7,37,.62)', thin ? 3 : 1.6, thin ? .5 : .42);
  g.strokeStyle = Stitch.isPale(hem) && !dark() ? '#c98fa4' : hem; g.lineWidth = px * .035; const n = Math.round(px / sharp() / 3.2), step = Math.PI * 2 * r * .93 / n; g.setLineDash([step * .6, step * .4]);
  g.beginPath(); g.arc(r, r, r * .93, 0, 7); g.stroke();
  if (sketches.size > 160) sketches.delete(sketches.keys().next().value);
  sketches.set(key, c); return c;
};
const paintPic = c => {
  const px = Math.round(c.dataset.size * sharp()), hem = color(c.dataset.hem), im = c.dataset.done === '1' ? Satin.patch(c.dataset.pic, px, hem) : sketch(c.dataset.pic, hem, px);
  c.width = c.height = px; c.getContext('2d').drawImage(im, 0, 0); c.classList.add('in');
};
// Нашивки малюються чергою, щоб гортання не смикалося.
const line = []; let drawing = false;
const work = budget => { const t0 = performance.now(); while (line.length && performance.now() - t0 < budget) { const c = line.shift(); if (c.isConnected) paintPic(c); } drawing = !!line.length; if (drawing) requestAnimationFrame(() => work(7)); };
const paintPics = root => { line.unshift(...root.querySelectorAll('canvas[data-pic]')); if (!drawing) work(22); };

/* ---------- Дрібні малюнки ---------- */
const cell = w => `<canvas class="cell" data-cell="${w.thread}" data-done="${w.done ? 1 : 0}" aria-hidden="true"></canvas>`;
const paintCells = root => { paintPics(root); root.querySelectorAll('canvas[data-cell]').forEach(paintCell); };
const paintCell = c => {
  const size = c.clientWidth || 40, { g, dpr } = Stitch.fit(c, size, size), L = look(), s = size * .7, o = (size - s) / 2;
  c.style.width = c.style.height = '';
  Stitch.cloth(g, size, size, s, o, o, L);
  if (c.dataset.done === '1') Stitch.cross(g, o, o, s, color(c.dataset.cell), dpr);
  else {
    g.lineCap = 'round'; const a = size * .3, b = size * .7, k = color(c.dataset.cell);
    Stitch.line(g, a, a, b, b, k, size * .065); Stitch.line(g, b, a, a, b, k, size * .065);
  }
};
const skein = id => {
  const c = color(id), pale = Stitch.isPale(c), edge = pale ? '#cfa5b4' : Stitch.tint(c, -.22), lit = pale ? '#e6cbd5' : Stitch.tint(c, .3), band = dark() ? '#ffe6ee' : '#3b0716';
  const loops = (y, k) => [15, 10.5, 6].map(r => `M${17 - r} ${y}C${17 - r - 1} ${y - k * r * .95} ${17 - r * .55} ${y - k * r * 1.15} 17 ${y - k * r * 1.15}S${17 + r + 1} ${y - k * r * .95} ${17 + r} ${y}`).join('');
  return `<svg viewBox="0 0 34 66" aria-hidden="true"><path d="M24 47c5 5 6 10 2 12s-7 2-6 5" stroke="${c}" stroke-width="2.4"/>
    <path d="M2 17C1 3 8 1 17 1s16 2 15 16l-4 5v18l4 4c1 11-5 15-15 15S1 55 2 44l4-4V22z" fill="${c}" stroke="${edge}"/>
    <path d="${loops(17, 1)}${loops(43, -1)}" stroke="${edge}"/><path d="M11 24v14M15 24v14M19 24v14M23 24v14" stroke="${lit}" stroke-width="1.7"/>
    <path d="M5 17h24v6H5zM5 38h24v6H5z" fill="${band}" stroke="none"/></svg>`;
};

/* ---------- Полотно ---------- */
let filter = null, showDone = false, search = '', hero = null, aim = null, blooming = null;
// Висота екрана без клавіатури: полотно й нашивки не мають зменшуватися, поки хтось пише.
const tall = () => document.documentElement.classList.contains('typing') ? Math.max(height, phone.clientHeight) : phone.clientHeight;
const drawHero = (pending, fresh) => {
  const W = phone.clientWidth, canvas = $('canvas'), L = look();
  aim = null; $('tip').hidden = true;
  // Орнамент поступається висотою, щоб найближчі бажання було видно без прокрутки.
  const px = Math.min(3, devicePixelRatio || 1), room = tall() - (live ? 70 : 122) - 176 - 95;
  const s = Math.floor(Math.min(W, Math.max(W * .78, room / 39.5 * 39)) * px / 39) / px;
  const top5 = Math.max(9, Math.ceil(90 / s) + 1), H = Math.round(s * (top5 + 39)), cx = W / 2, x0 = cx - s / 2, cy = s * (top5 + 18.5), y0 = cy - s / 2;
  const { g, dpr } = Stitch.fit(canvas, W, H), count = done().length;
  Stitch.cloth(g, W, H, s, x0, y0, L);
  Stitch.ornament(g, { cx, cy, s, slots: slots(), look: L, dpr, skip: pending });
  const col = Math.ceil((14 - x0) / s), left = x0 + col * s, top = y0 - s * (17 + top5);
  const shown = pending === undefined ? count : count - 1;
  const digits = n => Stitch.digits(n).map(([x, y]) => [left + x * s, top + y * s]);
  if (fresh && count && !calm.matches) {
    const bare = document.createElement('canvas'); bare.width = canvas.width; bare.height = canvas.height;
    const b = bare.getContext('2d'), list = slots(), place = list.flatMap((w, i) => w?.done ? [[i, w.color]] : []); b.setTransform(dpr, 0, 0, dpr, 0, 0);
    Stitch.cloth(b, W, H, s, x0, y0, L); Stitch.ornament(b, { cx, cy, s, slots: list.map(w => w && { ...w, done: false }), look: L, dpr });
    const t0 = performance.now(), run = blooming = {}, lag = Math.min(34, 700 / place.length), end = place.length * lag + 420;
    const frame = now => {
      if (blooming !== run) return; const t = now - t0; if (t > end) return drawHero();
      g.clearRect(0, 0, W, H); g.drawImage(bare, 0, 0, W, H);
      place.forEach(([slot, paint], i) => { const q = (t - i * lag) / 360; if (q <= 0) return; const z = q >= 1 ? 1 : 1 + 1.1 * (1 - q) ** 2 * Math.cos(q * 5); for (const [x, y] of Stitch.orbits[slot]) Stitch.cross(g, x0 + x * s, y0 + y * s, s, paint, dpr, z); });
      digits(Math.max(1, Math.round(count * ease(Math.min(1, t / (end - 260)))))).forEach(([x, y]) => Stitch.cross(g, x, y, s, L.number, dpr, 1.12));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } else blooming = null;
  const still = document.createElement('canvas'); still.width = canvas.width; still.height = canvas.height; still.getContext('2d').drawImage(canvas, 0, 0);
  digits(shown).forEach(([x, y]) => Stitch.cross(g, x, y, s, L.number, dpr, 1.12));
  hero = { W, H, s, cx, cy, x0, y0, g, dpr, still, digits, number: L.number };
  const box = canvas.nextElementSibling;
  box.style.left = left + (String(count).length * 4 - 1) * s + 12 + 'px'; box.style.top = top - 4 + 'px';
  canvas.setAttribute('aria-label', `Вишитий орнамент: ${count} ${pl(count, 'стібок', 'стібки', 'стібків')} зі ста`);
};
// Дотик до полотна спершу називає бажання, і лише потім відкриває його.
const point = slot => {
  const el = $('tip');
  if (slot === null) { if (aim !== null) drawHero(); return; }
  if (blooming) drawHero(); // дотик під час першої вишивки одразу її завершує
  if (slot === aim) return;
  aim = slot; buzz(6);
  const w = layout()[slot], { g, W, H, s, x0, y0, dpr, still } = hero, spots = Stitch.orbits[slot], paint = w ? color(w.thread) : look().number;
  g.clearRect(0, 0, W, H); g.globalAlpha = .34; g.drawImage(still, 0, 0, W, H); g.globalAlpha = 1;
  g.lineCap = 'round';
  spots.forEach(([x, y]) => {
    const X = x0 + x * s, Y = y0 + y * s, o = s * .3;
    if (w?.done) return Stitch.cross(g, X, Y, s, paint, dpr, 1.7);
    if (w) { Stitch.line(g, X - o, Y - o, X + s + o, Y + s + o, paint, s * .3); Stitch.line(g, X + s + o, Y - o, X - o, Y + s + o, paint, s * .3); return; }
    g.strokeStyle = paint; g.lineWidth = s * .2; g.strokeRect(X - o / 2, Y - o / 2, s + o, s + o);
  });
  el.innerHTML = w ? `${pic(w)}<span><b>${esc(w.text)}</b><small>${w.done ? `Збулося, ${date(w.done)}` : esc(thread(w.thread).name)}</small></span><i>Відкрити</i>` : '<span><b>Вільне місце</b><small>Сюди ляже наступне бажання</small></span><i>Записати</i>';
  el.classList.toggle('bare', !w);
  el.hidden = false; paintCells(el);
};
const openSlot = slot => { const w = layout()[slot]; drawHero(); w ? showWish(w) : writeWish(); };
// Новий стібок лягає на полотно, хрестик за хрестиком.
const stitchIn = (slot, wait = 350) => {
  if (calm.matches) return drawHero();
  drawHero(slot);
  const { g, W, H, s, x0, y0, dpr, still, digits, number } = hero, list = Stitch.orbits[slot], paint = slots()[slot].color, t0 = performance.now();
  const count = done().length;
  const pop = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 1.5 * (1 - t) ** 2 * Math.cos(t * 5);
  let heard = 0;
  const frame = now => {
    const t = now - t0;
    g.clearRect(0, 0, W, H); g.drawImage(still, 0, 0, W, H);
    list.forEach(([x, y], i) => { const p = pop((t - wait - i * 95) / 380); if (p) Stitch.cross(g, x0 + x * s, y0 + y * s, s, paint, dpr, p); });
    while (heard < list.length && t > wait + heard * 95) Sound.tick(heard++);
    if (t < wait) digits(count - 1).forEach(([x, y]) => Stitch.cross(g, x, y, s, number, dpr, 1.12));
    else digits(count).forEach(([x, y], i) => { const p = Math.min(1, (t - wait - i * 24) / 200); if (p > 0) Stitch.cross(g, x, y, s, number, dpr, 1.12 * (.4 + .6 * ease(p))); });
    if (blooming) return; if (t < wait + 1350) requestAnimationFrame(frame); else drawHero();
  };
  requestAnimationFrame(frame);
};

const row = w => `<li><button data-wish="${w.n}" style="--thread:${Stitch.isPale(color(w.thread)) && !dark() ? '#c98fa4' : color(w.thread)}">${pic(w)}<span><b${w.done ? ' class="cut"' : ''}>${esc(w.text)}</b><small>${w.done ? `${date(w.done)}, за ${days(Math.max(1, gap(w.made, w.done)))}` : `${esc(thread(w.thread).name)}, ${gap(w.made, Date.now()) ? days(gap(w.made, Date.now())) + ' у списку' : 'записано сьогодні'}`}</small></span><i>${w.n}</i></button></li>`;

const badge = w => `<li><button data-wish="${w.n}">${pic(w, 104)}<b>${esc(w.text)}</b><small>${date(w.done)}</small></button></li>`;

const renderList = fresh => {
  const q = search.trim(), all = seek(showDone ? done().reverse() : open(), q);
  const items = all.filter(w => !filter || w.thread === filter);
  $('list').className = `${showDone && items.length ? 'album' : 'list'}${fresh ? ' fresh' : ''}`;
  $('list').innerHTML = items.map(showDone ? badge : row).join('') || (state.wishes.length ? `<li class="none">${q ? 'Такого бажання на полотні немає.' : showDone ? 'На цій нитці ще нічого не вишито.' : 'На цій нитці поки порожньо.'}</li>` : '');
  if (fresh) [...$('list').children].forEach((li, i) => li.style.setProperty('--i', Math.min(i, 10)));
  paintPics($('list'));
  const left = free(), three = ASKS.slice(state.wishes.length % 4 * 3).concat(ASKS).slice(0, 3);
  $('rest').innerHTML = (left && !showDone ? `<div class="free"><h3>${state.wishes.length ? `Ще ${left} ${pl(left, 'вільне місце', 'вільні місця', 'вільних місць')}` : 'Почни з будь-якого'}</h3><p>${state.wishes.length ? 'Питання, з яких часто починається нове бажання:' : 'Велике чи дрібне, сто збереться не за один вечір. Можна відштовхнутися від питання:'}</p><ul>${three.map(a => `<li><button data-ask="${ASKS.indexOf(a)}">${esc(a[0])}</button></li>`).join('')}</ul></div>` : '')
    + (state.wishes.some(w => w.demo) ? `<p class="sample">Бажання вигадані для прикладу.${window.Live?.link ? ` <a href="${window.Live.link}">Почати своє полотно в Telegram</a>` : ''}</p>` : '');
};
const renderNear = () => {
  const list = handy(), n = open().length;
  $('near').hidden = !list.length;
  $('near').innerHTML = `<div class="cap"><h3>${kept().length ? 'Найближчі' : 'Чекають найдовше'}</h3><button data-all>Усі ${n}</button></div><ul class="list">${list.map(w => `<li class="do"><button data-wish="${w.n}">${pic(w, 56)}<b>${esc(w.text)}</b></button><button class="yes" data-yes="${w.n}" aria-label="Збулося: ${esc(w.text)}">Збулося</button></li>`).join('')}</ul>`;
  paintCells($('near'));
};
const renderHome = () => {
  const d = done().length, o = open().length, f = free();
  $('count-sr').textContent = `${d} зі 100 бажань вже є`;
  $('count-text').innerHTML = state.wishes.length ? 'зі 100 бажань<br>вже є' : 'зі 100. Полотно<br>чекає на тебе';
  $('count-sub').textContent = state.wishes.length ? `${o} попереду, ${f} ${pl(f, 'вільне місце', 'вільні місця', 'вільних місць')}` : 'Перше бажання ляже в самий центр';
  $('skeins').innerHTML = THREADS.map(t => `<button data-thread="${t.id}" aria-pressed="${filter === t.id}">${skein(t.id)}${esc(t.name)}</button>`).join('');
  $('seg-open').textContent = `Попереду ${o}`; $('seg-done').textContent = `Збулися ${d}`;
  $('seg-open').setAttribute('aria-pressed', !showDone); $('seg-done').setAttribute('aria-pressed', showDone);
  $('try-big').textContent = `Дійти до ${goal()?.[1] || 'сотні'}`;
  $('tabs').classList.toggle('blank', !o); $('home').classList.toggle('new', !state.wishes.length);
  renderNear(); renderList();
};

/* ---------- Шлях ---------- */
let charting = null;
const renderPath = fresh => {
  const list = done(), now = new Date(), months = [...Array(12)].map((_, i) => { const m = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1); return { m: m.getMonth(), y: m.getFullYear(), items: [] }; });
  list.forEach(w => { const d = new Date(w.done); months.find(x => x.m === d.getMonth() && x.y === d.getFullYear())?.items.push(w); });
  const year = months.reduce((a, m) => a + m.items.length, 0), best = months.reduce((a, m) => m.items.length >= a.items.length ? m : a);
  const spans = list.map(w => ({ w, d: Math.max(1, gap(w.made, w.done)) })).sort((a, b) => a.d - b.d);
  const mean = Math.round(spans.reduce((a, x) => a + x.d, 0) / (spans.length || 1)), fast = spans[0], slow = spans.at(-1), notes = list.filter(w => w.note).reverse();
  const areas = THREADS.map(t => ({ t, all: state.wishes.filter(w => w.thread === t.id).length, got: list.filter(w => w.thread === t.id).length })).sort((a, b) => b.got - a.got);
  const n = best.items.length;
  $('path').innerHTML = `<div class="path-top">${n
      ? `<h2>Найщедріший місяць: ${NAME[best.m]}</h2><p>${n} ${pl(n, 'бажання здійснилося', 'бажання здійснилися', 'бажань здійснилося')} у ${IN[best.m]}, а за рік ${year}. Один хрестик, одне бажання.</p>`
      : '<h2>Тут буде видно, як ти ростеш</h2><p>Кожне здійснене бажання додасть хрестик у свій місяць.</p>'}<canvas id="months" role="img" aria-label="Здійснені бажання по місяцях: ${months.map(m => `${NAME[m.m]} ${m.items.length}`).join(', ')}"></canvas></div>`
    + (n ? `<div class="block"><h3>Від «хочу» до «є»</h3><div class="span"><strong id="mean">${mean}</strong><p>${pl(mean, 'день', 'дні', 'днів')} у середньому минає, перш ніж бажання збувається</p></div>
      <ul class="runs"><li><b>${days(fast.d)}</b><span>Найшвидше: ${esc(fast.w.text)}</span></li>${slow !== fast ? `<li><b>${days(slow.d)}</b><span>Найдовше: ${esc(slow.w.text)}</span></li>` : ''}</ul></div>` : '')
    + (state.wishes.length ? `<div class="block areas"><h3>Де збувається найбільше</h3><ul>${areas.filter(a => a.all).map(a => `<li style="--thread:${color(a.t.id)}">${cell({ thread: a.t.id, done: a.got })}<b>${esc(a.t.name)}</b><em>${a.got} з ${a.all}</em><span class="track"><i style="width:${a.got / a.all * 100}%"></i></span></li>`).join('')}</ul></div>` : '')
    + (notes.length ? `<div class="block notes"><h3>Як це було</h3><ul>${notes.map(w => `<li>${pic(w, 72)}<small>${date(w.done)}</small><b>${esc(w.text)}</b><p>${esc(w.note)}</p></li>`).join('')}</ul></div>` : '') + (n ? '' : `<div class="block"><div class="free" style="margin:0"><h3>${state.wishes.length ? 'Щось уже збулося?' : 'Спершу запиши перше бажання'}</h3><p>${state.wishes.length ? 'Знайди його і проведи нитку. Далі сюди додасться місяць, час очікування і твої нотатки.' : 'Через місяць буде цікаво повернутися сюди й порівняти.'}</p><button class="cta" data-go="${state.wishes.length ? 'came' : 'add'}">${state.wishes.length ? 'Збулося' : 'Записати'}</button></div></div>`) + '<div class="block"></div>';
  if ($('path').hidden) return;
  paintCells($('path')); $('path').classList.toggle('fresh', !!fresh);
  const W = phone.clientWidth, most = Math.max(5, n), s = Math.min((W - 32) / 12, 220 / most), H = Math.round((most + .9) * s + 34), x0 = (W - s * 12) / 2, base = H - 32, L = look();
  const { g, dpr } = Stitch.fit($('months'), W, H);
  const still = document.createElement('canvas'); still.width = $('months').width; still.height = $('months').height;
  const q = still.getContext('2d'), all = months.flatMap((m, i) => m.items.map((w, j) => [x0 + i * s, base - (j + 1) * s, color(w.thread)])); q.setTransform(dpr, 0, 0, dpr, 0, 0);
  Stitch.cloth(q, W, H, s, x0, base, L);
  q.strokeStyle = L.seam; q.lineWidth = 2; q.setLineDash([s * .68, s * .32]); q.lineDashOffset = -s * .16; q.beginPath(); q.moveTo(x0, base); q.lineTo(x0 + s * 12, base); q.stroke();
  q.font = '600 13px "Wix Madefor Display", sans-serif'; q.textAlign = 'center'; q.fillStyle = getComputedStyle(phone).color;
  months.forEach((m, i) => q.fillText(NAME[m.m].slice(0, 3), x0 + (i + .5) * s, H - 11));
  // Стібки лягають місяць за місяцем, голка веде нитку від одного до наступного.
  const canvas = $('months'), t0 = performance.now(), lag = Math.min(46, 1100 / all.length), end = all.length * lag + 320, run = charting = {};
  const frame = () => {
    if (charting !== run || !canvas.isConnected) return; const t = fresh && !calm.matches ? performance.now() - t0 - 80 : 1e6, at = t / lag;
    g.clearRect(0, 0, W, H); g.drawImage(still, 0, 0, W, H);
    all.forEach(([x, y, paint], i) => { const k = (at - i) * lag / 300; if (k > 0) Stitch.cross(g, x, y, s, paint, dpr, k >= 1 ? 1 : 1 + .9 * (1 - k) ** 2 * Math.cos(k * 5)); });
    if (at < all.length && at >= 0) { const i = Math.floor(at), a = all[Math.max(0, i - 1)], b = all[i], k = ease(at - i), x = a[0] + (b[0] - a[0]) * k + s / 2, y = a[1] + (b[1] - a[1]) * k + s / 2; needle(g, x, y - Math.sin((at - i) * Math.PI) * 9, -.95, 58, b[2]); }
    if (fresh && n) $('mean').textContent = t > 900 ? mean : Math.round(mean * ease(Math.max(0, t) / 900));
    if (t < Math.max(end, 920)) requestAnimationFrame(frame);
  };
  frame();
};
const render = () => { renderHome(); renderPath(); };
const go = tab => {
  $('home').hidden = tab !== 'home'; $('path').hidden = tab !== 'path';
  for (const t of ['home', 'path']) tab === t ? $('tab-' + t).setAttribute('aria-current', 'page') : $('tab-' + t).removeAttribute('aria-current');
  if (tab === 'path') { renderPath(true); $('path').scrollTop = 0; }
};

/* ---------- Аркуші й підказки ---------- */
let back = null, toastTimer, shutTimer;
const quiet = v => { $('app').inert = v; $('chat').inert = v; };
const sheet = (label, html) => {
  const el = $('sheet'), fresh = el.hidden || el.classList.contains('away');
  clearTimeout(shutTimer); hush();
  if (fresh) back = document.activeElement;
  el.innerHTML = `<div class="grab"><span>${label}</span><button data-close>Закрити</button></div><div class="body">${html}</div>`;
  el.className = 'sheet'; el.style.transform = ''; el.hidden = false; $('scrim').hidden = false; quiet(true);
  if (!fresh) { el.style.animation = 'none'; requestAnimationFrame(() => el.style.animation = ''); }
  el.tabIndex = -1; el.focus({ preventScroll: true });
  return el;
};
const shut = then => {
  const el = $('sheet'); if (el.hidden) return then?.();
  el.style.transform = ''; el.classList.add('away'); $('scrim').hidden = true; quiet(false);
  shutTimer = setTimeout(() => { el.hidden = true; el.innerHTML = ''; el.classList.remove('away'); then?.(); }, calm.matches ? 0 : 230);
  back?.focus?.({ preventScroll: true });
};
const hush = () => $('toast').classList.remove('on');
const toast = (text, act, fn) => {
  const el = $('toast'); el.innerHTML = `<span>${esc(text)}</span>${act ? `<button>${esc(act)}</button>` : ''}`; el.classList.add('on');
  if (act) el.lastChild.onclick = () => { el.classList.remove('on'); fn(); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), act ? 5000 : 2600);
};
// Аркуш закривається, якщо потягнути його вниз.
$('sheet').addEventListener('pointerdown', e => {
  if (!e.target.closest('.grab') || e.target.closest('button')) return;
  const el = $('sheet'), y0 = e.clientY, t0 = e.timeStamp; let dy = 0;
  el.setPointerCapture(e.pointerId);
  const move = m => { dy = Math.max(0, m.clientY - y0); el.style.transform = `translateY(${dy}px)`; };
  const up = u => {
    el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    if (dy > 120 || dy / Math.max(1, u.timeStamp - t0) > .6 && dy > 24) return shut();
    el.style.transition = 'transform .3s var(--ease)'; el.style.transform = ''; setTimeout(() => el.style.transition = '', 300);
  };
  el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
});

/* ---------- Нове бажання ---------- */
const pickers = now => THREADS.map(t => `<button type="button" data-pick="${t.id}" aria-pressed="${t.id === now}">${cell({ thread: t.id, done: 1 })}${esc(t.name)}</button>`).join('');

const writeWish = (editing, ask) => {
  if (!editing && !free()) return toast('Усі сто місць зайняті');
  let picked = editing?.thread || (ask != null ? ASKS[ask][1] : 'travel'), byHand = !!editing, q = ask ?? Math.floor(Math.random() * ASKS.length);
  const el = sheet(editing ? `Бажання № ${editing.n}` : `Бажання № ${freeNumber()}`, `
    <form id="wish-form">
      <label class="sr" for="wish-text">Бажання</label>
      <div class="write"><textarea class="big" id="wish-text" rows="2" maxlength="120" placeholder="Хочу…">${esc(editing ? editing.text : state.draft.text || '')}</textarea>
        <button type="button" class="preview" id="wish-pic" aria-expanded="false" aria-controls="pics"></button></div>
      <div class="pics" id="pics" role="group" aria-label="Картинка" hidden></div>
      ${editing ? '' : '<div class="ask"><p id="ask-text"></p><button type="button" class="icon" id="ask-next" aria-label="Інше питання"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6M20 5v6h-6"/></svg></button></div>'}
      <div class="threads" id="picks" role="group" aria-label="Нитка">${pickers(picked)}</div>
      <label class="sr" for="wish-why">Навіщо це тобі</label>
      <textarea class="field" id="wish-why" rows="1" maxlength="240" placeholder="Навіщо це тобі? Можна пропустити">${esc(editing ? editing.why : state.draft.why || '')}</textarea>
      <div class="foot"><button class="cta" id="wish-save">${editing ? 'Зберегти' : 'Записати'}</button></div>
    </form>`);
  paintCells(el);
  const text = $('wish-text'), why = $('wish-why');
  let chosen = SCENES[editing?.pic] ? editing.pic : null, shown = '';
  const pick1 = () => chosen || guessPic(text.value, picked);
  const preview = () => {
    const now = pick1(); if (now + picked === shown) return; const first = !shown, b = $('wish-pic'); shown = now + picked;
    b.innerHTML = pic({ pic: now, thread: picked, done: 1 }, 84); b.setAttribute('aria-label', `Картинка: ${PIC_NAME[now]}. Обрати іншу`); b.classList.toggle('swap', !first); paintPics(b);
    if (!first) { b.style.animation = 'none'; b.offsetWidth; b.style.animation = ''; }
    $('pics').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.scene === now));
  };
  $('wish-pic').onclick = () => {
    const box = $('pics'); box.hidden = !box.hidden; $('wish-pic').setAttribute('aria-expanded', !box.hidden); if (box.hidden) return;
    box.innerHTML = Object.keys(SCENES).map(id => `<button type="button" data-scene="${id}" aria-pressed="${id === pick1()}" aria-label="${PIC_NAME[id]}">${pic({ pic: id, thread: picked, done: 1 }, 64)}</button>`).join(''); paintPics(box);
  };
  $('pics').onclick = e => { const b = e.target.closest('[data-scene]'); if (b) { chosen = b.dataset.scene; buzz(8); preview(); } };
  const mark = () => el.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pick === picked));
  const check = () => {
    text.dataset.size = size(text.value); text.style.height = 'auto'; text.style.height = text.scrollHeight + 'px'; $('wish-save').disabled = !text.value.trim();
    if (!byHand && ask == null && text.value.trim().length > 3) { picked = guess(text.value); mark(); }
    preview();
    if (!editing) { state.draft = { text: text.value, why: why.value }; save(); }
  };
  const showAsk = () => { if ($('ask-text')) $('ask-text').textContent = ASKS[q][0]; };
  showAsk(); check(); text.focus({ preventScroll: true });
  text.oninput = why.oninput = check;
  text.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('wish-form').requestSubmit(); } };
  $('picks').onclick = e => { const b = e.target.closest('[data-pick]'); if (b) { picked = b.dataset.pick; byHand = true; mark(); preview(); buzz(8); } };
  if ($('ask-next')) $('ask-next').onclick = () => { q = (q + 1) % ASKS.length; showAsk(); };
  $('wish-form').onsubmit = e => {
    e.preventDefault(); const value = text.value.trim(); if (!value) return;
    if (editing) { Object.assign(editing, { text: value, why: why.value.trim(), thread: picked, pic: chosen }); save(); refresh(); return shut(() => toast('Збережено')); }
    const w = addWish(value, picked, why.value.trim(), chosen); state.draft = {}; chosen = null; $('pics').hidden = true; save(); buzz(12); Sound.pull();
    if (!free()) return shut(() => toast('Сотню записано. Тепер здійснювати!'));
    ask = null; byHand = false; q = (q + 1) % ASKS.length; text.value = why.value = '';
    el.querySelector('.grab span').textContent = `Бажання № ${freeNumber()}`; showAsk(); check(); text.focus();
    toast(`№ ${w.n} на полотні. Можна ще`, 'Скасувати', () => { state.wishes = state.wishes.filter(x => x !== w); save(); refresh(); });
  };
};
const addWish = (text, thread, why = '', pic = null) => { const w = { id: crypto.randomUUID?.() || `w-${Date.now()}-${Math.random().toString(36).slice(2)}`, n: freeNumber(), text, thread, pic, made: Date.now(), done: null, why, note: '' }; state.wishes.push(w); save(); refresh(); return w; };
const refresh = () => { render(); drawHero(); };

/* ---------- Одне бажання ---------- */
const showWish = w => {
  const was = w.done, el = sheet(`№ ${w.n}, ${esc(thread(w.thread).name)}`, `
    <h2 data-size="${size(w.text)}"${was ? ' class="cut"' : ''} style="--thread:${Stitch.isPale(color(w.thread)) && !dark() ? '#c98fa4' : color(w.thread)}">${esc(w.text)}</h2>
    ${w.why ? `<p class="why">${esc(w.why)}</p>` : ''}
    <canvas class="hoop" id="hoop" aria-hidden="true"></canvas>
    ${was ? `<p class="hint">${date(was)}. Від «хочу» до «є» ${pl(Math.max(1, gap(w.made, was)), 'минув', 'минуло', 'минуло')} ${days(Math.max(1, gap(w.made, was)))}</p>
      <label class="sr" for="memory">Як це було</label><textarea class="field" id="memory" rows="2" maxlength="280" placeholder="Як це було? Кілька слів на згадку">${esc(w.note)}</textarea>
      <button class="cta" id="to-card">Зробити листівку</button><div class="pair"><button class="ghost" id="unpick">Розпороти</button></div>`
    : `<p class="hint" id="hint" role="status">Тримай палець на картинці, і голка її вишиє</p><button class="cta" id="came">Збулося</button>
      <ul class="menu keep"><li><button role="switch" aria-checked="${!!w.near}" id="keep">Тримати в найближчих<span class="switch"></span></button></li></ul>
      <div class="pair"><button class="ghost" id="edit">Змінити</button><button class="ghost" id="drop">Видалити</button></div>`}`);
  const kick = hoop(w);
  if (was) {
    $('memory').oninput = e => { w.note = e.target.value; save(); };
    $('memory').onchange = renderPath;
    $('to-card').onclick = () => postcard(w);
    $('unpick').onclick = () => { w.done = null; save(); refresh(); shut(() => toast('Розпорото, бажання знову попереду', 'Повернути', () => { w.done = was; save(); refresh(); })); };
  } else {
    $('came').onclick = () => { $('came').disabled = true; kick(); };
    $('keep').onclick = e => {
      const full = kept(); w.near = w.near ? 0 : Date.now(); delete w.demo;
      if (w.near && full.length > 2) { full[0].near = 0; toast(`Найближчих може бути три. Прибрано «${full[0].text}»`); }
      e.currentTarget.setAttribute('aria-checked', !!w.near); buzz(8); save(); renderHome();
    };
    $('edit').onclick = () => writeWish(w);
    $('drop').onclick = () => { const i = state.wishes.indexOf(w); state.wishes.splice(i, 1); save(); refresh(); shut(() => toast('Бажання видалено', 'Повернути', () => { if (find(w.n)) w.n = freeNumber(); state.wishes.splice(i, 0, w); save(); refresh(); })); };
  }
};

// Кнопка «Збулося» біля бажання: нитка проходить сама.
const comeTrue = w => {
  showWish(w);
  setTimeout(() => { const b = $('came'); if (b && !b.disabled && !$('sheet').classList.contains('away')) b.click(); }, calm.matches ? 0 : 480);
};
// Знайти бажання, яке збулося: пошук, нитки, увесь список.
const pick = () => {
  const list = open(); if (!list.length) return state.wishes.length ? toast('Усе записане вже збулося', 'Записати', () => writeWish()) : writeWish();
  let only = null; const first = kept(), sorted = [...first, ...list.filter(w => !first.includes(w))];
  const el = sheet(`${list.length} ${pl(list.length, 'бажання', 'бажання', 'бажань')} попереду`, `
    <form class="seek" id="seek-form"><label class="sr" for="seek">Що збулося?</label><input class="big" id="seek" type="search" enterkeyhint="search" maxlength="120" placeholder="Що збулося?" autocomplete="off">
      <div class="chips" role="group" aria-label="Нитка">${THREADS.filter(t => list.some(w => w.thread === t.id)).map(t => `<button type="button" data-only="${t.id}" aria-pressed="false">${cell({ thread: t.id, done: 1 })}${esc(t.name)}</button>`).join('')}</div></form>
    <ul class="list" id="found"></ul>`);
  el.classList.add('tall'); paintCells(el);
  const text = $('seek'), found = $('found'), hits = () => seek(sorted, text.value).filter(w => !only || w.thread === only);
  const show = () => {
    const items = hits(), q = text.value.trim();
    found.innerHTML = items.map(row).join('') || `<li class="free"><h3>Такого в списку немає</h3><p>${q && free() ? 'Буває, збувається й те, чого не записували.' : 'Спробуй інше слово.'}</p>${q && free() ? '<button type="button" class="cta" data-new>Записати й вишити</button>' : ''}</li>`;
    paintCells(found);
  };
  show();
  text.oninput = () => { show(); el.lastElementChild.scrollTop = 0; };
  $('seek-form').onsubmit = e => { e.preventDefault(); const items = hits(); if (items.length === 1) showWish(items[0]); else text.blur(); };
  el.querySelector('.chips').onclick = e => { const b = e.target.closest('[data-only]'); if (!b) return; only = only === b.dataset.only ? null : b.dataset.only; el.querySelectorAll('[data-only]').forEach(x => x.setAttribute('aria-pressed', x.dataset.only === only)); show(); el.lastElementChild.scrollTop = 0; };
  found.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.wish) return showWish(find(+b.dataset.wish));
    const value = text.value.trim(); showWish(addWish(value[0].toUpperCase() + value.slice(1), only || guess(value)));
  };
};

// Голка: вістря в точці (x, y), вушко з ниткою далі вздовж кута. dive ховає вістря під тканину.
const needle = (g, x, y, angle, long, paint, dive = 0) => {
  g.save(); g.translate(x, y); g.rotate(angle);
  g.save(); g.rotate(.42); g.fillStyle = 'rgba(50,0,18,.16)'; g.beginPath(); g.ellipse(long * .46, 0, long * .42 * (1 - dive * .3), long * .022, 0, 0, 7); g.fill(); g.restore();
  g.beginPath(); g.rect(0, -20, long * 1.4, 40); g.clip(); g.translate(-dive * long * .34, 0);
  const w = long * .036, steel = g.createLinearGradient(0, -w, 0, w); steel.addColorStop(0, '#8b96a3'); steel.addColorStop(.3, '#ffffff'); steel.addColorStop(.62, '#cfd6de'); steel.addColorStop(1, '#5f6a76');
  g.fillStyle = steel; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(long * .2, -w * .8, long * .5, -w, long * .84, -w * 1.15); g.bezierCurveTo(long * .97, -w * 1.5, long, -w * .8, long, 0); g.bezierCurveTo(long, w * .8, long * .97, w * 1.5, long * .84, w * 1.15); g.bezierCurveTo(long * .5, w, long * .2, w * .8, 0, 0); g.fill();
  g.fillStyle = '#3b0716'; g.beginPath(); g.ellipse(long * .9, 0, long * .06, w * .62, 0, 0, 7); g.fill();
  g.strokeStyle = paint; g.lineWidth = w * 1.25; g.lineCap = 'round'; g.beginPath(); g.moveTo(long * .9, w * .3); g.lineTo(long * .93, w * 2); g.stroke();
  g.restore();
};
// Нитка з вагою: точки падають, тягнуться одна за одною і провисають.
const rope = (n, seg) => {
  let pts = null;
  return {
    step(pins, dt) {
      const k = Math.min(1.6, dt / 16.7); pts ??= [...Array(n)].map((_, i) => { const [x, y] = pins[Math.min(i, pins.length - 1)] || pins[0]; return [x, y + i, x, y + i]; });
      for (const p of pts) { const vx = (p[0] - p[2]) * .93, vy = (p[1] - p[3]) * .93; p[2] = p[0]; p[3] = p[1]; p[0] += vx; p[1] += vy + .42 * k * k; }
      for (let r = 0; r < 12; r++) {
        for (const i in pins) if (pins[i]) [pts[i][0], pts[i][1]] = pins[i];
        for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, f = (d - seg) / d / 2; if (d < seg && !pins[i]) continue; a[0] += dx * f; a[1] += dy * f; b[0] -= dx * f; b[1] -= dy * f; }
      }
      for (const i in pins) if (pins[i]) [pts[i][0], pts[i][1]] = pins[i];
    },
    draw(g, paint, w) {
      if (!pts) return; const go = (dx, dy) => { g.beginPath(); g.moveTo(pts[0][0] + dx, pts[0][1] + dy); for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(pts[i][0] + dx, pts[i][1] + dy, (pts[i][0] + pts[i + 1][0]) / 2 + dx, (pts[i][1] + pts[i + 1][1]) / 2 + dy); g.lineTo(pts[n - 1][0] + dx, pts[n - 1][1] + dy); };
      g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; go(2, 5); g.strokeStyle = 'rgba(50,0,18,.16)'; g.stroke();
      go(0, 0); g.strokeStyle = Satin.mix(paint, '#2a0016', .22); g.lineWidth = w * 1.15; g.stroke(); g.strokeStyle = paint; g.lineWidth = w * .8; g.stroke();
      go(-w * .14, -w * .18); g.setLineDash([w * .9, w * .8]); g.strokeStyle = Satin.mix(paint, '#ffffff', .45); g.lineWidth = w * .3; g.stroke(); g.setLineDash([]);
    },
  };
};
// Дерев'яні п'яльця з латунним гвинтом.
const wood = (g, x, y, R, dpr) => {
  const r = R + 6.5, arc = (rad, a = 0, b = 7) => { g.beginPath(); g.arc(x, y, rad, a, b); };
  g.save(); g.lineCap = 'round';
  g.save(); g.shadowColor = 'rgba(60,4,25,.42)'; g.shadowBlur = 14 * dpr; g.shadowOffsetY = 6 * dpr; g.strokeStyle = '#b87a3f'; g.lineWidth = 13; arc(r); g.stroke(); g.restore();
  g.strokeStyle = 'rgba(70,4,28,.2)'; g.lineWidth = 6; arc(R - 1); g.stroke();
  const brass = g.createLinearGradient(0, y - r - 20, 0, y - r); brass.addColorStop(0, '#ffe9a8'); brass.addColorStop(.5, '#e0a93a'); brass.addColorStop(1, '#8f5f14');
  g.fillStyle = brass; g.beginPath(); g.roundRect(x - 22, y - r - 14, 42, 5.5, 2.5); g.fill();
  const tone = g.createLinearGradient(x - R, y - R, x + R, y + R); tone.addColorStop(0, '#f8dcae'); tone.addColorStop(.45, '#e2b073'); tone.addColorStop(1, '#bd8145');
  g.strokeStyle = tone; g.lineWidth = 13; arc(r); g.stroke();
  for (let i = 0; i < 46; i++) { const a = i * 2.4, q = r - 5.6 + (i * 7 % 23) / 23 * 11.2; g.strokeStyle = i % 3 ? 'rgba(120,68,24,.2)' : 'rgba(255,240,214,.4)'; g.lineWidth = .7; arc(q, a, a + .4 + i % 5 * .22); g.stroke(); }
  g.strokeStyle = 'rgba(96,48,14,.5)'; g.lineWidth = 1.1; arc(R + 4.8); g.stroke(); g.strokeStyle = 'rgba(255,244,222,.6)'; g.lineWidth = .9; arc(R + 5.8); g.stroke(); arc(r + 6); g.stroke();
  g.fillStyle = tone; for (const dx of [-13, 3]) { g.beginPath(); g.roundRect(x + dx, y - r - 18, 10, 20, 3); g.fill(); g.strokeStyle = 'rgba(96,48,14,.45)'; g.lineWidth = .8; g.stroke(); }
  g.fillStyle = brass; g.beginPath(); g.roundRect(x + 18, y - r - 19, 9, 15.5, 2.5); g.fill(); g.strokeStyle = 'rgba(96,56,8,.55)'; g.lineWidth = .8; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + 19, y - r - 16 + i * 3.3); g.lineTo(x + 26, y - r - 16 + i * 3.3); g.stroke(); }
  g.restore();
};

// П'яльця: поки тримаєш палець, голка вишиває картинку. Відпустиш, і робота почекає.
const SEW = 2300;
const hoop = w => {
  const canvas = $('hoop'), W = phone.clientWidth, R = Math.round(Math.min(120, W * .3, tall() * .143)), H = R * 2 + 64, { g, dpr } = Stitch.fit(canvas, W, H), L = look();
  const cx = W / 2, cy = H / 2 + 5, z = R / 100, id = picOf(w), hue = color(w.thread), px = Math.min(840, Math.ceil(Satin.size(Math.min(W * .37, 150)) * dpr));
  const layer = paint => { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const q = c.getContext('2d'); q.setTransform(dpr, 0, 0, dpr, 0, 0); paint(q); return c; };
  const base = layer(q => { q.fillStyle = L.cloth; q.fillRect(0, 0, W, H); Stitch.cloth(q, W, H, 11, cx, cy, L); });
  const shadow = (q, x, y, r, a = .34) => { const s = q.createRadialGradient(x, y, r * .8, x, y, r * 1.2); s.addColorStop(0, `rgba(60,4,25,${a})`); s.addColorStop(1, 'rgba(60,4,25,0)'); q.fillStyle = s; q.beginPath(); q.arc(x, y, r * 1.2, 0, 7); q.fill(); };
  let last = 0;
  if (w.done) { // готова нашивка живе, дотик її гойдає
    const art = Satin.art(id, px, hue).pack(); let kick = -1e4;
    canvas.onpointerdown = () => { kick = performance.now(); Sound.unlock(); Sound.tick(3); buzz(10); };
    const loop = t => {
      if (!canvas.isConnected) return art.free();
      const q = (t - kick) / 900, b = q > 0 && q < 1 ? Math.sin(q * 15) * (1 - q) ** 2 : 0;
      g.drawImage(base, 0, 0, W, H); shadow(g, cx, cy + 9, R * 1.05);
      g.save(); g.translate(cx, cy); g.rotate(b * .13); g.scale(1 + b * .05, 1 + b * .05); Satin.draw(g, art, 0, 0, R * 1.05, calm.matches ? 0 : t / 1000, calm.matches ? 0 : 1); g.restore();
      if (!calm.matches) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop); return () => {};
  }
  const plan = layer(q => { q.drawImage(base, 0, 0, W, H); Satin.sketch(q, id, cx, cy, R, L.cloth, dark() ? 'rgba(255,214,226,.72)' : 'rgba(90,7,37,.72)', 1.3, .34); q.save(); q.beginPath(); q.arc(cx, cy, R, 0, 7); q.clip(); q.globalAlpha = .55; Stitch.cloth(q, W, H, 11, cx, cy, L); q.restore(); });
  const ring = layer(q => wood(q, cx, cy, R, dpr)), tail = rope(24, 7.5);
  let job = null, p = 0, pace = 0, held = false, auto = false, hem = -1, beat = 0, wave = 0, nx = cx + R * .1, ny = cy - R * .2, vx = 0, over = false;
  const start = () => { job ??= Satin.job(id, px, 2); };
  const finish = () => {
    if (over) return; over = true; const a = canvas.getBoundingClientRect(), b = phone.getBoundingClientRect();
    fulfil(w, { x: a.left - b.left + cx, y: a.top - b.top + cy, r: R, art: job.to(1).hem(hue).pack() });
  };
  const loop = t => {
    if (over) return; if (!canvas.isConnected || $('sheet').hidden) return job?.free();
    const dt = Math.min(50, t - (last || t)); last = t;
    pace += ((held || auto) - pace) * (1 - Math.exp(-dt / 90)); if (pace < .004) pace = 0;
    if (pace && p < 1 && job) {
      const was = p; p = Math.min(1, p + pace * dt / SEW); job.to(p); wave += pace * dt * .031;
      if (p * 22 > beat) { beat = Math.floor(p * 22) + 1; Sound.stitch(p); buzz(4); }
      if (was < 1 && p === 1) { hem = t; $('came').disabled = true; $('hint').textContent = 'Обшиваю край'; canvas.style.cursor = ''; }
    }
    let hx = cx + R * .16 + Math.sin(t / 900) * 3, hy = cy - R * .12 + Math.cos(t / 700) * 4, paint = hue, dive = pace * (.5 - .5 * Math.cos(wave));
    const q = hem < 0 ? -1 : Math.min(1, (t - hem) / 620);
    if (job) { const s = job.head; paint = job.color; hx = cx + ((s[0] + s[2]) / 2 - 100) * z; hy = cy + ((s[1] + s[3]) / 2 - 100) * z; if (!pace) hy -= 3 + Math.sin(t / 500) * 3; }
    if (q >= 0) { const a = q * Math.PI * 2 - 1.571; job.hem(hue, q); hx = cx + Math.cos(a) * R; hy = cy + Math.sin(a) * R; paint = hue; dive = .5 - .5 * Math.cos(q * 50); }
    const f = 1 - Math.exp(-dt / (q >= 0 ? 16 : 70)), ox = nx; nx += (hx - nx) * f; ny += (hy - ny) * f; vx += (nx - ox - vx) * .12;
    g.drawImage(plan, 0, 0, W, H);
    if (job) {
      g.save(); g.beginPath(); g.arc(cx, cy, R + (q >= 0 ? 6 : 0), 0, 7); g.clip(); Satin.draw(g, job, cx, cy, R); g.restore();
    }
    if (dive > .05) { const s = g.createRadialGradient(nx, ny, 0, nx, ny, 20); s.addColorStop(0, `rgba(50,0,18,${.3 * dive})`); s.addColorStop(1, 'rgba(50,0,18,0)'); g.fillStyle = s; g.beginPath(); g.arc(nx, ny, 20, 0, 7); g.fill(); }
    const k = q < 0 ? 0 : ease(q); g.save(); g.globalAlpha = 1 - k ** 2; g.translate(cx, cy); g.scale(1 + k * .32, 1 + k * .32); g.translate(-cx, -cy); g.drawImage(ring, 0, 0, W, H); g.restore();
    const long = Math.max(74, R * .8), angle = -.92 + Math.max(-.35, Math.min(.35, vx * .05)) + Math.sin(wave) * .05 * pace, far = long * (.9 - dive * .34), ex = nx + Math.cos(angle) * far, ey = ny + Math.sin(angle) * far;
    tail.step({ 0: [nx - 3, ny + 2], 15: [ex, ey] }, dt); tail.draw(g, paint, 3.4); needle(g, nx, ny, angle, long, paint, dive);
    if (q === 1) return finish();
    requestAnimationFrame(loop);
  };
  canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => { if (hem >= 0) return; canvas.setPointerCapture(e.pointerId); held = true; start(); Sound.unlock(); if (calm.matches) finish(); };
  canvas.onpointerup = canvas.onpointercancel = () => { if (!held) return; held = false; if (!auto && hem < 0) $('hint').textContent = p > .6 ? 'Ще трохи, тримай далі' : 'Робота почекає. Тримай далі'; };
  requestAnimationFrame(loop);
  return () => { if (hem >= 0 || over) return; start(); auto = true; if (calm.matches) finish(); };
};

/* ---------- Свято ---------- */
const MARKS = { 1: 'Перший стібок!', 10: 'Перший десяток!', 25: 'Чверть полотна!', 50: 'Половина полотна!', 75: 'Три чверті!', 100: 'Сто зі ста!' };
const GOALS = [[10, 'першого десятка'], [25, 'чверті полотна'], [50, 'половини полотна'], [75, 'трьох чвертей'], [100, 'сотні']];
const goal = () => GOALS.find(([n]) => n > done().length);
const fulfil = (w, start) => {
  w.done = Date.now(); save(); hush();
  const n = done().length, mark = MARKS[n], [flood, on] = PARTY[w.thread] || PARTY.love, el = $('party'), slot = layout().indexOf(w), soon = calm.matches ? 0 : 480;
  quiet(true);
  el.style.setProperty('--flood', flood); el.style.setProperty('--on-flood', on); el.style.setProperty('--x', start.x + 'px'); el.style.setProperty('--y', start.y + 'px'); el.style.setProperty('--r', start.r * 1.02 + 'px'); el.className = 'party'; el.hidden = false;
  el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="words"><h2 id="party-title" tabindex="-1">${mark || 'Збулося!'}</h2>
    <p class="what" data-size="${size(w.text)}"><span>${esc(w.text)}</span></p><p class="nth">${n}-й стібок на полотні</p>
    <textarea class="field" id="party-note" rows="2" maxlength="280" aria-label="Як це було" placeholder="Як це було? Кілька слів на згадку"></textarea>
    <button class="cta" id="party-ok">Показати на полотні</button><div class="pair"><button class="ghost" id="party-card">Зробити листівку</button><button class="ghost" id="party-undo">Ще не збулося</button></div></div>`;
  // Аркуш і полотно міняються вже під кольором, щоб нашивка летіла без зупинки.
  const under = () => { if (!$('sheet').hidden) { $('sheet').hidden = true; $('sheet').innerHTML = ''; $('scrim').hidden = true; } go('home'); render(); drawHero(slot); $('home').scrollTop = 0; };
  const later = setTimeout(under, soon), show = fireworks(el, { flood, on, big: !!mark, ...start });
  Sound.fanfare(!!mark); buzz([30, 60, 30, 60, 30, 90, 160]);
  const close = (then, fly) => {
    if (el.classList.contains('off')) return;
    clearTimeout(later); under(); w.note = $('party-note').value.trim(); save(); render(); el.classList.add('off'); quiet(false);
    if (fly && !calm.matches) flight(show.snap(), slot, () => then()); else setTimeout(then, calm.matches ? 0 : 240);
    setTimeout(() => { show.stop(); if (!el.classList.contains('off')) return; el.hidden = true; el.innerHTML = ''; }, calm.matches ? 0 : 240);
  };
  $('party-ok').onclick = () => close(() => stitchIn(slot, 60), true);
  $('party-card').onclick = () => close(() => { drawHero(); postcard(w); });
  $('party-undo').onclick = () => close(() => { w.done = null; save(); refresh(); toast('Бажання знову попереду'); });
  el.close = () => $('party-ok').click();
};
// Нашивка летить зі свята на своє місце в орнаменті.
const flight = ({ c, x, y, d }, slot, then) => {
  const a = $('canvas').getBoundingClientRect(), b = phone.getBoundingClientRect(), [ox, oy] = Stitch.orbits[slot][0], s = hero.s;
  const tx = a.left - b.left + hero.x0 + (ox + .5) * s, ty = a.top - b.top + hero.y0 + (oy + .5) * s, at = (X, Y, k, r) => `translate(${X - d / 2}px, ${Y - d / 2}px) rotate(${r}deg) scale(${k})`;
  c.className = 'fly'; c.style.width = c.style.height = d + 'px'; phone.append(c);
  const run = c.animate([{ transform: at(x, y, 1, 0), easing: 'cubic-bezier(.3,0,.6,1)' }, { transform: at(x + (tx - x) * .12, y - 26, 1.05, -7), offset: .26, easing: 'cubic-bezier(.5,0,.25,1)' }, { transform: at(tx, ty, s * 2 / d, 14) }], { duration: 760, fill: 'forwards' });
  run.onfinish = () => { c.remove(); then(); };
};
const fireworks = (el, { flood, on, big, art, x: sx, y: sy, r: sr }) => {
  const canvas = el.querySelector('canvas'), W = phone.clientWidth, H = tall(), { g, dpr } = Stitch.fit(canvas, W, H, 2), room = H - el.querySelector('.words').offsetHeight;
  const R = Math.min(W * .37, 150, (room - 56) / 2), cx = W / 2, cy = Math.max(R + 30, room / 2 + 6), h = W / 25, hit = Sound.HIT * 1000 + 30, hits = big ? [hit, 1590, 1950, 2370] : [hit], pulses = [430, ...hits];
  const shades = THREADS.map(t => t.day).filter(c => c !== flood && !(flood === '#d3122e' && c === '#e0142f')).concat('#ffbfd2'), kinds = ['heart', 'button', 'star', 'cross', 'leaf', 'thread', 'button', 'cross'], bits = [];
  const one = (i, o) => { const kind = kinds[i % kinds.length], c = shades[(i * 5 + (i >> 3)) % shades.length], z = 15 + Math.random() * 13; bits.push({ c, z, im: kind === 'thread' ? null : kind === 'cross' ? 1 : Satin.scrap(kind, c, Math.round(28 * dpr)), r: Math.random() * 6, w: (Math.random() - .5) * .2, f: Math.random() * 6, ...o }); };
  const burst = (x, y, dir, k, at) => { for (let i = 0; i < k; i++) { const a = dir + (Math.random() - .5) * 1.1, v = (.5 + Math.random() * .95) * Math.sqrt(H) * 1.34; one(i, { at: at + Math.random() * 90, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); } };
  const rain = (k, at, over) => { for (let i = 0; i < k; i++) one(i, { at: at + Math.random() * over, x: Math.random() * W, y: -24, vx: (Math.random() - .5) * 2, vy: 1 + Math.random() * 2 }); };
  const k = big ? 80 : 60; rain(big ? 100 : 50, hit + 200, big ? 3600 : 2200);
  burst(-10, H * .72, -1.05, k, hit); burst(W + 10, H * .72, -2.09, k, hit);
  if (big) { burst(-10, H * .8, -1.15, k, 2370); burst(W + 10, H * .8, -1.99, k, 2370); }
  const shade = document.createElement('canvas'); shade.width = shade.height = 160;
  { const q = shade.getContext('2d'), s = q.createRadialGradient(80, 80, 53, 80, 80, 80); s.addColorStop(0, 'rgba(40,0,14,.4)'); s.addColorStop(1, 'rgba(40,0,14,0)'); q.fillStyle = s; q.fillRect(0, 0, 160, 160); }
  let live = true, last = 0, clock = 0; const t0 = performance.now(), cells = [...Stitch.cells.keys()].map(key => { const i = key.indexOf(','), x = +key.slice(0, i), y = +key.slice(i + 1); return [x, y, Math.hypot(x, y)]; });
  // Де нашивка зараз: летить на пружині з п'ялець у центр, підстрибує на акордах, далі гойдається.
  const pose = t => {
    const q = t / 760, s = 1 - Math.exp(-6.2 * q) * Math.cos(8.5 * q), on = Math.max(0, Math.min(1, (t - hit) / 600)); let z = 1;
    for (const at of hits) { const b = (t - at) / 560; if (b > 0 && b < 1) z += .17 * Math.sin(b * Math.PI * 1.5) * (1 - b); }
    return { x: sx + (cx - sx) * s, y: sy + (cy - sy) * s + Math.sin(t / 800) * 4 * on, r: (sr + (R - sr) * s) * z, a: Math.sin(q * 7) * .2 * Math.exp(-2.4 * q) + Math.sin(t / 1100) * .035 * on, on };
  };
  const paint = t => {
    const P = calm.matches ? { x: cx, y: cy, r: R, a: 0, on: 0 } : pose(t);
    g.clearRect(0, 0, W, H); g.fillStyle = on;
    for (const [x, y, far] of cells) {
      let glow = 0; if (!calm.matches && t < 4200) for (const at of pulses) { const q = t - at; if (q > 0 && q < 1500) { const o = (far - q * .024) / 1.7; glow += Math.exp(-o * o) * (1 - q / 1500); } }
      g.globalAlpha = .07 + Math.min(1, glow) * .3; g.fillRect(cx + (x - .5) * h + 1, cy + (y - .5) * h + 1, h - 2, h - 2);
    }
    // На кожен акорд від нашивки розлітаються довгі стібки.
    g.lineCap = 'round'; if (!calm.matches) for (const at of hits) { const q = (t - at) / 720; if (q <= 0 || q >= 1) continue; const e = ease(q), len = (1 - q) * R * .34; g.globalAlpha = Math.min(1, (1 - q) * 1.8); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283 + .12, r = R * 1.06 + e * R * (i % 2 ? .85 : .6); g.strokeStyle = shades[i % shades.length]; g.lineWidth = i % 2 ? 6 : 4.5; g.beginPath(); g.moveTo(P.x + Math.cos(a) * r, P.y + Math.sin(a) * r); g.lineTo(P.x + Math.cos(a) * (r + len), P.y + Math.sin(a) * (r + len)); g.stroke(); } }
    g.globalAlpha = 1;
    g.drawImage(shade, P.x - P.r * 1.24, P.y - P.r * 1.14, P.r * 2.48, P.r * 2.48);
    g.save(); g.translate(P.x, P.y); g.rotate(P.a); Satin.draw(g, art, 0, 0, P.r, (t - hit) / 1000, P.on); g.restore();
    if (calm.matches) return;
    const dt = Math.min(2, (t - last) / 16.7); last = t;
    for (const b of bits) {
      if (t < b.at || b.y > H + 40) continue;
      b.vy += .52 * dt; b.vx *= .985 ** dt; if (b.vy > 3.4) b.vy = 3.4 + (b.vy - 3.4) * .9; b.x += b.vx * dt * .62; b.y += b.vy * dt * .62; b.r += b.w * dt; b.f += .11 * dt;
      g.save(); g.translate(b.x + Math.sin(b.f) * 5, b.y); g.rotate(b.r);
      if (!b.im) { for (const [c, w] of [[Satin.mix(b.c, '#2a0016', .22), 4], [b.c, 2.7]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 12; i++) { const X = i * 4 - 24, Y = Math.sin(i * .85 + b.f * 1.6) * 6; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.stroke(); } }
      else { g.scale(1, .35 + .65 * Math.abs(Math.cos(b.f))); b.im === 1 ? Stitch.cross(g, -b.z * .4, -b.z * .4, b.z * .8, b.c, dpr) : g.drawImage(b.im, -b.z / 2, -b.z / 2, b.z, b.z); }
      g.restore();
    }
  };
  const frame = () => { if (!live) return; clock = performance.now() - t0; paint(clock); requestAnimationFrame(frame); };
  calm.matches ? paint(1e5) : frame();
  el.style.setProperty('--cy', `${Math.round(cy)}px`); el.style.setProperty('--ring', `${Math.round(R)}px`);
  requestAnimationFrame(() => el.classList.add('on'));
  setTimeout(() => { if (!live) return; el.classList.add('said'); $('party-title')?.focus({ preventScroll: true }); }, calm.matches ? 0 : hit);
  return {
    stop: () => { live = false; art.free(); },
    snap: () => { const p = pose(clock), d = Satin.size(p.r), c = document.createElement('canvas'); c.width = c.height = Math.round(d * dpr); const q = c.getContext('2d'); q.translate(c.width / 2, c.height / 2); q.scale(dpr, dpr); q.rotate(p.a); Satin.draw(q, art, 0, 0, p.r, (clock - hit) / 1000, p.on); return { c, x: p.x, y: p.y, d }; },
  };
};

/* ---------- Листівка ---------- */
const drawCard = (canvas, w, named, width = 1080) => {
  const k = width / 1080, H = 1350; canvas.width = width; canvas.height = H * k;
  const g = canvas.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
  const s = 27, cx = 540, cy = 805, x0 = cx - s / 2 - 17 * s, y0 = cy - s / 2 - 26 * s, n = done().length, tx = x0 + (String(n).length * 4 - 1) * s + 34;
  g.fillStyle = DAYLOOK.cloth; g.fillRect(0, 0, 1080, H);
  Stitch.cloth(g, 1080, H, s, x0, y0, DAYLOOK);
  if (w) {
    const r = 400, y = 838, sh = g.createRadialGradient(cx, y + 34, r * .86, cx, y + 34, r * 1.18); sh.addColorStop(0, 'rgba(90,5,35,.42)'); sh.addColorStop(1, 'rgba(90,5,35,0)');
    g.fillStyle = sh; g.beginPath(); g.arc(cx, y + 34, r * 1.18, 0, 7); g.fill(); const d = Satin.size(r); g.drawImage(Satin.patch(picOf(w), 840, thread(w.thread).day), cx - d / 2, y - d / 2, d, d);
  } else Stitch.ornament(g, { cx, cy, s, slots: slots(true).filter(x => x.done), look: DAYLOOK, dpr: k });
  Stitch.digits(n).forEach(([x, y]) => Stitch.cross(g, x0 + x * s, y0 + y * s, s, DAYLOOK.number, k));
  g.fillStyle = '#3b0716'; g.textBaseline = 'top';
  const font = z => g.font = `800 ${z}px "Wix Madefor Display", sans-serif`;
  if (w && named) {
    let size = 58, rows; const room = 1080 - tx - 70;
    do { font(size); rows = ['']; for (const word of w.text.split(' ')) { const trial = (rows.at(-1) + ' ' + word).trim(); g.measureText(trial).width > room && rows.at(-1) ? rows.push(word) : rows[rows.length - 1] = trial; } } while (rows.length > (size > 46 ? 2 : 3) && (size -= 4) > 28);
    rows.forEach((r, i) => g.fillText(r, tx, y0 + 2 + i * size * 1.12));
  } else { font(62); g.fillText('зі 100 бажань', tx, y0 + 2); g.fillText('вже є', tx, y0 + 68); }
};
const postcard = w => {
  let named = true;
  const el = sheet('Листівка', `<canvas class="card" id="card" role="img" aria-label="Листівка з вишитою картинкою"></canvas>
    <ul class="menu"><li><button role="switch" aria-checked="true" id="card-name">Підписати саме бажання<span class="switch"></span></button></li></ul>
    ${live ? `<button class="cta" id="card-chat">Надіслати мені в чат</button>${live.stories ? '<div class="pair"><button class="ghost" id="card-story">Додати в сторіз</button></div>' : ''}` : '<p class="hint">У боті звідси листівка піде в чат або сторіз Telegram.</p>'}`);
  const c = $('card'), wide = Math.min(phone.clientWidth - 40, tall() * .5 * .8), paint = () => drawCard(c, w, named, 1080);
  c.style.width = wide + 'px'; paint(); document.fonts?.ready.then(() => c.isConnected && paint());
  $('card-name').onclick = e => { named = !named; e.currentTarget.setAttribute('aria-checked', named); paint(); };
  const send = async (b, to) => {
    const say = b.textContent; b.disabled = true; b.textContent = 'Надсилаю…';
    try { await live.card(c, to); buzz(12); if (to !== 'story') shut(() => toast('Листівка вже в чаті з ботом')); }
    catch (err) { toast(err.status === 409 ? 'Спершу напиши боту /start' : 'Не вдалося надіслати. Перевір інтернет'); }
    b.disabled = false; b.textContent = say;
  };
  if ($('card-chat')) $('card-chat').onclick = e => send(e.currentTarget);
  if ($('card-story')) $('card-story').onclick = e => send(e.currentTarget, 'story');
  return el;
};

/* ---------- Чат ---------- */
let log = null;
const chatStart = () => [
  { t: 'Привіт! Тут живуть твої 100 бажань. Напиши будь-яке одним повідомленням, і воно з’явиться на полотні.' },
  ...(find(64)?.demo ? [{ me: 1, t: find(64).text }, { t: 'Записано під № 64, нитка «Мандри».' }] : []),
  { card: 1, t: done().length ? `Твоє полотно цього тижня: ${done().length} ${pl(done().length, 'стібок', 'стібки', 'стібків')}, ${open().length} ${pl(open().length, 'бажання', 'бажання', 'бажань')} попереду. Може, якесь уже збулося?` : 'Полотно ще чисте. Перше бажання ляже в самий центр.', keys: [...handy().map(w => [`${w.text}: збулося`, `yes:${w.n}`]), ['Відкрити полотно', 'app']], tall: 1 },
];
const renderChat = () => {
  log ??= chatStart();
  const el = $('chat');
  el.innerHTML = `<header><canvas class="cell" data-cell="love" data-done="1" aria-hidden="true"></canvas><div><b>100 бажань</b><small>бот</small></div></header>
    <div class="log" id="log" aria-live="polite">${log.map((m, i) => `<div class="msg${m.me ? ' me' : ''}"${i < log.length - 1 ? ' style="animation:none"' : ''}><div>${m.card ? '<canvas data-card aria-hidden="true"></canvas>' : ''}${esc(m.t)}</div>${m.keys ? `<div class="keys${m.tall ? ' tall' : ''}">${m.keys.map(([name, act]) => `<button data-act="${act}" data-i="${i}">${esc(name)}</button>`).join('')}</div>` : ''}</div>`).join('')}</div>
    <form id="chat-form"><button type="button" class="open" data-act="app">Полотно</button><input id="chat-text" aria-label="Повідомлення" placeholder="Напиши бажання" maxlength="120" autocomplete="off"><button class="send" aria-label="Надіслати"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-5 17-4-7z"/></svg></button></form>`;
  paintCells(el);
  el.querySelectorAll('[data-card]').forEach(c => { drawCard(c, null, false, 640); c.style.width = 'calc(100% + 24px)'; });
  $('log').scrollTop = 1e6;
  $('chat-form').onsubmit = e => {
    e.preventDefault(); const text = $('chat-text').value.trim(); if (!text) return;
    log.push({ me: 1, t: text });
    if (free()) { const w = addWish(text, guess(text)); setTimeout(() => { log.push({ t: `Записано під № ${w.n}, нитка «${thread(w.thread).name}». Не та? Обери іншу:`, keys: THREADS.filter(t => t.id !== w.thread).map(t => [t.name, `${w.n}:${t.id}`]).concat([['Усе правильно', `${w.n}:${w.thread}`]]) }); if (!el.hidden) renderChat(); }, 650); }
    else log.push({ t: 'Усі сто місць зайняті. Час щось здійснити!' });
    renderChat(); $('chat-text').focus();
  };
};
const showChat = () => { shut(); $('toast').classList.remove('on'); $('chat').hidden = false; $('app').inert = true; renderChat(); };
const hideChat = () => { $('chat').hidden = true; $('app').inert = false; };
$('chat').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'app') return hideChat();
  if (b.dataset.act.startsWith('yes:')) { const w = find(+b.dataset.act.slice(4)); hideChat(); log = null; if (w && !w.done) comeTrue(w); return; }
  const [n, id] = b.dataset.act.split(':'), w = find(+n), m = log[b.dataset.i]; if (!w) return;
  w.thread = id; delete w.demo; save(); refresh(); m.t = `№ ${w.n} на полотні, нитка «${thread(id).name}». Вільних місць: ${free()}.`; m.keys = [['Відкрити полотно', 'app']]; renderChat();
});

/* ---------- Меню перегляду ---------- */
const nextUp = () => open().find(w => w.n === 25) || open()[0];
const tryStitch = () => { hideChat(); pick(); };
const tryBig = () => {
  hideChat(); const g = goal(); if (!g) return toast('Уся сотня вже вишита');
  if (state.wishes.length < g[0]) return toast(`Для цього треба ${g[0]} записаних бажань`);
  const list = open().filter(w => w !== nextUp()); while (done().length < g[0] - 1) list.shift().done = Date.now() - 1000 * (g[0] - done().length);
  save(); refresh(); showWish(nextUp());
};
const showFull = () => {
  hideChat(); const el = sheet('Сто зі ста', '<h2>Таким стане полотно, коли збудеться все</h2><canvas class="wide" id="full" role="img" aria-label="Повний орнамент зі ста бажань"></canvas><p class="hint">Кольори залежать від того, що саме здійснилося, тож двох однакових не буває.</p>');
  const W = phone.clientWidth, { g, dpr } = Stitch.fit($('full'), W, W), L = look(), s = Math.floor(W * dpr / 39) / dpr, base = [...done(), ...open()];
  const later = [...Array(TOTAL)].map((_, i) => base[i] || { thread: THREADS[(i * 7 + (i >> 2)) % 6].id });
  g.fillStyle = L.cloth; g.fillRect(0, 0, W, W); Stitch.cloth(g, W, W, s, W / 2 - s / 2, W / 2 - s / 2, L);
  Stitch.ornament(g, { cx: W / 2, cy: W / 2, s, look: L, dpr, slots: Stitch.settle(later).map(w => ({ done: true, color: color(w.thread) })) });
  return el;
};
const showPay = () => {
  sheet('Чернетка підписки', `<h2>Рік полотна за 1 $</h2><ul class="deal"><li>Перший місяць без оплати</li><li>Один платіж на рік, без автосписання</li><li>Не продовжиш, то полотно й усі бажання лишаються твоїми, просто без нових записів</li></ul><button class="cta" data-close>Зрозуміло</button><p class="hint">Умови для обговорення, оплата ще не підключена.</p>`);
};
const showMenu = () => {
  const el = sheet('Перегляд прототипу', `<ul class="menu">
    <li><button role="switch" aria-checked="${Sound.on}" data-m="sound">Звук<span class="switch"></span></button></li>
    <li><button data-m="big">Дійти до ${goal()?.[1] || 'сотні'}</button></li>
    <li><button data-m="full">Побачити всі сто</button></li>
    <li><button data-m="chat">Чат із ботом</button></li>
    <li><button data-m="pay">Підписка</button></li>
    <li><button data-m="empty">Почати з чистого полотна</button></li>
    <li><button data-m="demo">Повернути приклад</button></li></ul>`);
  el.querySelector('.menu').onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const reset = (wishes, say) => { const old = state.wishes; state.wishes = wishes; state.draft = {}; log = null; filter = null; showDone = false; save(); refresh(); $('home').scrollTop = 0; shut(() => toast(say, 'Повернути', () => { state.wishes = old; log = null; save(); refresh(); })); };
    ({
      sound() { Sound.on = state.sound = !Sound.on; b.setAttribute('aria-checked', Sound.on); save(); if (Sound.on) Sound.tick(4); },
      big: tryBig, full: showFull, chat: showChat, pay: showPay,
      empty: () => reset([], 'Полотно чисте'), demo: () => reset(sample(), 'Приклад на місці'),
    })[b.dataset.m]();
  };
};

/* ---------- Налаштування справжнього застосунку ---------- */
const WEEK = [[1, 'Пн', 'понеділок'], [2, 'Вт', 'вівторок'], [3, 'Ср', 'середа'], [4, 'Чт', 'четвер'], [5, 'Пт', 'п’ятниця'], [6, 'Сб', 'субота'], [0, 'Нд', 'неділя']];
const showSettings = () => {
  const s = live.settings, el = sheet('Налаштування', `<ul class="menu">
    <li><button role="switch" aria-checked="${s.remind}" data-m="remind">Надсилати полотно щотижня<span class="switch"></span></button></li></ul>
    <div class="when" id="when"${s.remind ? '' : ' hidden'}><div class="week" role="group" aria-label="День тижня">${WEEK.map(([d, short, name]) => `<button data-day="${d}" aria-label="${name}" aria-pressed="${s.day === d}">${short}</button>`).join('')}</div>
      <div class="week two" role="group" aria-label="Час">${[[10, 'Зранку, 10:00'], [19, 'Увечері, 19:00']].map(([h, name]) => `<button data-hour="${h}" aria-pressed="${s.hour === h}">${name}</button>`).join('')}</div></div>
    <ul class="menu"><li><button role="switch" aria-checked="${Sound.on}" data-m="sound">Звук<span class="switch"></span></button></li>
    <li><button data-m="full">Побачити всі сто</button></li>
    <li><button data-m="wipe">Стерти все</button></li></ul>`);
  const mark = () => { const s = live.settings; el.querySelector('[data-m=remind]')?.setAttribute('aria-checked', s.remind); if ($('when')) $('when').hidden = !s.remind; el.querySelectorAll('[data-day]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.day === s.day)); el.querySelectorAll('[data-hour]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.hour === s.hour)); };
  const set = async patch => { const p = live.set(patch); mark(); buzz(8); try { await p; } catch { toast('Не збереглося. Перевір інтернет'); } mark(); };
  el.lastElementChild.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const { m, day, hour } = b.dataset;
    if (day) set({ day: +day }); else if (hour) set({ hour: +hour }); else if (m === 'remind') set({ remind: !live.settings.remind });
    else if (m === 'sound') { Sound.on = state.sound = !Sound.on; b.setAttribute('aria-checked', Sound.on); save(); if (Sound.on) Sound.tick(4); }
    else if (m === 'full') showFull(); else if (m === 'wipe') showWipe();
  };
};
const showWipe = () => {
  const n = state.wishes.length;
  sheet('Стерти все', `<h2>Стерти полотно назавжди?</h2><p class="why">${n ? `Зникнуть ${n} ${pl(n, 'бажання', 'бажання', 'бажань')}, нотатки й нагадування.` : 'Зникнуть і налаштування нагадувань.'} Повернути їх не вийде.</p><button class="cta" id="wipe" style="margin-top:22px">Стерти назавжди</button><div class="pair"><button class="ghost" data-close>Залишити</button></div>`);
  $('wipe').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await live.forget(); filter = null; showDone = false; go('home'); refresh(); shut(() => toast('Полотно чисте')); } catch { b.disabled = false; toast('Не вдалося. Перевір інтернет'); } };
};

/* ---------- Події ---------- */
const at = e => { const r = $('canvas').getBoundingClientRect(); return Stitch.hit((e.clientX - r.left - hero.cx) / hero.s, (e.clientY - r.top - hero.cy) / hero.s); };
let mouse = false, from = null;
$('canvas').addEventListener('pointerdown', e => { mouse = e.pointerType === 'mouse'; from = [e.clientX, e.clientY]; });
$('canvas').addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || from && Math.abs(e.clientX - from[0]) > 8) { const slot = at(e); if (slot !== null) point(slot); } });
for (const end of ['pointerup', 'pointercancel']) $('canvas').addEventListener(end, () => { from = null; });
$('canvas').addEventListener('click', e => { const slot = at(e); slot !== null && (mouse || slot === aim) ? openSlot(slot) : point(slot); });
$('canvas').parentElement.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') point(null); });
$('tip').onclick = () => openSlot(aim);
$('home').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.yes) return comeTrue(find(+b.dataset.yes));
  if ('all' in b.dataset) return pick();
  if (b.dataset.wish) return showWish(find(+b.dataset.wish));
  if (b.dataset.ask) return writeWish(null, +b.dataset.ask);
  if (b.dataset.thread) { filter = filter === b.dataset.thread ? null : b.dataset.thread; $('skeins').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.thread === filter)); buzz(6); return renderList(true); }
});
const seg = v => { showDone = v; $('seg-open').setAttribute('aria-pressed', !v); $('seg-done').setAttribute('aria-pressed', v); renderList(true); };
$('seg-open').onclick = () => seg(false); $('seg-done').onclick = () => seg(true);
$('find').onclick = () => { const q = $('query'); q.hidden = !q.hidden; $('find').setAttribute('aria-expanded', !q.hidden); if (q.hidden) { q.value = search = ''; renderList(); } else q.focus(); };
$('path').addEventListener('click', e => { const to = e.target.closest('[data-go]')?.dataset.go; if (to) to === 'add' ? writeWish() : pick(); });
$('query').oninput = e => { search = e.target.value; renderList(); };
$('tab-home').onclick = () => { if (!$('home').hidden) $('home').scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); go('home'); };
$('tab-path').onclick = () => go('path'); $('tab-add').onclick = () => writeWish(); $('tab-came').onclick = pick;
$('tg-close').onclick = showChat; $('tg-more').onclick = showMenu; $('gear').onclick = () => showSettings(); $('scrim').onclick = () => shut();
$('sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) shut(); });
$('try-stitch').onclick = tryStitch; $('try-big').onclick = tryBig; $('try-chat').onclick = showChat; $('try-full').onclick = showFull;
$('try-add').onclick = () => { hideChat(); writeWish(); }; $('try-path').onclick = () => { hideChat(); shut(() => go('path')); };
document.querySelector('.about').addEventListener('click', () => { if (!$('party').hidden) $('party').close?.(); }, true);
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('party').hidden) $('party').close(); else if (!$('sheet').hidden) shut(); });
for (const type of ['pointerdown', 'click']) addEventListener(type, () => Sound.unlock(), { once: true });

const wall = () => { const c = $('wall'); if (getComputedStyle(c).display === 'none') return; const { g } = Stitch.fit(c, innerWidth, innerHeight); Stitch.cloth(g, innerWidth, innerHeight, 22, 11, 11, look()); };
const all = () => { refresh(); wall(); if (!$('chat').hidden) renderChat(); };
let width = 0, height = 0;
const sized = new ResizeObserver(() => { wall(); const typing = document.activeElement?.matches('input, textarea') || document.documentElement.classList.contains('typing'); if (phone.clientWidth !== width || phone.clientHeight !== height && !typing) { width = phone.clientWidth; height = phone.clientHeight; refresh(); } });
const begin = () => {
  go('home'); all(); drawHero(undefined, true); width = phone.clientWidth; height = phone.clientHeight; sized.observe(phone);
  night.addEventListener('change', all);
  const themed = new MutationObserver(all); themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  document.fonts?.ready.then(() => renderPath());
};
// Кнопка «Збулося» з чату відкриває саме те бажання.
const called = () => {
  const id = new URLSearchParams(location.search).get('wish'); if (!id) return;
  history.replaceState(null, '', location.pathname + location.hash);
  const w = state.wishes.find(x => x.id === id); w ? showWish(w) : toast('Цього бажання вже немає на полотні');
};
const wake = async () => {
  const back = () => live.back(!$('party').hidden && !$('party').classList.contains('off') ? () => $('party').close() : !$('sheet').hidden && !$('sheet').classList.contains('away') ? () => shut() : !$('path').hidden ? () => go('home') : null);
  const seen = new MutationObserver(back); for (const id of ['party', 'sheet', 'path']) seen.observe($(id), { attributes: true, attributeFilter: ['hidden', 'class'] });
  live.hook({
    changed: () => { if (!$('home').inert || state.wishes.length) refresh(); },
    trouble: why => toast({ net: 'Немає зв’язку. Зміни збережено тут, надішлю, коли з’явиться', old: 'Закрий і відкрий полотно ще раз, щоб зберегти зміни', full: 'Усі сто місць уже зайняті' }[why]),
    paint: () => { const c = document.createElement('canvas'); drawCard(c, null, false, 864); return c; },
  });
  live.ready();
  if (live.cached) { begin(); live.sync().catch(e => { if (e.status === 401) toast('Закрий і відкрий полотно ще раз'); }).then(called); return; }
  const cover = $('wait'), slow = setTimeout(() => cover.classList.add('on'), 500);
  for (;;) {
    try { await live.sync(); break; }
    catch (e) {
      cover.classList.add('on'); cover.innerHTML = `<h2>${e.status === 401 ? 'Відкрий полотно ще раз' : 'Полотно не розгорнулося'}</h2><p>${e.status === 401 ? 'Закрий це вікно й натисни «Полотно» в чаті з ботом.' : 'Схоже, немає інтернету.'}</p>${e.status === 401 ? '' : '<button class="cta">Спробувати ще раз</button>'}`;
      await new Promise(ok => { const b = cover.querySelector('button'); if (b) b.onclick = ok; }); cover.innerHTML = '<p>Розгортаю полотно…</p>';
    }
  }
  clearTimeout(slow); cover.hidden = true; $('app').inert = false; begin(); called();
};
if (live) { if (live.cached) $('wait').hidden = true; else $('app').inert = true; wake(); }
else { $('wait').hidden = true; begin(); window.Live?.ready.then(() => { if (!window.Live.link) return; $('to-bot').href = window.Live.link; $('to-bot').hidden = false; renderList(); }); }
}
