{
const $ = id => document.getElementById(id);
const phone = $('phone'), DAY = 864e5, TOTAL = 100;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const night = matchMedia('(prefers-color-scheme: dark)');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pl = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many; };
const days = n => `${n} ${pl(n, 'день', 'дні', 'днів')}`;
// Довге бажання набирається дрібніше, щоб не витісняти нитку й кнопки.
const size = t => t.length > 80 ? 's' : t.length > 44 ? 'm' : 'l';
const midnight = t => new Date(t).setHours(0, 0, 0, 0);
const gap = (a, b) => Math.round((midnight(b) - midnight(a)) / DAY);
const IN = ['січні', 'лютому', 'березні', 'квітні', 'травні', 'червні', 'липні', 'серпні', 'вересні', 'жовтні', 'листопаді', 'грудні'];
const NAME = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
const date = t => new Date(t).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', ...(new Date(t).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
const ease = p => 1 - (1 - p) ** 3;
const buzz = ms => { try { navigator.vibrate?.(ms); } catch {} };

/* ---------- Дані ---------- */
const KEY = 'sto-bazhan-1';
const sample = () => SAMPLE.map(([text, thread, made, done, note], i) => ({
  n: i + 1, text, thread, made: Date.now() - made * DAY, done: done === null ? null : Date.now() - done * DAY,
  why: done === null ? note : '', note: done === null ? '' : note, demo: 1, near: NEAR.indexOf(text) + 1,
}));
let state = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s?.wishes)) return s; } catch {} return { wishes: sample(), sound: true, draft: {} }; })();
state.draft ??= {};
if (!state.wishes.some(w => 'near' in w)) state.wishes.forEach(w => { if (w.demo) w.near = NEAR.indexOf(w.text) + 1; });
Sound.on = state.sound !== false;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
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
  ? { cloth: '#4d0920', hole: 'rgba(0,0,0,.42)', seam: '#ffd3e0', pencil: 'rgba(255,200,215,.36)', pencilAlpha: .6, number: '#ff9dbb' }
  : { cloth: '#ffbfd2', hole: 'rgba(120,10,50,.15)', seam: '#5a0725', pencil: 'rgba(122,12,51,.4)', pencilAlpha: .8, number: '#e0142f' };
const DAYLOOK = { cloth: '#ffbfd2', hole: 'rgba(120,10,50,.15)', seam: '#5a0725', pencil: 'rgba(122,12,51,.4)', pencilAlpha: .8, number: '#e0142f' };
const PARTY = {
  love: ['#d3122e', '#ffffff', '#ffffff'], travel: ['#2a3fd0', '#ffffff', '#ffbfd2'], home: ['#ffb000', '#3b0716', '#d3122e'],
  work: ['#ffffff', '#3b0716', '#e0142f'], skill: ['#7a0c33', '#ffe6ee', '#ffbfd2'], body: ['#0a7a54', '#ffffff', '#ffbfd2'],
};
const slots = (day = false) => layout().map(w => w && { color: day ? thread(w.thread).day : color(w.thread), done: !!w.done });

/* ---------- Дрібні малюнки ---------- */
const cell = w => `<canvas class="cell" data-cell="${w.thread}" data-done="${w.done ? 1 : 0}" aria-hidden="true"></canvas>`;
const paintCells = root => root.querySelectorAll('canvas[data-cell]').forEach(c => {
  const size = c.clientWidth || 40, { g, dpr } = Stitch.fit(c, size, size), L = look(), s = size * .7, o = (size - s) / 2;
  c.style.width = c.style.height = '';
  Stitch.cloth(g, size, size, s, o, o, L.hole);
  if (c.dataset.done === '1') Stitch.cross(g, o, o, s, color(c.dataset.cell), dpr);
  else {
    g.lineCap = 'round'; const a = size * .3, b = size * .7, k = color(c.dataset.cell);
    Stitch.line(g, a, a, b, b, k, size * .065); Stitch.line(g, b, a, a, b, k, size * .065);
  }
});
const skein = id => {
  const c = color(id), pale = Stitch.isPale(c), edge = pale ? '#cfa5b4' : Stitch.tint(c, -.22), lit = pale ? '#e6cbd5' : Stitch.tint(c, .3), band = dark() ? '#ffe6ee' : '#3b0716';
  const loops = (y, k) => [15, 10.5, 6].map(r => `M${17 - r} ${y}C${17 - r - 1} ${y - k * r * .95} ${17 - r * .55} ${y - k * r * 1.15} 17 ${y - k * r * 1.15}S${17 + r + 1} ${y - k * r * .95} ${17 + r} ${y}`).join('');
  return `<svg viewBox="0 0 34 66" aria-hidden="true"><path d="M24 47c5 5 6 10 2 12s-7 2-6 5" stroke="${c}" stroke-width="2.4"/>
    <path d="M2 17C1 3 8 1 17 1s16 2 15 16l-4 5v18l4 4c1 11-5 15-15 15S1 55 2 44l4-4V22z" fill="${c}" stroke="${edge}"/>
    <path d="${loops(17, 1)}${loops(43, -1)}" stroke="${edge}"/><path d="M11 24v14M15 24v14M19 24v14M23 24v14" stroke="${lit}" stroke-width="1.7"/>
    <path d="M5 17h24v6H5zM5 38h24v6H5z" fill="${band}" stroke="none"/></svg>`;
};

/* ---------- Полотно ---------- */
let filter = null, showDone = false, search = '', hero = null, aim = null;
const drawHero = pending => {
  const W = phone.clientWidth, canvas = $('canvas'), L = look();
  aim = null; $('tip').hidden = true;
  // Орнамент поступається висотою, щоб найближчі бажання було видно без прокрутки.
  const px = Math.min(3, devicePixelRatio || 1), room = phone.clientHeight - 122 - 176 - 95;
  const s = Math.floor(Math.min(W, Math.max(W * .78, room / 39.5 * 39)) * px / 39) / px;
  const top5 = Math.max(9, Math.ceil(90 / s) + 1), H = Math.round(s * (top5 + 39)), cx = W / 2, x0 = cx - s / 2, cy = s * (top5 + 18.5), y0 = cy - s / 2;
  const { g, dpr } = Stitch.fit(canvas, W, H), count = done().length;
  Stitch.cloth(g, W, H, s, x0, y0, L.hole);
  Stitch.ornament(g, { cx, cy, s, slots: slots(), look: L, dpr, skip: pending });
  const col = Math.ceil((14 - x0) / s), left = x0 + col * s, top = y0 - s * (17 + top5);
  const shown = pending === undefined ? count : count - 1;
  const digits = n => Stitch.digits(n).map(([x, y]) => [left + x * s, top + y * s]);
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
  el.innerHTML = w ? `${cell(w)}<span><b>${esc(w.text)}</b><small>${w.done ? `Збулося, ${date(w.done)}` : esc(thread(w.thread).name)}</small></span><i>Відкрити</i>` : '<span><b>Вільне місце</b><small>Сюди ляже наступне бажання</small></span><i>Записати</i>';
  el.classList.toggle('bare', !w);
  el.hidden = false; paintCells(el);
};
const openSlot = slot => { const w = layout()[slot]; drawHero(); w ? showWish(w) : writeWish(); };
// Новий стібок лягає на полотно, хрестик за хрестиком.
const stitchIn = slot => {
  if (calm.matches) return drawHero();
  drawHero(slot);
  const { g, W, H, s, x0, y0, dpr, still, digits, number } = hero, list = Stitch.orbits[slot], paint = slots()[slot].color, t0 = performance.now();
  const count = done().length;
  const pop = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 1.5 * (1 - t) ** 2 * Math.cos(t * 5);
  let heard = 0;
  const frame = now => {
    const t = now - t0;
    g.clearRect(0, 0, W, H); g.drawImage(still, 0, 0, W, H);
    list.forEach(([x, y], i) => { const p = pop((t - 350 - i * 95) / 380); if (p) Stitch.cross(g, x0 + x * s, y0 + y * s, s, paint, dpr, p); });
    while (heard < list.length && t > 350 + heard * 95) Sound.tick(heard++);
    if (t < 350) digits(count - 1).forEach(([x, y]) => Stitch.cross(g, x, y, s, number, dpr, 1.12));
    else digits(count).forEach(([x, y], i) => { const p = Math.min(1, (t - 350 - i * 24) / 200); if (p > 0) Stitch.cross(g, x, y, s, number, dpr, 1.12 * (.4 + .6 * ease(p))); });
    if (t < 1700) requestAnimationFrame(frame); else drawHero();
  };
  requestAnimationFrame(frame);
};

const row = w => `<li><button data-wish="${w.n}" style="--thread:${Stitch.isPale(color(w.thread)) && !dark() ? '#c98fa4' : color(w.thread)}">${cell(w)}<span><b${w.done ? ' class="cut"' : ''}>${esc(w.text)}</b><small>${w.done ? `${date(w.done)}, за ${days(Math.max(1, gap(w.made, w.done)))}` : `${esc(thread(w.thread).name)}, ${gap(w.made, Date.now()) ? days(gap(w.made, Date.now())) + ' у списку' : 'записано сьогодні'}`}</small></span><i>${w.n}</i></button></li>`;

const renderList = () => {
  const q = search.trim(), all = seek(showDone ? done().reverse() : open(), q);
  const items = all.filter(w => !filter || w.thread === filter);
  $('list').innerHTML = items.map(row).join('') || (state.wishes.length ? `<li class="none">${q ? 'Такого бажання на полотні немає.' : showDone ? 'На цій нитці ще нічого не вишито.' : 'На цій нитці поки порожньо.'}</li>` : '');
  paintCells($('list'));
  const left = free(), three = ASKS.slice(state.wishes.length % 4 * 3).concat(ASKS).slice(0, 3);
  $('rest').innerHTML = (left && !showDone ? `<div class="free"><h3>${state.wishes.length ? `Ще ${left} ${pl(left, 'вільне місце', 'вільні місця', 'вільних місць')}` : 'Почни з будь-якого'}</h3><p>${state.wishes.length ? 'Питання, з яких часто починається нове бажання:' : 'Велике чи дрібне, сто збереться не за один вечір. Можна відштовхнутися від питання:'}</p><ul>${three.map(a => `<li><button data-ask="${ASKS.indexOf(a)}">${esc(a[0])}</button></li>`).join('')}</ul></div>` : '')
    + (state.wishes.some(w => w.demo) ? '<p class="sample">Це прототип, бажання вигадані для прикладу.</p>' : '');
};
const renderNear = () => {
  const list = handy(), n = open().length;
  $('near').hidden = !list.length;
  $('near').innerHTML = `<div class="cap"><h3>${kept().length ? 'Найближчі' : 'Чекають найдовше'}</h3><button data-all>Усі ${n}</button></div><ul class="list">${list.map(w => `<li class="do"><button data-wish="${w.n}">${cell(w)}<b>${esc(w.text)}</b></button><button class="yes" data-yes="${w.n}" aria-label="Збулося: ${esc(w.text)}">Збулося</button></li>`).join('')}</ul>`;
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
  $('tabs').classList.toggle('blank', !o);
  renderNear(); renderList();
};

/* ---------- Шлях ---------- */
const renderPath = () => {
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
    + (n ? `<div class="block"><h3>Від «хочу» до «є»</h3><div class="span"><strong>${mean}</strong><p>${pl(mean, 'день', 'дні', 'днів')} у середньому минає, перш ніж бажання збувається</p></div>
      <ul class="runs"><li><b>${days(fast.d)}</b><span>Найшвидше: ${esc(fast.w.text)}</span></li>${slow !== fast ? `<li><b>${days(slow.d)}</b><span>Найдовше: ${esc(slow.w.text)}</span></li>` : ''}</ul></div>` : '')
    + (state.wishes.length ? `<div class="block areas"><h3>Де збувається найбільше</h3><ul>${areas.filter(a => a.all).map(a => `<li style="--thread:${color(a.t.id)}">${cell({ thread: a.t.id, done: a.got })}<b>${esc(a.t.name)}</b><em>${a.got} з ${a.all}</em><span class="track"><i style="width:${a.got / a.all * 100}%"></i></span></li>`).join('')}</ul></div>` : '')
    + (notes.length ? `<div class="block notes"><h3>Як це було</h3><ul>${notes.map(w => `<li>${cell(w)}<small>${date(w.done)}</small><b>${esc(w.text)}</b><p>${esc(w.note)}</p></li>`).join('')}</ul></div>` : '') + (n ? '' : `<div class="block"><div class="free" style="margin:0"><h3>${state.wishes.length ? 'Щось уже збулося?' : 'Спершу запиши перше бажання'}</h3><p>${state.wishes.length ? 'Знайди його і проведи нитку. Далі сюди додасться місяць, час очікування і твої нотатки.' : 'Через місяць буде цікаво повернутися сюди й порівняти.'}</p><button class="cta" data-go="${state.wishes.length ? 'came' : 'add'}">${state.wishes.length ? 'Збулося' : 'Записати'}</button></div></div>`) + '<div class="block"></div>';
  if ($('path').hidden) return;
  paintCells($('path'));
  const W = phone.clientWidth, most = Math.max(5, n), s = Math.min((W - 32) / 12, 220 / most), H = Math.round((most + .9) * s + 34), x0 = (W - s * 12) / 2, base = H - 32, L = look();
  const { g, dpr } = Stitch.fit($('months'), W, H);
  Stitch.cloth(g, W, H, s, x0, base, L.hole);
  g.strokeStyle = L.seam; g.lineWidth = 2; g.setLineDash([s * .68, s * .32]); g.lineDashOffset = -s * .16; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(x0, base); g.lineTo(x0 + s * 12, base); g.stroke(); g.setLineDash([]);
  g.font = '600 13px "Wix Madefor Display", sans-serif'; g.textAlign = 'center'; g.fillStyle = getComputedStyle(phone).color;
  months.forEach((m, i) => {
    m.items.forEach((w, j) => Stitch.cross(g, x0 + i * s, base - (j + 1) * s, s, color(w.thread), dpr));
    g.fillText(NAME[m.m].slice(0, 3), x0 + (i + .5) * s, H - 11);
  });
};
const render = () => { renderHome(); renderPath(); };
const go = tab => {
  $('home').hidden = tab !== 'home'; $('path').hidden = tab !== 'path';
  for (const t of ['home', 'path']) tab === t ? $('tab-' + t).setAttribute('aria-current', 'page') : $('tab-' + t).removeAttribute('aria-current');
  if (tab === 'path') { renderPath(); $('path').scrollTop = 0; }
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
const GUESS = [
  ['work', /₴|\$|€|грн|грош|зароб|робот|клієнт|продукт|бізнес|кредит|зарплат/], ['love', /мам|тат(а|ом|у)|бабус|дідус|друз|подруг|обійн|кохан|весіл|собак|родин|дітьми/],
  ['skill', /навчит|вивчит|заговор|зіграт|прочита|курс|опанув|вишит|намалюв/], ['body', /пробіг|марафон|спорт|спат|йог|танц|шпагат|здоров|зарядк/],
  ['travel', /поїхат|побачит|подорож|мор[яеі]|океан|гор[иа]х?( |$)|літак|країн|тиждень у|квиток|поле[тп]/], ['home', /./],
];
const guess = t => GUESS.find(([, re]) => re.test(t.toLowerCase()))[0];
const pickers = now => THREADS.map(t => `<button type="button" data-pick="${t.id}" aria-pressed="${t.id === now}">${cell({ thread: t.id, done: 1 })}${esc(t.name)}</button>`).join('');

const writeWish = (editing, ask) => {
  if (!editing && !free()) return toast('Усі сто місць зайняті');
  let picked = editing?.thread || (ask != null ? ASKS[ask][1] : 'travel'), byHand = !!editing, q = ask ?? Math.floor(Math.random() * ASKS.length);
  const el = sheet(editing ? `Бажання № ${editing.n}` : `Бажання № ${freeNumber()}`, `
    <form id="wish-form">
      <label class="sr" for="wish-text">Бажання</label>
      <textarea class="big" id="wish-text" rows="2" maxlength="120" placeholder="Хочу…">${esc(editing ? editing.text : state.draft.text || '')}</textarea>
      ${editing ? '' : '<div class="ask"><p id="ask-text"></p><button type="button" class="icon" id="ask-next" aria-label="Інше питання"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6M20 5v6h-6"/></svg></button></div>'}
      <div class="threads" id="picks" role="group" aria-label="Нитка">${pickers(picked)}</div>
      <label class="sr" for="wish-why">Навіщо це тобі</label>
      <textarea class="field" id="wish-why" rows="1" maxlength="240" placeholder="Навіщо це тобі? Можна пропустити">${esc(editing ? editing.why : state.draft.why || '')}</textarea>
      <button class="cta" id="wish-save">${editing ? 'Зберегти' : 'Записати'}</button>
    </form>`);
  paintCells(el);
  const text = $('wish-text'), why = $('wish-why');
  const mark = () => el.querySelectorAll('[data-pick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pick === picked));
  const check = () => {
    text.dataset.size = size(text.value); text.style.height = 'auto'; text.style.height = text.scrollHeight + 'px'; $('wish-save').disabled = !text.value.trim();
    if (!byHand && ask == null && text.value.trim().length > 3) { picked = guess(text.value); mark(); }
    if (!editing) { state.draft = { text: text.value, why: why.value }; save(); }
  };
  const showAsk = () => { if ($('ask-text')) $('ask-text').textContent = ASKS[q][0]; };
  showAsk(); check(); text.focus();
  text.oninput = why.oninput = check;
  text.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('wish-form').requestSubmit(); } };
  $('picks').onclick = e => { const b = e.target.closest('[data-pick]'); if (b) { picked = b.dataset.pick; byHand = true; mark(); buzz(8); } };
  if ($('ask-next')) $('ask-next').onclick = () => { q = (q + 1) % ASKS.length; showAsk(); };
  $('wish-form').onsubmit = e => {
    e.preventDefault(); const value = text.value.trim(); if (!value) return;
    if (editing) { Object.assign(editing, { text: value, why: why.value.trim(), thread: picked }); save(); refresh(); return shut(() => toast('Збережено')); }
    const w = addWish(value, picked, why.value.trim()); state.draft = {}; save(); buzz(12); Sound.pull();
    if (!free()) return shut(() => toast('Сотню записано. Тепер здійснювати!'));
    ask = null; byHand = false; q = (q + 1) % ASKS.length; text.value = why.value = '';
    el.querySelector('.grab span').textContent = `Бажання № ${freeNumber()}`; showAsk(); check(); text.focus();
    toast(`№ ${w.n} на полотні. Можна ще`, 'Скасувати', () => { state.wishes = state.wishes.filter(x => x !== w); save(); refresh(); });
  };
};
const addWish = (text, thread, why = '') => { const w = { n: freeNumber(), text, thread, made: Date.now(), done: null, why, note: '' }; state.wishes.push(w); save(); refresh(); return w; };
const refresh = () => { render(); drawHero(); };

/* ---------- Одне бажання ---------- */
const showWish = w => {
  const was = w.done, el = sheet(`№ ${w.n}, ${esc(thread(w.thread).name)}`, `
    <h2 data-size="${size(w.text)}"${was ? ' class="cut"' : ''} style="--thread:${Stitch.isPale(color(w.thread)) && !dark() ? '#c98fa4' : color(w.thread)}">${esc(w.text)}</h2>
    ${w.why ? `<p class="why">${esc(w.why)}</p>` : ''}
    <canvas class="hoop" id="hoop" aria-hidden="true"></canvas>
    ${was ? `<p class="hint">${date(was)}. Від «хочу» до «є» ${pl(Math.max(1, gap(w.made, was)), 'минув', 'минуло', 'минуло')} ${days(Math.max(1, gap(w.made, was)))}</p>
      <label class="sr" for="memory">Як це було</label><textarea class="field" id="memory" rows="2" maxlength="280" placeholder="Як це було? Кілька слів на згадку">${esc(w.note)}</textarea>
      <button class="cta" id="to-card">Зробити листівку</button><div class="pair"><button class="ghost" id="unpick">Розпороти стібок</button></div>`
    : `<p class="hint" id="hint" role="status">Проведи нитку пальцем або натисни</p><button class="cta" id="came">Збулося</button>
      <ul class="menu keep"><li><button role="switch" aria-checked="${!!w.near}" id="keep">Тримати в найближчих<span class="switch"></span></button></li></ul>
      <div class="pair"><button class="ghost" id="edit">Змінити</button><button class="ghost" id="drop">Видалити</button></div>`}`);
  const kick = hoop(w, el);
  if (was) {
    $('memory').oninput = e => { w.note = e.target.value; save(); };
    $('memory').onchange = renderPath;
    $('to-card').onclick = () => postcard(w);
    $('unpick').onclick = () => { w.done = null; save(); refresh(); shut(() => toast('Стібок розпорото, бажання знову попереду', 'Повернути', () => { w.done = was; save(); refresh(); })); };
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

// П'яльця: два стібки навхрест, які можна провести пальцем.
const hoop = (w, el) => {
  const canvas = $('hoop'), W = phone.clientWidth, H = 224, L = 138, { g, dpr } = Stitch.fit(canvas, W, H), look1 = look(), paint = color(w.thread);
  const x0 = (W - L) / 2, y0 = (H - L) / 2, m = L * .115, a = x0 + m, b = x0 + L - m, c = y0 + m, d = y0 + L - m, wide = L * .215;
  const lines = [[a, d, b, c], [a, c, b, d]], len = Math.hypot(b - a, d - c), recent = done().filter(x => x !== w).slice(-2).reverse();
  let stage = w.done ? 2 : 0, p = 0, busy = false, held = false, alive = true, moved = false;
  const needle = (x, y, angle) => {
    g.save(); g.translate(x, y); g.rotate(angle);
    g.fillStyle = 'rgba(50,0,18,.22)'; g.beginPath(); g.ellipse(48, 9, 46, 4, 0, 0, 7); g.fill();
    const metal = g.createLinearGradient(0, -6, 0, 6); metal.addColorStop(0, '#ffffff'); metal.addColorStop(.45, '#d5dbe2'); metal.addColorStop(1, '#6f7a86');
    g.fillStyle = metal; g.beginPath(); g.moveTo(-6, 0); g.bezierCurveTo(-6, -7, 6, -6.5, 22, -5); g.lineTo(104, 0); g.lineTo(22, 5); g.bezierCurveTo(6, 6.5, -6, 7, -6, 0); g.fill();
    g.fillStyle = '#3b0716'; g.beginPath(); g.roundRect(0, -1.8, 15, 3.6, 2); g.fill();
    Stitch.line(g, -9, 0, 6, 0, paint, 4); g.restore();
  };
  const still = document.createElement('canvas'); still.width = canvas.width; still.height = canvas.height;
  { // тканина великим планом
    const q = still.getContext('2d'); q.setTransform(dpr, 0, 0, dpr, 0, 0); q.fillStyle = look1.cloth; q.fillRect(0, 0, W, H);
    const step = L / 12;
    for (let y = -1; y < H / step + 1; y++) for (let x = Math.floor(-x0 / step); x < (W - x0) / step; x++) {
      const X = x0 + x * step, Y = y0 + (y - Math.ceil(y0 / step)) * step;
      q.fillStyle = (x + y) & 1 ? (dark() ? 'rgba(255,190,210,.045)' : 'rgba(255,255,255,.17)') : (dark() ? 'rgba(0,0,0,.1)' : 'rgba(150,20,70,.045)');
      q.beginPath(); (x + y) & 1 ? q.roundRect(X, Y + 1, step, step - 2, 2.5) : q.roundRect(X + 1, Y, step - 2, step, 2.5); q.fill();
    }
    for (let i = -3; i < 5; i++) for (let j = -1; j < 3; j++) { q.fillStyle = dark() ? 'rgba(20,0,8,.75)' : 'rgba(110,8,45,.5)'; q.beginPath(); q.arc(x0 + i * L, y0 + j * L, 6.5, 0, 7); q.fill(); }
    recent.forEach((r, i) => { const o = (i ? 1 : -1) * L, k = color(r.thread); Stitch.thread(q, a + o, d, b + o, c, wide, k); Stitch.thread(q, a + o, c, b + o, d, wide, k); });
  }
  const draw = (t = 0) => {
    g.clearRect(0, 0, W, H); g.drawImage(still, 0, 0, W, H);
    lines.forEach(([x1, y1, x2, y2], i) => {
      if (i < stage) return Stitch.thread(g, x1, y1, x2, y2, wide, paint);
      g.setLineDash([2, 9]); g.lineCap = 'round'; Stitch.line(g, x1, y1, x2, y2, dark() ? 'rgba(255,230,238,.75)' : 'rgba(90,7,37,.6)', 3.2); g.setLineDash([]);
      if (i === stage) {
        Stitch.thread(g, x1, y1, x2, y2, wide, paint, p);
        const nudge = held || busy || calm.matches ? 0 : Math.max(0, Math.sin(t / 420)) * .07, k = p + nudge;
        needle(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, Math.atan2(y2 - y1, x2 - x1));
      }
    });
  };
  const loop = t => { if (!alive || !canvas.isConnected) return; draw(t); if (stage < 2) requestAnimationFrame(loop); };
  const slide = (to, ms, then) => {
    busy = true; const from = p, t0 = performance.now();
    if (to === 1) Sound.pull();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / (calm.matches ? 1 : ms)); p = from + (to - from) * ease(k); if (k < 1) return requestAnimationFrame(step); busy = false; then?.(); };
    step();
  };
  const next = auto => {
    stage++; p = 0; buzz(14);
    if (stage === 2) { draw(); $('came') && ($('came').disabled = true); return setTimeout(() => { alive = false; fulfil(w); }, calm.matches ? 0 : 260); }
    if ($('hint')) $('hint').textContent = 'І ще раз навхрест';
    if (auto) setTimeout(() => slide(1, 300, () => next(true)), 60);
  };
  if (stage < 2) {
    canvas.onpointerdown = e => {
      if (busy || stage > 1) return; held = true; moved = false; canvas.setPointerCapture(e.pointerId); Sound.unlock();
      const [x1, y1, x2, y2] = lines[stage], p0 = p, sx = e.clientX, sy = e.clientY, ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      canvas.onpointermove = v => {
        if (!held) return; const k = ((v.clientX - sx) * ux + (v.clientY - sy) * uy) / len; if (Math.abs(k) > .04) moved = true;
        p = Math.max(0, Math.min(1, p0 + k));
        if (p > .97) { held = false; Sound.pull(); next(); }
      };
      canvas.onpointerup = canvas.onpointercancel = () => { if (!held) return; held = false; p > .5 ? slide(1, 160, () => next()) : slide(0, 220); };
    };
    requestAnimationFrame(loop);
  } else draw();
  return () => { if (!busy && stage < 2) slide(1, 300, () => next(true)); };
};

/* ---------- Свято ---------- */
const MARKS = { 1: 'Перший стібок!', 10: 'Перший десяток!', 25: 'Чверть полотна!', 50: 'Половина полотна!', 75: 'Три чверті!', 100: 'Сто зі ста!' };
const GOALS = [[10, 'першого десятка'], [25, 'чверті полотна'], [50, 'половини полотна'], [75, 'трьох чвертей'], [100, 'сотні']];
const goal = () => GOALS.find(([n]) => n > done().length);
const fulfil = w => {
  w.done = Date.now(); save(); hush();
  const n = done().length, mark = MARKS[n], [flood, on, stitch] = PARTY[w.thread] || PARTY.love, el = $('party');
  $('sheet').hidden = true; $('sheet').innerHTML = ''; $('scrim').hidden = true; quiet(true); go('home');
  el.style.setProperty('--flood', flood); el.style.setProperty('--on-flood', on); el.className = 'party'; el.hidden = false;
  el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="words"><h2 id="party-title" tabindex="-1">${mark || 'Збулося!'}</h2>
    <p class="what" data-size="${size(w.text)}"><span>${esc(w.text)}</span></p><p class="nth">${n}-й стібок на полотні</p>
    <textarea class="field" id="party-note" rows="2" maxlength="280" aria-label="Як це було" placeholder="Як це було? Кілька слів на згадку"></textarea>
    <button class="cta" id="party-ok">Показати на полотні</button><div class="pair"><button class="ghost" id="party-card">Зробити листівку</button><button class="ghost" id="party-undo">Ще не збулося</button></div></div>`;
  const slot = layout().indexOf(w); render(); drawHero(slot); $('home').scrollTop = 0;
  const stop = fireworks(el, { flood, on, stitch, big: !!mark });
  Sound.fanfare(!!mark); buzz([30, 60, 30, 60, 30, 90, 160]);
  const close = then => {
    if (el.classList.contains('off')) return;
    w.note = $('party-note').value.trim(); save(); render(); el.classList.add('off'); quiet(false);
    setTimeout(() => { stop(); el.hidden = true; el.innerHTML = ''; then(); }, calm.matches ? 0 : 240);
  };
  $('party-ok').onclick = () => close(() => stitchIn(slot));
  $('party-card').onclick = () => close(() => { drawHero(); postcard(w); });
  $('party-undo').onclick = () => close(() => { w.done = null; save(); refresh(); toast('Бажання знову попереду'); });
  el.close = () => $('party-ok').click();
};
const fireworks = (el, { flood, on, stitch, big }) => {
  const canvas = el.querySelector('canvas'), W = phone.clientWidth, H = phone.clientHeight, { g, dpr } = Stitch.fit(canvas, W, H), words = el.querySelector('.words').offsetHeight;
  const room = H - words, s = Math.floor(Math.min(W / 17, (room - 56) / 12.5) * dpr) / dpr, x0 = Math.round((W - 14 * s) / 2), y0 = Math.max(28, (room - 12 * s) / 2 + 10), cx = W / 2, cy = y0 + 6 * s;
  const letters = Stitch.glyph('yes').sort((a, b) => a[0] * 1.3 + a[1] - b[0] * 1.3 - b[1]), h = W / 25, hit = Sound.HIT * 1000 + 30;
  const pulses = big ? [430, hit, 1590, 1950, 2370] : [430, hit], shades = THREADS.map(t => t.day).filter(c => c !== flood && !(flood === '#d3122e' && c === '#e0142f') && !(flood === '#0a7a54' && c === '#0b8a5f')).concat('#ffbfd2');
  const bits = [];
  const burst = (x, y, dir, k, at) => { for (let i = 0; i < k; i++) {
    const a = dir + (Math.random() - .5) * 1.1, v = (.5 + Math.random() * .95) * Math.sqrt(H) * 1.34;
    bits.push({ at: at + Math.random() * 90, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: shades[i % shades.length], z: 9 + Math.random() * 12, r: Math.random() * 6, w: (Math.random() - .5) * .22, f: Math.random() * 6, long: i % 5 === 0 });
  } };
  const rain = (k, at, over) => { for (let i = 0; i < k; i++) bits.push({ at: at + Math.random() * over, x: Math.random() * W, y: -20, vx: (Math.random() - .5) * 2, vy: 1 + Math.random() * 2, c: shades[i % shades.length], z: 9 + Math.random() * 12, r: Math.random() * 6, w: (Math.random() - .5) * .16, f: Math.random() * 6, long: i % 4 === 0 }); };
  const k = big ? 90 : 70; rain(big ? 110 : 60, hit + 200, big ? 3600 : 2200);
  burst(-10, H * .72, -1.05, k, hit); burst(W + 10, H * .72, -2.09, k, hit);
  if (big) { burst(-10, H * .8, -1.15, k, 2370); burst(W + 10, H * .8, -1.99, k, 2370); }
  let live = true, last = 0; const t0 = performance.now(), end = big ? 9500 : 7600;
  const paint = t => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = on;
    for (const key of Stitch.cells.keys()) {
      const i = key.indexOf(','), x = +key.slice(0, i), y = +key.slice(i + 1), far = Math.hypot(x, y); let glow = 0;
      if (!calm.matches) for (const at of pulses) { const q = t - at; if (q > 0 && q < 1500) { const o = (far - q * .024) / 1.7; glow += Math.exp(-o * o) * (1 - q / 1500); } }
      g.globalAlpha = .07 + Math.min(1, glow) * .3; g.fillRect(cx + (x - .5) * h + 1, cy + (y - .5) * h + 1, h - 2, h - 2);
    }
    g.globalAlpha = 1;
    letters.forEach(([x, y], i) => { const q = (t - 180 - i * 9.5) / 260; if (q <= 0) return; let z = q >= 1 ? 1 : 1 + .9 * (1 - q) ** 2; const b = (t - hit) / 420; if (b > 0 && b < 1) z *= 1 + .16 * Math.sin(b * Math.PI) * (1 - b); Stitch.cross(g, x0 + x * s, y0 + y * s, s, stitch, dpr, z); });
    if (calm.matches) return;
    const dt = Math.min(2, (t - last) / 16.7); last = t;
    for (const b of bits) {
      if (t < b.at || b.y > H + 40) continue;
      b.vy += .52 * dt; b.vx *= .985 ** dt; if (b.vy > 3.4) b.vy = 3.4 + (b.vy - 3.4) * .9; b.x += b.vx * dt * .62; b.y += b.vy * dt * .62; b.r += b.w * dt; b.f += .11 * dt;
      g.save(); g.translate(b.x + Math.sin(b.f) * 5, b.y); g.rotate(b.r); g.scale(1, .35 + .65 * Math.abs(Math.cos(b.f)));
      if (b.long) { g.strokeStyle = b.c; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-16, 0); g.bezierCurveTo(-8, -13, 0, 13, 8, 0); g.quadraticCurveTo(12, -7, 17, -2); g.stroke(); }
      else Stitch.cross(g, -b.z / 2, -b.z / 2, b.z, b.c, dpr);
      g.restore();
    }
  };
  const frame = () => { if (!live) return; const t = performance.now() - t0; paint(t); if (t < end) requestAnimationFrame(frame); };
  requestAnimationFrame(() => { el.classList.add('on'); calm.matches ? paint(1e5) : frame(); });
  setTimeout(() => { if (!live) return; el.classList.add('said'); $('party-title')?.focus({ preventScroll: true }); }, calm.matches ? 0 : hit);
  return () => { live = false; };
};

/* ---------- Листівка ---------- */
const drawCard = (canvas, w, named, width = 1080) => {
  const k = width / 1080, H = 1350; canvas.width = width; canvas.height = H * k;
  const g = canvas.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
  const s = 27, cx = 540, cy = 805, x0 = cx - s / 2 - 17 * s, y0 = cy - s / 2 - 26 * s, n = done().length, tx = x0 + (String(n).length * 4 - 1) * s + 34;
  g.fillStyle = DAYLOOK.cloth; g.fillRect(0, 0, 1080, H);
  Stitch.cloth(g, 1080, H, s, x0, y0, DAYLOOK.hole);
  Stitch.ornament(g, { cx, cy, s, slots: slots(true).filter(x => x.done), look: DAYLOOK, dpr: k });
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
  const el = sheet('Листівка', `<canvas class="card" id="card" role="img" aria-label="Листівка з твоїм полотном"></canvas>
    <ul class="menu"><li><button role="switch" aria-checked="true" id="card-name">Підписати саме бажання<span class="switch"></span></button></li></ul>
    <p class="hint">У боті звідси листівка піде в чат або сторіз Telegram.</p>`);
  const c = $('card'), wide = Math.min(phone.clientWidth - 40, phone.clientHeight * .5 * .8), paint = () => drawCard(c, w, named, 1080);
  c.style.width = wide + 'px'; paint(); document.fonts?.ready.then(() => c.isConnected && paint());
  $('card-name').onclick = e => { named = !named; e.currentTarget.setAttribute('aria-checked', named); paint(); };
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
  g.fillStyle = L.cloth; g.fillRect(0, 0, W, W); Stitch.cloth(g, W, W, s, W / 2 - s / 2, W / 2 - s / 2, L.hole);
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
  if (b.dataset.thread) { filter = filter === b.dataset.thread ? null : b.dataset.thread; $('skeins').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x.dataset.thread === filter)); return renderList(); }
});
const seg = v => { showDone = v; $('seg-open').setAttribute('aria-pressed', !v); $('seg-done').setAttribute('aria-pressed', v); renderList(); };
$('seg-open').onclick = () => seg(false); $('seg-done').onclick = () => seg(true);
$('find').onclick = () => { const q = $('query'); q.hidden = !q.hidden; $('find').setAttribute('aria-expanded', !q.hidden); if (q.hidden) { q.value = search = ''; renderList(); } else q.focus(); };
$('path').addEventListener('click', e => { const to = e.target.closest('[data-go]')?.dataset.go; if (to) to === 'add' ? writeWish() : pick(); });
$('query').oninput = e => { search = e.target.value; renderList(); };
$('tab-home').onclick = () => { if (!$('home').hidden) $('home').scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); go('home'); };
$('tab-path').onclick = () => go('path'); $('tab-add').onclick = () => writeWish(); $('tab-came').onclick = pick;
$('tg-close').onclick = showChat; $('tg-more').onclick = showMenu; $('scrim').onclick = () => shut();
$('sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) shut(); });
$('try-stitch').onclick = tryStitch; $('try-big').onclick = tryBig; $('try-chat').onclick = showChat; $('try-full').onclick = showFull;
$('try-add').onclick = () => { hideChat(); writeWish(); }; $('try-path').onclick = () => { hideChat(); shut(() => go('path')); };
document.querySelector('.about').addEventListener('click', () => { if (!$('party').hidden) $('party').close?.(); }, true);
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('party').hidden) $('party').close(); else if (!$('sheet').hidden) shut(); });
addEventListener('pointerdown', () => Sound.unlock(), { once: true });

const wall = () => { const c = $('wall'); if (getComputedStyle(c).display === 'none') return; const { g } = Stitch.fit(c, innerWidth, innerHeight); Stitch.cloth(g, innerWidth, innerHeight, 22, 11, 11, look().hole); };
const all = () => { refresh(); wall(); if (!$('chat').hidden) renderChat(); };
let width = 0, height = 0;
const sized = new ResizeObserver(() => { wall(); const typing = document.activeElement?.matches('input, textarea'); if (phone.clientWidth !== width || phone.clientHeight !== height && !typing) { width = phone.clientWidth; height = phone.clientHeight; refresh(); } });
go('home'); all(); width = phone.clientWidth; height = phone.clientHeight; sized.observe(phone);
night.addEventListener('change', all);
const themed = new MutationObserver(all); themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.fonts?.ready.then(renderPath);
}
