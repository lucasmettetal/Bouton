/* Effets visuels : particules sur canvas, tremblements, ondes de choc, flashs,
   traînées, fissures, éclats de verre, sirène, planète lumineuse.
   En mode mouvements réduits : pas de tremblement, pas de déplacement de particules,
   flashs adoucis. Aucun effet ne clignote plus de 3 fois par seconde. */
(function () {
  'use strict';

  const rm = () => UI.rm;
  const layer = () => document.getElementById('fx-layer');
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  /* ---------- Particules ---------- */
  const cv = document.getElementById('fx-canvas');
  const ctx = cv.getContext('2d');
  let W = 0;
  let H = 0;
  let DPR = 1;
  let MAX = 800;
  // Les particules n'ont pas besoin d'une netteté « Retina » : densité plafonnée à 1,5.
  function resize() {
    DPR = Math.min(1.5, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    MAX = W < 640 ? 380 : 800;
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Fumée : un dégradé pré-calculé par couleur, réutilisé comme image.
  const sprites = new Map();
  function smokeSprite(color) {
    let c = sprites.get(color);
    if (!c) {
      c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, color);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
      sprites.set(color, c);
    }
    return c;
  }

  const parts = [];
  let running = false;
  let frozen = false;
  let last = 0;

  function drawP(p, a) {
    ctx.globalAlpha = a;
    if (p.shape === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      ctx.stroke();
      return;
    }
    if (p.shape === 'smoke') {
      const r = p.size * (1 + (1 - p.life / p.life0) * p.grow);
      ctx.drawImage(smokeSprite(p.color), p.x - r, p.y - r, r * 2, r * 2);
      return;
    }
    ctx.fillStyle = p.color;
    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Rotation par matrice directe : moins coûteux que save/translate/rotate/restore.
    const c = Math.cos(p.rot) * DPR;
    const s = Math.sin(p.rot) * DPR;
    ctx.setTransform(c, s, -s, c, p.x * DPR, p.y * DPR);
    if (p.shape === 'rect') {
      const flip = Math.abs(Math.cos(p.rot * 2.3));
      ctx.fillRect(-p.size / 2, -p.size * 0.32 * flip - 0.5, p.size, p.size * 0.64 * flip + 1);
    } else if (p.shape === 'star') {
      const s = p.size;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 ? s * 0.32 : s;
        const an = (i * Math.PI) / 4;
        ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      if (!frozen) {
        p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        const d = Math.pow(p.drag, dt * 60);
        p.vx *= d;
        p.vy = p.vy * d + p.g * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
      }
      drawP(p, Math.max(0, Math.min(1, p.life / p.fade)) * p.alpha);
    }
    ctx.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(loop);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }
  function kick() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }

  function burst(x, y, o = {}) {
    const n = rm() ? Math.ceil((o.count || 30) * 0.3) : (o.count || 30);
    for (let i = 0; i < n && parts.length < MAX; i++) {
      const an = (o.angle == null ? -Math.PI / 2 : o.angle) + (Math.random() - 0.5) * (o.spread == null ? Math.PI * 2 : o.spread);
      const sp = (o.speed || 300) * rand(0.35, 1.15);
      const life = (o.life || 1) * rand(0.6, 1.2);
      const still = rm();
      parts.push({
        x: x + (o.jitter ? rand(-o.jitter, o.jitter) : 0),
        y: y + (o.jitter ? rand(-o.jitter, o.jitter) : 0),
        vx: still ? 0 : Math.cos(an) * sp,
        vy: still ? 0 : Math.sin(an) * sp,
        g: still ? 0 : (o.gravity == null ? 700 : o.gravity),
        drag: o.drag || 0.985,
        life, life0: life, fade: o.fade || 0.35,
        size: (o.size || 5) * rand(0.6, 1.4),
        color: pick(o.colors || ['#ffffff']),
        shape: o.shape || 'circle',
        rot: rand(0, 6.28), vr: still ? 0 : rand(-1, 1) * (o.spin || 8),
        alpha: o.alpha == null ? 1 : o.alpha, grow: o.grow || 1.5,
      });
    }
    kick();
  }

  const FX = {
    burst,
    sparks(x, y, n = 26) {
      burst(x, y, { count: n, speed: 620, gravity: 1100, life: 0.55, size: 2.2, shape: 'spark', colors: ['#fff6c2', '#ffd84a', '#ff9f1a', '#ffffff'] });
    },
    smoke(x, y, n = 16, color = 'rgba(210,215,225,.55)') {
      burst(x, y, { count: n, speed: 70, gravity: -40, drag: 0.94, life: 1.3, fade: 0.9, size: 22, grow: 1.6, shape: 'smoke', colors: [color], jitter: 16 });
    },
    dust(x, y, n = 12) {
      burst(x, y, { count: n, speed: 160, angle: -Math.PI / 2, spread: Math.PI * 0.9, gravity: 60, drag: 0.92, life: 0.9, fade: 0.6, size: 14, grow: 1.3, shape: 'smoke', colors: ['rgba(160,150,135,.5)'] });
    },
    stars(x, y, n = 22) {
      burst(x, y, { count: n, speed: 280, gravity: 120, drag: 0.95, life: 1.1, size: 7, shape: 'star', colors: ['#ffd84a', '#ffffff', '#ffe98a'] });
    },
    pop(x, y, colors = ['#ff3d50', '#c3112a', '#ffffff', '#ff9d9d']) {
      burst(x, y, { count: 22, speed: 420, gravity: 900, life: 0.8, size: 4, colors });
      burst(x, y, { count: 6, speed: 300, gravity: 700, life: 0.8, size: 7, shape: 'rect', colors });
    },
    confettiCannons(count = 120) {
      const colors = ['#ff2bd6', '#00b100', '#1b5fd0', '#e00000', '#ffd84a', '#ffffff', '#00e1ff'];
      const half = Math.round(count / 2);
      burst(0, H, { count: half, angle: -Math.PI / 3, spread: 0.7, speed: 1250, gravity: 520, drag: 0.975, life: 3.4, fade: 0.8, size: 11, shape: 'rect', spin: 14, colors });
      burst(W, H, { count: half, angle: -Math.PI * 2 / 3, spread: 0.7, speed: 1250, gravity: 520, drag: 0.975, life: 3.4, fade: 0.8, size: 11, shape: 'rect', spin: 14, colors });
    },
    crumbs(x, y) {
      burst(x, y, { count: 34, speed: 380, gravity: 1000, life: 1.1, size: 3.5, shape: 'rect', colors: ['#8a5a2b', '#5c3a1a', '#c89058', '#3b2410'] });
    },
    freeze(on) { frozen = !!on; if (!on) kick(); },
    clear() { parts.length = 0; ctx.clearRect(0, 0, W, H); },

    /* ---------- Tremblement (propriété translate : n'entre pas en conflit avec transform) ---------- */
    shake(power = 8, dur = 420, el) {
      const target = el || document.getElementById('app');
      if (rm() || !target || !target.animate) return;
      const n = Math.max(4, Math.round(dur / 35));
      const kf = [];
      for (let i = 0; i < n; i++) {
        const k = (1 - i / n) * power;
        kf.push({ translate: `${rand(-k, k).toFixed(1)}px ${rand(-k, k).toFixed(1)}px` });
      }
      kf.push({ translate: '0px 0px' });
      target.animate(kf, { duration: dur, easing: 'linear' });
    },

    /* Onde de choc en CSS : elle se fige avec le reste quand la page est « gelée ». */
    shockwave(x, y, { color = 'rgba(255,255,255,.95)', size = 700, dur = 750, width = 8 } = {}) {
      if (rm()) return;
      const r = document.createElement('div');
      r.className = 'shock';
      r.style.left = x + 'px';
      r.style.top = y + 'px';
      r.style.setProperty('--sz', size + 'px');
      r.style.setProperty('--c', color);
      r.style.setProperty('--w', width + 'px');
      r.style.animationDuration = dur + 'ms';
      layer().append(r);
      setTimeout(() => r.remove(), dur + 60);
    },

    flash(color = '#ffffff', dur = 380, peak = 0.85) {
      const f = document.createElement('div');
      f.className = 'fx-flash';
      f.style.background = color;
      document.body.append(f);
      const p = rm() ? Math.min(peak, 0.3) : peak;
      f.animate([{ opacity: p }, { opacity: 0 }], { duration: dur, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => f.remove(), dur + 40);
    },

    /* Traînée d'images fantômes le long d'un déplacement */
    ghosts(el, from, n = 5, dur = 420) {
      if (rm() || !el) return;
      const to = el.getBoundingClientRect();
      for (let i = 1; i <= n; i++) {
        const t = i / (n + 1);
        const g = el.cloneNode(true);
        g.removeAttribute('id');
        g.removeAttribute('data-count');
        g.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
        g.classList.add('ghost');
        g.setAttribute('aria-hidden', 'true');
        Object.assign(g.style, {
          left: (from.left + (to.left - from.left) * t) + 'px',
          top: (from.top + (to.top - from.top) * t) + 'px',
          width: to.width + 'px', height: to.height + 'px',
        });
        layer().append(g);
        g.animate([{ opacity: 0 }, { opacity: 0.45 * t }, { opacity: 0 }],
          { duration: 360, delay: (dur * t) * 0.6, easing: 'ease-out', fill: 'both' });
        setTimeout(() => g.remove(), dur + 420);
      }
    },

    /* Fissures qui partent d'un point */
    cracks(x, y, { n = 11, reach = 0.75 } = {}) {
      const ns = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('class', 'cracks');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const maxLen = Math.hypot(W, H) * reach;
      const paths = [];
      const line = (x0, y0, ang, len, depth) => {
        let px = x0;
        let py = y0;
        let d = `M${px.toFixed(1)},${py.toFixed(1)}`;
        let walked = 0;
        while (walked < len) {
          const seg = rand(18, 60);
          ang += rand(-0.35, 0.35);
          px += Math.cos(ang) * seg;
          py += Math.sin(ang) * seg;
          walked += seg;
          d += ` L${px.toFixed(1)},${py.toFixed(1)}`;
          if (depth < 2 && Math.random() < 0.18) line(px, py, ang + rand(-1.1, 1.1), (len - walked) * rand(0.25, 0.5), depth + 1);
        }
        paths.push([d, walked, depth]);
      };
      for (let i = 0; i < n; i++) line(x, y, (i / n) * Math.PI * 2 + rand(-0.25, 0.25), maxLen * rand(0.45, 1), 0);
      paths.forEach(([d, len, depth]) => {
        ['crack-dark', 'crack-light'].forEach((cls) => {
          const p = document.createElementNS(ns, 'path');
          p.setAttribute('d', d);
          p.setAttribute('class', cls);
          p.style.strokeWidth = String((cls === 'crack-dark' ? 3.2 : 1.3) / (depth + 1));
          if (!rm()) {
            p.style.strokeDasharray = String(len);
            p.style.strokeDashoffset = String(len);
            p.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: 260 + depth * 120, easing: 'ease-out', fill: 'forwards' });
          }
          svg.append(p);
        });
      });
      const ring = document.createElementNS(ns, 'circle');
      ring.setAttribute('cx', x);
      ring.setAttribute('cy', y);
      ring.setAttribute('r', 10);
      ring.setAttribute('class', 'crack-dark');
      svg.append(ring);
      layer().append(svg);
      return svg;
    },

    /* La page éclate en morceaux de verre qui tombent */
    async shatter(el, x, y, { dur = 1500 } = {}) {
      if (rm()) {
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, fill: 'forwards' });
        await UI.sleep(450);
        el.style.visibility = 'hidden';
        el.getAnimations().forEach((a) => a.cancel());
        return;
      }
      const r = el.getBoundingClientRect();
      // 7 secteurs = 14 éclats : chaque éclat est une copie de la page, on en garde peu.
      const n = W < 640 ? 5 : 7;
      const angles = Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2 + rand(-0.25, 0.25));
      const inner = angles.map((a) => [x + Math.cos(a) * rand(70, 150), y + Math.sin(a) * rand(70, 150)]);
      const far = Math.hypot(W, H) * 1.5;
      const outer = angles.map((a) => [x + Math.cos(a) * far, y + Math.sin(a) * far]);
      const polys = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        polys.push({ pts: [[x, y], inner[i], inner[j]], c: [x, y] });
        const mx = (inner[i][0] + inner[j][0]) / 2;
        const my = (inner[i][1] + inner[j][1]) / 2;
        polys.push({ pts: [inner[i], outer[i], outer[j], inner[j]], c: [mx + (mx - x) * 1.6, my + (my - y) * 1.6] });
      }
      const box = document.createElement('div');
      box.className = 'shards';
      box.setAttribute('aria-hidden', 'true');
      box.inert = true;
      polys.forEach((poly, k) => {
        const w = document.createElement('div');
        w.className = 'shard';
        w.style.clipPath = `polygon(${poly.pts.map(([px, py]) => `${px.toFixed(0)}px ${py.toFixed(0)}px`).join(',')})`;
        const c = el.cloneNode(true);
        c.removeAttribute('id');
        c.querySelectorAll('[id],[data-count],[data-sweep]').forEach((q) => { q.removeAttribute('id'); q.removeAttribute('data-count'); q.removeAttribute('data-sweep'); });
        Object.assign(c.style, { position: 'absolute', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', margin: '0', contain: 'layout style paint' });
        w.append(c);
        box.append(w);
        const dx = (poly.c[0] - x) * rand(0.15, 0.35);
        const rot = rand(-35, 35);
        const fall = H * rand(0.9, 1.4);
        w.animate([
          { transform: 'none', opacity: 1 },
          { transform: `translate(${dx * 0.4}px, ${-20 - rand(0, 30)}px) rotate(${rot * 0.2}deg)`, opacity: 1, offset: 0.18 },
          { transform: `translate(${dx}px, ${fall}px) rotate(${rot}deg)`, opacity: 0.9 },
        ], { duration: dur * rand(0.75, 1.05), delay: k * 18 + rand(0, 90), easing: 'cubic-bezier(.45,0,.85,.5)', fill: 'both' });
      });
      layer().append(box);
      el.style.visibility = 'hidden';
      await UI.sleep(dur + 300);
      box.remove();
    },

    /* Sirène : deux faisceaux qui tournent et un halo rouge */
    siren(on) {
      let s = document.getElementById('siren');
      if (!on) { if (s) s.remove(); return; }
      if (s) return;
      s = document.createElement('div');
      s.id = 'siren';
      s.className = 'siren' + (rm() ? ' still' : '');
      s.setAttribute('aria-hidden', 'true');
      s.innerHTML = '<i class="beam"></i><i class="vig"></i>';
      layer().prepend(s);
    },

    /* Rayons de lumière derrière un point (cadeau, victoire) */
    rays(x, y, dur = 1800) {
      const r = document.createElement('div');
      r.className = 'rays' + (rm() ? ' still' : '');
      r.setAttribute('aria-hidden', 'true');
      r.style.left = x + 'px';
      r.style.top = y + 'px';
      layer().prepend(r);
      r.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.15)' }],
        { duration: dur, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => r.remove(), dur + 40);
    },

    vignette(color, on) {
      let v = document.getElementById('vignette');
      if (!on) { if (v) v.remove(); return; }
      if (!v) {
        v = document.createElement('div');
        v.id = 'vignette';
        v.className = 'vignette';
        v.setAttribute('aria-hidden', 'true');
        layer().prepend(v);
      }
      v.style.setProperty('--vc', color);
    },

    center(el) {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    },
  };

  /* ---------- Planète aux lumières de villes (pour la chute) ---------- */
  FX.globe = function (canvas) {
    const g = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = canvas.clientWidth || 300;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = size * 0.44;
    const N = W < 640 ? 1800 : 2400;
    // Lueur des villes et dégradés : calculés une seule fois.
    const glow = document.createElement('canvas');
    glow.width = 32;
    glow.height = 32;
    const gg = glow.getContext('2d');
    const gr = gg.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,180,58,1)');
    gr.addColorStop(1, 'rgba(255,180,58,0)');
    gg.fillStyle = gr;
    gg.fillRect(0, 0, 32, 32);
    const halo = g.createRadialGradient(size / 2, size / 2, R * 0.9, size / 2, size / 2, R * 1.25);
    halo.addColorStop(0, 'rgba(70,120,255,.18)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    const rim = g.createRadialGradient(size / 2, size / 2, R * 0.96, size / 2, size / 2, R * 1.06);
    rim.addColorStop(0, 'rgba(90,150,255,0)');
    rim.addColorStop(0.5, 'rgba(90,150,255,.35)');
    rim.addColorStop(1, 'rgba(90,150,255,0)');
    const pts = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    const deg = Math.PI / 180;
    // Continents approximatifs : [latitude, longitude, rayon angulaire]
    const blobs = [[50, 10, 0.32], [5, 20, 0.42], [-20, 25, 0.3], [50, 90, 0.55], [25, 80, 0.3], [35, 120, 0.3],
      [45, -100, 0.42], [20, -100, 0.22], [-10, -60, 0.32], [-30, -65, 0.2], [-25, 135, 0.26], [65, -40, 0.18]];
    const centers = blobs.map(([la, lo, r]) => {
      const a = la * deg;
      const b = lo * deg;
      return { v: [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)], r };
    });
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = golden * i;
      const x = Math.cos(th) * r;
      const z = Math.sin(th) * r;
      const lon = Math.atan2(z, x);
      const lat = Math.asin(y);
      const wobble = Math.sin(lon * 7 + lat * 5) * 0.06 + Math.sin(lon * 13 - lat * 9) * 0.04;
      const land = centers.some((c) => Math.acos(Math.max(-1, Math.min(1, c.v[0] * x + c.v[1] * y + c.v[2] * z))) < c.r + wobble);
      const city = land && Math.random() < 0.72;
      pts.push({ x, y, z, lon, land: city, coast: land && !city, lit: 1, bright: rand(0.55, 1),
        wave: Math.min(0.98, Math.max(0, (lon + Math.PI) / (2 * Math.PI) + rand(-0.12, 0.12))) });
    }
    let rot = 0;
    let raf = 0;
    let lastT = performance.now();
    let wave = null;
    const draw = (t) => {
      const dt = Math.min(0.05, (t - lastT) / 1000);
      lastT = t;
      if (!rm()) rot += dt * 0.35;
      if (wave) {
        const k = Math.min(1, (t - wave.t0) / wave.dur);
        pts.forEach((p) => {
          if (!p.land) return;
          const past = k > p.wave;
          p.lit = wave.off ? (past ? Math.max(0, p.lit - dt * 4) : p.lit) : (past ? Math.min(1, p.lit + dt * 4) : p.lit);
        });
        if (k >= 1 && t - wave.t0 > wave.dur + 400) { const cb = wave.done; wave = null; if (cb) cb(); }
      }
      g.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      g.fillStyle = halo;
      g.fillRect(0, 0, size, size);
      g.fillStyle = '#05070f';
      g.beginPath();
      g.arc(cx, cy, R, 0, Math.PI * 2);
      g.fill();
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      const tilt = 0.35;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      for (const p of pts) {
        const x = p.x * c - p.z * s;
        const z0 = p.x * s + p.z * c;
        const y = p.y * ct - z0 * st;
        const z = p.y * st + z0 * ct;
        if (z < -0.05) continue;
        const px = cx + x * R;
        const py = cy - y * R;
        const depth = 0.3 + z * 0.7;
        if (p.land) {
          const lit = p.lit * p.bright;
          if (lit > 0.02) {
            g.globalCompositeOperation = 'lighter';
            g.globalAlpha = 0.3 * lit * depth;
            g.drawImage(glow, px - 5, py - 5, 10, 10);
            g.globalAlpha = 0.9 * lit * depth;
            g.fillStyle = '#fff3c4';
            g.fillRect(px - 1.1, py - 1.1, 2.2, 2.2);
            g.globalCompositeOperation = 'source-over';
          } else {
            g.globalAlpha = 0.5 * depth;
            g.fillStyle = '#2c313d';
            g.fillRect(px - 0.9, py - 0.9, 1.8, 1.8);
          }
        } else if (p.coast) {
          g.globalAlpha = 0.45 * depth;
          g.fillStyle = '#3c4a66';
          g.fillRect(px - 0.8, py - 0.8, 1.6, 1.6);
        } else {
          g.globalAlpha = 0.3 * depth;
          g.fillStyle = '#2b5cb8';
          g.fillRect(px - 0.6, py - 0.6, 1.2, 1.2);
        }
      }
      g.globalAlpha = 1;
      // Liseré d'atmosphère
      g.fillStyle = rim;
      g.beginPath();
      g.arc(cx, cy, R * 1.06, 0, Math.PI * 2);
      g.fill();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    // La vague suit ce que voit le joueur : de gauche à droite sur la face visible.
    const aim = () => {
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      pts.forEach((p) => { p.wave = Math.min(0.97, Math.max(0, ((p.x * c - p.z * s) + 1) / 2 + rand(-0.08, 0.08))); });
    };
    return {
      off(dur = 2600) { aim(); return new Promise((res) => { wave = { off: true, t0: performance.now(), dur: rm() ? 600 : dur, done: res }; }); },
      on(dur = 1600) {
        aim();
        pts.forEach((p) => { if (p.land) p.lit = 0; });
        return new Promise((res) => { wave = { off: false, t0: performance.now(), dur: rm() ? 500 : dur, done: res }; });
      },
      dark() { pts.forEach((p) => { if (p.land) p.lit = 0; }); },
      stop() { cancelAnimationFrame(raf); },
    };
  };

  window.FX = FX;
})();
