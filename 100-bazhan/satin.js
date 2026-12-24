// Вишивка гладдю: будь-яка пласка форма перетворюється на ряди ниток, які можна класти по одній.
const Satin = (() => {
  const TAU = Math.PI * 2, SIDE = 216, PAD = 8;

  /* ---------- Форми ---------- */
  const flat = d => {
    const polys = []; let cur, x = 0, y = 0, cmd = '', i = 0;
    const t = d.match(/[MLHVCQZ]|-?(?:\d*\.\d+|\d+)/g), num = () => +t[i++];
    while (i < t.length) {
      if (/[A-Z]/.test(t[i])) cmd = t[i++];
      if (cmd === 'M') { x = num(); y = num(); polys.push(cur = [[x, y]]); cmd = 'L'; }
      else if (cmd === 'L') { x = num(); y = num(); cur.push([x, y]); }
      else if (cmd === 'H') { x = num(); cur.push([x, y]); }
      else if (cmd === 'V') { y = num(); cur.push([x, y]); }
      else if (cmd === 'C') { const [a, b, c, e, X, Y] = [num(), num(), num(), num(), num(), num()]; for (let k = 1; k <= 14; k++) { const q = k / 14, p = 1 - q; cur.push([p ** 3 * x + 3 * p * p * q * a + 3 * p * q * q * c + q ** 3 * X, p ** 3 * y + 3 * p * p * q * b + 3 * p * q * q * e + q ** 3 * Y]); } x = X; y = Y; }
      else if (cmd === 'Q') { const [a, b, X, Y] = [num(), num(), num(), num()]; for (let k = 1; k <= 12; k++) { const q = k / 12, p = 1 - q; cur.push([p * p * x + 2 * p * q * a + q * q * X, p * p * y + 2 * p * q * b + q * q * Y]); } x = X; y = Y; }
      else if (cmd !== 'Z') i++;
    }
    return polys;
  };
  const E = (x, y, rx, ry = rx, rot = 0) => { const a = rot * TAU / 360, c = Math.cos(a), s = Math.sin(a); return { polys: [[...Array(44)].map((_, i) => { const p = Math.cos(i / 44 * TAU) * rx, q = Math.sin(i / 44 * TAU) * ry; return [x + p * c - q * s, y + p * s + q * c]; })] }; };
  const P = d => ({ polys: flat(d) });
  const B = (x, y, w, h, r = 0) => r ? P(`M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`) : P(`M${x} ${y}H${x + w}V${y + h}H${x}Z`);
  const S = (d, w) => ({ polys: flat(d), w });
  const O = (x, y, r, w) => { const o = E(x, y, r); o.polys[0].push(o.polys[0][0], o.polys[0][1]); return { ...o, w }; };
  // Дзеркало: той самий малюнок, повернутий в інший бік.
  const F = o => ({ ...o, polys: o.polys.map(p => p.map(([x, y]) => [200 - x, y])) });

  /* ---------- Стібки ---------- */
  const hatch = (polys, angle, gap, long) => {
    const a = angle * TAU / 360, c = Math.cos(a), s = Math.sin(a), out = [];
    const turned = polys.map(p => p.map(([x, y]) => [x * c + y * s, -x * s + y * c]));
    let low = 1e9, high = -1e9; for (const p of turned) for (const [, y] of p) { if (y < low) low = y; if (y > high) high = y; }
    for (let y = low + gap * .5, row = 0; y < high; y += gap, row++) {
      const cuts = [];
      for (const p of turned) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [x1, y1] = p[j], [x2, y2] = p[i]; if (y1 > y !== y2 > y) cuts.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1)); }
      cuts.sort((m, n) => m - n); const line = [];
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const from = cuts[i], to = cuts[i + 1]; if (to - from < gap * .3) continue;
        // Довга нитка провисла б, тому ряди діляться і зсуваються, як цегла.
        const marks = [from]; if (to - from > long * 1.35) for (let x = Math.ceil((from - row % 3 * long / 3) / long) * long + row % 3 * long / 3; x < to; x += long) if (x - from > long * .3 && to - x > long * .3) marks.push(x);
        marks.push(to);
        for (let k = 0; k + 1 < marks.length; k++) line.push([marks[k], marks[k + 1]]);
      }
      if (row & 1) line.reverse();
      for (const [m, n] of line) out.push([m * c - y * s, m * s + y * c, n * c - y * s, n * s + y * c]);
    }
    return out;
  };
  const ribbon = ({ polys, w }, gap) => {
    const out = [];
    for (const p of polys) {
      const thin = w <= 3.4, step = thin ? 6 : gap; let need = 0, last = null;
      for (let i = 1; i < p.length; i++) {
        const [x1, y1] = p[i - 1], [x2, y2] = p[i], len = Math.hypot(x2 - x1, y2 - y1); if (!len) continue;
        const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        while (need <= len) {
          const x = x1 + ux * need, y = y1 + uy * need;
          if (thin) { if (last) out.push([...last, x, y, w]); last = [x, y]; }
          else out.push([x - uy * w / 2 - ux * w * .16, y + ux * w / 2 - uy * w * .16, x + uy * w / 2 + ux * w * .16, y - ux * w / 2 + uy * w * .16]);
          need += step;
        }
        need -= len;
      }
      if (thin && last) { const [x, y] = p.at(-1); if (Math.hypot(x - last[0], y - last[1]) > .5) out.push([...last, x, y, w]); }
    }
    return out;
  };

  const mix = (a, b, k) => { const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16), f = n => Math.round((p >> n & 255) * (1 - k) + (q >> n & 255) * k); return `#${(1 << 24 | f(16) << 16 | f(8) << 8 | f(0)).toString(16).slice(1)}`; };
  const tones = new Map();
  const tone = (color, angle) => {
    const id = color + Math.round(angle); if (tones.has(id)) return tones.get(id);
    const sheen = .07 * Math.cos((angle - 25) * TAU / 180), of = k => k > 0 ? mix(color, '#ffffff', k) : mix(color, '#2a0016', -k);
    const list = [-.09, -.045, 0, .03, .065].map(k => of(k + sheen)); list.lit = of(.34 + sheen);
    tones.set(id, list); return list;
  };
  const sew = (g, [x1, y1, x2, y2, own], set, gap, n) => {
    const w = own || gap * 1.16, len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len, cap = Math.min(len * .35, w * .3);
    const ax = x1 + ux * cap, ay = y1 + uy * cap, bx = x2 - ux * cap, by = y2 - uy * cap;
    g.strokeStyle = 'rgba(42,0,20,.17)'; g.lineWidth = w * 1.3; g.beginPath(); g.moveTo(ax + w * .1, ay + w * .42); g.lineTo(bx + w * .1, by + w * .42); g.stroke();
    g.strokeStyle = set[(n * 7 + (n >> 3) * 3) % 5]; g.lineWidth = w; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    if (len < w * 1.6) return;
    g.strokeStyle = set.lit; g.globalAlpha = .5; g.lineWidth = w * .3; g.beginPath(); g.moveTo(ax + ux * len * .14, ay + uy * len * .14 - w * .2); g.lineTo(bx - ux * len * .2, by - uy * len * .2 - w * .2); g.stroke(); g.globalAlpha = 1;
  };

  /* ---------- Картинка ---------- */
  const plans = new Map();
  const plan = (id, gap) => {
    const key = id + gap; if (plans.has(key)) return plans.get(key);
    const scene = SCENES[id], list = [];
    [{ s: [[scene.bg, E(100, 100, 100), scene.tilt ?? 8]] }, ...scene.layers].forEach((layer, at) => layer.s.forEach(([color, form, angle = 0]) => {
      const set = tone(color, form.w ? 60 : angle), long = at ? 26 : 34;
      for (const seg of form.w ? ribbon(form, gap) : hatch(form.polys, angle, gap, long)) {
        const mx = (seg[0] + seg[2]) / 2 - 100, my = (seg[1] + seg[3]) / 2 - 100, reach = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]) / 2;
        if (Math.hypot(mx, my) - reach < 112) list.push({ at, seg, set, cost: at ? 1 : .45 });
      }
    }));
    let sum = 0; for (const x of list) x.end = sum += x.cost;
    const made = { list, sum, layers: [{}, ...scene.layers], scene }; plans.set(key, made); return made;
  };
  const sheetOf = px => { const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.setTransform(px / SIDE, 0, 0, px / SIDE, PAD * px / SIDE, PAD * px / SIDE); g.lineCap = 'round'; return [c, g]; };
  // Обшитий край. Його колір = нитка бажання.
  const rim = (g, color, gap, from, to) => {
    const set = tone(color, 40), n = Math.round(TAU * 101 / (gap * 1.02));
    for (let i = Math.round(from * n); i < Math.round(to * n); i++) { const a = i / n * TAU - 1.571, b = a + .035; sew(g, [100 + Math.cos(a) * 95.5, 100 + Math.sin(a) * 95.5, 100 + Math.cos(b) * 105, 100 + Math.sin(b) * 105], set, gap, i); }
  };
  // Робота в п'яльцях: to(p) докладає нитки до частки p, hem(колір, p) обшиває край.
  const job = (id, px, gap = 2) => {
    const { list, sum, layers } = plan(id, gap), sheets = layers.map(() => sheetOf(px)); let i = 0, edge, sewn = 0;
    const art = { id, px, layers, sheets: sheets.map(s => s[0]), border: null, boxes: null, total: list.length,
      to(p) { const stop = p >= 1 ? 1e9 : p * sum; while (i < list.length && list[i].end <= stop) { const x = list[i]; sew(sheets[x.at][1], x.seg, x.set, gap, i); i++; } return art; },
      hem(color, p = 1) { edge ??= sheetOf(px); art.border = edge[0]; if (p > sewn) { rim(edge[1], color, Math.max(gap, 2), sewn, p); sewn = p; } return art; },
      // Готова робота легшає: нерухомі шари зливаються, рухомі обрізаються до своїх меж.
      pack() {
        const k = px / SIDE, out = [], boxes = [], kept = [];
        art.sheets.forEach((c, at) => {
          if (!layers[at].m && out.length && !kept[kept.length - 1].m) { const q = out[out.length - 1].getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.drawImage(c, 0, 0); c.width = c.height = 0; return; }
          if (!layers[at].m) { out.push(c); boxes.push(null); kept.push(layers[at]); return; }
          let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; for (const s of list) if (s.at === at) { const [a, b, d, e] = s.seg; x1 = Math.min(x1, a, d); x2 = Math.max(x2, a, d); y1 = Math.min(y1, b, e); y2 = Math.max(y2, b, e); }
          if (x1 > x2) { c.width = c.height = 0; return; }
          const X = Math.max(0, Math.floor((x1 + PAD - 5) * k)), Y = Math.max(0, Math.floor((y1 + PAD - 5) * k)), W = Math.min(px, Math.ceil((x2 + PAD + 5) * k)) - X, H = Math.min(px, Math.ceil((y2 + PAD + 5) * k)) - Y, d = document.createElement('canvas');
          d.width = W; d.height = H; d.getContext('2d').drawImage(c, -X, -Y); c.width = c.height = 0; out.push(d); boxes.push([X / k - PAD, Y / k - PAD, W / k, H / k]); kept.push(layers[at]);
        });
        // Нерухомі шари одразу вирізані по колу, щоб не робити цього в кожному кадрі.
        out.forEach((c, i) => { if (boxes[i]) return; const q = c.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'destination-in'; q.beginPath(); q.arc(px / 2, px / 2, 100 * k, 0, 7); q.fill(); q.globalCompositeOperation = 'source-over'; });
        art.sheets = out; art.boxes = boxes; art.layers = kept; return art;
      },
      free() { for (const c of [...art.sheets, art.border]) if (c) c.width = c.height = 0; },
      get head() { const x = list[Math.min(i, list.length - 1)]; return x.seg; }, get at() { return i; },
      get color() { return list[Math.min(i, list.length - 1)].set[2]; } };
    return art;
  };
  const fine = px => px < 200 ? 3.6 : px < 380 ? 2.7 : 2;
  const art = (id, px, color) => job(id, Math.min(840, Math.ceil(px)), fine(px)).to(1).hem(color);
  // Готова нашивка одним шаром, для списків і листівок.
  const ready = new Map();
  const patch = (id, px, color) => {
    px = Math.ceil(px); const key = id + px + color;
    if (!ready.has(key)) {
      if (ready.size > 160) ready.delete(ready.keys().next().value);
      const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'), a = art(id, px, color);
      draw(g, a, px / 2, px / 2, px / SIDE * 100); a.free(); ready.set(key, c);
    }
    return ready.get(key);
  };

  // Клаптики для свята: сердечка, зірки, листки й ґудзики, теж вишиті.
  const SHAPES = {
    heart: P('M22 38C-6 20 4 2 22 13C40 2 50 20 22 38Z'), star: P('M22 3L27 16L41 17L30 26L34 40L22 32L10 40L14 26L3 17L17 16Z'),
    leaf: P('M4 40C2 16 18 4 40 4C40 26 28 42 4 40Z'), button: E(22, 22, 19),
  };
  const scraps = new Map();
  const scrap = (kind, color, px) => {
    const key = kind + color + px; if (scraps.has(key)) return scraps.get(key);
    const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.scale(px / 44, px / 44); g.lineCap = 'round';
    const angle = kind === 'leaf' ? 100 : 35, set = tone(color, angle); hatch(SHAPES[kind].polys, angle, 4, 40).forEach((seg, i) => sew(g, seg, set, 4, i));
    if (kind === 'button') {
      g.strokeStyle = mix(color, '#2a0016', .3); g.lineWidth = 2.4; g.beginPath(); g.arc(22, 22, 14, 0, 7); g.stroke();
      g.fillStyle = 'rgba(42,0,20,.7)'; for (const [x, y] of [[17, 17], [27, 17], [17, 27], [27, 27]]) { g.beginPath(); g.arc(x, y, 2.7, 0, 7); g.fill(); }
      g.strokeStyle = mix(color, '#ffffff', .7); g.lineWidth = 2.6; g.beginPath(); g.moveTo(17, 17); g.lineTo(27, 27); g.moveTo(27, 17); g.lineTo(17, 27); g.stroke();
    }
    scraps.set(key, c); return c;
  };

  // Кожен шар рухається по-своєму, коли картинка оживає.
  const move = (g, l, t, k) => {
    if (!l.m) return;
    const [x, y] = l.at || [100, 100], v = l.v || 1, amp = (l.k ?? 1) * k, wave = Math.sin(t * v * 2 + (l.ph || 0) * TAU), about = f => { g.translate(x, y); f(); g.translate(-x, -y); };
    if (l.m === 'bob') g.translate(0, wave * amp);
    else if (l.m === 'drift') g.translate(wave * amp, 0);
    else if (l.m === 'sway') about(() => g.rotate(wave * amp));
    else if (l.m === 'spin') about(() => g.rotate(t * v * k));
    else if (l.m === 'pulse') about(() => { const z = 1 + Math.max(0, wave) ** 3 * amp; g.scale(z, z); });
    else if (l.m === 'flick') about(() => g.scale(1 + Math.sin(t * 19) * amp * .25, 1 + (Math.sin(t * 27) + Math.sin(t * 17)) * amp * .5));
    else if (l.m === 'wave') about(() => g.transform(1, wave * amp * .3, wave * amp, 1, 0, 0));
    else if (l.m === 'blink') g.globalAlpha *= 1 - k * (.5 - .5 * wave) * (l.k ?? 1);
    else if (l.m === 'hop') { const q = Math.abs(Math.sin(t * v * 2)); about(() => { g.translate(0, -q * amp); g.rotate(-q * amp * .008); }); }
    else { // rise, fall: шматочок пливе, тане і починає спочатку
      const q = ((t * v * .32 + (l.ph || 0)) % 1 + 1) % 1, way = l.m === 'rise' ? -1 : 1;
      g.translate(Math.sin(q * 5 + (l.ph || 0) * 9) * 5 * k, (q - .3) * amp * way); g.globalAlpha *= 1 - k + k * Math.min(1, Math.sin(q * Math.PI) * 1.7);
    }
  };
  const draw = (g, a, cx, cy, r, t = 0, live = 0) => {
    const z = r / 100;
    g.save(); g.translate(cx - 100 * z, cy - 100 * z); g.scale(z, z);
    g.save(); let cut = false; const clip = () => { cut = true; g.beginPath(); g.arc(100, 100, 100, 0, 7); g.clip(); };
    if (!a.boxes) clip();
    a.sheets.forEach((c, i) => { if (!cut && a.boxes[i]) clip(); g.save(); if (live) move(g, a.layers[i], t, live); const b = a.boxes?.[i]; b ? g.drawImage(c, ...b) : g.drawImage(c, -PAD, -PAD, SIDE, SIDE); g.restore(); });
    g.restore();
    if (a.border) g.drawImage(a.border, -PAD, -PAD, SIDE, SIDE);
    g.restore();
  };
  // Ескіз: перебита на тканину картинка, яку ще треба вишити.
  const sketch = (g, id, cx, cy, r, cloth, ink, wide = 1.1, k = .3) => {
    const scene = SCENES[id], z = r / 100;
    g.save(); g.translate(cx - 100 * z, cy - 100 * z); g.scale(z, z); g.beginPath(); g.arc(100, 100, 100, 0, 7); g.clip();
    g.fillStyle = mix(cloth, scene.bg, k * .75); g.fillRect(0, 0, 200, 200);
    g.lineJoin = g.lineCap = 'round';
    for (const l of scene.layers) for (const [color, form] of l.s) {
      g.beginPath(); for (const p of form.polys) p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      if (form.w) { g.strokeStyle = mix(cloth, color, k * 1.5); g.lineWidth = Math.max(form.w * .8, wide * 1.4); g.stroke(); continue; }
      g.closePath(); g.fillStyle = mix(cloth, color, k); g.fill('evenodd'); g.strokeStyle = ink; g.lineWidth = wide; g.stroke();
    }
    g.restore();
  };
  return { E, P, B, S, O, F, job, art, patch, scrap, draw, sketch, mix, size: r => r * SIDE / 100 };
})();
