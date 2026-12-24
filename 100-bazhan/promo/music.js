// Музика й звуки ролика: усе синтезоване тут, чужих записів немає. 120 ударів на хвилину, 16 тактів.
const music = async () => {
  const SR = 48000, c = new OfflineAudioContext(2, SR * 32, SR), hz = n => 440 * 2 ** ((n - 69) / 12);
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const squeeze = c.createDynamicsCompressor(); squeeze.threshold.value = -14; squeeze.ratio.value = 3.2; squeeze.attack.value = .006; squeeze.release.value = .16; squeeze.connect(c.destination);
  const main = gain(.62, squeeze), hall = c.createConvolver(), wet = gain(.24, squeeze), send = gain(1, hall); hall.connect(wet);
  { const n = SR * 1.7, ir = c.createBuffer(2, n, SR); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (rand() * 2 - 1) * (1 - i / n) ** 3.4; } hall.buffer = ir; }
  const band = gain(1, main), hits = gain(1, main), small = gain(1, main); band.connect(gain(.35, send)); hits.connect(gain(.7, send)); small.connect(gain(.5, send));
  const hiss = c.createBuffer(1, SR * 3, SR); { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1; }
  const noise = (t, dur) => { const s = c.createBufferSource(); s.buffer = hiss; s.start(t, rand(), dur); return s; };
  const env = (t, peak, dur, a = .003) => { const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0005, t + dur); return g; };
  const pan = (v, to) => { const p = c.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
  const tone = (to, note, t, dur, vel, type = 'sine', k = 1) => { const o = c.createOscillator(), g = env(t, vel, dur); o.type = type; o.frequency.value = hz(note) * k; o.connect(g).connect(to); o.start(t); o.stop(t + dur + .02); };
  // Інструменти
  const mallet = (note, t, vel, p = 0) => { const to = pan(p, band); tone(to, note, t, .55, vel); tone(to, note, t, .09, vel * .4, 'sine', 3.93); tone(to, note, t, .05, vel * .16, 'triangle', 9.2); };
  const pizz = (note, t, vel, p = 0) => { const o = c.createOscillator(), f = c.createBiquadFilter(), g = env(t, vel, .26); o.type = 'sawtooth'; o.frequency.value = hz(note); f.type = 'lowpass'; f.Q.value = 1.5; f.frequency.setValueAtTime(3400, t); f.frequency.exponentialRampToValueAtTime(380, t + .17); o.connect(f).connect(g).connect(pan(p, band)); o.start(t); o.stop(t + .3); };
  const bass = (note, t, dur, vel) => { tone(band, note, t, dur, vel, 'triangle'); tone(band, note, t, dur * .8, vel * .6); };
  const bell = (note, t, vel, p = 0, to = small) => { const q = pan(p, to); for (const [k, a, d] of [[1, 1, 1.2], [2.76, .35, .55], [5.4, .14, .22]]) tone(q, note, t, d, vel * a, 'sine', k); };
  // М'яка підкладка, щоб між ударами не було порожньо
  const pad = (note, t, dur, vel, p) => { if (!dur) return; const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 1100; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.03 * vel, t + .18); g.gain.setValueAtTime(.03 * vel, t + dur - .12); g.gain.linearRampToValueAtTime(0, t + dur + .22); for (const cents of [-9, 8]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(note); o.detune.value = cents; o.connect(f); o.start(t); o.stop(t + dur + .25); } f.connect(g).connect(pan(p * .5, band)); };
  const kick = (t, vel) => { const o = c.createOscillator(), g = env(t, vel, .24, .002); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + .09); o.connect(g).connect(band); o.start(t); o.stop(t + .26); };
  const puff = (t, dur, vel, type, freq, q = .8, to = band, p = 0) => { const s = noise(t, dur + .05), f = c.createBiquadFilter(), g = env(t, vel, dur); f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(g).connect(pan(p, to)); };
  const clap = (t, vel) => [0, .011, .022].forEach((d, i) => puff(t + d, i === 2 ? .15 : .02, vel, 'bandpass', 1700, 1.1));
  const brass = (note, t, dur, vel) => {
    const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(900 + hz(note) * 4.2 * vel, t + .05); f.frequency.exponentialRampToValueAtTime(700 + hz(note) * 1.8, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * .17, t + .022); g.gain.linearRampToValueAtTime(vel * .12, t + Math.min(.16, dur * .6)); g.gain.setValueAtTime(vel * .12, t + dur * .85); g.gain.exponentialRampToValueAtTime(.0008, t + dur + .22);
    for (const cents of [-7, 0, 6]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(note); o.detune.value = cents; if (dur > .6) { const v = c.createOscillator(), a = c.createGain(); v.frequency.value = 5.4; a.gain.setValueAtTime(0, t + .3); a.gain.linearRampToValueAtTime(9, t + .8); v.connect(a).connect(o.detune); v.start(t); v.stop(t + dur + .3); } o.connect(f); o.start(t); o.stop(t + dur + .3); }
    f.connect(g).connect(hits);
  };
  const horns = (notes, t, dur, vel) => notes.forEach((n, i) => brass(n, t, dur, i ? vel * .62 : vel));
  const drum = (t, vel) => { const o = c.createOscillator(), g = env(t, vel, .7); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(62, t + .16); o.connect(g).connect(hits); o.start(t); o.stop(t + .75); };
  const cymbal = (t, vel, dur = 2) => puff(t, dur, vel, 'highpass', 5600, .7, hits);
  const whoosh = (t, dur, vel, up = 1) => { const s = noise(t, dur), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(up ? 280 : 1900, t); f.frequency.exponentialRampToValueAtTime(up ? 2400 : 320, t + dur * .6); f.frequency.exponentialRampToValueAtTime(420, t + dur); g.gain.setValueAtTime(.0005, t); g.gain.exponentialRampToValueAtTime(vel, t + dur * .55); g.gain.exponentialRampToValueAtTime(.0005, t + dur); p.pan.setValueAtTime(-.5, t); p.pan.linearRampToValueAtTime(.5, t + dur); s.connect(f).connect(g).connect(p).connect(small); };

  // Гармонія й мелодія: по такту на рядок
  const CH = { C: [48, 60, 64, 67], Am: [45, 60, 64, 69], F: [41, 60, 65, 69], G: [43, 59, 62, 67] };
  const BARS = [ // акорд на кожну половину такту, мелодія вісімками, густота
    ['C', 'C', [76, 0, 79, 76, 72, 0, 74, 76], 1], ['Am', 'Am', [81, 0, 79, 76, 72, 0, 0, 0], 2], ['F', 'F', [69, 72, 77, 0, 76, 74, 72, 0], 2], ['G', 'G', [74, 0, 71, 74, 79, 0, 0, 0], 3],
    ['C', 'C', [76, 0, 79, 76, 72, 0, 74, 76], 3], ['Am', 'Am', [81, 0, 79, 76, 84, 0, 0, 0], 1], ['F', 'G', [77, 81, 84, 0, 79, 83, 0, 0], 4], ['C', 'C', [], 0],
    ['C', 'G', [84, 0, 79, 76, 79, 0, 74, 0], 3], ['C', 'C', [], 5], ['F', 'F', [], 5], ['G', 'G', [], 5],
    ['C', 'C', [84, 0, 79, 76, 72, 0, 74, 76], 3], ['Am', 'F', [81, 0, 79, 76, 77, 0, 76, 74], 3], ['F', 'G', [72, 0, 69, 72, 74, 0, 79, 0], 2], ['C', 'C', [], 6]];
  BARS.forEach(([a, b, tune, thick], bar) => {
    const T0 = bar * 2;
    if (thick) [a, b].forEach((ch, half) => CH[ch].slice(1).forEach((n, i) => pad(n, T0 + half, a === b ? (half ? 0 : 2) : 1, thick === 6 ? .7 : 1, i - 1)));
    tune.forEach((n, i) => n && mallet(n, T0 + i * .25, .2, (i % 2 ? .25 : -.2)));
    if (!thick || thick === 6) return;
    for (let i = 0; i < 8; i++) {
      const t = T0 + i * .25, ch = CH[i < 4 ? a : b];
      pizz(ch[1 + [0, 2, 1, 2][i % 4]], t, .085 + (i % 2 ? 0 : .02), i % 2 ? .45 : -.45);
      if (i % 4 === 0 || (i % 4 === 3 && thick > 2)) bass(ch[0], t, .34, .24);
      if (thick > 1 && i % 2 === 0 && !(thick === 4 && i > 5)) kick(t, thick > 2 ? .5 : .34);
      if (thick > 2 && i % 4 === 2) clap(t, .22);
      if (thick > 1) for (const d of [0, .125]) puff(t + d, .035, d ? .035 : .06, 'highpass', 7400, .7, band, .3);
    }
  });
  for (let i = 0; i < 28; i++) puff(12.25 + i * .0625, .06, .018 + (i / 28) ** 2 * .11, 'bandpass', 2200, .7, hits); // дріб перед святом
  for (let i = 0; i < 24; i++) puff(22.5 + i * .0625, .06, .012 + (i / 24) ** 2 * .1, 'bandpass', 2200, .7, hits);

  // Фанфари
  [13.625, 13.75, 13.875].forEach(t => horns([67, 55], t, .1, .8));
  horns([76, 72, 67, 60, 48], 14, .42, 1.1); drum(14, .8); cymbal(14, .24); kick(14, .7); [84, 88, 91, 96, 100, 103].forEach((n, i) => bell(n, 14.05 + i * .075, .07, i / 5 - .5));
  horns([77, 72, 69, 53], 14.75, .2, .95); drum(14.75, .5); horns([79, 74, 71, 55], 15.125, .26, 1); drum(15.125, .55); drum(15.3125, .42);
  horns([84, 79, 76, 72, 60, 48], 15.5, 1.5, 1.12); drum(15.5, .95); cymbal(15.5, .3); kick(15.5, .7); [96, 100, 103, 108, 103, 108].forEach((n, i) => bell(n, 15.56 + i * .1, .07, .5 - i / 5));
  horns([79, 76, 72, 60, 48], 24, .9, .8); drum(24, .8); cymbal(24, .24); [84, 88, 91, 96, 100, 103, 108].forEach((n, i) => bell(n, 24.02 + i * .06, .07, i / 6 - .5));
  // Кінцівка
  [[0, 72], [.25, 76], [.5, 79], [.75, 84]].forEach(([d, n]) => mallet(n, 30 + d, .22)); [60, 64, 67, 72].forEach((n, i) => { pizz(n, 31, .1, i / 2 - .7); mallet(n, 31, .13); }); bass(36, 31, 1, .34); bell(96, 31, .06); bell(103, 31.08, .05); kick(31, .4);

  // Рукоділля: голка, слова, п'яльця, стібки
  const steps = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];
  const prick = (t, p, vel = 1) => { puff(t, .045, .1 * vel, 'bandpass', 3200, 1.2, small, p); };
  for (let t = 0; t < 2.5; t += .143) prick(t, .3, .8);
  whoosh(2.65, 1.35, .3); whoosh(6.55, 1.05, .22, 0); whoosh(9.4, .95, .24); whoosh(17.35, 1.05, .3, 0); whoosh(25.35, 1.9, .34);
  tone(small, 76, 4.18, .12, .13); tone(small, 83, 4.28, .16, .13);
  [4.45, 4.67, 5.2, 5.42, 5.64, 5.9, 6.12, 6.34].forEach((t, i) => bell(steps[4 + i % 6], t, .03, i % 2 ? .3 : -.3));
  [[7.35, 72], [7.45, 76], [7.71, 79]].forEach(([t, n], i) => { tone(pan((i - 1) * .5, small), n, t, .18, .18, 'triangle'); puff(t, .05, .1, 'lowpass', 900, .7, small); });
  for (let i = 0, n = 34; i < n; i++) { const t = 10.55 + i / n * 2.4; prick(t, .1); bell(steps[Math.min(12, Math.floor(i / n * 13))] + 12, t, .02, .15); }
  for (let i = 0; i < 9; i++) prick(12.96 + i * .06, i / 9 - .5, .9);
  tone(small, 84, 18.38, .4, .16); bell(96, 18.38, .07); prick(18.38, 0, 1.6);
  let last = 0; for (let n = 1; n < 100; n++) { const t = 18.95 + 4.5 * (n / 99) ** .55; if (t - last < .045) continue; last = t; bell([72, 74, 76, 79, 81][n % 5] + 12 * Math.floor(n / 34), t, .034, Math.sin(n) * .6); prick(t, Math.sin(n * 2) * .5, .6); }
  [4, 6.8, 10.1, 18.7, 23.6, 25.75, 27.95].forEach(t => { puff(t + .05, .12, .16, 'lowpass', 620, .8, small); });

  const buf = await c.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length, pcm = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const f = Math.min(1, (n - i) / (SR * .25)); pcm[i * 2] = L[i] * f; pcm[i * 2 + 1] = R[i] * f; }
  return new Uint8Array(pcm.buffer);
};
