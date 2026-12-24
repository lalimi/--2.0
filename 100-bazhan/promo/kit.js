// Спільне для ролика: рух, нитки, голка, назва гладдю.
const W = 1080, H = 1350, TAU = Math.PI * 2;
const INK = '#3b0716', RED = '#e0142f', BLUE = '#2a3fd0', SUN = '#ffb000', PLUM = '#7a0c33', GREEN = '#0b8a5f', PINK = '#ffbfd2', PAPER = '#ffffff';
const LOOK = { cloth: PINK, hole: 'rgba(120,10,50,.22)', lit: 'rgba(255,255,255,.3)', dim: 'rgba(255,255,255,.13)', shade: 'rgba(170,20,80,.05)', seam: '#5a0725', pencil: 'rgba(122,12,51,.4)', pencilAlpha: .5, number: RED };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, part = (t, a, b) => clamp((t - a) / (b - a));
const io = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, out = k => 1 - (1 - k) ** 4, into = k => k ** 3;
const spring = (k, bounce = 1) => k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6.2 * k) * Math.cos(k * 11 * bounce) * (1 - k * .3);
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- Криві ---------- */
const smooth = (pts, step = 2) => { // Catmull-Rom із рівним кроком
  const raw = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 16; k++) { const q = k / 16, f = n => .5 * (2 * b[n] + (c[n] - a[n]) * q + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * q * q + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * q ** 3); raw.push([f(0), f(1)]); }
  }
  raw.push(pts.at(-1)); return even(raw, step);
};
const even = (raw, step) => { const res = [raw[0]]; let need = step; for (let i = 1; i < raw.length; i++) { const [x1, y1] = raw[i - 1], [x2, y2] = raw[i], len = Math.hypot(x2 - x1, y2 - y1); while (need <= len) { const k = need / len; res.push([x1 + (x2 - x1) * k, y1 + (y2 - y1) * k]); need += step; } need -= len; } return res; };
const bez = (a, b, c, d, n = 60) => [...Array(n + 1)].map((_, i) => { const q = i / n, p = 1 - q; return [p ** 3 * a[0] + 3 * p * p * q * b[0] + 3 * p * q * q * c[0] + q ** 3 * d[0], p ** 3 * a[1] + 3 * p * p * q * b[1] + 3 * p * q * q * c[1] + q ** 3 * d[1]]; });

/* ---------- Нитка й голка ---------- */
const thread = (g, pts, paint, w, k = 1, from = 0) => {
  const a = Math.floor(from * (pts.length - 1)), end = k * (pts.length - 1), n = Math.floor(end); if (end - a < .05) return pts[a];
  const cut = pts.slice(a, n + 1); if (n < pts.length - 1) { const f = end - n; cut.push([lerp(pts[n][0], pts[n + 1][0], f), lerp(pts[n][1], pts[n + 1][1], f)]); }
  const go = (dx, dy) => { g.beginPath(); cut.forEach(([x, y], i) => i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)); };
  g.save(); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; go(w * .25, w * .7); g.strokeStyle = 'rgba(50,0,18,.15)'; g.stroke();
  go(0, 0); g.strokeStyle = Satin.mix(paint, '#2a0016', .24); g.lineWidth = w * 1.12; g.stroke(); g.strokeStyle = paint; g.lineWidth = w * .82; g.stroke();
  go(-w * .1, -w * .16); g.setLineDash([w * .8, w * .75]); g.lineCap = 'butt'; g.strokeStyle = Satin.mix(paint, '#ffffff', .42); g.lineWidth = w * .3; g.stroke(); g.restore();
  return cut.at(-1);
};
const needle = (g, x, y, angle, long, paint, dive = 0) => {
  g.save(); g.translate(x, y); g.rotate(angle);
  g.save(); g.rotate(.42); g.fillStyle = 'rgba(50,0,18,.16)'; g.beginPath(); g.ellipse(long * .46, 0, long * .42 * (1 - dive * .3), long * .022, 0, 0, 7); g.fill(); g.restore();
  g.beginPath(); g.rect(0, -40, long * 1.4, 80); g.clip(); g.translate(-dive * long * .34, 0);
  const w = long * .036, steel = g.createLinearGradient(0, -w, 0, w); steel.addColorStop(0, '#8b96a3'); steel.addColorStop(.3, '#ffffff'); steel.addColorStop(.62, '#cfd6de'); steel.addColorStop(1, '#5f6a76');
  g.fillStyle = steel; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(long * .2, -w * .8, long * .5, -w, long * .84, -w * 1.15); g.bezierCurveTo(long * .97, -w * 1.5, long, -w * .8, long, 0); g.bezierCurveTo(long, w * .8, long * .97, w * 1.5, long * .84, w * 1.15); g.bezierCurveTo(long * .5, w, long * .2, w * .8, 0, 0); g.fill();
  g.fillStyle = INK; g.beginPath(); g.ellipse(long * .9, 0, long * .06, w * .62, 0, 0, 7); g.fill();
  g.strokeStyle = paint; g.lineWidth = w * 1.25; g.lineCap = 'round'; g.beginPath(); g.moveTo(long * .9, w * .3); g.lineTo(long * .93, w * 2); g.stroke(); g.restore();
};
// Голка разом із хвостом нитки, що провисає від вушка до останнього стібка.
const sewing = (g, x, y, long, paint, t, dive, w = 6, tail = 1) => {
  const angle = -.92 + Math.sin(t * 5) * .05, far = long * (.9 - dive * .34), ex = x + Math.cos(angle) * far, ey = y + Math.sin(angle) * far, sag = long * (.75 + Math.sin(t * 3.1) * .12);
  if (tail) thread(g, bez([x, y], [x + long * .2, y + sag * .55], [ex + long * .55 + Math.sin(t * 2.3) * 14, ey + sag], [ex, ey]), paint, w);
  needle(g, x, y, angle, long, paint, dive);
};

/* ---------- Назва ---------- */
const NAME = [
  [[92, 168], [94, 153], [84, 143], [66, 143], [50, 162], [43, 190], [47, 211], [60, 225], [80, 227], [100, 221], [118, 211], [131, 201]],
  [[146, 138], [137, 156], [132, 185], [131, 225]],
  [[132, 206], [145, 188], [158, 166], [172, 152], [185, 148], [193, 157], [190, 185], [188, 225]],
  [[190, 206], [203, 188], [216, 166], [231, 152], [244, 148], [251, 158], [247, 185], [245, 208], [251, 224], [266, 226], [282, 217], [298, 204]],
  [[347, 151], [330, 143], [311, 151], [300, 172], [297, 197], [304, 217], [322, 227], [341, 221], [354, 204], [359, 180], [352, 156], [340, 146], [343, 166], [358, 181], [380, 182], [402, 174]],
  [[541, 39], [522, 50], [500, 55], [485, 62], [481, 76], [490, 95], [510, 117], [523, 146], [527, 175], [523, 200], [510, 219], [490, 227], [472, 218], [464, 195], [467, 167], [482, 149], [502, 146], [517, 156], [524, 174], [537, 184], [555, 184], [572, 181]],
  [[632, 151], [616, 142], [598, 149], [580, 170], [571, 195], [576, 217], [590, 227], [607, 220], [623, 202], [632, 176], [636, 149]],
  [[637, 145], [631, 172], [627, 200], [632, 220], [645, 226], [660, 223], [675, 214]],
  [[688, 159], [692, 147], [704, 144], [717, 152], [724, 175], [720, 200], [708, 219], [692, 227], [679, 220], [676, 207], [682, 196]],
  [[754, 139], [748, 158], [746, 190], [744, 226]],
  [[815, 170], [818, 156], [808, 144], [792, 146], [778, 165], [771, 192], [776, 213], [790, 226], [808, 226], [826, 218], [843, 208]],
  [[903, 151], [887, 142], [869, 149], [851, 170], [842, 195], [847, 217], [861, 227], [878, 220], [894, 202], [903, 176], [907, 149]],
  [[908, 145], [902, 172], [898, 200], [903, 220], [916, 226], [932, 222], [952, 212]],
  [[969, 138], [960, 158], [956, 185], [954, 226]],
  [[957, 183], [982, 184], [1007, 183]],
  [[1021, 140], [1013, 165], [1007, 190], [1008, 214], [1018, 226], [1033, 222], [1048, 212], [1063, 203]],
  [[1085, 137], [1073, 151], [1067, 180], [1064, 205], [1072, 221], [1092, 227], [1112, 222], [1125, 205], [1126, 187], [1115, 175], [1098, 175], [1080, 183], [1068, 189]],
];
const nameStitches = (k, gap, wide) => { // два рядки, центр у (0, 0)
  const all = [];
  NAME.forEach((s, n) => {
    const top = n < 5, [mx, my] = top ? [222, 185 + 128] : [795, 133 - 62], line = smooth(s.map(([x, y]) => [(x - mx) * k, (y - my) * k]), gap); let turn = 0;
    line.forEach(([x, y], i) => { const [x1, y1] = line[Math.max(0, i - 3)], [x2, y2] = line[Math.min(line.length - 1, i + 3)], d = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / d, uy = (y2 - y1) / d, edge = Math.min(1, .62 + Math.min(i, line.length - 1 - i) * gap / wide), h = wide / 2 * edge, z = wide * .16; all.push({ x, y, n, a: Math.atan2(uy, ux), seg: [x - uy * h - ux * z, y + ux * h - uy * z, x + uy * h + ux * z, y - ux * h + uy * z] }); });
  });
  return all;
};
const tone = (color, angle) => { const sheen = .09 * Math.cos((angle - .44) * 2), of = q => q > 0 ? Satin.mix(color, '#ffffff', q) : Satin.mix(color, '#2a0016', -q), l = [-.11, -.05, 0, .03, .07].map(q => of(q + sheen)); l.lit = of(.4 + sheen); return l; };
const stitch = (g, [x1, y1, x2, y2], set, w, n) => {
  g.strokeStyle = 'rgba(42,0,20,.16)'; g.lineWidth = w * 1.5; g.beginPath(); g.moveTo(x1 + w * .4, y1 + w * 1.1); g.lineTo(x2 + w * .4, y2 + w * 1.1); g.stroke();
  g.strokeStyle = set[(n * 7 + (n >> 3) * 3) % 5]; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  g.strokeStyle = set.lit; g.globalAlpha = .55; g.lineWidth = w * .3; g.beginPath(); g.moveTo(lerp(x1, x2, .2), lerp(y1, y2, .2) - w * .2); g.lineTo(lerp(x1, x2, .72), lerp(y1, y2, .72) - w * .2); g.stroke(); g.globalAlpha = 1;
};
// Полотнинка, на якій назва росте стібок за стібком.
const lettering = (color, k = 1.24, wide = 33, gap = 3.6) => {
  const list = nameStitches(k, gap, wide), c = document.createElement('canvas'), z = 1.5; c.width = 1000 * z; c.height = 640 * z; const g = c.getContext('2d'); g.setTransform(z, 0, 0, z, 500 * z, 320 * z); g.lineCap = 'round'; let at = 0;
  return { list, to(p) { const end = Math.round(p * list.length); if (end < at) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); at = 0; } for (; at < end; at++) stitch(g, list[at].seg, tone(color, list[at].a), gap * 1.18, at); return this; }, get head() { return list[clamp(at, 0, list.length - 1)]; }, draw(q, x, y, s = 1) { q.drawImage(c, x - 500 * s, y - 320 * s, 1000 * s, 640 * s); } };
};
const shade = (g, x, y, r, a = .3) => { const s = g.createRadialGradient(x, y, r * .82, x, y, r * 1.17); s.addColorStop(0, `rgba(60,4,25,${a})`); s.addColorStop(1, 'rgba(60,4,25,0)'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r * 1.17, 0, 7); g.fill(); };
const wood = (g, x, y, R) => {
  const u = R / 120, r = R + 6.5 * u, arc = (rad, a = 0, b = 7) => { g.beginPath(); g.arc(x, y, rad, a, b); };
  g.save(); g.lineCap = 'round'; g.save(); g.shadowColor = 'rgba(60,4,25,.42)'; g.shadowBlur = 14 * u; g.shadowOffsetY = 6 * u; g.strokeStyle = '#b87a3f'; g.lineWidth = 13 * u; arc(r); g.stroke(); g.restore();
  g.strokeStyle = 'rgba(70,4,28,.2)'; g.lineWidth = 6 * u; arc(R - u); g.stroke();
  const brass = g.createLinearGradient(0, y - r - 20 * u, 0, y - r); brass.addColorStop(0, '#ffe9a8'); brass.addColorStop(.5, '#e0a93a'); brass.addColorStop(1, '#8f5f14');
  g.fillStyle = brass; g.beginPath(); g.roundRect(x - 22 * u, y - r - 14 * u, 42 * u, 5.5 * u, 2.5 * u); g.fill();
  const tan = g.createLinearGradient(x - R, y - R, x + R, y + R); tan.addColorStop(0, '#f8dcae'); tan.addColorStop(.45, '#e2b073'); tan.addColorStop(1, '#bd8145'); g.strokeStyle = tan; g.lineWidth = 13 * u; arc(r); g.stroke();
  for (let i = 0; i < 46; i++) { const a = i * 2.4, q = r + (-5.6 + (i * 7 % 23) / 23 * 11.2) * u; g.strokeStyle = i % 3 ? 'rgba(120,68,24,.2)' : 'rgba(255,240,214,.4)'; g.lineWidth = .7 * u; arc(q, a, a + .4 + i % 5 * .22); g.stroke(); }
  g.strokeStyle = 'rgba(96,48,14,.5)'; g.lineWidth = 1.1 * u; arc(R + 4.8 * u); g.stroke(); g.strokeStyle = 'rgba(255,244,222,.6)'; g.lineWidth = .9 * u; arc(R + 5.8 * u); g.stroke(); arc(r + 6 * u); g.stroke();
  g.fillStyle = tan; for (const dx of [-13, 3]) { g.beginPath(); g.roundRect(x + dx * u, y - r - 18 * u, 10 * u, 20 * u, 3 * u); g.fill(); g.strokeStyle = 'rgba(96,48,14,.45)'; g.lineWidth = .8 * u; g.stroke(); }
  g.fillStyle = brass; g.beginPath(); g.roundRect(x + 18 * u, y - r - 19 * u, 9 * u, 15.5 * u, 2.5 * u); g.fill(); g.restore();
};
