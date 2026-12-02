/* Outils d'interface partagés : minuteries annulables, voix de Procédix,
   fenêtres, notifications, imprimante, transitions. */
(function () {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const params = new URLSearchParams(location.search);
  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  const timers = new Set();
  const intervals = new Set();
  let typeTimer = null;
  let winCount = 0;

  // Typographie française : espaces insécables avant : ; ! ? % » et après «
  function fr(s) {
    return String(s)
      .replace(/ ([:;!?%»])/g, ' $1')
      .replace(/« /g, '« ');
  }

  const UI = {
    $, $$, params, fr,
    rm: false,

    later(fn, ms) {
      const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
      timers.add(id);
      return id;
    },
    every(fn, ms) {
      const id = setInterval(fn, ms);
      intervals.add(id);
      return id;
    },
    stopEvery(id) { clearInterval(id); intervals.delete(id); },
    // Une attente annulée par clearAll() ne se termine jamais :
    // la séquence qui l'attendait s'arrête proprement.
    sleep(ms) { return new Promise((r) => UI.later(r, ms)); },
    clearAll() {
      timers.forEach(clearTimeout);
      timers.clear();
      intervals.forEach(clearInterval);
      intervals.clear();
      clearInterval(typeTimer);
    },

    el(html) {
      const t = document.createElement('template');
      t.innerHTML = fr(html).trim();
      return t.content.firstElementChild;
    },

    // Anime puis attend la fin via une minuterie annulable.
    anim(el, frames, opts) {
      if (!el || UI.rm || !el.animate) return UI.sleep(0);
      el.animate(frames, opts);
      return UI.sleep(opts.duration + (opts.delay || 0));
    },

    bump(el, cls = 'bump') {
      if (!el) return;
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
      UI.later(() => el.classList.remove(cls), 700);
    },

    inView(el) {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight;
    },
    reveal(el, block = 'nearest') {
      if (!el || UI.inView(el)) return;
      el.scrollIntoView({ block, behavior: UI.rm ? 'auto' : 'smooth' });
    },

    /* ---------- La voix de Procédix ---------- */
    say(text, mood) {
      const vis = $('#voice-visual');
      const live = $('#voice-live');
      const t = fr(text);
      if (mood) UI.mood(mood);
      clearInterval(typeTimer);
      live.textContent = '';
      setTimeout(() => { live.textContent = t; }, 40);
      const voice = $('#voice');
      voice.classList.remove('speak');
      void voice.offsetWidth;
      voice.classList.add('speak');
      if (UI.rm || !t) { vis.textContent = t; return; }
      let i = 0;
      vis.textContent = '';
      typeTimer = setInterval(() => {
        i += 2;
        vis.textContent = t.slice(0, i);
        if (i >= t.length) clearInterval(typeTimer);
      }, 16);
    },
    mood(m) { $('#avatar').dataset.mood = m; },

    /* ---------- Fenêtres ---------- */
    openWin({ id, title, body, cls = '', onClose, opener }) {
      UI.closeWin(id, true);
      const w = UI.el(
        `<section class="win ${cls}" id="win-${id}" role="dialog" aria-labelledby="win-${id}-t">
          <header class="win-bar">
            <h2 class="win-title" id="win-${id}-t">${title}</h2>
            <button type="button" class="win-x" aria-label="Fermer : ${title}">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>
            </button>
          </header>
          <div class="win-body"></div>
        </section>`
      );
      const b = w.querySelector('.win-body');
      if (typeof body === 'string') b.innerHTML = fr(body);
      else if (body) b.append(body);
      w._onClose = onClose;
      w._opener = opener || document.activeElement;
      w.style.setProperty('--i', String(winCount++ % 3));
      w.querySelector('.win-x').addEventListener('click', () => UI.closeWin(id));
      $('#windows').append(w);
      if (!UI.rm) w.classList.add('opening');
      const f = w.querySelector('[data-autofocus]') ||
        w.querySelector('.win-body button:not([disabled]), .win-body input, .win-body [tabindex="0"]') ||
        w.querySelector('.win-x');
      if (f) f.focus({ preventScroll: true });
      return w;
    },
    closeWin(id, silent) {
      const w = $('#win-' + id);
      if (!w) return;
      const op = w._opener;
      w.remove();
      if (!$$('#windows .win').length) winCount = 0;
      if (silent) return;
      if (w._onClose) w._onClose();
      if (op && document.contains(op) && !op.closest('[hidden]')) op.focus({ preventScroll: true });
    },
    isOpen(id) { return !!$('#win-' + id); },
    topWin() { const ws = $$('#windows .win'); return ws[ws.length - 1]; },
    closeAllWins() { $$('#windows .win').forEach((w) => w.remove()); winCount = 0; },

    /* ---------- Notifications ---------- */
    toast(html, { cls = '', timeout = 0 } = {}) {
      const t = UI.el(`<div class="toast ${cls}" role="status">${html}</div>`);
      $('#toasts').append(t);
      if (timeout) UI.later(() => UI.dropToast(t), timeout);
      return t;
    },
    dropToast(t) {
      if (!t || !t.isConnected) return;
      if (UI.rm) { t.remove(); return; }
      t.classList.add('leaving');
      setTimeout(() => t.remove(), 260);
    },

    /* ---------- Imprimante ---------- */
    async print({ html, cls = '', lines = 8 }) {
      const printer = $('#printer');
      const state = $('#printer-state');
      printer.classList.add('busy');
      state.textContent = 'Impression…';
      const feed = UI.el(`<div class="feed"><article class="paper ${cls}">${html}</article></div>`);
      const tray = $('#tray');
      tray.classList.remove('stacked');
      tray.prepend(feed);
      $$('.feed', tray).slice(4).forEach((f) => f.remove());
      const retro = document.body.classList.contains('t-retro');
      window.Sfx.play(retro ? 'dotmatrix' : 'print', lines);
      const paper = feed.firstElementChild;
      const dur = UI.rm ? 300 : lines * (retro ? 150 : 120) + 200;
      if (!UI.rm) {
        paper.animate(
          [{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }],
          { duration: dur, easing: `steps(${lines}, end)`, fill: 'backwards' }
        );
      }
      UI.later(() => UI.reveal(feed), 60);
      await UI.sleep(dur);
      printer.classList.remove('busy');
      state.textContent = 'Prête';
      return paper;
    },

    /* ---------- Déplacement animé (FLIP) ---------- */
    flip(el, mutate, opts = {}) {
      const a = el.getBoundingClientRect();
      mutate();
      const b = el.getBoundingClientRect();
      if (UI.rm) return UI.sleep(0);
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      const dur = opts.duration || 420;
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: dur, easing: opts.easing || 'cubic-bezier(.2,.9,.3,1.15)' }
      );
      return UI.sleep(dur);
    },
  };

  function applyRM() {
    UI.rm = params.has('reduit') || !!(mq && mq.matches);
    document.documentElement.classList.toggle('rm', UI.rm);
  }
  applyRM();
  if (mq) {
    if (mq.addEventListener) mq.addEventListener('change', applyRM);
    else if (mq.addListener) mq.addListener(applyRM);
  }

  window.UI = UI;
})();
