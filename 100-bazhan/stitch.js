// Полотно: візерунок зі 100 місць. Одне бажання = один стібок, повторений по колу (1, 4 або 8 хрестиків).
const Stitch = (() => {
  const key = (x, y) => x + ',' + y;

  // Восьма частина візерунка (0 <= y <= x), впорядкована від серця назовні.
  const seeds = (() => {
    const all = new Map();
    const add = (x, y, part, rank) => {
      if (y >= 0 && y <= x && !all.has(key(x, y))) all.set(key(x, y), { x, y, part, rank });
    };
    add(0, 0, 'heart', 0);
    for (let y = 1; y <= 7; y++) for (let i = 1; i <= 7; i++) add(y + i, y, 'petal', 2 * y + i - (i === 1 || y === 1 ? .5 : 0));
    for (let y = 0; y <= 3; y++) for (let x = 9; x <= 15; x++) if (Math.abs(x - 12) + y <= 3) add(x, y, 'bud', 30 + x);
    for (let y = 9; y <= 14; y++) for (let x = y; x <= y + 1; x++) add(x, y, 'twig', 50 + x + y);
    [[12, 9], [13, 9], [14, 10], [15, 10], [13, 10], [15, 11]].forEach(([x, y]) => add(x, y, 'twig', 50 + x + y));
    [[17, 0], [18, 0], [18, 1], [17, 1], [18, 2]].forEach(([x, y]) => add(x, y, 'rim', 90 + x + y));
    [[16, 3], [16, 4], [17, 4], [17, 5], [18, 5], [17, 6], [18, 6], [16, 5], [16, 6], [16, 7], [17, 7]].forEach(([x, y]) => add(x, y, 'rim', 95 + x + y));
    return [...all.values()].sort((a, b) => a.rank - b.rank);
  })();

  const orbits = seeds.map(({ x, y }) => {
    const set = new Set();
    for (const [a, b] of [[x, y], [y, x]]) for (const i of [1, -1]) for (const j of [1, -1]) set.add(key(a * i, b * j));
    return [...set].map(s => s.split(',').map(Number)).sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
  });

  const cells = new Map();
  orbits.forEach((list, slot) => list.forEach(([x, y]) => cells.set(key(x, y), { slot, part: seeds[slot].part })));

  // Хто з ким межує: потрібно, щоб однакові нитки збиралися разом.
  const near = orbits.map((list, slot) => {
    const score = new Map();
    for (const [x, y] of list) for (const [dx, dy, k] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, .6], [1, -1, .6], [-1, 1, .6], [-1, -1, .6]]) {
      const c = cells.get(key(x + dx, y + dy));
      if (c && c.slot !== slot) score.set(c.slot, (score.get(c.slot) || 0) + k / list.length);
    }
    return [...score];
  });
  // Розкладає здійснені по місцях: полотно росте від серця, а стібок обирає серед найближчих вільних місце біля своєї нитки.
  const settle = (done, open = []) => {
    const place = Array(orbits.length), left = orbits.map((_, i) => i);
    for (const w of done) {
      let best = 0, top = -1;
      left.slice(0, 11).forEach((slot, i) => {
        const v = near[slot].reduce((sum, [n, k]) => sum + (place[n]?.thread === w.thread ? k : 0), 0) - i * .04;
        if (v > top) { top = v; best = i; }
      });
      place[left.splice(best, 1)[0]] = w;
    }
    open.forEach((w, i) => place[left[i]] = w);
    return place;
  };

  // Контур навколо пелюсток.
  const edges = [];
  for (const [k, c] of cells) {
    const [x, y] = k.split(',').map(Number);
    for (const [dx, dy, a, b, p, q] of [[1, 0, 1, 0, 1, 1], [-1, 0, 0, 0, 0, 1], [0, 1, 0, 1, 1, 1], [0, -1, 0, 0, 1, 0]]) {
      const other = cells.get(key(x + dx, y + dy));
      if (!other || other.part !== c.part) edges.push([x + a, y + b, x + p, y + q, c.slot]);
    }
  }

  const tint = (hex, k) => {
    const n = parseInt(hex.slice(1), 16);
    const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
    return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`;
  };
  const isPale = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) + (n >> 8 & 255) + (n & 255) > 690; };

  const line = (g, x1, y1, x2, y2, color, width) => {
    g.strokeStyle = color; g.lineWidth = width;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  };

  // Маленький хрестик, намальований один раз і далі скопійований.
  const cache = new Map();
  const sprite = (color, px) => {
    const id = color + px;
    if (cache.has(id)) return cache.get(id);
    const c = document.createElement('canvas'); const pad = Math.ceil(px * .25);
    c.width = c.height = px + pad * 2; c.pad = pad;
    const g = c.getContext('2d'); g.translate(pad, pad); g.lineCap = 'round';
    const m = px * .16, w = px * .34, e = px - m, d = px * .09;
    const low = isPale(color) ? '#e3c3cf' : tint(color, -.2);
    line(g, m, e + d, e, m + d, 'rgba(50,0,18,.22)', w);
    line(g, m, m + d, e, e + d, 'rgba(50,0,18,.22)', w);
    line(g, m, e, e, m, low, w);
    if (px > 22) line(g, m, e - w * .22, e - w * .22, m, isPale(color) ? '#f6e4ea' : tint(color, .12), w * .16);
    if (isPale(color)) line(g, m + d * .5, m + d, e - d * .2, e + d * .4, '#d9b3c1', w);
    line(g, m, m, e, e, color, w);
    if (!isPale(color)) line(g, m + w * .22, m, e, e - w * .22, tint(color, .42), w * .22);
    if (px > 22) {
      line(g, m - w * .1, m + w * .22, e - w * .28, e + w * .02, isPale(color) ? '#ead0d9' : tint(color, -.14), w * .1);
    }
    cache.set(id, c);
    return c;
  };
  const cross = (g, x, y, s, color, dpr, scale = 1) => {
    const px = Math.max(4, Math.round(s * dpr)), im = sprite(color, px);
    const size = im.width / px * s * scale;
    g.drawImage(im, x + s / 2 - size / 2, y + s / 2 - size / 2, size, size);
  };

  // Тканина: дірочки на перетинах.
  const cloth = (g, w, h, s, ox, oy, color) => {
    g.fillStyle = color;
    const r = Math.max(.9, s * .09);
    g.beginPath();
    for (let y = ((oy % s) + s) % s; y <= h; y += s) for (let x = ((ox % s) + s) % s; x <= w; x += s) {
      g.moveTo(x + r, y); g.arc(x, y, r, 0, 7);
    }
    g.fill();
  };

  // slots[i] = { color, done } або undefined, якщо місце вільне.
  const ornament = (g, o) => {
    const { cx, cy, s, slots, look, dpr, skip, pop } = o;
    const x0 = cx - s / 2, y0 = cy - s / 2;
    g.lineCap = 'round';
    for (const pass of [0, 1]) {
      g.strokeStyle = pass ? look.seam : look.pencil; g.lineWidth = pass ? Math.max(.9, s * .105) : Math.max(.8, s * .09);
      g.beginPath();
      for (const [a, b, c, d, slot] of edges) {
        const done = slots[slot]?.done && slot !== skip;
        if (!!done !== !!pass) continue;
        const t = .16, X = x0 + a * s, Y = y0 + b * s, P = x0 + c * s, Q = y0 + d * s;
        g.moveTo(X + (P - X) * t, Y + (Q - Y) * t); g.lineTo(P - (P - X) * t, Q - (Q - Y) * t);
      }
      g.stroke();
    }
    orbits.forEach((list, slot) => {
      const w = slots[slot]; if (!w) return;
      if (w.done) {
        if (slot === skip) return;
        for (const [x, y] of list) cross(g, x0 + x * s, y0 + y * s, s, w.color, dpr, pop ? pop(x, y, slot) : 1);
      } else {
        g.strokeStyle = w.color; g.globalAlpha = look.pencilAlpha; g.lineWidth = Math.max(1, s * .11);
        g.beginPath();
        for (const [x, y] of list) {
          const X = x0 + x * s, Y = y0 + y * s, a = s * .3, b = s * .7;
          g.moveTo(X + a, Y + a); g.lineTo(X + b, Y + b); g.moveTo(X + b, Y + a); g.lineTo(X + a, Y + b);
        }
        g.stroke(); g.globalAlpha = 1;
      }
    });
  };

  // Вишиті цифри 3x5 і вигук «Є!».
  const FONT = {
    0: '###|#.#|#.#|#.#|###', 1: '.#.|##.|.#.|.#.|###', 2: '###|..#|###|#..|###', 3: '###|..#|.##|..#|###',
    4: '#.#|#.#|###|..#|..#', 5: '###|#..|###|..#|###', 6: '###|#..|###|#.#|###', 7: '###|..#|..#|.#.|.#.',
    8: '###|#.#|###|#.#|###', 9: '###|#.#|###|..#|###',
    yes: '..#####...###|.#######..###|###...###.###|##.....##.###|##........###|######....###|######....###|##.........#.|##.....##....|###...###.###|.#######..###|..#####...###',
  };
  const glyph = name => FONT[name].split('|').flatMap((row, y) => [...row].flatMap((c, x) => c === '#' ? [[x, y]] : []));
  const digits = n => String(n).split('').flatMap((d, i) => glyph(d).map(([x, y]) => [x + i * 4, y]));

  // Справжня нитка великим планом: p від 0 до 1 показує, скільки вже протягнуто.
  const thread = (g, x1, y1, x2, y2, w, color, p = 1) => {
    if (p <= 0) return;
    const X = x1 + (x2 - x1) * p, Y = y1 + (y2 - y1) * p, len = Math.hypot(X - x1, Y - y1), a = Math.atan2(Y - y1, X - x1);
    const pale = isPale(color);
    g.save(); g.translate(x1, y1); g.rotate(a); g.lineCap = 'round';
    line(g, 0, w * .2, len, w * .2, 'rgba(50,0,18,.2)', w);
    line(g, 0, 0, len, 0, pale ? '#e9ccd6' : tint(color, -.16), w);
    g.save(); g.beginPath(); g.roundRect(-w / 2, -w / 2, len + w, w, w / 2); g.clip();
    for (let i = -w; i < len + w; i += w * .3) {
      g.beginPath(); g.moveTo(i, w / 2); g.bezierCurveTo(i + w * .28, w * .2, i + w * .42, -w * .2, i + w * .7, -w / 2);
      g.strokeStyle = pale ? '#ffffff' : tint(color, .1); g.lineWidth = w * .17; g.stroke();
    }
    g.fillStyle = pale ? 'rgba(255,255,255,.55)' : tint(color, .5); g.globalAlpha = pale ? 1 : .35;
    g.fillRect(-w / 2, -w * .3, len + w, w * .14);
    g.restore(); g.restore();
  };

  // Шукає, у яке місце влучив дотик.
  const hit = (x, y) => {
    let best = null, far = 2.2;
    for (const [k, c] of cells) {
      const [a, b] = k.split(',').map(Number), d = Math.hypot(a - x, b - y);
      if (d < far) { far = d; best = c.slot; }
    }
    return best;
  };

  // Готує canvas під екран: повертає контекст і розміри в css-пікселях.
  const fit = (canvas, w, h) => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, dpr };
  };

  return { orbits, cells, cross, cloth, ornament, digits, glyph, thread, line, hit, fit, tint, isPale, settle };
})();
