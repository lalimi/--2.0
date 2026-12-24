// Ролик «сто бажань»: одна камера, одне полотно, 32 секунди. frame(t) малює будь-яку мить сам по собі.
const DUR = 32;
const T = { x: 0, y: -1900 }, CARD = { x: 0, y: -560, w: 880, h: 500 }, HY = 340, ORN = { x: 0, y: 1900, s: 26 };
const screenFilm = document.getElementById('film'), ctx = screenFilm.getContext('2d');
const font = (px, w = 800) => `${w} ${px}px Wix`;
const HUE = { love: RED, travel: BLUE, home: SUN, work: '#ffffff', skill: PLUM, body: GREEN };

/* ---------- Камера ---------- */
const CAM = [ // час, x, y, масштаб, як їде сюди: s = повільно, m = перегін
  [0, 0, T.y + 26, 1.07], [2.75, 0, T.y + 38, 1, 's'], [4.05, 0, -500, 1.1, 'm'], [6.5, 0, -488, 1.15, 's'],
  [7.55, 0, -10, .67, 'm'], [9.45, 0, 0, .65, 's'], [10.35, 0, HY + 42, 1.72, 'm'], [13.9, 0, HY + 34, 1.92, 's'],
  [15.9, 0, HY + 34, 1.92, 's'], [15.91, 0, ORN.y, 2.9, 's'], [18.5, 0, ORN.y, 2.7, 's'], [22.5, 0, ORN.y + 40, .625, 'o'], [25.3, 0, ORN.y + 40, .6, 's'], [27.3, 0, T.y + 76, 1, 'j'], [32, 0, T.y + 84, .95, 's'],
];
const camera = t => {
  let i = 1; while (i < CAM.length - 1 && t > CAM[i][0]) i++;
  const a = CAM[i - 1], b = CAM[i], q = part(t, a[0], b[0]), how = b[4], k = how === 's' ? q : how === 'o' ? io(q) * .6 + q * .4 : io(q);
  const z = Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), k)) * (how === 'j' ? 1 - .42 * Math.sin(Math.PI * k) ** 1.2 : how === 'm' ? 1 - .1 * Math.sin(Math.PI * k) : 1);
  return { x: lerp(a[1], b[1], k) + Math.sin(t * .7) * 5, y: lerp(a[2], b[2], k) + Math.cos(t * .55) * 5, z };
};
const seen = (c, x, y, r) => Math.abs(x - c.x) * c.z < W / 2 + r * c.z && Math.abs(y - c.y) * c.z < H / 2 + r * c.z;

/* ---------- Тканина ---------- */
const FLAT = Satin.mix(PINK, '#ffffff', .2), weaves = new Map();
const weave = px => { if (weaves.has(px)) return weaves.get(px); const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), u = px / 4, r = u * .3; g.fillStyle = PINK; g.fillRect(0, 0, px, px); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const flat = (i + j) & 1, x = i * u, y = j * u; g.fillStyle = LOOK.shade; g.fillRect(x, y, u, u); g.beginPath(); g.fillStyle = flat ? LOOK.lit : LOOK.dim; flat ? g.roundRect(x - u * .1, y + u * .12, u * 1.2, u * .74, r) : g.roundRect(x + u * .13, y - u * .1, u * .74, u * 1.2, r); g.fill(); } weaves.set(px, c); return c; };
const cloth = (g, c) => {
  g.fillStyle = FLAT; g.fillRect(0, 0, W, H);
  const s = 26 * c.z, ox = W / 2 - c.x * c.z - s / 2, oy = H / 2 - (c.y % 26) * c.z - s / 2, a = part(s, 12, 24);
  if (a > 0) { const px = Math.max(12, Math.round(s)), p = g.createPattern(weave(px), 'repeat'), k = s / px; p.setTransform(new DOMMatrix([k, 0, 0, k, ox, oy])); g.globalAlpha = a; g.fillStyle = p; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  g.fillStyle = `rgba(120,10,50,${.1 + .13 * a})`; const r = Math.max(.9, s * .09); g.beginPath();
  for (let y = ((oy % s) + s) % s; y <= H + r; y += s) for (let x = ((ox % s) + s) % s; x <= W + r; x += s) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.fill();
};

/* ---------- Нашивки ---------- */
const sheet = (px, paint) => { const c = document.createElement('canvas'); c.width = c.height = px; paint(c.getContext('2d'), px); return c; };
const pencil = (id, r) => sheet(Math.ceil(r * 2.2), (g, px) => { const c = px / 2; Satin.sketch(g, id, c, c, r, PINK, 'rgba(90,7,37,.72)', 1.4, .36); g.setLineDash([r * .09, r * .07]); g.lineWidth = Math.max(2, r * .028); g.strokeStyle = 'rgba(122,12,51,.55)'; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); });
const NEAR = [ // навколо назви: сцена, x, y, радіус, нитка, чи вже вишита на початку
  ['balloon', -352, -452, 122, 'travel', 1], ['house', 20, -500, 92, 'home', 0], ['rocket', 372, -430, 128, 'work', 0], ['sakura', -420, -186, 84, 'travel', 0], ['books', 420, -150, 88, 'skill', 1],
  ['borsch', -386, 362, 110, 'home', 0], ['sneaker', -40, 372, 82, 'body', 1], ['birds', 334, 364, 114, 'love', 0],
].map(([id, x, y, r, th, sewn], i) => ({ id, x: T.x + x, y: T.y + y, r, hue: HUE[th], sewn, i, plan: pencil(id, r * 1.15), art: Satin.art(id, Satin.size(r * 1.15), HUE[th]).pack() }));
const RING = [
  ['aurora', -590, -770, 128, 'travel'], ['jar', 590, -770, 128, 'work'], ['camera', -742, -470, 112, 'skill'], ['tree', 742, -470, 112, 'love'], ['moon', -700, -165, 104, 'body'], ['car', 700, -165, 104, 'home'], ['mic', -742, 140, 112, 'skill'], ['sea', 742, 140, 112, 'travel'],
  ['bike', -668, 440, 116, 'body'], ['shirt', 668, 440, 116, 'home'], ['parrot', -400, 660, 118, 'skill'], ['dog', 400, 660, 118, 'love'], ['coffee', -132, 690, 96, 'body'], ['borsch', 132, 690, 96, 'home'],
].map(([id, x, y, r, th], i) => ({ id, x: ORN.x + x, y: ORN.y + y, r, hue: HUE[th], i, pic: Satin.patch(id, Satin.size(r), HUE[th]) }));
const patch = (g, p, x, y, r, t) => { shade(g, x, y + r * .07, r); Satin.draw(g, p.art, x, y, r, t, 1); };

/* ---------- П'яльця ---------- */
const HR = 192, HP = 2;
const HOOPS = [['parrot', -540, ['Заговорити', 'іспанською'], PLUM], ['mountain', 0, ['Зійти', 'на Говерлу'], BLUE], ['dog', 540, ['Завести', 'собаку'], RED]].map(([id, x, name, hue], i) => {
  const px = HR * 2.5 * HP, base = sheet(px, g => { const c = px / 2; g.save(); g.translate(c, c); g.scale(HP, HP); Satin.sketch(g, id, 0, 0, HR, PINK, 'rgba(90,7,37,.75)', 1.2, .36); g.restore(); });
  const ring = sheet(px, g => { g.translate(px / 2, px / 2); g.scale(HP, HP); wood(g, 0, 0, HR); });
  return { id, x, y: HY, name, hue, base, ring, at: 7.45 + i * .13 + (i === 1 ? -.1 : 0), art: i === 1 ? null : Satin.art(id, Satin.size(HR * 1.05), hue).pack() };
});
const job = Satin.job('mountain', 840, 2);
const track = (() => { const j = Satin.job('mountain', 60, 2), n = 700, raw = [...Array(n + 1)].map((_, i) => { j.to(i / n); const s = j.head; return [(s[0] + s[2]) / 2 - 100, (s[1] + s[3]) / 2 - 100, j.color]; }); const win = 13; const r = raw.map((p, i) => { let x = 0, y = 0, k = 0; for (let d = -win; d <= win; d++) { const q = raw[clamp(i + d, 0, n)], w = Math.exp(-((d / 6) ** 2)); x += q[0] * w; y += q[1] * w; k += w; } return [x / k, y / k, p[2]]; }); return p => r[Math.round(clamp(p) * n)]; })();
const blit = (g, c, x, y, r, k = 1) => { const z = r * k; g.drawImage(c, x - z, y - z, z * 2, z * 2); };

/* ---------- Візерунок ---------- */
const ORDER = (() => { const bag = Object.entries({ love: 20, travel: 19, home: 18, work: 10, skill: 17, body: 16 }).flatMap(([k, n]) => Array(n).fill(k)); const mixd = bag.map((k, i) => [rnd(i + 3), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]); const at = mixd.indexOf('travel'); mixd.splice(at, 1); return ['travel', ...mixd].map((thread, n) => ({ thread, n })); })();
const PLACE = Stitch.settle(ORDER);
const born = n => n === 0 ? 18.38 : 18.95 + 4.5 * (n / 99) ** .55;
const orbitAt = new Map(); Stitch.orbits.forEach((list, slot) => list.forEach(([x, y], i) => orbitAt.set(x + ',' + y, i / list.length)));

/* ---------- Нитки між вузлами ---------- */
const DIVE = even(bez([T.x + 432, T.y + 196], [T.x + 760, T.y + 560], [-820, T.y + 640], [-330, CARD.y - 214], 160), 8);
const BRANCH = HOOPS.map((h, i) => even(bez([[-255, 0, 255][i], CARD.y + CARD.h / 2 - 6], [[-255, 0, 255][i] * 1.1, CARD.y + CARD.h / 2 + 170], [h.x, HY - HR - 230], [h.x, HY - HR - 26], 120), 6));
const DOWN = HOOPS.map((h, i) => even(bez([h.x, HY + HR + 190], [h.x, HY + HR + 560], [[-330, 0, 330][i], ORN.y - 900], [[-250, 0, 250][i], ORN.y - [380, 850, 380][i]], 120), 8));
const flying = (g, path, hue, k, w, long) => { // нитка тягнеться за голкою
  if (k <= 0) return; const e = thread(g, path, hue, w, k); if (k >= 1) return;
  const n = Math.min(path.length - 1, Math.floor(k * (path.length - 1))), [x1, y1] = path[Math.max(0, n - 4)], [x2, y2] = path[Math.min(path.length - 1, n + 4)], a = Math.atan2(y2 - y1, x2 - x1);
  needle(g, e[0] + Math.cos(a) * long * .9, e[1] + Math.sin(a) * long * .9, a + Math.PI, long, hue);
};
const running = (g, pts, hue, w, k) => { if (k <= 0) return; const n = Math.floor(k * (pts.length - 1)); g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; for (const [dy, paint, lw] of [[w * .6, 'rgba(50,0,18,.15)', w], [0, hue, w], [-w * .2, Satin.mix(hue, '#ffffff', .4), w * .3]]) { g.setLineDash([w * 3.4, w * 2.6]); g.strokeStyle = paint; g.lineWidth = lw; g.beginPath(); pts.slice(0, n + 1).forEach(([x, y], i) => i ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy)); g.stroke(); } g.restore(); };

/* ---------- Сцени ---------- */
const NAMEPLATE = lettering(RED);
const TIES = [[-330, -330, -180, -196], [20, -408, 20, -236], [250, -372, 130, -230], [-352, -170, -262, -130], [330, -140, 236, -120], [-330, 262, -300, 222], [-36, 290, -20, 222], [292, 256, 270, 222]].map(([a, b, c, d], i) => even(bez([T.x + a, T.y + b], [T.x + a + (c - a) * .2 + (i % 2 ? 26 : -26), T.y + b + (d - b) * .5], [T.x + c + (i % 2 ? -22 : 22), T.y + d + (b - d) * .4], [T.x + c, T.y + d]), 3));
const title = (g, t) => {
  const end = t > 20, p = end ? 1 : .2 + .8 * io(part(t, -.9, 2.5)) ** .9, at = i => end ? 1 : spring(part(t, -1.15 + i * .13, -.15 + i * .13), .8);
  NEAR.forEach((n, i) => running(g, TIES[i], n.hue === '#ffffff' ? '#ffffff' : n.hue, 5, end ? 1 : out(part(t, .15 + i * .13, 1 + i * .13))));
  NEAR.forEach((n, i) => {
    const z = at(i), y = n.y + Math.sin(t * 1.5 + i * 1.7) * 6, x = n.x + Math.cos(t * 1.1 + i) * 4; if (z <= 0) return;
    if (end || n.sewn) return patch(g, n, x, y, n.r * z, t + i);
    blit(g, n.plan, x, y, n.r * 1.1, z);
  });
  NAMEPLATE.to(p).draw(g, T.x, T.y);
  if (!end && t < 2.52) { const h = NAMEPLATE.head, wob = Math.sin(t * 44); sewing(g, T.x + h.x + Math.cos(h.a + 1.57) * wob * 12, T.y + h.y + Math.sin(h.a + 1.57) * wob * 12, 190, RED, t, .5 - .5 * Math.cos(t * 44), 7); }
};
const card = (g, t) => {
  const { x, y, w, h } = CARD, z = t < 3 ? 0 : t > 20 ? 1 : spring(part(t, 3.15, 4.25), .7); if (z <= 0) return;
  g.save(); g.translate(x, y); g.scale(.7 + .3 * z, .7 + .3 * z); g.globalAlpha = Math.min(1, z * 3);
  g.save(); g.shadowColor = 'rgba(60,4,25,.3)'; g.shadowBlur = 60; g.shadowOffsetY = 26; g.fillStyle = PAPER; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 56); g.fill(); g.restore();
  g.setLineDash([15, 11]); g.lineCap = 'round'; g.lineWidth = 4; g.strokeStyle = '#ffa9c2'; g.beginPath(); g.roundRect(-w / 2 + 17, -h / 2 + 17, w - 34, h - 34, 41); g.stroke(); g.setLineDash([]);
  // Мікрофон, хвиля й час
  const rec = t > 4.2 && t < 6.6, mx = -w / 2 + 112, my = -h / 2 + 112, beat = rec ? .5 + .5 * Math.sin(t * 13) * Math.sin(t * 5.3) : 0;
  if (rec) for (const k of [1, 2]) { g.fillStyle = `rgba(224,20,47,${.13 / k})`; g.beginPath(); g.arc(mx, my, 54 + beat * 15 * k + k * 8, 0, 7); g.fill(); }
  const press = 1 - .12 * Math.sin(Math.PI * part(t, 4.0, 4.3)); g.save(); g.translate(mx, my); g.scale(press, press);
  g.fillStyle = RED; g.beginPath(); g.arc(0, 0, 54, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-11, -27, 22, 35, 11); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.arc(0, -4, 20, .25, Math.PI - .25); g.moveTo(0, 17); g.lineTo(0, 27); g.stroke(); g.restore();
  const n = 35, done = part(t, 4.25, 6.5);
  for (let i = 0; i < n; i++) { const k = i / n, on = k < done, amp = (.25 + .75 * rnd(i + 9)) * (.45 + .55 * Math.abs(Math.sin(i * .52))), live = on && done < 1 ? 1 + .5 * Math.sin(t * 19 + i * 1.3) * Math.exp(-(done - k) * 9) : 1, bar = on ? 10 + 74 * amp * live * out(part(done, k, k + .06)) : 8; g.fillStyle = on ? RED : '#f3c5d3'; g.beginPath(); g.roundRect(mx + 92 + i * 14.6, my - bar / 2, 8, bar, 4); g.fill(); }
  g.fillStyle = '#7d4357'; g.font = font(36, 600); g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('0:0' + Math.min(7, Math.floor(done * 7.01)), w / 2 - 58, my + 2);
  // Почуте: слова лягають одне за одним, а бажання підшиваються своєю ниткою
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = font(61); g.letterSpacing = '-1.6px';
  [['Заговорити іспанською,', 4.45, PLUM], ['зійти на Говерлу', 5.2, BLUE], ['і завести собаку', 5.9, RED]].forEach(([phrase, at, hue], r) => { let px = -w / 2 + 62; const py = -h / 2 + 262 + r * 86,  words = phrase.split(' '), x0 = px; words.forEach((word, i) => { const q = out(part(t, at + i * .22, at + i * .22 + .3)); g.globalAlpha = q; g.fillStyle = INK; g.fillText(word, px, py + (1 - q) * 20); px += g.measureText(word + ' ').width; }); g.globalAlpha = 1; const u = out(part(t, 6.45 + r * .1, 6.95 + r * .1)); if (u > 0) running(g, even([[x0 + 4, py + 17], [px - 22, py + 17]], 4), hue, 6, u); });
  g.letterSpacing = '0px'; g.restore();
};
const hoops = (g, c, t) => {
  HOOPS.forEach((h, i) => flying(g, BRANCH[i], h.hue, t > 20 ? 1 : io(part(t, 6.75 + i * .08, 7.75 + i * .08)), 8, 120));
  HOOPS.forEach((h, i) => {
    const z = t > 20 ? 1 : spring(part(t, h.at, h.at + .9), .8); if (z <= 0) return;
    const past = t > 20, main = i === 1, y = h.y + (main ? 0 : Math.sin(t * 1.3 + i) * 5);
    shade(g, h.x, y + 16, HR * 1.06 * z, .24);
    if (past || (main && t >= 13.95)) { if (past) Satin.draw(g, main ? job.to(1).hem(BLUE) : h.art, h.x, y, HR, t, main ? 0 : 1); }
    else {
      blit(g, h.base, h.x, y, HR * 1.25, z);
      if (main && t > 10.2) {
        const p = sewn(t), e = part(t, 12.95, 13.5); job.to(p); if (e > 0) job.hem(BLUE, e);
        g.save(); g.beginPath(); g.arc(h.x, y, HR + (e > 0 ? 12 : 0), 0, 7); g.clip(); Satin.draw(g, job, h.x, y, HR); const plan = .55 * part(t, 10.5, 10.9) * (1 - part(p, .3, .8)); if (plan > 0) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = plan; blit(g, h.base, h.x, y, HR * 1.25); } g.restore();
      }
    }
    const off = main ? into(part(t, 13.5, 13.98)) : 0;
    if (off < 1 || past) { g.save(); g.globalAlpha = past ? 1 : 1 - off; blit(g, h.ring, h.x, y, HR * 1.25, z * (past ? 1 : 1 + off * .3)); g.restore(); }
    if (z > .3) { g.globalAlpha = clamp(z) * (main && !past ? 1 - part(t, 9.5, 10) : 1); g.fillStyle = INK; g.font = font(50); g.textAlign = 'center'; g.letterSpacing = '-1px'; h.name.forEach((s, k) => g.fillText(s, h.x, HY + HR + 88 + k * 56)); g.letterSpacing = '0px'; g.globalAlpha = 1; }
  });
  if (t > 10.2 && t < 13.95) { // голка працює, поки палець тримає
    const p = sewn(t), e = part(t, 12.95, 13.5), z = HR / 100; let [hx, hy, col] = track(p), dive = .5 - .5 * Math.cos(t * 38);
    if (e > 0) { const a = e * TAU - 1.571, k = part(e, 0, .08); hx = lerp(hx, Math.cos(a) * 100, k); hy = lerp(hy, Math.sin(a) * 100, k); col = BLUE; }
    const come = out(part(t, 10.2, 10.6)), go = into(part(t, 13.5, 13.95)), x = h1.x + hx * z + (1 - come) * 380 + go * 420, y = h1.y + hy * z - (1 - come) * 330 - go * 420;
    sewing(g, x, y, 165, col, t, come < 1 || go > 0 ? 0 : dive, 5.5);
    const f = out(part(t, 10.35, 10.6)) * (1 - part(t, 13.35, 13.6)); if (f > 0) { const fx = h1.x + 92, fy = h1.y + 118, r = 34 - 5 * f + Math.sin(t * 9) * 1.5; g.fillStyle = `rgba(59,7,22,${.3 * f})`; g.beginPath(); g.arc(fx, fy, r, 0, 7); g.fill(); g.strokeStyle = `rgba(255,255,255,${.95 * f})`; g.lineWidth = 4; g.beginPath(); g.arc(fx, fy, r, 0, 7); g.stroke(); g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(fx, fy, r + 13, -1.571, -1.571 + TAU * part(t, 10.5, 12.95)); g.stroke(); }
  }
};
const h1 = HOOPS[1], sewn = t => { const q = part(t, 10.55, 12.95); return q * q * (1.6 - .6 * q); };
const ornament = (g, c, t) => {
  if (t < 15.9) return;
  HOOPS.forEach((h, i) => thread(g, DOWN[i], h.hue, 8, out(part(t, 19.5 + i * .2, 21.4 + i * .2))));
  const slots = PLACE.map(w => w && ({ color: HUE[w.thread], done: t >= born(w.n), n: w.n })), { x, y, s } = ORN, swell = (t - 23.95) * 34;
  const count = ORDER.filter(w => t >= born(w.n)).length;
  if (count) { const list = Stitch.digits(count), k = 34, wide = (String(count).length * 4 - 1) * k, x0 = x - wide / 2, y0 = y - 838; list.forEach(([a, b]) => Stitch.cross(g, x0 + a * k, y0 + b * k, k, RED, c.z)); }
  Stitch.ornament(g, { cx: x, cy: y, s, slots, look: LOOK, dpr: c.z, pop: (a, b, slot) => { const w = PLACE[slot], q = part(t, born(w.n) + orbitAt.get(a + ',' + b) * .16, born(w.n) + orbitAt.get(a + ',' + b) * .16 + .45), d = Math.hypot(a, b) - swell; return (q <= 0 ? .01 : lerp(1.9, 1, out(q)) * Math.min(1, q * 6)) + .42 * Math.exp(-((d / 2.4) ** 2)); } });
  RING.forEach(n => { const z = spring(part(t, 20.3 + n.i * .2, 21.2 + n.i * .2), .8); if (z <= 0) return; const yy = n.y + Math.sin(t * 1.4 + n.i * 1.9) * 7, r = n.r * z * (1 + .07 * Math.exp(-(((Math.hypot(n.x - x, n.y - y) / s - swell) / 3) ** 2))); shade(g, n.x, yy + r * .07, r); blit(g, n.pic, n.x, yy, r * 1.08); });
};

/* ---------- Свято ---------- */
const SCRAPS = [...Array(170)].map((_, i) => { const a = rnd(i) * TAU, v = 700 + rnd(i + 200) * 1500; return { kind: ['heart', 'star', 'leaf', 'button'][i % 4], hue: [RED, BLUE, '#ffffff', PLUM, GREEN, '#ff7fa8'][Math.floor(rnd(i + 50) * 6)], vx: Math.cos(a) * v, vy: Math.sin(a) * v - 500, size: 46 + rnd(i + 90) * 62, spin: (rnd(i + 70) - .5) * 9, late: i > 95 ? 1.5 : 0 }; });
const CAME = 'Збулося!';
const party = (g, t) => {
  if (t < 13.95 || t > 18.5) return;
  const from = camera(13.95), X0 = W / 2 + (h1.x - from.x) * from.z, Y0 = H / 2 + (h1.y - from.y) * from.z;
  const shut = io(part(t, 17.35, 18.32)), open = out(part(t, 13.95, 14.55)), X = lerp(X0, W / 2, open), Y = lerp(Y0, 700, open), Yc = lerp(Y, H / 2, shut), R = lerp(HR * from.z, 312, spring(part(t, 13.95, 14.9), .8)) * lerp(1, .085, shut), F = lerp(R * .9, 1250, open);
  g.save(); g.beginPath(); g.arc(X, Yc, shut > 0 ? lerp(1250, 0, shut) : F, 0, 7); g.clip(); g.fillStyle = SUN; g.fillRect(0, 0, W, H);
  g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const q = ((t - 14) * .42 + i / 9) % 1, r = 300 + q * 950; g.setLineDash([26, 22]); g.lineWidth = 7; g.strokeStyle = `rgba(217,130,0,${.75 * Math.sin(Math.PI * q)})`; g.lineDashOffset = (i % 2 ? 1 : -1) * t * 46; g.beginPath(); g.arc(X, Yc, r, 0, 7); g.stroke(); } g.setLineDash([]);
  for (const s of SCRAPS) { const q = t - 14 - s.late; if (q <= 0 || q > 4) continue; const k = 1.9, e = (1 - Math.exp(-k * q)) / k, x = X + s.vx * e + Math.sin(q * 3 + s.spin * 9) * 24 * q, y = Yc + s.vy * e + 210 * q * q; if (y > H + 80) continue; const c = Satin.scrap(s.kind, s.hue, 88), z = s.size * Math.min(1, q * 7); g.save(); g.translate(x, y); g.rotate(s.spin * q); g.scale(1, .55 + .45 * Math.cos(q * 4 + s.spin * 3)); g.drawImage(c, -z / 2, -z / 2, z, z); g.restore(); }
  const gone = 1 - part(t, 17.3, 17.6); g.globalAlpha = gone; g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = font(188); g.letterSpacing = '-8px'; const wide = g.measureText(CAME).width - 8; let px = X - wide / 2;
  [...CAME].forEach((ch, i) => { const z = spring(part(t, 14.02 + i * .045, 14.85 + i * .045), .9), cw = g.measureText(ch).width; g.save(); g.translate(px + cw / 2, 270); g.rotate((1 - z) * -.5 + Math.sin(t * 5 + i * .8) * .025); g.scale(z, z); g.fillText(ch, -cw / 2, 0); g.restore(); px += cw; });
  g.globalAlpha = 1; g.restore();
  if (R > 24) { const kick = 1 + .05 * Math.exp(-(t - 15.5) * 5) * (t > 15.5 ? 1 : 0); g.save(); g.translate(X, Yc); g.rotate(Math.sin(t * 2.2) * .05 * open * (1 - shut) + shut * 6.28); shade(g, 0, R * .07, R * kick, .34); Satin.draw(g, big, 0, 0, R * kick, t, open); g.restore(); }
};
const big = Satin.art('mountain', 840, BLUE).pack();

/* ---------- Бирка з підписом ---------- */
const SAY = [[-1, 2.75, 'Чого ти хочеш насправді?', RED], [4.0, 6.45, 'Наговори бажання голосом', RED], [6.8, 9.5, 'Бот запише кожне окремо', PLUM], [10.1, 13.4, 'Збулося? Вишивай!', BLUE], [14.7, 17.2, 'Зійти на Говерлу', BLUE, 'перший стібок на полотні'], [18.7, 23.35, 'Кожне стає стібком', GREEN], [23.6, 25.5, 'Сто бажань, одне полотно', RED], [25.75, 27.75, 'Яке збудеться першим?', BLUE], [27.95, 99, '@sto_bazhan_bot', RED, 'бот у Telegram']];
const tag = (g, t) => {
  for (const [a, b, text, hue, under] of SAY) {
    const inn = a < 0 ? 1 : spring(part(t, a, a + .7), .75), away = into(part(t, b, b + .28)); if (inn <= 0 || away >= 1) continue;
    g.save(); g.font = font(under ? 84 : 62); g.letterSpacing = under ? '-3px' : '-1.6px'; const tw = g.measureText(text).width, w = tw + (under ? 132 : 112), h = under ? 206 : 128, y = (under ? 1192 : 1218) + (1 - inn) * 260 + away * 260;
    g.translate(W / 2, y); g.rotate((1 - inn) * .12 - away * .08 + Math.sin(t * 1.6) * .004);
    g.save(); g.shadowColor = 'rgba(60,4,25,.32)'; g.shadowBlur = 34; g.shadowOffsetY = 14; g.fillStyle = PAPER; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 24); g.fill(); g.restore();
    const n = part(t, a + .15, a + .95); g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = hue; g.setLineDash([17, 12]); g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, a < 0 ? w : w * out(n), h); g.clip(); g.beginPath(); g.roundRect(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 14); g.stroke(); g.restore(); g.setLineDash([]);
    g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; let px = -tw / 2; const words = text.split(' '), base = under ? 14 : 21;
    words.forEach((word, i) => { const q = a < 0 ? 1 : out(part(t, a + .12 + i * .07, a + .52 + i * .07)); g.save(); g.beginPath(); g.rect(-w / 2, -h / 2 + 14, w, h - 28); g.clip(); g.globalAlpha = q; g.fillText(word, px, base + (1 - q) * 62); g.restore(); px += g.measureText(word + ' ').width; });
    if (under) { const q = out(part(t, a + .4, a + .9)); g.globalAlpha = q; g.fillStyle = '#7d4357'; g.font = font(42, 600); g.letterSpacing = '0px'; g.textAlign = 'center'; g.fillText(under, 0, 68 + (1 - q) * 20); }
    g.restore();
  }
};

/* ---------- Кадр ---------- */
const paint = (g, t) => {
  const c = camera(t); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; cloth(g, c);
  g.setTransform(c.z, 0, 0, c.z, W / 2 - c.x * c.z, H / 2 - c.y * c.z);
  const near = (y1, y2) => c.y + H / 2 / c.z > y1 && c.y - H / 2 / c.z < y2;
  if (near(ORN.y - 1300, ORN.y + 1000)) ornament(g, c, t);
  if (near(CARD.y - 300, HY + 1200)) hoops(g, c, t);
  flying(g, DIVE, RED, t > 20 ? 1 : t < 2.52 ? 0 : io(part(t, 2.5, 4.0)) * .999 + (t >= 4 ? .001 : 0), 8, 190);
  if (near(CARD.y - 320, CARD.y + 320)) card(g, t);
  if (near(T.y - 700, T.y + 640)) title(g, t);
  g.setTransform(1, 0, 0, 1, 0, 0); party(g, t); tag(g, t);
};
// Швидкі перегони розмиваються, як у справжній камері: кадр складається з кількох миттєвостей.
const soft = document.createElement('canvas'); soft.width = W; soft.height = H; const sg = soft.getContext('2d');
const frame = t => {
  const a = camera(t), b = camera(t + 1 / 60), jump = Math.abs(a.z - b.z) > .5 ? 0 : Math.hypot((a.x - b.x) * a.z, (a.y - b.y) * a.z) + Math.abs(a.z / b.z - 1) * 600, n = jump < 5 ? 1 : jump < 14 ? 4 : jump < 40 ? 8 : 16;
  if (n === 1) return paint(ctx, t);
  for (let i = 0; i < n; i++) { paint(sg, t + i / n / 60); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 / (i + 1); ctx.drawImage(soft, 0, 0); } ctx.globalAlpha = 1;
};
window.film = { DUR, frame, ready: Promise.all([600, 800].flatMap(w => [document.fonts.load(`${w} 40px Wix`, 'Їжак'), document.fonts.load(`${w} 40px Wix`, 'abc 1')])) };
if (new URLSearchParams(location.search).has('play')) window.film.ready.then(() => { const s = performance.now(); (function go() { frame((performance.now() - s) / 1000 % DUR); requestAnimationFrame(go); })(); });
