/* Effets sonores originaux, synthétisés avec Web Audio.
   Aucun fichier audio n'est chargé. Le contexte audio n'est créé
   qu'après une interaction (clic, toucher ou touche du clavier). */
(function () {
  'use strict';

  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let muted = false;
  const VOLUME = 0.55;
  const loops = new Set();

  function getCtx() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp);
    comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  // Le son ne démarre qu'après un geste de l'utilisateur (et jamais en mode muet).
  const unlock = () => { if (!muted) getCtx(); };
  // Préchauffage : on crée le contexte audio (en veille) pendant un temps mort après le chargement,
  // pour que le premier clic n'ait pas à le faire (cela peut prendre plusieurs dizaines de ms).
  const prewarm = () => { if (!muted && !ctx) getCtx(); };
  if ('requestIdleCallback' in window) window.requestIdleCallback(prewarm, { timeout: 2500 });
  else setTimeout(prewarm, 1500);
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);

  function env(g, t, v, a, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  }

  function tone(o) {
    if (muted) return;
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime + (o.at || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2), t + (o.glide || o.d));
    env(g, t, o.v == null ? 0.2 : o.v, o.a || 0.004, o.d);
    osc.connect(g);
    if (o.lp) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      g.connect(f);
      f.connect(master);
    } else {
      g.connect(master);
    }
    if (o.vib) {
      const l = c.createOscillator();
      const lg = c.createGain();
      l.frequency.value = o.vib[0];
      lg.gain.value = o.vib[1];
      l.connect(lg);
      lg.connect(osc.frequency);
      l.start(t);
      l.stop(t + o.d + 0.05);
    }
    osc.start(t);
    osc.stop(t + o.d + 0.05);
  }

  function noise(o) {
    if (muted) return;
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime + (o.at || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d);
    f.Q.value = o.q || 1;
    const g = c.createGain();
    env(g, t, o.v == null ? 0.2 : o.v, o.a || 0.004, o.d);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + o.d + 0.05);
  }

  const bank = {
    tick() { tone({ f: 1900, d: 0.035, v: 0.07 }); },
    ui() { tone({ type: 'triangle', f: 740, f2: 520, d: 0.06, v: 0.1 }); },
    pop() { tone({ f: 480, f2: 920, d: 0.09, v: 0.12 }); },
    // Le gros bouton : un « tonk » grave et mat.
    press() {
      tone({ f: 150, f2: 46, d: 0.3, v: 0.6 });
      noise({ type: 'lowpass', f: 520, d: 0.09, v: 0.35 });
      noise({ type: 'highpass', f: 3000, d: 0.015, v: 0.2, at: 0.005 });
    },
    // Coupure de courant : tout descend.
    powerdown() {
      tone({ type: 'sawtooth', f: 220, f2: 32, d: 0.95, v: 0.16, lp: 900 });
      tone({ f: 58, d: 0.5, v: 0.18, at: 0.04 });
    },
    alarm() {
      [0, 0.28].forEach((at) => {
        tone({ type: 'triangle', f: 660, d: 0.11, v: 0.15, at });
        tone({ type: 'triangle', f: 494, d: 0.14, v: 0.15, at: at + 0.12 });
      });
    },
    // Imprimante moderne : ronronnement doux et lignes régulières.
    print(lines) {
      const n = lines || 8;
      tone({ type: 'sawtooth', f: 92, d: n * 0.12 + 0.25, v: 0.035, lp: 380, a: 0.05 });
      for (let i = 0; i < n; i++) {
        noise({ f: 2600, q: 2, d: 0.05, v: 0.1, at: i * 0.12 });
        noise({ f: 1200, q: 3, d: 0.03, v: 0.06, at: i * 0.12 + 0.06 });
      }
    },
    // Imprimante matricielle du mode maintenance : stridente.
    dotmatrix(lines) {
      const n = lines || 6;
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 7; k++) {
          tone({ type: 'square', f: 1300 + Math.random() * 600, d: 0.016, v: 0.045, at: i * 0.15 + k * 0.019 });
        }
        noise({ type: 'lowpass', f: 320, d: 0.05, v: 0.12, at: i * 0.15 + 0.13 });
      }
    },
    roll() {
      noise({ type: 'lowpass', f: 700, f2: 240, d: 1.15, v: 0.16, a: 0.06 });
      [0.18, 0.4, 0.62, 0.82].forEach((at, i) => tone({ f: 260 - i * 22, d: 0.05, v: 0.07, at }));
    },
    tok() {
      tone({ f: 330, f2: 170, d: 0.1, v: 0.25 });
      noise({ type: 'highpass', f: 2200, d: 0.02, v: 0.1 });
    },
    whoosh() { noise({ f: 380, f2: 3200, q: 0.8, d: 0.32, v: 0.22, a: 0.08 }); },
    peel() {
      noise({ type: 'highpass', f: 1800, f2: 6000, d: 0.3, v: 0.13, a: 0.02 });
      for (let i = 0; i < 6; i++) noise({ type: 'highpass', f: 4200, d: 0.012, v: 0.1, at: 0.03 + i * 0.04 });
    },
    refuse() {
      tone({ type: 'triangle', f: 330, d: 0.1, v: 0.18 });
      tone({ type: 'triangle', f: 247, d: 0.2, v: 0.18, at: 0.11 });
    },
    ding() {
      tone({ f: 1046.5, d: 0.5, v: 0.13 });
      tone({ f: 1568, d: 0.3, v: 0.05 });
      tone({ f: 784, d: 0.6, v: 0.11, at: 0.12 });
    },
    stamp() {
      tone({ f: 115, f2: 58, d: 0.2, v: 0.45 });
      noise({ type: 'lowpass', f: 900, d: 0.1, v: 0.28 });
    },
    // La barre retombe : coulisse descendante.
    slide() { tone({ f: 1100, f2: 130, d: 0.85, v: 0.15, vib: [9, 16], glide: 0.8 }); },
    rise() { tone({ type: 'triangle', f: 180, f2: 880, d: 0.7, v: 0.09 }); },
    crt() {
      tone({ f: 900, f2: 40, d: 0.38, v: 0.14 });
      noise({ type: 'highpass', f: 5000, d: 0.25, v: 0.07 });
      tone({ f: 48, d: 0.22, v: 0.3, at: 0.32 });
    },
    beep() { tone({ type: 'square', f: 988, d: 0.16, v: 0.07 }); },
    seek() {
      for (let i = 0; i < 7; i++) {
        noise({ f: 1800 + Math.random() * 1200, q: 4, d: 0.025, v: 0.11, at: i * 0.07 + Math.random() * 0.03 });
      }
    },
    // Le RJ45 qui s'enclenche : « clic-clac » net.
    plug() {
      noise({ type: 'highpass', f: 3600, d: 0.018, v: 0.4 });
      tone({ f: 2600, d: 0.025, v: 0.12 });
      tone({ f: 190, f2: 120, d: 0.08, v: 0.32, at: 0.012 });
      noise({ type: 'highpass', f: 5200, d: 0.012, v: 0.22, at: 0.07 });
    },
    blink() { tone({ f: 1320, d: 0.04, v: 0.06 }); },
    success() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone({ type: 'triangle', f, d: 0.38, v: 0.11, at: i * 0.09 }));
      tone({ f: 261.6, d: 1.1, v: 0.07, at: 0.3, a: 0.12 });
    },
    reload() { [600, 760, 900].forEach((f, i) => tone({ f, d: 0.08, v: 0.07, at: i * 0.06 })); },
    rain() {
      for (let i = 0; i < 26; i++) {
        noise({ type: 'highpass', f: 3000 + Math.random() * 3000, d: 0.02, v: 0.05 + Math.random() * 0.05, at: Math.random() * 1.7 });
      }
      noise({ f: 1200, q: 0.5, d: 1.9, v: 0.05, a: 0.3 });
    },
    crumple() {
      for (let i = 0; i < 9; i++) noise({ f: 1500 + Math.random() * 3000, q: 1.5, d: 0.04, v: 0.11, at: Math.random() * 0.35 });
    },
    type() { noise({ type: 'highpass', f: 4000, d: 0.012, v: 0.035 }); },
    thud() { tone({ f: 92, f2: 50, d: 0.22, v: 0.33 }); },
    // Explosion sourde.
    boom() {
      tone({ f: 120, f2: 28, d: 1.1, v: 0.6, glide: 0.9 });
      noise({ type: 'lowpass', f: 900, f2: 120, d: 1.2, v: 0.5, a: 0.01 });
      noise({ type: 'highpass', f: 2500, d: 0.08, v: 0.25 });
    },
    // Verre qui éclate.
    shatter() {
      noise({ type: 'highpass', f: 2500, f2: 7000, d: 0.35, v: 0.35, a: 0.002 });
      for (let i = 0; i < 16; i++) tone({ f: 2200 + Math.random() * 4200, d: 0.06 + Math.random() * 0.15, v: 0.05, at: Math.random() * 0.55 });
      noise({ type: 'lowpass', f: 600, d: 0.25, v: 0.25 });
    },
    crack() {
      noise({ type: 'highpass', f: 3000, d: 0.05, v: 0.45, a: 0.001 });
      tone({ type: 'square', f: 1800, f2: 400, d: 0.06, v: 0.06 });
      noise({ type: 'highpass', f: 5000, d: 0.03, v: 0.25, at: 0.09 });
    },
    // Court-circuit.
    zap() {
      for (let i = 0; i < 6; i++) tone({ type: 'square', f: 80 + Math.random() * 900, d: 0.035, v: 0.07, at: i * 0.03 });
      noise({ type: 'highpass', f: 3500, d: 0.18, v: 0.16 });
    },
    // Message dans le chat.
    chat() {
      tone({ f: 1250, d: 0.05, v: 0.07 });
      tone({ f: 1660, d: 0.07, v: 0.06, at: 0.06 });
    },
    // Battement grave du boss final.
    pulse() {
      tone({ f: 62, f2: 38, d: 0.22, v: 0.4 });
      tone({ f: 124, f2: 70, d: 0.08, v: 0.12 });
    },
    // Coup porté au boss.
    hit() {
      noise({ type: 'lowpass', f: 1400, d: 0.07, v: 0.35, a: 0.002 });
      tone({ type: 'square', f: 220, f2: 90, d: 0.09, v: 0.1 });
    },
    // Succès débloqué.
    achievement() {
      tone({ type: 'triangle', f: 784, d: 0.12, v: 0.11 });
      tone({ type: 'triangle', f: 1175, d: 0.35, v: 0.11, at: 0.1 });
      tone({ f: 2350, d: 0.25, v: 0.04, at: 0.1 });
    },
    sparkle() {
      for (let i = 0; i < 7; i++) tone({ f: 1600 + Math.random() * 2400, d: 0.22, v: 0.045, at: i * 0.045 });
    },
    // Coup de sifflet : appel des renforts.
    whistle() {
      tone({ f: 1900, f2: 2500, d: 0.16, v: 0.1, vib: [32, 70] });
      tone({ f: 2500, f2: 1500, d: 0.3, v: 0.1, vib: [32, 70], at: 0.18 });
    },
    boing() { tone({ f: 170, f2: 560, d: 0.38, v: 0.18, vib: [14, 45], glide: 0.25 }); },
    tada() {
      [523.25, 659.25, 783.99].forEach((f, i) => tone({ type: 'triangle', f, d: 0.12, v: 0.1, at: i * 0.07 }));
      [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone({ type: 'triangle', f, d: 0.7, v: 0.07, at: 0.25, a: 0.02 }));
    },
    error() {
      tone({ type: 'square', f: 220, d: 0.14, v: 0.07 });
      tone({ type: 'square', f: 165, d: 0.2, v: 0.07, at: 0.15 });
    },
    sad() {
      tone({ type: 'triangle', f: 392, d: 0.2, v: 0.12 });
      tone({ type: 'triangle', f: 370, d: 0.2, v: 0.12, at: 0.2 });
      tone({ type: 'triangle', f: 349, d: 0.45, v: 0.12, at: 0.4 });
    },
  };

  // Boucles : ventilateur surchargé (hum) ou grondement (rumble).
  function loop(name) {
    if (muted) return () => {};
    const c = getCtx();
    if (!c || (name !== 'hum' && name !== 'rumble')) return () => {};
    const deep = name === 'rumble';
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = deep ? 140 : 380;
    const o = c.createOscillator();
    o.type = deep ? 'sine' : 'sawtooth';
    o.frequency.value = deep ? 38 : 58;
    const og = c.createGain();
    og.gain.value = deep ? 0.25 : 0.02;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(deep ? 0.3 : 0.11, c.currentTime + (deep ? 1.5 : 0.5));
    src.connect(f);
    f.connect(g);
    o.connect(og);
    og.connect(g);
    g.connect(master);
    src.start();
    o.start();
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      const t = c.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0002, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      src.stop(t + 0.3);
      o.stop(t + 0.3);
      loops.delete(stop);
    };
    loops.add(stop);
    return stop;
  }

  window.Sfx = {
    play(name, arg) {
      try { if (bank[name]) bank[name](arg); } catch (e) { /* le son ne doit jamais bloquer le jeu */ }
    },
    loop,
    stopLoops() { Array.from(loops).forEach((s) => s()); },
    setMuted(m) {
      muted = !!m;
      if (!muted && navigator.userActivation && navigator.userActivation.isActive) getCtx();
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02);
    },
    isMuted() { return muted; },
  };
})();
