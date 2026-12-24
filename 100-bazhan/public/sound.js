// Звук цілком синтезований: мідні, литаври, тарілка й дзвіночки. Файлів завантажувати не треба.
const Sound = (() => {
  let ctx, out, on = true;
  const hz = n => 440 * 2 ** ((n - 69) / 12);

  const chain = c => {
    const main = c.createGain(); main.gain.value = .48;
    const squeeze = c.createDynamicsCompressor(); squeeze.threshold.value = -16; squeeze.ratio.value = 5;
    const hall = c.createConvolver(), wet = c.createGain(); wet.gain.value = .28;
    const n = c.sampleRate * 1.9, ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    hall.buffer = ir;
    main.connect(squeeze); main.connect(hall).connect(wet).connect(squeeze); squeeze.connect(c.destination);
    return main;
  };
  const noise = (c, sec) => {
    const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = b; return s;
  };

  const brass = (c, to, note, t, dur, vel) => {
    const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(500, t);
    f.frequency.linearRampToValueAtTime(900 + hz(note) * 4.2 * vel, t + .05);
    f.frequency.exponentialRampToValueAtTime(700 + hz(note) * 1.8, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * .17, t + .022);
    g.gain.linearRampToValueAtTime(vel * .12, t + Math.min(.16, dur * .6));
    g.gain.setValueAtTime(vel * .12, t + dur * .85); g.gain.exponentialRampToValueAtTime(.0008, t + dur + .22);
    for (const cents of [-7, 0, 6]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(note); o.detune.value = cents;
      if (dur > .6) {
        const v = c.createOscillator(), a = c.createGain(); v.frequency.value = 5.4;
        a.gain.setValueAtTime(0, t + .3); a.gain.linearRampToValueAtTime(9, t + .8);
        v.connect(a).connect(o.detune); v.start(t); v.stop(t + dur + .3);
      }
      o.connect(f); o.start(t); o.stop(t + dur + .3);
    }
    f.connect(g).connect(to);
  };
  const drum = (c, to, t, vel) => {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(65, t + .16);
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.001, t + .7);
    o.connect(g).connect(to); o.start(t); o.stop(t + .75);
  };
  const cymbal = (c, to, t, vel) => {
    const s = noise(c, 2), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'highpass'; f.frequency.value = 5600;
    g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.8);
    s.connect(f).connect(g).connect(to); s.start(t);
  };
  const bell = (c, to, note, t, vel) => {
    for (const [k, a, d] of [[1, 1, 1.3], [2.76, .35, .6], [5.4, .14, .25]]) {
      const o = c.createOscillator(), g = c.createGain(); o.frequency.value = hz(note) * k;
      g.gain.setValueAtTime(vel * a, t); g.gain.exponentialRampToValueAtTime(.0006, t + d);
      o.connect(g).connect(to); o.start(t); o.stop(t + d + .05);
    }
  };

  // Та-та-та-ТАА, та-ТААА. Великий акорд припадає на HIT секунд від початку.
  const HIT = .98;
  const score = (c, to, t, big) => {
    const play = (notes, at, dur, vel) => notes.forEach((n, i) => brass(c, to, n, t + at, dur, i ? vel * .62 : vel));
    play([67, 55], 0, .1, .75); play([67, 55], .13, .1, .75); play([67, 55], .26, .1, .8);
    play([72, 67, 64, 48], .4, .34, 1); drum(c, to, t + .4, .5);
    play([71, 67, 62], .8, .13, .85);
    const end = big ? .52 : 1.5;
    play([76, 72, 67, 60, 48], HIT, end, 1.05); drum(c, to, t + HIT, .75); cymbal(c, to, t + HIT, .2);
    [84, 88, 91, 96, 100, 103].forEach((n, i) => bell(c, to, n, t + HIT + .05 + i * .075, .07));
    if (big) {
      play([77, 72, 69, 53], 1.56, .3, .95); drum(c, to, t + 1.56, .5);
      play([79, 74, 71, 55], 1.92, .34, 1); drum(c, to, t + 1.92, .55); drum(c, to, t + 2.1, .4);
      play([84, 79, 76, 72, 60, 48], 2.34, 2, 1.1); drum(c, to, t + 2.34, .9); cymbal(c, to, t + 2.34, .28);
      [96, 100, 103, 108, 103, 108].forEach((n, i) => bell(c, to, n, t + 2.4 + i * .1, .07));
    }
  };

  const ready = () => {
    if (!on) return null;
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = chain(ctx); }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      return ctx;
    } catch { return null; }
  };
  return {
    HIT, score, chain,
    unlock: ready,
    get on() { return on; }, set on(v) { on = v; },
    fanfare(big) { const c = ready(); if (c) score(c, out, c.currentTime + .03, big); },
    // Нитка проходить крізь тканину.
    pull() {
      const c = ready(); if (!c) return; const t = c.currentTime, s = noise(c, .3), f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(900, t + .2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .24);
      s.connect(f).connect(g).connect(out); s.start(t);
    },
    // Стібок під голкою: тихий, з кожним рядом трохи вищий.
    stitch(p) {
      const c = ready(); if (!c) return; const t = c.currentTime, steps = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88], s = noise(c, .06), f = c.createBiquadFilter(), g = c.createGain();
      bell(c, out, steps[Math.min(steps.length - 1, Math.floor(p * steps.length))], t, .026);
      f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 1.2; g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.001, t + .05);
      s.connect(f).connect(g).connect(out); s.start(t);
    },
    tick(i = 0) { const c = ready(); if (c) bell(c, out, [72, 76, 79, 84, 88, 91, 96, 100][i % 8], c.currentTime, .05); },
  };
})();
