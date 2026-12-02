/* « Ne clique surtout pas » — chaque clic déclenche le gag suivant.
   Acte 1, le refus : figé, deux fuites, faux bouton « Quitter », fausse fermeture, renforts.
   Acte 2, la bureaucratie : confirmation, biscuits, CAPTCHA, notification déguisée.
   Acte 3, la défaite : « Vous avez perdu », faux gain, cache-cache.
   Acte 4, la technique : mise à jour, 1998, erreurs, plantage, page à l'envers.
   Acte 5, la démesure : gravité, cousins, autodestruction, cadeau, fausse fin, deuxième défaite, géant.
   Chute : Internet s'éteint. Puis bilan et scène après le générique. */
(function () {
  'use strict';

  const { $, $$, fr } = UI;
  const sleep = UI.sleep;
  const later = UI.later;
  const play = (n, a) => window.Sfx.play(n, a);
  // La voix : grave pour le bouton, robotique en mode 1998, aiguë pour la souris et les petits.
  function speakLine(text, kind = 'say') {
    if (!window.Voice) return;
    const retro = document.body.classList.contains('t-retro');
    const o = {
      say: { pitch: retro ? 0.45 : 0.78, rate: retro ? 0.95 : 1.05, interrupt: true },
      talk: { pitch: retro ? 0.45 : 0.85, rate: 1.12, interrupt: false },
      drama: { pitch: 0.55, rate: 0.85, interrupt: true },
      small: { pitch: 1.5, rate: 1.18, interrupt: false },
      mouse: { pitch: 1.9, rate: 1.25, interrupt: false },
    }[kind];
    window.Voice.speak(text, o);
  }
  const say = (t, m) => { UI.say(t, m); speakLine(t, 'say'); };
  const plural = (n) => (n > 1 ? 's' : '');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDur = (ms) => {
    const t = Math.max(1, Math.round(ms / 1000));
    const m = Math.floor(t / 60);
    return m ? `${m} min ${String(t % 60).padStart(2, '0')} s` : `${t} s`;
  };
  const STORE = {
    get(k, d) { try { const v = localStorage.getItem('ncp2.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ncp2.' + k, JSON.stringify(v)); } catch (e) { /* tant pis */ } },
  };

  let G = null;
  function fresh() {
    return {
      step: 'freeze', busy: false, clicks: 0, t0: 0, tEnd: 0, guards: 0, cousins: 0, notifStep: 0, flags: {},
      clickTimes: [], lastClickAt: 0, lastTaunt: 0,
      ach: new Set(), qcTimes: [], autoClicks: 0, unread: 0,
    };
  }

  const big = () => $('#big');
  function plate(html) { $('#plate').innerHTML = fr(html); }
  function idle(step, ms, text, mood = 'calm', extra) {
    later(() => { if (G.step === step && !G.busy) { say(text, mood); if (extra) extra(); } }, ms);
  }
  function screenOpen() { return !$('#screen').hidden; }

  /* ---------- Titre de l'onglet ---------- */
  let baseTitle = 'Ne clique surtout pas';
  function setTitle(t) { baseTitle = t; if (!document.hidden) document.title = t; }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { document.title = 'Reviens ! Je plaisantais'; return; }
    document.title = baseTitle;
    if (G) G.unread = 0;
    if (G && G.clicks > 0 && !G.flags.away && !G.busy && !screenOpen() && G.step !== 'replay') {
      G.flags.away = true;
      say('Vous étiez parti ? J’ai cru que vous me cliquiez dessus en cachette.', 'worried');
      talk('T’étais sur Discord ? Personne t’a écrit.');
    }
  });

  /* ---------- Compteur : tout clic sur un élément du jeu compte ---------- */
  function countLabel(n) {
    if (n <= 1) return 'clic interdit';
    if (n < 10) return 'clics interdits';
    if (n < 25) return 'clics (ça fait beaucoup)';
    if (n < 45) return 'clics. Je note tout.';
    return 'clics. J’arrête de compter.';
  }
  function showCount() {
    $('#count').textContent = String(G.clicks);
    $('#count-lbl').textContent = countLabel(G.clicks);
  }
  function addClick() {
    G.clicks++;
    const now = performance.now();
    if (!G.t0) G.t0 = now;
    G.lastClickAt = now;
    G.flags.idleTaunted = false;
    showCount();
    UI.bump($('#counter'));
    // Clic frénétique : 3 clics en moins de 1,2 s.
    G.clickTimes.push(now);
    if (G.clickTimes.length > 3) G.clickTimes.shift();
    if (G.clickTimes.length === 3 && now - G.clickTimes[0] < 1200) {
      achieve('spam');
      if (now - G.lastTaunt > 5000) taunt('spam');
    }
    // Paliers : succès et la souris qui finit par se plaindre dans le chat.
    const n = G.clicks;
    if (n === 1) achieve('first');
    if (n === 10) achieve('c10');
    if (n === 25) achieve('c25');
    if (n === 50) achieve('c50');
    if (n === 20) later(() => mouseSays('Il me clique dessus depuis tout à l’heure. Aidez-moi.'), 1200);
    if (n === 42) later(() => mouseSays('Je démissionne.'), 1200);
    if (n === 52) later(() => mouseSays('Je suis revenue. J’avais oublié que j’étais branchée.'), 1200);
  }

  /* ---------- Le chat : le bouton y est beaucoup moins poli ---------- */
  const TAUNTS = {
    general: [
      'Ça se voit que t’es un joueur de Rocket League : tu fonces sans réfléchir.',
      'Skill issue.',
      'T’as le temps de réaction d’un bot en Bronze.',
      'Tu cliques comme tu fais tes rotations : n’importe comment.',
      'T’es le genre à acheter un skin avant d’apprendre à jouer.',
      'Ça se voit que t’as jamais fini un tuto.',
      'Tu cliques comme un joueur de Clash Royale qui pose toutes ses cartes d’un coup.',
      'On dirait un joueur de Fortnite qui construit une tour pour rien.',
      'Toi, tu skip toutes les cinématiques. Je le sens.',
      'Ta souris a porté plainte.',
      'T’as appris à cliquer sur Cookie Clicker, toi.',
      'Encore un clic et je te signale pour anti-jeu.',
      'Je sens le joueur qui rage-quit à la première défaite.',
      'Tu joues avec les pieds ou c’est une stratégie ?',
      'T’es le coéquipier qui dit « je gère » et qui gère rien.',
      'Même un PNJ résisterait mieux.',
      'Belle technique. Elle a un nom : n’importe quoi.',
      'Ça se voit que t’as jamais lu une règle du jeu de ta vie.',
      'T’es en train de farmer des clics ou quoi ?',
      'Tu cliques comme t’appuies sur le turbo dans Mario Kart : en boucle.',
      'Ça clique comme ça spamme l’ulti dans LoL : sans viser.',
      'Tu tapes comme si le bouton t’avait volé ta kill.',
      'T’as le placement de viseur d’une chaise de bureau.',
      'Ton ratio, c’est 0 victoire pour beaucoup trop de clics.',
      'T’es plus suspect qu’un imposteur dans Among Us.',
      'Même Link lit les panneaux avant de foncer.',
      'Git gud. C’est pas moi qui le dis, c’est Dark Souls.',
      'Tu joues comme on fait des passes à l’adversaire dans FIFA.',
      'Ton attention dure moins qu’une partie de Subway Surfers.',
      'T’es le genre à lancer une Pokéball sur un dresseur.',
      'Tu spammes le même coup comme dans Smash. Ça marche pas sur moi.',
      'Va toucher de l’herbe. Pas moi : de l’herbe.',
      'Je parie que tu laisses tes coéquipiers seuls au fond du terrain.',
      'T’es sûr que t’es pas un bot ? Parce que même eux lisent les règles.',
      'Tu cliques comme on construit dans Minecraft : sans plan et en hauteur.',
      'Je joue contre toi avec un seul pixel. Et je gagne.',
      'Je te mettrais bien en sourdine, mais tu fais pas de bruit. Tu cliques.',
      'Tu speedrunnes ma patience. Record du monde.',
    ],
    spam: [
      'Spam clic détecté. Ça se voit que t’es un joueur de Rocket League.',
      'Doucement, c’est une souris, pas une manette de FIFA.',
      'Tu cliques à 200 APM pour rien. Respect, mais pour rien.',
      'Calme-toi, c’est pas la finale des mondiaux.',
      'Arrête de spammer, tu vas réveiller le serveur.',
      'Ce rythme-là, c’est du Guitar Hero en mode expert.',
      'Quel arrêt ! Quel arrêt ! Quel arrêt !',
      'Tu cliques comme si ta connexion allait couper.',
      'Clic, clic, clic. T’es un métronome ou un joueur ?',
    ],
    idle: [
      'AFK ? Tu vas te faire kick de la partie.',
      'T’es parti chercher un goûter ?',
      'Même une file d’attente de classée va plus vite.',
      'Tu réfléchis ? Première fois que je vois ça.',
      'Allô ? T’as lag ?',
      'Tu fais le mort ? Ça marche pas sur moi, j’ai pas d’yeux.',
      'Tu lis les dialogues ? Personne fait ça.',
      'Si tu cliques pas dans 10 secondes, je le fais à ta place. Je rigole pas.',
      'Ton écran s’est mis en veille ou c’est toi ?',
    ],
  };
  const usedTaunts = new Set();

  /* ---------- Le bouton te parle directement : bulle de bande dessinée ---------- */
  function talk(text, ms = 3800) {
    $$('.talk:not(.mouse)').forEach((x) => x.remove());
    const el = UI.el(`<div class="talk" role="status"><small class="who">Le bouton</small><span>${text}</span></div>`);
    document.body.append(el);
    // La bulle suit le bouton (même quand il court). S'il est caché ou qu'un écran couvre tout : en haut.
    const place = () => {
      const b = big();
      const off = !b || !b.isConnected || b.classList.contains('gone') || screenOpen();
      el.classList.toggle('off', off);
      if (off) { el.style.left = ''; el.style.top = ''; return; }
      const r = (b.querySelector('.bigbtn-base') || b).getBoundingClientRect();
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      // Ne jamais couvrir l'en-tête ni la barre de vie du boss.
      const bar = document.getElementById('bossbar');
      const minTop = bar ? bar.getBoundingClientRect().bottom + 8 : 66;
      let left = r.left + r.width * 0.6;
      let top = r.top - h - 12;
      let below = false;
      let side = false;
      let flip = false;
      if (top < minTop) {
        // Pas la place au-dessus : à côté du bouton si possible, sinon dessous.
        const sideTop = Math.max(minTop, r.top + r.height * 0.18);
        if (r.right + 14 + w <= window.innerWidth - 8) { side = true; left = r.right + 14; top = sideTop; }
        else if (r.left - 14 - w >= 8) { side = true; flip = true; left = r.left - 14 - w; top = sideTop; }
        else { below = true; top = r.bottom + 12; }
      }
      if (!side && left + w > window.innerWidth - 8) { flip = true; left = r.left + r.width * 0.4 - w; }
      el.classList.toggle('below', below);
      el.classList.toggle('side', side);
      el.classList.toggle('left', flip);
      el.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, left)) + 'px';
      el.style.top = Math.max(minTop, Math.min(window.innerHeight - h - 8, top)) + 'px';
    };
    place();
    const follow = () => { if (!el.isConnected) return; place(); requestAnimationFrame(follow); };
    requestAnimationFrame(follow);
    later(() => { el.classList.add('out'); later(() => el.remove(), 280); }, ms);
    G.lastTaunt = performance.now();
    play('chat');
    speakLine(text, 'talk');
    if (document.hidden) { G.unread = (G.unread || 0) + 1; document.title = `(${G.unread}) Le bouton te parle`; }
  }
  // Ta souris se plaint, depuis le bout du curseur (PC uniquement).
  function mouseSays(text) {
    if (!G.pointer || !canHover) return;
    const m = UI.el(`<div class="talk mouse" role="status"><small>Ta souris</small><span>${text}</span></div>`);
    Object.assign(m.style, {
      left: Math.max(8, Math.min(window.innerWidth - 250, G.pointer[0] + 20)) + 'px',
      top: Math.max(66, G.pointer[1] - 80) + 'px',
    });
    document.body.append(m);
    play('chat');
    speakLine(text, 'mouse');
    later(() => { m.classList.add('out'); later(() => m.remove(), 280); }, 3400);
  }

  /* ---------- Succès à débloquer ---------- */
  const ACH = {
    first: ['Premier pas', 'Cliquer sur un bouton qui demande de ne pas cliquer.'],
    rl: ['Recalé de Rocket League', 'Se faire traiter de lent par un bouton.'],
    caught: ['Course-poursuite', 'Attraper le bouton. Quand il l’a bien voulu.'],
    crit: ['Coup critique', 'Infliger un coup critique au boss. Coup de chance.'],
    boss: ['Tueur de boss', 'Vaincre le bouton. Et Internet avec.'],
    c10: ['Désobéissance civile', '10 clics interdits.'],
    c25: ['Tendinite, niveau 1', '25 clics interdits.'],
    c50: ['Ta souris démissionne', '50 clics interdits.'],
    spam: ['Doigts de fée', 'Trois clics en moins d’une seconde. Pour rien.'],
    right: ['Mauvais côté', 'Faire un clic droit sur le bouton.'],
    esc: ['Évasion ratée', 'Appuyer sur Échap. Ça n’a rien fait.'],
    afk: ['AFK professionnel', 'Ne rien faire pendant 18 secondes.'],
    lost: ['Mauvais perdant', 'Perdre, puis contester.'],
    ad: ['Victime du marketing', 'Réclamer un prix sur une pub.'],
    seek: ['Œil de lynx', 'Trouver le bouton caché.'],
    crash: ['Démolisseur', 'Faire planter une page entière.'],
    family: ['Réunion de famille dispersée', 'Envoyer tous les cousins en vacances.'],
    arson: ['Pompier pyromane', 'Accélérer une autodestruction en appuyant sur Annuler.'],
    monk: ['Patience de moine', 'Tenir 5 secondes sans cliquer.'],
    noself: ['Zéro self-control', 'Ne pas tenir 5 secondes.'],
    vote: ['Démocratie', 'Voter contre son exclusion. Perdre quand même.'],
    ai: ['Joué par l’IA', 'Laisser le curseur cliquer à votre place.'],
    internet: ['Panne mondiale', 'Éteindre Internet. Rareté : 0,01 % des joueurs.'],
  };
  const TROPHY = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="#ffd84a" d="M6 3h12v3h3v2a5 5 0 0 1-4.6 5A6 6 0 0 1 13 16v3h4v2H7v-2h4v-3a6 6 0 0 1-3.4-3A5 5 0 0 1 3 8V6h3zm0 5V8H5a3 3 0 0 0 1.4 2.5zm12 0v2.5A3 3 0 0 0 19 8z"/></svg>';
  function achieve(id) {
    if (!G || !ACH[id] || G.ach.has(id)) return;
    G.ach.add(id);
    const [title, desc] = ACH[id];
    const box = $('#achievements');
    const a = UI.el(`<div class="ach">${TROPHY}<span><small>Succès débloqué</small><b>${title}</b><em>${desc}</em></span></div>`);
    box.append(a);
    $$('.ach', box).slice(0, -2).forEach((x) => x.remove());
    play('achievement');
    later(() => { a.classList.add('out'); later(() => a.remove(), 450); }, 4200);
  }

  /* ---------- Vote d'exclusion (truqué) ---------- */
  function voteKick() {
    talk('Vote d’exclusion lancé contre toi. J’ai déjà voté.');
    play('ding');
    let done = false;
    const t = UI.toast(`<div class="toast-head"><b>Vote d’exclusion</b></div>
      <p class="toast-msg">Expulser « Vous » de la partie ?</p>
      <p class="vote-count" id="vote-count">Oui : 1 · Non : 0</p>
      <div class="toast-actions"><button class="btn btn-sm" type="button" data-count data-v="oui">Oui</button><button class="btn btn-sm btn-primary" type="button" data-count data-v="non">Non</button></div>`, { cls: 'vote' });
    const end = (msg) => {
      if (done) return;
      done = true;
      t.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      later(() => { talk(msg); UI.dropToast(t); }, 1400);
    };
    t.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]');
      if (!b || done) return;
      achieve('vote');
      $('#vote-count', t).textContent = fr('Oui : 2 · Non : 0');
      if (b.dataset.v === 'non') talk('Ton « Non » a été compté comme un « Oui ». Problème de câblage.');
      else talk('Tu votes contre toi-même ? Respect.');
      end('Exclusion refusée par l’arbitre. L’arbitre, c’est moi. J’ai besoin de quelqu’un à qui parler.');
    });
    later(() => end('Vote expiré. Exclusion refusée quand même : on s’amusait bien.'), 8000);
  }

  /* ---------- Le curseur fantôme : il clique à votre place si vous traînez ---------- */
  const AUTO_OK = new Set(['flee1', 'flee2', 'disguise', 'unmask', 'chase', 'chaseStop', 'chaseTired', 'reinforcements', 'cookies', 'captcha', 'notification', 'lost',
    'visitor', 'hide', 'update', 'accelerate', 'errors', 'colors', 'crash', 'unmirror', 'gravity', 'cousins', 'selfDestruct', 'deal',
    'fakeEnd', 'lostAgain', 'bossIntro', 'boss1', 'boss2', 'boss3', 'finale']);
  async function ghostClick() {
    G.autoClicks++;
    G.lastClickAt = performance.now();
    const cur = UI.el(`<div class="fake-cursor" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M4 2l15 11-6.5 1.2 3.8 7.4-2.9 1.4-3.7-7.4L4 20z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg></div>`);
    $('#fx-layer').append(cur);
    const [tx, ty] = dc();
    talk('Puisque t’es AFK, je clique à ta place.');
    if (UI.rm) {
      Object.assign(cur.style, { left: tx + 'px', top: ty + 'px' });
      await sleep(700);
    } else {
      Object.assign(cur.style, { left: (window.innerWidth - 50) + 'px', top: (window.innerHeight - 60) + 'px' });
      cur.animate([{ transform: 'translate(0, 0)' }, { transform: `translate(${tx - window.innerWidth + 50}px, ${ty - window.innerHeight + 60}px)` }],
        { duration: 1000, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
      await sleep(1050);
    }
    cur.classList.add('clicking');
    play('ui');
    await sleep(160);
    if (AUTO_OK.has(G.step) && !G.busy && !UI.topWin() && !screenOpen()) {
      addClick();
      achieve('ai');
      onBig();
      later(() => talk('Le clic compte pour toi. De rien.'), 2200);
    }
    later(() => cur.remove(), 700);
  }
  function taunt(kind) {
    const pool = TAUNTS[kind];
    let free = pool.filter((t) => !usedTaunts.has(t));
    if (!free.length) { pool.forEach((t) => usedTaunts.delete(t)); free = pool.slice(); }
    const t = free[Math.floor(Math.random() * free.length)];
    usedTaunts.add(t);
    talk(t);
  }
  // Après un clic sur le gros bouton : une pique de temps en temps.
  function maybeTaunt() {
    if (performance.now() - G.lastTaunt > 8000 && Math.random() < 0.4) later(() => taunt('general'), 900);
  }

  // Rang de joueur selon le temps passé.
  function rank(ms) {
    const s = ms / 1000;
    if (s < 150) return 'Supersonic Legend du clic interdit (t’as rien lu, avoue)';
    if (s < 210) return 'Grand Champion du clic interdit (les doigts chauffent)';
    if (s < 270) return 'Champion (pas mal, pour un humain)';
    if (s < 360) return 'Diamant (tu lis les dialogues, c’est mignon)';
    if (s < 480) return 'Or (tranquille, posé)';
    return 'Bronze (mais avec le cœur)';
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-count]')) addClick(); }, true);

  /* ---------- Mise en place ---------- */
  const STACHE = '<svg class="disguise" viewBox="0 0 92 30" aria-hidden="true"><path fill="currentColor" d="M4 20c10-14 26-14 42-4c16-10 32-10 42 4c-12 9-28 6-42-2c-14 8-30 11-42 2z"/></svg>';
  const STACHE_RAW = STACHE.replace('class="disguise" ', '');

  function renderArena() {
    $('#arena').innerHTML = fr(`
      <button class="bigbtn nervous" id="big" type="button" data-count>
        ${STACHE}
        <span class="bigbtn-base" aria-hidden="true"><span class="bigbtn-dome"></span><span class="shield"></span></span>
        <span class="bigbtn-plate" id="plate">Ne clique surtout pas</span>
      </button>`);
    big().addEventListener('click', onBig);
    big().addEventListener('contextmenu', (e) => {
      if (G.step === 'replay' || G.busy) return;
      e.preventDefault();
      addClick();
      play('refuse');
      bubble(big(), 'Clic droit ? Ça compte aussi.', 3200, 'talk');
      achieve('right');
      if (!G.flags.rightTaunt) { G.flags.rightTaunt = true; talk('Clic droit ? Ça se voit que t’es un joueur de LoL.'); }
    });
  }

  function placeAt(where) {
    const a = $('#arena');
    const b = big();
    const aw = a.clientWidth;
    const ah = a.clientHeight;
    const bw = b.offsetWidth;
    const bh = b.offsetHeight;
    let x = aw / 2;
    let y = ah / 2;
    if (where === 'top-left') { x = bw / 2 + 4; y = bh / 2 + 4; }
    if (where === 'top-right') { x = aw - bw / 2 - 4; y = bh / 2 + 4; }
    if (where === 'high') { y = bh / 2 + 4; }
    b.style.setProperty('--x', Math.round(x) + 'px');
    b.style.setProperty('--y', Math.round(y) + 'px');
  }
  function center() { big().style.setProperty('--x', '50%'); big().style.setProperty('--y', '50%'); }

  function bubble(target, text, ms = 3200, voiceKind = 'small') {
    if (voiceKind) speakLine(text, voiceKind);
    const r = target.getBoundingClientRect();
    const bb = UI.el(`<div class="btn-bubble" role="status">${text}</div>`);
    $('#fx-layer').append(bb);
    const left = Math.max(8, Math.min(window.innerWidth - bb.offsetWidth - 8, r.left + r.width / 2 - 20));
    const top = Math.max(8, r.top - bb.offsetHeight - 8);
    Object.assign(bb.style, { left: left + 'px', top: top + 'px' });
    later(() => bb.remove(), ms);
    return bb;
  }
  function flicker() {
    if (UI.rm) return;
    const fz = $('#fx-freeze');
    fz.classList.remove('flicker');
    void fz.offsetWidth;
    fz.classList.add('flicker');
  }
  function rmFlash() {
    if (!UI.rm) return;
    big().classList.add('flash');
    later(() => big() && big().classList.remove('flash'), 1100);
  }
  function shake(el) { UI.bump(el, 'shake'); }
  function focusBig() { const b = big(); if (b) b.focus({ preventScroll: true }); }
  function dc() { const b = big(); return FX.center(b.querySelector('.bigbtn-base') || b); }

  // Déplacement du gros bouton avec traînée d'images fantômes.
  async function moveWithTrail(mutate, dur) {
    const b = big();
    const a = b.getBoundingClientRect();
    const [ox, oy] = dc();
    FX.dust(ox, oy + 80, 14);
    mutate();
    const z = b.getBoundingClientRect();
    FX.ghosts(b, a, 5, dur);
    if (!UI.rm) {
      b.animate([{ transform: `translate(${a.left - z.left}px, ${a.top - z.top}px)` }, { transform: 'translate(0, 0)' }],
        { duration: dur, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
    }
    await sleep(UI.rm ? 0 : dur);
  }

  const CHUTE = `<span class="chute" aria-hidden="true"><svg viewBox="0 0 120 90">
    <path d="M6 40 Q60 -18 114 40 Q100 32 87 40 Q74 32 60 40 Q46 32 33 40 Q20 32 6 40Z" fill="#fff" stroke="#c3112a" stroke-width="2"/>
    <path d="M33 40 Q46 32 60 40 L60 9 Q44 11 33 40Z" fill="#d42a3c"/><path d="M87 40 Q74 32 60 40 L60 9 Q76 11 87 40Z" fill="#d42a3c"/>
    <path d="M8 41 L52 89 M112 41 L68 89 M60 40 L60 89" stroke="#55606f" stroke-width="1.3" fill="none"/></svg></span>`;

  function showScreen(cls, html, label) {
    const s = $('#screen');
    s.className = 'screen ' + cls;
    s.setAttribute('aria-label', label || 'Écran');
    s.innerHTML = fr(html);
    s.hidden = false;
    void s.offsetWidth;
    s.classList.add('in');
    s.scrollTop = 0;
    const f = s.querySelector('button');
    if (f) f.focus({ preventScroll: true });
    return s;
  }
  function hideScreen() { const s = $('#screen'); s.hidden = true; s.innerHTML = ''; s.className = 'screen'; }

  /* ================= Aiguillage des clics sur le gros bouton ================= */
  const STEPS = {
    freeze: freezeBeat, flee1, flee2, disguise, unmask,
    chase: chaseStart, chaseRun: chaseMiss, chaseRun2: chaseMiss, chaseStop: chaseRestart, chaseTired: chaseCaught,
    reinforcements, guards: afterGuards, cookies, captcha,
    notification, lost, visitor, hide: hideSeek, update, accelerate, errors, colors: colorsBack, crash, unmirror,
    gravity, cousins, cousinsWait, selfDestruct, selfdRunning, deal, dealRunning: dealBroken, fakeEnd, lostAgain,
    bossIntro: bossStart, boss1: bossHit, boss2: bossHit, boss3: bossHit, finale, replay,
  };
  async function onBig() {
    if (G.busy) {
      // Le bouton est en pleine animation : il le fait savoir, plutôt que d'ignorer le clic.
      const b = big();
      if (b && !b.classList.contains('gone')) { UI.bump(b, 'shake'); play('tick'); }
      const now = performance.now();
      if (now - (G.busyNote || 0) > 6000 && b) { G.busyNote = now; bubble(b, 'Attends, je joue mon animation.', 1800, 'talk'); }
      return;
    }
    const fn = STEPS[G.step];
    if (!fn) return;
    const w = UI.topWin();
    if (w) {
      shake(big());
      play('refuse');
      say('Une fenêtre attend votre réponse. Elle est très patiente. Moi non.', 'worried');
      const f = w.querySelector('.win-body button:not([disabled])');
      if (f) f.focus({ preventScroll: true });
      return;
    }
    G.busy = true;
    await fn();
    G.busy = false;
    if (G.step !== 'replay') maybeTaunt();
  }

  /* ================= Acte 1 : le refus ================= */
  async function freezeBeat() {
    play('press');
    big().classList.add('pressed');
    const [cx, cy] = dc();
    // Impact immédiat (aucun gel : il passait pour un bug) : onde de choc, étincelles, flash, secousse.
    FX.shockwave(cx, cy, { size: Math.min(900, Math.max(window.innerWidth, window.innerHeight) * 0.75), dur: 850, width: 10, color: 'rgba(212,42,60,.9)' });
    FX.sparks(cx, cy, 34);
    FX.flash('#ffffff', 240, 0.45);
    FX.shake(12, 450);
    flicker();
    play('powerdown');
    await sleep(UI.rm ? 60 : 140);
    big().classList.remove('pressed');
    plate('Ne clique surtout PLUS');
    setTitle('Ne clique surtout PLUS');
    await sleep(180);
    say('Aïe. Je vous avais demandé une seule chose.', 'worried');
    talk('Premier sang.');
    G.step = 'flee1';
  }

  async function flee1() {
    play('whoosh');
    await moveWithTrail(() => placeAt(Math.random() < 0.5 ? 'top-left' : 'top-right'), 380);
    rmFlash();
    say('Non. Je recule. C’est mon droit.', 'worried');
    G.step = 'flee2';
  }
  async function flee2() {
    play('whoosh');
    big().classList.remove('nervous');
    await moveWithTrail(() => big().classList.add('at-edge'), 480);
    play('thud');
    FX.shake(9, 320);
    FX.dust(window.innerWidth - 10, window.innerHeight / 2 + 60, 16);
    rmFlash();
    say('Je suis au bord de l’écran. Plus loin, c’est votre fond d’écran, et il y fait froid.', 'worried');
    talk('Je campe dans un coin. Comme toi en partie classée.');
    G.step = 'disguise';
    idle('disguise', 12000, 'Je suis là, au bord. Ne venez pas me chercher.', 'worried');
  }

  async function disguise() {
    play('whoosh');
    const b = big();
    const [ex, ey] = dc();
    FX.smoke(Math.min(ex, window.innerWidth - 40), ey, 18);
    if (!UI.rm) { b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); await sleep(200); }
    b.getAnimations().forEach((a) => a.cancel());
    b.classList.remove('at-edge');
    center();
    const [nx, ny] = FX.center(b);
    FX.smoke(nx, ny, 26);
    play('pop');
    await sleep(UI.rm ? 0 : 260);
    b.classList.add('disguised');
    $('#avatar').classList.add('disguised');
    plate('Quitter');
    setTitle('Quitter');
    if (!UI.rm) b.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
    play('pop');
    say('Bonjour. Je suis le bouton « Quitter ». Je n’ai rien à voir avec le bouton rouge. Je ne le connais pas.', 'calm');
    G.step = 'unmask';
  }
  async function unmask() {
    // Il fait semblant de fermer la page.
    play('powerdown');
    showScreen('bye', '<p class="big-line">Au revoir !</p><p class="sub-line">Fermeture de la page en cours…</p><div class="bye-bar" aria-hidden="true"><i></i></div>', 'Fermeture');
    await sleep(UI.rm ? 1000 : 1700);
    hideScreen();
    play('peel');
    const st = big().querySelector('.disguise').getBoundingClientRect();
    if (!UI.rm) {
      const fly = UI.el(`<div class="stache-fly">${STACHE_RAW}</div>`);
      Object.assign(fly.style, { left: st.left + 'px', top: st.top + 'px' });
      $('#fx-layer').append(fly);
      fly.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(120px, -160px) rotate(260deg)', opacity: 0 }], { duration: 800, easing: 'ease-out', fill: 'forwards' });
      later(() => fly.remove(), 820);
    }
    FX.stars(st.left + st.width / 2, st.top + st.height / 2, 20);
    play('sparkle');
    big().classList.remove('disguised');
    $('#avatar').classList.remove('disguised');
    plate('Ne clique surtout PLUS');
    setTitle('Ne clique surtout PLUS');
    focusBig();
    say('Je plaisante. Personne ne quitte. Un bouton « Quitter » avec une moustache, il fallait s’en douter.', 'proud');
    talk('Rage quit refusé.');
    G.step = 'chase';
  }

  /* ---------- La course-poursuite ---------- */
  const CHASE_MISS = [
    'Raté.', 'T’as visé où, là ?', 'Whiff.', 'Même un bot d’entraînement toucherait ça.', 'Ton aim, c’est une légende urbaine.',
    'Encore raté. Tu joues au pied ?', 'Trop lent, trop prévisible.', 'Je te vois venir à trois kilomètres.',
  ];
  const canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !G) return;
    G.pointer = [e.clientX, e.clientY];
    // Il fait semblant d'avoir abandonné… et repart dès que la souris s'approche à nouveau.
    if (G.step === 'chaseStop' && !G.busy) {
      const [cx, cy] = dc();
      const d = Math.hypot(cx - e.clientX, cy - e.clientY);
      if (d > 150) G.wasFar = true;
      if (G.wasFar && d < 95 && performance.now() - G.stopAt > 900) chaseRestart();
    }
  });
  // Pendant la course, tout clic ou toucher près du bouton le fait esquiver (souris comme doigt).
  document.addEventListener('pointerdown', (e) => {
    if (!G || !['chaseRun', 'chaseRun2'].includes(G.step)) return;
    G.lastDownAt = performance.now();
    if (G.dodge) G.dodge(e.clientX, e.clientY);
    missPop(e.clientX, e.clientY);
  }, true);

  function missPop(x, y, text = 'Raté !', cls = '') {
    const m = UI.el(`<span class="miss-pop ${cls}" aria-hidden="true">${text}</span>`);
    Object.assign(m.style, { left: x + 'px', top: y + 'px' });
    $('#fx-layer').append(m);
    later(() => m.remove(), 800);
    play('tick');
  }
  function chaseMissTaunt() {
    const now = performance.now();
    if (now - (G.chaseTaunt || 0) < 2200 || now - (G.lastTaunt || 0) < 2800) return;
    G.chaseTaunt = now;
    talk(CHASE_MISS[Math.floor(Math.random() * CHASE_MISS.length)]);
  }

  /* Le bouton rapetisse pour courir, glisse sur toute la page, s'incline dans les virages
     et laisse une traînée de boost. Dès que la souris (ou un doigt) approche : esquive éclair. */
  function startRun(speedMul, dur, onEnd, supersonic) {
    const b = big();
    const r0 = b.getBoundingClientRect();
    b.classList.add('chasing');
    const bw = b.offsetWidth;
    const bh = b.offsetHeight;
    const small = window.innerWidth < 640;
    const goal = small ? 0.5 : 0.42;
    let sc = G.chaseScale || 1;
    let cx = r0.left + r0.width / 2;
    let cy = r0.top + r0.height / 2;
    const unit = Math.max(0.6, Math.min(1.25, Math.min(window.innerWidth, window.innerHeight) / 800));
    const base = 560 * speedMul * unit;
    let vx = 0;
    let vy = 0;
    { const a = Math.random() * Math.PI * 2; vx = Math.cos(a) * base; vy = Math.sin(a) * base; }
    let tilt = 0;
    let lastDash = 0;
    let lastTrail = 0;
    let lastJump = 0;
    const t0 = performance.now();
    let last = t0;
    const runId = (G.runId = (G.runId || 0) + 1);
    const bounds = (s) => {
      const hw = (bw * s) / 2;
      const hh = (bh * s) / 2;
      return [hw + 6, window.innerWidth - hw - 6, 62 + hh, window.innerHeight - hh - 6];
    };
    const dash = (ux, uy) => {
      const v = base * 2.9;
      const side = Math.random() < 0.5 ? -1 : 1;
      vx = ux * v - uy * side * base * 0.8;
      vy = uy * v + ux * side * base * 0.8;
      play('whoosh');
      FX.burst(cx, cy, { count: 10, speed: 220, gravity: 0, drag: 0.9, life: 0.35, size: 4, colors: ['#ffffff', '#ffd84a'] });
    };
    G.dodge = (px, py) => {
      if (UI.rm) return;
      const dx = cx - px;
      const dy = cy - py;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 190) { lastDash = performance.now(); dash(dx / d, dy / d); }
    };
    const frame = (t) => {
      if (G.runId !== runId || !b.isConnected) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      sc += (goal - sc) * Math.min(1, dt * 7);
      const [minX, maxX, minY, maxY] = bounds(sc);
      if (UI.rm) {
        // Mouvements réduits : il se téléporte au lieu de glisser.
        if (t - lastJump > 1200) { lastJump = t; cx = minX + Math.random() * (maxX - minX); cy = minY + Math.random() * (maxY - minY); }
        tilt = 0;
      } else {
        let want = base;
        if (G.pointer && canHover) {
          const dx = cx - G.pointer[0];
          const dy = cy - G.pointer[1];
          const d = Math.hypot(dx, dy) || 1;
          if (d < 320) {
            const k = (320 - d) / 320;
            vx += (dx / d) * 6000 * k * dt;
            vy += (dy / d) * 6000 * k * dt;
            want = base * (1 + 1.3 * k);
          }
          if (d < 150 && t - lastDash > 380) { lastDash = t; dash(dx / d, dy / d); }
        }
        const sp = Math.hypot(vx, vy) || 1;
        const a = Math.atan2(vy, vx) + (Math.random() - 0.5) * 2.8 * dt;
        const ns = sp + (want - sp) * Math.min(1, dt * 2.5);
        vx = Math.cos(a) * ns;
        vy = Math.sin(a) * ns;
        cx += vx * dt;
        cy += vy * dt;
        if (cx < minX) { cx = minX; vx = Math.abs(vx); }
        if (cx > maxX) { cx = maxX; vx = -Math.abs(vx); }
        if (cy < minY) { cy = minY; vy = Math.abs(vy); }
        if (cy > maxY) { cy = maxY; vy = -Math.abs(vy); }
        tilt += (Math.max(-18, Math.min(18, (vx / base) * 10)) - tilt) * Math.min(1, dt * 8);
        if (t - lastTrail > 40) {
          lastTrail = t;
          const v = Math.hypot(vx, vy) || 1;
          FX.burst(cx - (vx / v) * bw * sc * 0.42, cy - (vy / v) * bh * sc * 0.3, {
            count: supersonic ? 3 : 2, angle: Math.atan2(-vy, -vx), spread: 0.7, speed: 90, gravity: 0, drag: 0.93, life: 0.45,
            size: supersonic ? 5 : 4, colors: supersonic ? ['#ffffff', '#9fdcff', '#5fb8ff'] : ['#ffb347', '#ff7b2e', '#ffd84a'],
          });
        }
      }
      b.style.transform = `translate(${cx - bw / 2}px, ${cy - bh / 2}px) rotate(${tilt.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
      if (t - t0 > dur || G.chaseMisses >= G.chaseMissLimit) {
        G.runId++;
        G.dodge = null;
        G.chaseScale = sc;
        G.chasePos = [cx, cy];
        onEnd();
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // Il s'arrête en dérapant et reprend sa taille normale : il a l'air facile à attraper.
  function chaseBrake() {
    const b = big();
    const bw = b.offsetWidth;
    const bh = b.offsetHeight;
    let [cx, cy] = G.chasePos || dc();
    cx = Math.max(bw / 2 + 6, Math.min(window.innerWidth - bw / 2 - 6, cx));
    cy = Math.max(62 + bh / 2, Math.min(window.innerHeight - bh / 2 - 6, cy));
    const to = `translate(${cx - bw / 2}px, ${cy - bh / 2}px) rotate(0deg) scale(1)`;
    if (!UI.rm) b.animate([{ transform: b.style.transform }, { transform: to }], { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    b.style.transform = to;
    G.chaseScale = 1;
    G.chasePos = [cx, cy];
    FX.dust(cx, cy + bh * 0.3, 18);
    play('thud');
  }

  async function chaseStart() {
    play('whoosh');
    plate('Attrape-moi');
    say('…', 'proud');
    talk('Attrape-moi si tu peux ! Allez, montre-moi ta mécanique.', 3200);
    G.chaseMisses = 0;
    G.chaseMissLimit = 6;
    G.chaseScale = 1;
    G.step = 'chaseRun';
    startRun(1, 6500, chaseFakeStop, false);
  }
  async function chaseMiss() {
    G.chaseMisses++;
    // Clavier (pas de pointeur) : on affiche quand même le « Raté ! ».
    if (performance.now() - (G.lastDownAt || 0) > 300) missPop(...dc());
    chaseMissTaunt();
  }
  function chaseFakeStop() {
    if (G.step !== 'chaseRun') return;
    G.step = 'chaseStop';
    G.stopAt = performance.now();
    G.wasFar = false;
    chaseBrake();
    plate('OK, j’arrête');
    UI.mood('calm');
    talk('Bon, c’est bon, j’arrête.', 6000);
  }
  async function chaseRestart() {
    if (G.step !== 'chaseStop') return;
    G.step = 'chaseRun2';
    G.chaseMisses = 0;
    G.chaseMissLimit = 7;
    plate('Trop lent !');
    play('whoosh');
    play('boom');
    const [cx, cy] = dc();
    FX.dust(cx, cy, 14);
    FX.shockwave(cx, cy, { size: 360, dur: 500, color: 'rgba(159,220,255,.9)', width: 6 });
    missPop(cx, cy - 90, 'Supersonique !', 'sonic');
    UI.mood('proud');
    talk('Tu dois être super nul à Rocket League, vu ta lenteur.', 4800);
    achieve('rl');
    startRun(1.9, 7000, chaseTired, true);
  }
  function chaseTired() {
    if (G.step !== 'chaseRun2') return;
    G.step = 'chaseTired';
    chaseBrake();
    plate('Pause…');
    const [cx, cy] = dc();
    FX.smoke(cx, cy - 110, 6, 'rgba(220,230,240,.5)');
    UI.mood('worried');
    talk('Bon. Là, j’arrête vraiment. J’ai un point de côté. Mon cardio est en Bronze.', 6000);
  }
  async function chaseCaught() {
    play('pop');
    const b = big();
    const [cx, cy] = dc();
    FX.stars(cx, cy, 22);
    await UI.flip(b, () => {
      b.classList.remove('chasing');
      b.style.transform = '';
      center();
    }, { duration: 520 });
    plate('Ne clique surtout PLUS');
    UI.mood('proud');
    talk('Attrapé ! Enfin… je t’ai laissé gagner, évidemment.');
    achieve('caught');
    G.step = 'reinforcements';
  }

  async function reinforcements() {
    play('whistle');
    say('Très bien. J’appelle des renforts.', 'proud');
    await sleep(650);
    G.guards = 2;
    // Les renforts arrivent en parachute.
    const guards = [['a', '20%', 0], ['b', '80%', 1]].map(([id, x, i]) => {
      const g = UI.el(`<button class="minibtn helmet guard" type="button" data-guard="${id}" data-count aria-label="Petit bouton de renfort">
        ${CHUTE}<span class="mini-base" aria-hidden="true"><span class="mini-dome"></span></span><span class="mini-plate">Renfort</span></button>`);
      Object.assign(g.style, { left: x, top: '78%' });
      $('#arena').append(g);
      g.addEventListener('click', () => onGuard(g));
      if (!UI.rm) {
        g.animate([
          { transform: 'translateY(-85vh) rotate(-9deg)' }, { transform: 'translateY(-60vh) rotate(8deg)', offset: 0.3 },
          { transform: 'translateY(-32vh) rotate(-6deg)', offset: 0.6 }, { transform: 'translateY(-6vh) rotate(3deg)', offset: 0.88 },
          { transform: 'none' },
        ], { duration: 1500 + i * 300, easing: 'cubic-bezier(.3,.1,.5,1)' });
      }
      return [g, 1500 + i * 300];
    });
    for (const [g, t] of guards) {
      later(() => {
        if (!g.isConnected) return;
        g.classList.add('landed');
        const r = g.querySelector('.mini-base').getBoundingClientRect();
        FX.dust(r.left + r.width / 2, r.bottom, 14);
        FX.shake(5, 260);
        play('thud');
      }, UI.rm ? 300 : t);
    }
    await sleep(UI.rm ? 350 : 1850);
    say('Mes renforts sont arrivés. En parachute. Ils sont petits, mais ils ont un casque.', 'proud');
    talk('2 contre 1. Bienvenue dans ma ranked.');
    later(() => { const g = $('.guard[data-guard="a"]'); if (g && !g.classList.contains('leaving')) bubble(g, 'On est là, chef ! On fait quoi déjà ?'); }, 2600);
    G.step = 'guards';
  }
  function onGuard(g) {
    if (g.classList.contains('leaving')) return;
    g.classList.add('leaving');
    const a = g.dataset.guard === 'a';
    play('whoosh');
    bubble(g, a ? 'Moi ? Je suis stagiaire !' : 'Je ne suis payé qu’en clics !');
    const side = a ? -1 : 1;
    const gr = g.getBoundingClientRect();
    FX.dust(gr.left + gr.width / 2, gr.bottom - 20, 12);
    if (!UI.rm) g.animate([{ transform: 'none' }, { transform: `translate(${side * 80}vw, -40px) rotate(${side * 40}deg)` }], { duration: 600, easing: 'ease-in', fill: 'forwards' });
    later(() => g.remove(), UI.rm ? 300 : 620);
    G.guards--;
    if (G.guards > 0) say('Il s’enfuit ! Revenez ! On avait dit qu’on se serrait les coudes ! Je n’ai pas de coudes.', 'panic');
    else later(() => { say('Mes renforts ont démissionné. Il me reste ma dignité. Et des procédures.', 'worried'); focusBig(); }, 700);
  }

  /* ================= Acte 2 : la bureaucratie ================= */
  async function afterGuards() {
    if (G.guards > 0) {
      play('refuse');
      $$('.guard:not(.leaving)').forEach((g) => {
        if (!UI.rm) {
          const toward = g.dataset.guard === 'a' ? 1 : -1;
          g.animate([{ transform: 'none' }, { transform: `translate(${toward * 60}px, -60px)` }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
        } else shake(g);
      });
      say('Interception ! Mes renforts vous protègent de vous-même. Cliquez sur eux, si vous osez.', 'proud');
      await sleep(420);
      return;
    }
    play('ding');
    say('Procédure obligatoire avant tout clic interdit.', 'proud');
    let done = false;
    const finish = (text, mood) => { if (done) return; done = true; say(text, mood); G.step = 'cookies'; };
    const w = UI.openWin({
      id: 'confirm', title: 'Confirmation',
      body: `<p>Êtes-vous sûr de vouloir cliquer sur le bouton sur lequel il ne faut pas cliquer ?</p>
        <div class="win-actions"><button class="btn btn-primary" type="button" data-count data-a="oui">Oui</button><button class="btn" type="button" data-count data-a="non">Non</button></div>`,
      onClose: () => { addClick(); finish('Fermer la fenêtre, c’est cliquer sur une croix. Ça compte aussi.', 'proud'); },
    });
    w.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      UI.closeWin('confirm', true);
      focusBig();
      if (b.dataset.a === 'oui') finish('Honnête. J’apprécie. Ça ne change rien, mais j’apprécie.', 'calm');
      else { finish('Vous avez cliqué sur « Non ». C’est un clic. Il compte.', 'proud'); talk('T’as cliqué Non. Le clic compte. Lis les règles.'); }
    });
  }

  async function cookies() {
    play('ding');
    say('Avant de continuer, une petite formalité.', 'calm');
    let done = false;
    const finish = (text) => {
      if (done) return;
      done = true;
      const wc = $('#win-cookies');
      if (wc) { const [x, y] = FX.center(wc); FX.crumbs(x, y); play('crumple'); }
      UI.closeWin('cookies', true);
      focusBig();
      say(text, 'proud');
      G.step = 'captcha';
    };
    const body = (html) => { const w = $('#win-cookies'); if (w) { w.querySelector('.win-body').innerHTML = fr(html); const f = w.querySelector('.win-body button'); if (f) f.focus(); } };
    const w = UI.openWin({
      id: 'cookies', title: 'Biscuits',
      body: `<p>Ce bouton utilise des biscuits pour améliorer votre expérience de non-clic.</p>
        <div class="win-actions"><button class="btn btn-primary" type="button" data-count data-a="ok">Accepter les biscuits</button><button class="btn" type="button" data-count data-a="no">Refuser</button></div>`,
      onClose: () => { addClick(); finish('Fermer sans choisir ? Les biscuits ont été acceptés par défaut. Ils étaient délicieux.'); },
    });
    w.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      play('tick');
      const a = b.dataset.a;
      if (a === 'ok') finish('Biscuits acceptés. Ils étaient au chocolat. Je les ai mangés.');
      else if (a === 'no') body('<p>Étape 1 sur 47 : pourquoi refusez-vous nos biscuits ?</p><div class="win-actions"><button class="btn" type="button" data-count data-a="why">Parce que</button></div>');
      else if (a === 'why') body('<p>Étape 46 sur 47. Les étapes 2 à 45 ont été validées pour vous : vous aviez l’air pressé. Confirmez-vous le refus ?</p><div class="win-actions"><button class="btn" type="button" data-count data-a="sure">Je confirme</button></div>');
      else if (a === 'sure') body('<p>Étape 47 sur 47 : refus enregistré. Les biscuits ont donc été acceptés.</p><div class="win-actions"><button class="btn btn-primary" type="button" data-count data-a="what">Hein ?</button></div>');
      else if (a === 'what') finish('Merci pour votre patience. Les biscuits étaient délicieux.');
    });
  }

  /* Le CAPTCHA : toutes les cases contiennent un bouton rouge. */
  async function captcha() {
    play('ding');
    say('Mesure de sécurité. Je dois vérifier que vous êtes humain.', 'proud');
    let done = false;
    let selected = false;
    const finish = (text) => {
      if (done) return;
      done = true;
      const wc = $('#win-captcha');
      if (wc) { const [x, y] = FX.center(wc); FX.stars(x, y, 30); play('sparkle'); }
      UI.closeWin('captcha', true);
      focusBig();
      say(text, 'proud');
      G.step = 'notification';
    };
    const tiles = Array.from({ length: 9 }, (_, i) => `<button class="tile v${i}" type="button" data-count data-c="tile" aria-pressed="false" aria-label="Case ${i + 1}">
      <span class="tile-dome" aria-hidden="true"></span>${i === 4 ? `<span class="tile-stache" aria-hidden="true">${STACHE_RAW}</span>` : ''}</button>`).join('');
    const w = UI.openWin({
      id: 'captcha', title: 'Vérification', cls: 'win-captcha',
      body: `<p>Avant de cliquer sur le bouton, prouvez que vous êtes humain.</p>
        <button class="captcha-check" type="button" data-count data-c="check"><span class="cbox" aria-hidden="true"></span><span>Je suis probablement un humain</span></button>`,
      onClose: () => { addClick(); finish('Fermer la vérification au lieu de la passer ? Seul un humain ferait ça. Vérifié.'); },
    });
    const body = w.querySelector('.win-body');
    const selectAll = async () => {
      for (const t of $$('.tile', w)) {
        t.classList.add('sel');
        t.setAttribute('aria-pressed', 'true');
        const [tx, ty] = FX.center(t);
        FX.burst(tx, ty, { count: 8, speed: 180, gravity: 200, life: 0.5, size: 5, shape: 'star', colors: ['#7fb2ff', '#ffffff'] });
        play('tick');
        await sleep(UI.rm ? 0 : 70);
      }
    };
    w.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-c]');
      if (!b) return;
      const c = b.dataset.c;
      if (c === 'check') {
        if (b.classList.contains('checking') || b.classList.contains('failed')) return;
        b.classList.add('checking');
        play('tick');
        await sleep(UI.rm ? 300 : 850);
        b.classList.remove('checking');
        b.classList.add('failed');
        play('refuse');
        body.insertAdjacentHTML('beforeend', fr(`<p class="captcha-fail">Trop rapide. Seul un robot coche aussi vite.</p>
          <p>Sélectionnez toutes les cases contenant un bouton rouge.</p>
          <div class="captcha-grid">${tiles}</div>
          <div class="win-actions"><button class="btn btn-primary" type="button" data-count data-c="ok">Valider</button></div>`));
        const f = body.querySelector('.tile');
        if (f) f.focus({ preventScroll: true });
        say('Ah. Il va falloir passer l’épreuve des images.', 'proud');
        talk('Prouver que t’es humain avec ce temps de réaction ? J’ai un doute.');
      } else if (c === 'tile') {
        if (selected) return;
        selected = true;
        await selectAll();
        say('Je me sélectionne tout seul. On gagne du temps.', 'proud');
        const ok = body.querySelector('[data-c="ok"]');
        if (ok) ok.focus({ preventScroll: true });
      } else if (c === 'ok') {
        if (!selected) {
          selected = true;
          play('refuse');
          await selectAll();
          say('Aucune case ? Elles contiennent toutes un bouton rouge. C’est moi. Partout. Je les coche pour vous : validez.', 'proud');
          return;
        }
        finish('Humain confirmé : seul un humain clique là où on lui a demandé de ne pas cliquer.');
      }
    });
  }

  const BELL = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
  const HEAD = `<div class="toast-head">${BELL}<b>Le bouton</b><span>à l’instant</span></div>`;
  async function notification() {
    if (G.notifStep) { shake(big()); play('refuse'); say('Une notification vous attend. Elle a fait le déplacement.', 'calm'); return; }
    G.notifStep = 1;
    play('ding');
    const t = UI.toast(`${HEAD}<p class="toast-msg">Félicitations pour votre ${G.clicks}e clic interdit !</p>
      <div class="toast-actions"><button class="btn btn-sm" type="button" data-count data-n="close">✕ Fermer</button></div>`, { cls: 'notif' });
    say('Tiens, une notification.', 'proud');
    t.querySelector('button').focus({ preventScroll: true });
    t.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-n]');
      if (!b) return;
      if (b.dataset.n === 'done') {
        UI.dropToast(t);
        focusBig();
        say('Notifications désactivées. Je les garderai pour moi. Elles me tiennent compagnie.', 'calm');
        G.step = 'lost';
        return;
      }
      G.notifStep++;
      if (!UI.rm) {
        b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.8)', opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
        await sleep(190);
      }
      play('ding');
      if (G.notifStep === 2) {
        t.innerHTML = fr(`${HEAD}<p class="toast-msg">Merci d’avoir cliqué sur « Fermer ». Ce bouton était une notification déguisée.</p>
          <div class="toast-actions"><button class="btn btn-sm" type="button" data-count data-n="close">✕ Fermer</button></div>`);
        say('Ce « Fermer » était une notification déguisée. Elles s’entraînent avec moi.', 'proud');
      } else {
        t.innerHTML = fr(`${HEAD}<p class="toast-msg">Celui-ci aussi. Voulez-vous désactiver les notifications ?</p>
          <div class="toast-actions"><button class="btn btn-sm btn-primary" type="button" data-count data-n="done">Désactiver les notifications</button></div>`);
      }
      UI.bump(t, 'unmask');
      const [tx, ty] = FX.center(t);
      FX.stars(tx, ty, 14);
      const f = t.querySelector('button');
      if (f) f.focus({ preventScroll: true });
    });
  }

  /* ================= Acte 3 : la défaite ================= */
  async function lost() {
    play('sad');
    play('boom');
    setTitle('Vous avez perdu');
    speakLine('Vous avez perdu.', 'drama');
    const s = showScreen('lost', `<p class="big-line glitch" data-text="Vous avez perdu.">Vous avez perdu.</p>
      <p class="sub-line">Vous avez cliqué ${G.clicks} fois sur un bouton qui vous demandait de ne pas cliquer.</p>
      <button class="btn" type="button" data-count id="btn-contest">Contester</button>`, 'Vous avez perdu');
    FX.flash('#ff0033', 320, 0.5);
    FX.shake(16, 650, s);
    later(() => talk('GG EZ.'), 600);
    $('#btn-contest', s).addEventListener('click', () => {
      play('stamp');
      achieve('lost');
      talk('Contestation acceptée ? L’arbitre est acheté.');
      FX.flash('#ffffff', 260, 0.6);
      FX.burst(window.innerWidth / 2, window.innerHeight / 2, { count: 60, speed: 700, gravity: 500, life: 1.1, size: 6, colors: ['#3ce581', '#ffffff', '#0d6b55'] });
      speakLine('Contestation acceptée. Vous avez gagné le droit de continuer.', 'say');
      const s2 = showScreen('lost won', `<p class="big-line">Contestation acceptée.</p>
        <p class="sub-line">Vous avez gagné le droit de continuer.</p>
        <button class="btn" type="button" data-count id="btn-continue">Continuer</button>`, 'Contestation acceptée');
      $('#btn-continue', s2).addEventListener('click', () => {
        hideScreen();
        setTitle('Ne clique surtout PLUS');
        focusBig();
        say('Le jury a délibéré. Le jury, c’est moi. Je suis un peu déçu, mais je respecte la procédure.', 'worried');
        G.step = 'visitor';
      });
    });
  }

  /* Le faux gain du millionième visiteur */
  async function visitor() {
    play('tada');
    setTitle('(1) FÉLICITATIONS !!!');
    $('#count').textContent = '1 000 000';
    speakLine('Félicitations ! Vous êtes le millionième visiteur à cliquer sur ce bouton !', 'say');
    const s = showScreen('spam', `<div class="confetti-box" aria-hidden="true"></div>
      <p class="spam-flash">Félicitations !!!</p>
      <p class="big-line">Vous êtes le 1 000 000<sup>e</sup> visiteur à cliquer sur ce bouton !</p>
      <p class="sub-line">Offre valable encore <b id="spam-timer">00:59</b></p>
      <button class="btn" type="button" data-count id="btn-claim">Réclamer mon prix</button>`, 'Félicitations');
    // Canons à confettis des deux côtés, deux salves.
    FX.confettiCannons(170);
    later(() => { if (screenOpen()) FX.confettiCannons(120); }, 800);
    FX.flash('#fff6a0', 300, 0.6);
    let sec = 59;
    const timer = UI.every(() => {
      sec = sec > 1 ? sec - 1 : 59;
      const el = $('#spam-timer');
      if (el) el.textContent = '00:' + String(sec).padStart(2, '0');
    }, 1000);
    $('#btn-claim', s).addEventListener('click', (e) => {
      play('pop');
      talk('Ça se voit que tu cliques sur toutes les pubs.');
      achieve('ad');
      const [bx, by] = FX.center(e.currentTarget);
      FX.burst(bx, by, { count: 40, speed: 520, gravity: 700, life: 1.2, size: 9, shape: 'rect', colors: ['#ffd84a', '#00b100', '#ffffff'] });
      s.querySelectorAll(':scope > :not(.confetti-box)').forEach((el) => el.remove());
      s.insertAdjacentHTML('beforeend', fr(`<p class="big-line">Votre prix :</p>
        <p class="sub-line">un clic gratuit sur ce bouton.</p>
        <button class="btn" type="button" data-count id="btn-use">Utiliser mon clic gratuit</button>`));
      const use = $('#btn-use', s);
      use.focus({ preventScroll: true });
      use.addEventListener('click', () => {
        UI.stopEvery(timer);
        hideScreen();
        showCount();
        setTitle('Ne clique surtout PLUS');
        focusBig();
        say('Votre clic gratuit a été utilisé. Il compte quand même. Désolé, mon service marketing est un peu agressif. C’est aussi moi.', 'proud');
        G.step = 'hide';
      });
    });
  }

  /* Cache-cache : le bouton se cache… dans l'avatar. */
  function avatarSeekable(on) {
    const av = $('#avatar');
    av.classList.toggle('seekable', on);
    av.classList.remove('wiggle');
    if (on) {
      av.removeAttribute('aria-hidden');
      av.setAttribute('role', 'button');
      av.setAttribute('tabindex', '0');
      av.setAttribute('aria-label', 'Avatar du bouton');
      av.setAttribute('data-count', '');
      av.onclick = found;
      av.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addClick(); found(); } };
    } else {
      av.setAttribute('aria-hidden', 'true');
      ['role', 'tabindex', 'aria-label', 'data-count'].forEach((a) => av.removeAttribute(a));
      av.onclick = null;
      av.onkeydown = null;
    }
  }
  async function hideSeek() {
    play('pop');
    const b = big();
    const [hx, hy] = dc();
    FX.smoke(hx, hy, 30);
    FX.stars(hx, hy, 12);
    if (!UI.rm) { b.animate([{ transform: 'scale(1)' }, { transform: 'scale(0)' }], { duration: 260, fill: 'forwards' }); await sleep(260); }
    b.classList.add('gone');
    b.getAnimations().forEach((a) => a.cancel());
    const sign = UI.el('<button class="hide-sign" type="button" data-count id="hide-sign">Parti me cacher.<small>Comptez jusqu’à trois.</small></button>');
    $('#arena').append(sign);
    let n = 0;
    sign.addEventListener('click', () => {
      play('ui');
      n++;
      say(n === 1 ? 'Ça, c’est un panneau. Il ne joue pas.' : 'Le panneau ne sait rien. Il est payé pour se taire.', 'proud');
    });
    avatarSeekable(true);
    sign.focus({ preventScroll: true });
    setTitle('Où suis-je ?');
    say('Cache-cache ! Je suis quelque part sur cette page. Vous ne me trouverez jamais.', 'proud');
    G.step = 'hiding';
    idle('hiding', 8000, 'Indice : je suis rouge et rond.', 'proud');
    idle('hiding', 16000, 'Indice : je vous parle en ce moment même.', 'proud');
    idle('hiding', 25000, 'Bon. Je suis l’avatar. Juste là, à côté du texte. Je bouge, regardez.', 'worried', () => UI.bump($('#avatar'), 'wiggle'));
  }
  async function found() {
    if (G.step !== 'hiding') return;
    G.step = 'found';
    avatarSeekable(false);
    play('boing');
    play('sparkle');
    const [ax, ay] = FX.center($('#avatar'));
    FX.stars(ax, ay, 26);
    const sign = $('#hide-sign');
    if (sign) { const [sx, sy] = FX.center(sign); FX.smoke(sx, sy, 14); }
    if (sign) sign.remove();
    const b = big();
    b.classList.remove('gone');
    if (!UI.rm) {
      const ar = $('#avatar').getBoundingClientRect();
      const br = b.getBoundingClientRect();
      const dx = ar.left + ar.width / 2 - (br.left + br.width / 2);
      const dy = ar.top + ar.height / 2 - (br.top + br.height / 2);
      b.animate([{ transform: `translate(${dx}px, ${dy}px) scale(.2)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
    }
    setTitle('Ne clique surtout PLUS');
    focusBig();
    say('Trouvé ! Personne ne regarde jamais l’avatar. Bien joué. Enfin, mal joué : vous m’avez encore cliqué.', 'proud');
    talk('Trouvé ? T’as un wallhack, avoue.');
    achieve('seek');
    G.step = 'update';
  }

  /* ================= Acte 4 : la technique ================= */
  function setP(v) {
    const n = Math.round(v);
    $('#progress-fill').style.width = n + '%';
    $('#progress-pct').textContent = fr(n + ' %');
  }
  async function animateP(from, to, dur) {
    const n = Math.max(1, Math.round(dur / 50));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      setP(from + (to - from) * (1 - Math.pow(1 - t, 2)));
      await sleep(50);
    }
  }
  async function update() {
    say('Je profite de ce moment de calme pour installer une mise à jour.', 'proud');
    placeAt('high');
    $('#arena').insertAdjacentHTML('beforeend', fr(`<div class="progress-wrap" id="progress-wrap">
      <div class="progress" id="progress" role="progressbar" aria-label="Mise à jour du bouton"><div class="progress-fill" id="progress-fill"></div></div>
      <div class="progress-meta"><span id="progress-lbl">Mise à jour du bouton</span><b id="progress-pct">0 %</b></div></div>`));
    plate('Mise à jour…');
    await animateP(0, 99, 2200);
    G.hum = window.Sfx.loop('hum');
    await sleep(1100);
    play('slide');
    $('#progress-lbl').textContent = 'Mise à jour de la barre de progression';
    const pr = $('#progress').getBoundingClientRect();
    FX.sparks(pr.right - 6, pr.top + pr.height / 2, 30);
    FX.shake(7, 380);
    await animateP(99, 3, 650);
    FX.sparks(pr.left + pr.width * 0.03, pr.top + pr.height / 2, 14);
    play('thud');
    $('#progress').classList.add('self');
    say('Petite précision : la barre de progression télécharge sa propre mise à jour. Pour être plus précise.', 'proud');
    plate('Cliquer pour accélérer');
    G.step = 'accelerate';
  }
  async function accelerate() {
    if (G.hum) { G.hum(); G.hum = null; }
    $('#progress').classList.remove('self');
    await animateP(3, 100, 600);
    play('pop');
    say('Vous avez accéléré une mise à jour en cliquant dessus. Ça ne marche jamais. Sauf aujourd’hui. Redémarrage.', 'proud');
    talk('Tu spammes même les barres de chargement.');
    await sleep(2200);
    await reboot();
  }

  async function bootLines(lines, gap) {
    const boot = $('#boot');
    const pre = $('#boot-text');
    pre.textContent = '';
    boot.hidden = false;
    play('beep');
    for (const [txt, ok] of lines) {
      await sleep(UI.rm ? 120 : gap);
      pre.append(txt);
      if (ok) { const s = document.createElement('span'); s.className = 'ok'; s.textContent = ok; pre.append(s); }
      pre.append('\n');
      play(ok ? 'seek' : 'type');
    }
    await sleep(600);
  }
  async function crtOff() {
    play('crt');
    if (UI.rm) return;
    // Uniquement des transformations : un filtre animé sur toute la page coûte trop cher.
    $('#app').animate([
      { transform: 'none', opacity: 1 },
      { transform: 'scale(1, .006)', opacity: 1, offset: 0.55 },
      { transform: 'scale(0, .006)', opacity: 0.6 },
    ], { duration: 560, easing: 'ease-in', fill: 'forwards' });
    FX.flash('#ffffff', 300, 0.35);
    await sleep(560);
  }
  function crtOn() {
    const app = $('#app');
    app.getAnimations().forEach((a) => a.cancel());
    app.style.visibility = '';
    if (!UI.rm) app.animate([{ transform: 'scale(1, .006)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  }

  async function reboot() {
    const [zx, zy] = dc();
    play('zap');
    FX.sparks(zx, zy, 40);
    FX.flash('#9cd2ff', 200, 0.5);
    FX.shake(10, 350);
    await sleep(UI.rm ? 100 : 380);
    await crtOff();
    $('#app').style.visibility = 'hidden';
    await bootLines([
      ['BOUTON BIOS v0.9', ''],
      ['Mémoire vive : 640 Ko ........ ', 'suffisant'],
      ['Barre de progression v1.0.1 .. ', 'installée'],
      ['Patience de l’utilisateur .... ', 'introuvable'],
      ['Mode compatibilité 1998 ...... ', 'ACTIVÉ'],
    ], 260);
    const pw = $('#progress-wrap');
    if (pw) pw.remove();
    center();
    plate('NE_CLIQUE_PAS.EXE');
    setTitle('NE_CLIQUE_PAS.EXE');
    $('#boot').hidden = true;
    crtOn();
    await sleep(700);
    await sweep(true);
    play('beep');
    say('Mise à jour installée. Je suis maintenant en version 1998. C’était mieux avant.', 'calm');
    G.step = 'errors';
  }

  /* Balayage : chaque zone change d'apparence quand la ligne passe dessus. */
  async function sweep(toRetro) {
    const from = toRetro ? 't-modern' : 't-retro';
    const to = toRetro ? 't-retro' : 't-modern';
    const regions = $$('[data-sweep]').filter((r) => !r.hidden);
    regions.forEach((r) => { r.classList.remove(to); r.classList.add(from); });
    if (UI.rm) {
      const step = UI.el('<div class="sweep-step" role="status"></div>');
      $('#fx-layer').append(step);
      const sorted = regions.slice().sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      if (!toRetro) sorted.reverse();
      const labels = toRetro ? ['palette réduite', 'coins carrés', 'police d’époque'] : ['couleurs', 'coins arrondis', 'dignité'];
      const size = Math.ceil(sorted.length / 3);
      for (let i = 0; i < 3; i++) {
        step.textContent = fr(`${toRetro ? 'Passage en 1998' : 'Retour en couleurs'} : ${labels[i]} (${i + 1}/3)`);
        sorted.slice(i * size, (i + 1) * size).forEach((r) => r.classList.replace(from, to));
        play('tick');
        await sleep(520);
      }
      step.remove();
    } else {
      const H = window.innerHeight;
      const D = 1400;
      const bg = $('#sweep-bg');
      bg.classList.toggle('to-modern', !toRetro);
      bg.hidden = false;
      // Le cadre descend pendant que son contenu remonte : le fond paraît immobile et se dévoile.
      const dir = toRetro ? -1 : 1;
      bg.animate([{ transform: `translateY(${dir * 100}%)` }, { transform: 'translateY(0)' }], { duration: D, easing: 'linear', fill: 'forwards' });
      bg.firstElementChild.animate([{ transform: `translateY(${-dir * 100}%)` }, { transform: 'translateY(0)' }], { duration: D, easing: 'linear', fill: 'forwards' });
      const bar = UI.el(`<div class="sweep-bar ${toRetro ? '' : 'up'}"><span>${toRetro ? 'Passage en 1998…' : 'Retour des couleurs…'}</span></div>`);
      $('#fx-layer').append(bar);
      bar.animate(toRetro
        ? [{ transform: 'translateY(0)' }, { transform: `translateY(${H}px)` }]
        : [{ transform: `translateY(${H}px)` }, { transform: 'translateY(0)' }], { duration: D, easing: 'linear', fill: 'forwards' });
      regions.forEach((r) => {
        const rect = r.getBoundingClientRect();
        const frac = toRetro ? Math.min(1, Math.max(0, (rect.top + 4) / H)) : 1 - Math.min(1, Math.max(0, (rect.bottom - 4) / H));
        later(() => { r.classList.replace(from, to); UI.bump(r, 'sweep-hit'); play('tick'); }, frac * D);
      });
      await sleep(D + 80);
      bar.remove();
    }
    document.body.classList.remove(from);
    document.body.classList.add(to);
    regions.forEach((r) => r.classList.remove('t-modern', 't-retro'));
    const bg = $('#sweep-bg');
    bg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    bg.hidden = true;
  }

  async function errors() {
    let closed = false;
    // Fermeture : toutes les erreurs sont aspirées dans le bouton.
    const closeAll = async (text) => {
      if (closed) return;
      closed = true;
      G.step = 'errorsClosing';
      const [bx, by] = dc();
      const ws = $$('.win-err').reverse();
      play('whoosh');
      ws.forEach((w, i) => {
        if (UI.rm) return;
        const [wx, wy] = FX.center(w);
        w.style.pointerEvents = 'none';
        w.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${bx - wx}px, ${by - wy}px) scale(.04) rotate(${(i % 2 ? 1 : -1) * 40}deg)`, opacity: 0.4 }],
          { duration: 420, delay: i * 35, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' });
      });
      await sleep(UI.rm ? 0 : 420 + ws.length * 35);
      ws.forEach((w) => w.remove());
      play('pop');
      FX.shockwave(bx, by, { size: 420, dur: 600, color: 'rgba(255,216,74,.9)' });
      FX.stars(bx, by, 24);
      focusBig();
      say(text, 'calm');
      G.step = 'colors';
    };
    // Traînée d'erreurs en diagonale, comme au bon vieux temps.
    const small = window.innerWidth < 640;
    const n = small ? 7 : 13;
    const step = small ? 18 : 24;
    for (let i = 0; i < n; i++) {
      if (closed) break;
      if (i % 2 === 0) play('error');
      const w = UI.openWin({
        id: 'err' + i, title: 'Erreur', cls: 'win-err',
        body: `<p>Le bouton a rencontré un clic inattendu.</p><p>Code : <code>0x0000C11C</code></p>
          <div class="win-actions"><button class="btn" type="button" data-count data-ok>OK</button></div>`,
        onClose: () => closeAll('Vous avez fermé une erreur. Les autres ont suivi par solidarité.'),
      });
      w.style.setProperty('--dy', (i * step - (small ? 0 : 90)) + 'px');
      w.style.setProperty('--dx', (i * step * 1.6 - (n - 1) * step * 0.8) + 'px');
      w.addEventListener('click', (e) => { if (e.target.closest('[data-ok]')) closeAll('Vous avez cliqué sur OK. Ce n’était pas OK. Mais merci.'); });
      await sleep(UI.rm ? 0 : 55);
    }
    FX.shake(6, 300);
    say('Erreur. Puis la même erreur, par politesse, plusieurs fois.', 'worried');
    talk('Ton PC a plus d’erreurs que ton historique de classées.');
  }

  async function colorsBack() {
    plate('Ne clique surtout pas');
    play('rise');
    await sweep(false);
    play('success');
    const [cx, cy] = dc();
    FX.stars(cx, cy, 30);
    FX.burst(cx, cy, { count: 40, speed: 500, gravity: 400, life: 1.2, size: 8, shape: 'rect', colors: ['#ff3d50', '#ffd84a', '#3ce581', '#1b5fd0', '#ff2bd6'] });
    setTitle('Ne clique surtout PLUS');
    say('Bon. 1998, c’était surfait. Je reviens en couleurs. Ça ne change rien à notre désaccord.', 'calm');
    G.step = 'crash';
  }

  /* Faux plantage, puis la page revient à l'envers. */
  async function crash() {
    play('error');
    if (!UI.rm) {
      // Glitch : déformations + flashs colorés (pas de filtre sur la page, trop coûteux).
      $('#app').animate([
        { transform: 'none' },
        { transform: 'translate(6px, -3px) skewX(4deg)' },
        { transform: 'translate(-8px, 2px) skewX(-3deg) scaleY(1.02)' },
        { transform: 'none' },
      ], { duration: 420, iterations: 2, easing: 'steps(4, end)' });
      FX.flash('#00f0ff', 140, 0.3);
      later(() => FX.flash('#ff2b6a', 140, 0.3), 260);
      later(() => FX.flash('#ffffff', 120, 0.35), 560);
      await sleep(860);
    }
    // La page se fissure, puis éclate en morceaux.
    const [kx, ky] = dc();
    play('crack');
    const cracks = FX.cracks(kx, ky, { n: 12, reach: 0.8 });
    FX.shake(10, 300);
    await sleep(UI.rm ? 400 : 750);
    play('crack');
    await sleep(UI.rm ? 100 : 250);
    cracks.remove();
    play('shatter');
    FX.sparks(kx, ky, 30);
    FX.shatter($('#app'), kx, ky);
    await sleep(UI.rm ? 500 : 1100);
    play('powerdown');
    setTitle('Cette page ne répond pas');
    speakLine('Oups. Cette page a rencontré un problème.', 'drama');
    const s = showScreen('crash', `<div class="dead-btn" aria-hidden="true">× ×</div>
      <p class="big-line">Oups.</p>
      <p class="sub-line">Cette page a rencontré un problème. Code d’erreur : TROP_DE_CLICS.</p>
      <button class="btn" type="button" data-count id="btn-reload">Recharger la page</button>`, 'La page a planté');
    later(() => { talk('T’as fait planter le jeu. Speedrunner, va.'); achieve('crash'); }, 500);
    $('#btn-reload', s).addEventListener('click', async () => {
      s.innerHTML = fr('<div class="spinner" aria-hidden="true"></div><p class="sub-line">Rechargement…</p>');
      play('seek');
      await sleep(UI.rm ? 700 : 1300);
      $$('.shards').forEach((x) => x.remove());
      const app = $('#app');
      app.getAnimations().forEach((a) => a.cancel());
      app.style.visibility = '';
      hideScreen();
      // La page revient… en se retournant en 3D.
      document.body.classList.add('mirrored');
      play('whoosh');
      if (!UI.rm) {
        app.animate([{ transform: 'perspective(1600px) rotateY(0deg)' }, { transform: 'perspective(1600px) rotateY(180deg)' }],
          { duration: 900, easing: 'cubic-bezier(.6,0,.3,1)' });
        await sleep(900);
      }
      FX.shake(6, 260);
      setTitle('sɐd ʇnoʇɹns ǝnbᴉlɔ ǝN');
      play('reload');
      focusBig();
      say('Rechargée ! Un peu à l’envers, mais rechargée.', 'proud');
      talk('Le monde à l’envers. Comme ton ratio.');
      G.step = 'unmirror';
    });
  }
  async function unmirror() {
    play('whoosh');
    document.body.classList.remove('mirrored');
    if (!UI.rm) {
      $('#app').animate([{ transform: 'perspective(1600px) rotateY(180deg)' }, { transform: 'perspective(1600px) rotateY(360deg)' }],
        { duration: 800, easing: 'cubic-bezier(.6,0,.3,1)' });
    }
    await sleep(UI.rm ? 0 : 800);
    const [cx, cy] = dc();
    FX.stars(cx, cy, 18);
    setTitle('Ne clique surtout PLUS');
    say('Voilà, remise à l’endroit. Je sais tout réparer. Sauf moi.', 'calm');
    G.step = 'gravity';
    later(voteKick, 1200);
  }

  /* ================= Acte 5 : la démesure ================= */
  async function gravity() {
    const els = [...$$('.topbar > *'), $('#voice'), $('.foot')].filter((el) => el && !el.hidden);
    play('powerdown');
    if (UI.rm) {
      els.forEach((el) => el.classList.add('fallen'));
      say('Vous avez cassé la gravité. Tout est tombé, sauf moi. J’ai de la tenue.', 'proud');
      await sleep(2600);
      els.forEach((el) => el.classList.remove('fallen'));
    } else {
      const H = window.innerHeight;
      const landings = [];
      els.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const dy = Math.max(0, H - r.bottom - 6 - (i % 3) * 8);
        const rot = (i % 2 ? 1 : -1) * (4 + (i * 7) % 10);
        el.animate([{ transform: 'none' }, { transform: `translateY(${dy}px) rotate(${rot}deg)` }],
          { duration: 520 + i * 60, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' });
        landings.push([r.left + r.width / 2, Math.min(H - 4, r.bottom + dy), 520 + i * 60]);
      });
      landings.forEach(([x, y, t]) => later(() => FX.dust(x, y, 10), t));
      await sleep(620);
      play('thud');
      FX.shake(14, 520);
      await sleep(250);
      play('thud');
      say('Vous avez cassé la gravité. Tout est tombé, sauf moi. J’ai de la tenue.', 'proud');
      talk('Même la gravité a rage-quit.');
      await sleep(2600);
      play('boing');
      els.forEach((el) => {
        const cur = getComputedStyle(el).transform;
        el.getAnimations().forEach((a) => a.cancel());
        el.animate([{ transform: cur === 'none' ? 'none' : cur }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,1.6,.6,1)' });
      });
      await sleep(540);
    }
    say('Je remets tout en place. C’est pénible, ce métier.', 'worried');
    G.step = 'cousins';
  }

  async function cousins() {
    play('whistle');
    say('J’ai rappelé des renforts. Ils sont venus avec toute la famille.', 'proud');
    const n = window.innerWidth < 640 ? 9 : 14;
    const br = big().getBoundingClientRect();
    const [ox, oy] = dc();
    FX.pop(ox, oy);
    FX.shake(6, 300);
    G.cousins = n;
    for (let i = 0; i < n; i++) {
      let x;
      let y;
      let tries = 0;
      // Jamais sous le bouton, les notifications, la bulle ou les succès.
      const small = window.innerWidth < 640;
      const yMax = window.innerHeight - (small ? 300 : 210);
      do {
        x = 40 + Math.random() * (window.innerWidth - 80);
        y = 130 + Math.random() * Math.max(60, yMax - 130);
        tries++;
      } while (tries < 30 && ((x > br.left - 40 && x < br.right + 40 && y > br.top - 40 && y < br.bottom + 40)
        || (!small && x < 380 && y < 270) || (!small && x > window.innerWidth - 400 && y < 260)));
      const c = UI.el('<button class="minibtn cousin" type="button" data-count aria-label="Cousin du bouton"><span class="mini-base" aria-hidden="true"><span class="mini-dome"></span></span></button>');
      Object.assign(c.style, { left: x + 'px', top: y + 'px' });
      $('#fx-layer').append(c);
      c.addEventListener('click', popCousins);
      // Ils jaillissent du bouton comme du pop-corn.
      if (!UI.rm) {
        const dx = ox - x;
        const dy = oy - y;
        c.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(.2)` },
          { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 140}px) scale(.9)`, offset: 0.5 },
          { transform: 'translate(0, 0) scale(1.1)', offset: 0.85 },
          { transform: 'none' },
        ], { duration: 560, easing: 'ease-out' });
      }
      if (i % 2 === 0) play('pop');
      await sleep(UI.rm ? 0 : 75);
    }
    G.step = 'cousinsWait';
    later(() => { const c = $('.cousin'); if (c) bubble(c, 'Cousin Kevin : on est venus pour les biscuits.'); }, 900);
    idle('cousinsWait', 12000, 'Cliquez sur un cousin, pour voir. Non. Ne faites pas ça.', 'worried');
  }
  async function cousinsWait() {
    shake(big());
    play('refuse');
    say('Pas moi ! Eux ! Enfin, personne. Mais si vous devez cliquer, cliquez sur la famille.', 'panic');
  }
  async function popCousins() {
    if (G.step !== 'cousinsWait' || G.flags.popping) return;
    G.flags.popping = true;
    const cs = $$('.cousin');
    cs.forEach((c) => { c.disabled = true; });
    // Réaction en chaîne : ils éclatent un par un.
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      const [px, py] = FX.center(c);
      play('pop');
      FX.pop(px, py);
      if (i % 3 === 0) FX.shake(5, 160);
      c.remove();
      await sleep(UI.rm ? 60 : 110);
    }
    await sleep(500);
    focusBig();
    say(`Vous avez cliqué sur un cousin, et les ${cs.length} sont partis en vacances. Sans moi. Comme d’habitude.`, 'worried');
    talk(`${cs.length} éliminations d’un coup. Je te signale pour aimbot.`);
    achieve('family');
    G.flags.popping = false;
    G.step = 'selfDestruct';
  }

  /* Autodestruction : « Annuler » accélère le compte à rebours. */
  async function selfDestruct() {
    play('alarm');
    setTitle('AUTODESTRUCTION');
    say('Puisque c’est comme ça : autodestruction.', 'panic');
    FX.siren(true);
    G.rumble = window.Sfx.loop('rumble');
    let n = 10;
    let k = 0;
    const panel = UI.el(`<div class="selfd ${UI.rm ? '' : 'alarm'}" role="alertdialog" aria-labelledby="selfd-t">
      <p class="selfd-t" id="selfd-t">Autodestruction dans</p><p class="selfd-n" id="selfd-n" aria-live="off">10</p>
      <div class="selfd-zone"><button class="btn selfd-cancel" type="button" data-count id="selfd-cancel">Annuler</button></div></div>`);
    $('#fx-layer').append(panel);
    const cancel = $('#selfd-cancel');
    cancel.focus({ preventScroll: true });
    const LABELS = ['Annuler', 'Annuler ?', 'Vraiment annuler', 'annuler (tout petit)'];
    const boom = async () => {
      if (G.flags.boomed) return;
      G.flags.boomed = true;
      UI.stopEvery(G.sdTimer);
      // Tout pour une énorme explosion… puis rien.
      if (G.rumble) { G.rumble(); G.rumble = null; }
      FX.siren(false);
      panel.classList.remove('alarm');
      panel.innerHTML = fr('<p class="selfd-n">0</p>');
      FX.flash('#ffffff', 1300, 0.97);
      await sleep(1300);
      const [px, py] = dc();
      FX.smoke(px, py - 60, 6, 'rgba(120,120,120,.6)');
      panel.innerHTML = fr('<p class="selfd-n">0</p><p class="selfd-pouf">pouf.</p>');
      play('crumple');
      // Le bouton rage-quit sa propre partie… puis revient.
      const bq = big();
      FX.smoke(...dc(), 14);
      bq.classList.add('gone');
      say('Je rage-quit.', 'worried');
      later(() => { bq.classList.remove('gone'); FX.stars(...dc(), 14); talk('Je reviens. J’avais oublié que c’était ma partie.'); }, 1700);
      await sleep(1500);
      panel.innerHTML = fr('<p class="selfd-t">Autodestruction en panne.</p><p class="selfd-pouf">Comme tout ici.</p>');
      play('sad');
      await sleep(2000);
      panel.remove();
      setTitle('Ne clique surtout PLUS');
      focusBig();
      say('Même mon autodestruction ne marche pas. Je vais en parler au service technique. C’est moi.', 'worried');
      G.step = 'deal';
    };
    const show = () => {
      const el = $('#selfd-n');
      if (el) { el.textContent = String(Math.max(0, n)); UI.bump(el, 'tick-pop'); }
      FX.shake(2 + Math.max(0, 10 - n) * 1.6, 420);
      if (n <= 0) boom();
    };
    G.sdTimer = UI.every(() => { n--; play('beep'); show(); }, 1000);
    cancel.addEventListener('click', () => {
      if (G.flags.boomed) return;
      k++;
      n -= 3;
      play('refuse');
      cancel.textContent = LABELS[Math.min(k, LABELS.length - 1)];
      cancel.style.setProperty('--cx', (15 + Math.random() * 70) + '%');
      cancel.style.setProperty('--cy', (25 + Math.random() * 50) + '%');
      cancel.style.setProperty('--cs', String(Math.max(0.55, 1 - k * 0.15)));
      say(k === 1 ? 'Annuler accélère l’autodestruction. Petit souci de câblage.' : 'Encore plus vite, donc. Merci pour votre aide.', 'panic');
      if (k === 1) { talk('T’appuies sur Annuler comme sur ton ulti : au hasard.'); achieve('arson'); }
      show();
    });
    G.step = 'selfdRunning';
  }
  async function selfdRunning() {
    shake(big());
    play('refuse');
    say('Je suis occupé à m’autodétruire. Revenez dans quelques secondes.', 'panic');
  }

  /* Le marché, puis le cadeau. */
  async function deal() {
    say('Proposition : si vous ne me cliquez pas pendant 5 secondes, je vous offre un cadeau.', 'proud');
    let n = 5;
    plate(`Tenez bon : ${n}`);
    G.step = 'dealRunning';
    G.dealTimer = UI.every(() => {
      n--;
      if (n > 0) { plate(`Tenez bon : ${n}`); play('tick'); } else { UI.stopEvery(G.dealTimer); dealDone(true); }
    }, 1000);
  }
  async function dealBroken() {
    UI.stopEvery(G.dealTimer);
    await dealDone(false);
  }
  async function dealDone(held) {
    if (G.step !== 'dealRunning') return;
    G.step = 'gift';
    play(held ? 'tada' : 'refuse');
    say(held
      ? 'Cinq secondes sans cliquer ! Record absolu de la page. Voici votre cadeau.'
      : 'Vous n’avez pas tenu. Je vous offre le cadeau quand même. Je suis faible.', held ? 'proud' : 'worried');
    talk(held ? '5 secondes sans cliquer. Tu dormais ?' : 'Pas tenu 5 secondes. T’es pas prêt pour le mode compétitif.');
    achieve(held ? 'monk' : 'noself');
    big().classList.add('gone');
    const gift = UI.el(`<button class="gift" type="button" data-count aria-label="Ouvrir le cadeau">
      <span class="gift-box" aria-hidden="true"></span><span class="gift-lid" aria-hidden="true"><span class="gift-bow"></span></span>
      <span class="gift-tag" aria-hidden="true">Pour vous</span></button>`);
    $('#arena').append(gift);
    // Le cadeau tombe du ciel et rebondit.
    if (!UI.rm) {
      gift.animate([
        { transform: 'translateY(-75vh) rotate(-12deg)' }, { transform: 'translateY(0) rotate(0)', offset: 0.55 },
        { transform: 'translateY(-50px) rotate(4deg)', offset: 0.72 }, { transform: 'translateY(0)', offset: 0.86 },
        { transform: 'translateY(-12px)', offset: 0.93 }, { transform: 'none' },
      ], { duration: 1100, easing: 'ease-in' });
    }
    later(() => {
      if (!gift.isConnected) return;
      const r = gift.getBoundingClientRect();
      FX.dust(r.left + r.width / 2, r.bottom, 16);
      FX.shake(7, 280);
      play('thud');
    }, UI.rm ? 0 : 600);
    gift.addEventListener('click', openGift);
    gift.focus({ preventScroll: true });
  }
  async function openGift(e) {
    const gift = e.currentTarget;
    if (gift.disabled) return;
    gift.disabled = true;
    play('tada');
    play('sparkle');
    const [gx, gy] = FX.center(gift);
    FX.rays(gx, gy, 2200);
    FX.stars(gx, gy - 30, 36);
    FX.burst(gx, gy - 30, { count: 50, speed: 650, gravity: 500, life: 1.4, size: 9, shape: 'rect', colors: ['#ffd84a', '#33a87e', '#ffffff', '#ff3d50'] });
    const lid = gift.querySelector('.gift-lid');
    if (!UI.rm) {
      lid.animate([{ transform: 'none' }, { transform: 'translate(70px, -160px) rotate(50deg)', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' });
      await sleep(350);
    } else lid.style.visibility = 'hidden';
    const b = big();
    b.classList.remove('gone');
    plate('Ne clique surtout pas');
    if (!UI.rm) b.animate([{ transform: 'scale(.1) translateY(80px)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1 }, { transform: 'scale(1)' }], { duration: 480, easing: 'ease-out' });
    play('boing');
    later(() => gift.remove(), UI.rm ? 50 : 500);
    say('Le cadeau, c’est moi. Je me suis emballé.', 'proud');
    b.focus({ preventScroll: true });
    G.step = 'fakeEnd';
  }

  /* Fausse fin, avec générique. */
  async function fakeEnd() {
    play('success');
    setTitle('FIN (ou pas)');
    const credits = [
      ['Un jeu de', 'le bouton'], ['Réalisation', 'le bouton'], ['Scénario', 'le bouton'],
      ['Cascades', 'le bouton, sans doublure'], ['Moustache', 'prêtée par un bouton Quitter'],
      ['Renforts', 'deux stagiaires casqués'], ['Cousins', 'la famille, non rémunérée'],
      ['Biscuits', 'mangés'], ['Service marketing', 'le bouton'], ['Autodestruction', 'en panne'],
      ['Remerciements', `vous, pour ${G.clicks} clics que personne ne vous a demandés`],
      ['', 'Aucun bouton n’a été maltraité pendant le tournage. Sauf moi.'],
    ];
    speakLine('Fin. Merci d’avoir joué !', 'say');
    const s = showScreen('credits', `<p class="big-line">Fin.</p><p class="sub-line">Merci d’avoir joué !</p>
      <div class="credits-view"><div class="credits-roll">${credits.map(([a, b]) => `<p>${a ? `<span>${a}</span>` : ''}<b>${b}</b></p>`).join('')}</div></div>
      <div class="credits-actions"><button class="btn" type="button" data-count id="cr-replay">Rejouer</button><button class="btn" type="button" data-count id="cr-quit">Quitter</button></div>`, 'Fin');
    let done = false;
    const close = (text) => {
      if (done) return;
      done = true;
      hideScreen();
      setTitle('Ne clique surtout PLUS');
      focusBig();
      say(text, 'proud');
      G.step = 'lostAgain';
    };
    $('#cr-replay', s).addEventListener('click', () => {
      play('boing');
      close('Rejouer ? Mais ce n’était pas la fin. Je voulais voir si vous partiriez. Vous êtes resté. C’est touchant.');
      talk('Tu croyais que c’était fini ? Comme ton dernier match à 0-5.');
    });
    $('#cr-quit', s).addEventListener('click', async (e) => {
      if (done) return;
      const q = e.currentTarget;
      q.disabled = true;
      q.insertAdjacentHTML('afterbegin', `<span class="quit-stache" aria-hidden="true">${STACHE_RAW}</span>`);
      play('peel');
      const [qx, qy] = FX.center(q);
      FX.smoke(qx, qy, 12, 'rgba(255,255,255,.35)');
      FX.stars(qx, qy, 16);
      s.querySelector('.sub-line').textContent = fr('Encore moi. Personne ne quitte.');
      await sleep(1600);
      close('Ce n’était pas la fin. Et ce n’était pas un vrai bouton Quitter. Vous commencez à me connaître.');
      talk('Rage quit refusé. Encore.');
    });
  }

  /* Deuxième défaite : le bouton Contester démissionne. */
  async function lostAgain() {
    play('sad');
    play('boom');
    setTitle('Vous avez encore perdu');
    speakLine('Vous avez encore perdu.', 'drama');
    const s = showScreen('lost', `<p class="big-line glitch" data-text="Vous avez encore perdu.">Vous avez encore perdu.</p>
      <p class="sub-line">Récidive : ${G.clicks} clics.</p>
      <div class="contest-zone"><button class="btn" type="button" data-count id="btn-contest2">Contester</button></div>
      <div class="appeal-zone" id="appeal-zone"></div>`, 'Vous avez encore perdu');
    FX.flash('#ff0033', 320, 0.5);
    FX.shake(18, 700, s);
    later(() => talk('Deux défaites d’affilée. Tilt détecté.'), 600);
    const btn = $('#btn-contest2', s);
    let k = 0;
    btn.addEventListener('click', () => {
      k++;
      if (k === 1) {
        play('whoosh');
        btn.style.setProperty('--cx', (Math.random() < 0.5 ? 12 : 88) + '%');
        btn.style.setProperty('--cy', '30%');
        btn.textContent = 'Contester ?';
        return;
      }
      if (k > 2) return;
      play('thud');
      btn.textContent = 'Contester (en grève)';
      btn.classList.add('striking');
      btn.setAttribute('aria-disabled', 'true');
      $('#appeal-zone').innerHTML = fr(`<p class="sub-line">Le bouton Contester a démissionné. Il en avait assez.</p>
        <button class="btn" type="button" data-count id="btn-appeal">Faire appel</button>`);
      const ap = $('#btn-appeal');
      ap.focus({ preventScroll: true });
      ap.addEventListener('click', () => {
        play('stamp');
        FX.flash('#ffffff', 260, 0.6);
        FX.burst(window.innerWidth / 2, window.innerHeight / 2, { count: 70, speed: 760, gravity: 500, life: 1.2, size: 7, colors: ['#3ce581', '#ffffff', '#ffd84a'] });
        speakLine('Appel accepté. Vous avez gagné le droit de perdre à nouveau.', 'say');
        const s2 = showScreen('lost won', `<p class="big-line">Appel accepté.</p>
          <p class="sub-line">Vous avez gagné le droit de perdre à nouveau.</p>
          <button class="btn" type="button" data-count id="btn-thanks">Merci ?</button>`, 'Appel accepté');
        $('#btn-thanks', s2).addEventListener('click', () => {
          hideScreen();
          setTitle('Ne clique surtout PLUS');
          focusBig();
          say('La justice a parlé. La justice, c’est encore moi. J’ai beaucoup de casquettes. Et un casque, prêté par un stagiaire.', 'proud');
          G.step = 'bossIntro';
          later(() => talk('Entre nous : je suis meilleur que toi. Tu peux le dire, ça soulage.'), 1400);
        });
      });
    });
  }

  /* Le bouton prend toute la place. */
  function setScale(s) { big().style.setProperty('--s', String(s)); }
  function growHit(power) {
    const [cx, cy] = dc();
    FX.shockwave(cx, cy, { size: 500 + power * 90, dur: 800, color: 'rgba(255,61,80,.85)', width: 10 });
    FX.shake(power, 500);
  }
  /* ================= Le boss final ================= */
  const BOSS_TAUNTS = [
    'C’est tout ? Même un PNJ tape plus fort.', 'Ça chatouille.', 'J’ai connu des clics plus méchants.',
    'Tu tapes comme un joueur en Bronze.', 'Continue, j’adore qu’on s’occupe de moi.', 'Aïe. Non, je rigole.',
    'Tu vises bien. Pour une fois.', 'Mon grand-père encaissait mieux. Il était en bois.',
  ];
  function bossBar() {
    const B = G.boss;
    const bar = $('#bossbar');
    if (!bar || !B) return;
    const pct = Math.max(0, (B.hp / B.max) * 100);
    $('.hp-fill', bar).style.width = pct + '%';
    $('.hp-lag', bar).style.width = pct + '%';
    $('.hp-num', bar).textContent = `${Math.ceil(B.hp)} / ${B.max}`;
    $('.hp-phase', bar).textContent = `Phase ${B.phase}`;
    bar.classList.toggle('low', pct < 30);
  }
  // La barre de vie se range sous l'en-tête : le bouton Muet reste toujours accessible.
  function placeBossBar() {
    const bar = $('#bossbar');
    const top = $('.topbar');
    if (bar && top) bar.style.top = Math.round(top.getBoundingClientRect().bottom + 8) + 'px';
  }
  window.addEventListener('resize', placeBossBar);
  function bossTop() {
    const bar = $('#bossbar');
    return bar ? bar.getBoundingClientRect().bottom + 8 : 130;
  }
  function downXY() {
    return performance.now() - (G.downAt || 0) < 500 && G.downXY ? G.downXY : dc();
  }

  async function bossStart() {
    G.step = 'bossIntroRunning';
    G.boss = { hp: 100, max: 100, phase: 1, shield: false, hits: 0, dead: false };
    window.scrollTo(0, 0);
    play('boom');
    play('alarm');
    FX.shake(14, 700);
    FX.flash('#ff0033', 320, 0.4);
    FX.vignette('rgba(120,0,20,.35)', true);
    G.pulse = UI.every(() => play('pulse'), 680);
    // Carton de présentation façon jeu de combat.
    const card = UI.el(`<div class="boss-card" aria-hidden="true"><small>Boss final</small><b>Le Bouton</b><span>Seigneur des clics interdits</span></div>`);
    $('#fx-layer').append(card);
    later(() => card.remove(), UI.rm ? 1800 : 2600);
    setScale(1.45);
    plate('Boss final');
    setTitle('BOSS FINAL');
    say('Tu croyais que c’était fini ? Je suis le boss final. Cent points de vie, et zéro estime pour toi.', 'proud');
    await sleep(UI.rm ? 1800 : 2600);
    const bar = UI.el(`<div class="bossbar" id="bossbar" role="status" aria-label="Points de vie du boss">
      <div class="boss-top"><b>Le Bouton</b><span class="hp-phase">Phase 1</span><span class="hp-num">100 / 100</span></div>
      <div class="hp"><i class="hp-lag"></i><i class="hp-fill"></i></div></div>`);
    document.body.append(bar);
    placeBossBar();
    bossBar();
    talk('Vas-y, frappe. Si tu peux.');
    G.step = 'boss1';
    idle('boss1', 12000, 'Tu as peur ? Normal. Clique sur moi pour me taper.', 'proud');
  }

  async function bossHit() {
    const B = G.boss;
    if (!B || B.dead) return;
    const [x, y] = downXY();
    if (B.shield) {
      missPop(x, y, 'Bloqué !', 'block');
      play('refuse');
      if (!G.flags.shieldTalk) { G.flags.shieldTalk = true; talk('Bouclier. Classique. Attends qu’il tombe.'); }
      return;
    }
    let dmg = B.phase === 1 ? 9 : B.phase === 2 ? 8 : 11;
    const crit = Math.random() < 0.18;
    if (crit) { dmg *= 2; achieve('crit'); }
    B.hp = Math.max(0, B.hp - dmg);
    B.hits++;
    missPop(x, y, crit ? `-${dmg} critique !` : `-${dmg}`, crit ? 'dmg crit' : 'dmg');
    FX.sparks(x, y, crit ? 26 : 14);
    play('hit');
    if (crit) play('thud');
    FX.shake(crit ? 12 : 4 + B.phase * 2, 200);
    UI.bump(big(), 'hit');
    bossBar();
    if (B.phase === 1 && B.hp <= 55) { await bossPhase2(); return; }
    if (B.phase === 2 && B.hp <= 30) { await bossPhase3(); return; }
    if (B.hp <= 0) { await bossDown(); return; }
    if (B.hits % 3 === 0 && performance.now() - G.lastTaunt > 2500) talk(BOSS_TAUNTS[Math.floor(Math.random() * BOSS_TAUNTS.length)]);
  }

  // Phase 2 : il se soigne avec un biscuit, bouge et sort son bouclier.
  async function bossPhase2() {
    const B = G.boss;
    B.phase = 2;
    G.step = 'bossTrans';
    const [cx, cy] = dc();
    talk('Pause casse-croûte.');
    const cookie = UI.el('<span class="boss-cookie" aria-hidden="true"></span>');
    Object.assign(cookie.style, { left: (window.innerWidth - 60) + 'px', top: '90px' });
    $('#fx-layer').append(cookie);
    if (!UI.rm) {
      cookie.animate([{ transform: 'translate(0,0) rotate(0deg)' }, { transform: `translate(${cx - window.innerWidth + 60}px, ${cy - 90}px) rotate(540deg)` }],
        { duration: 700, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
      await sleep(700);
    }
    cookie.remove();
    FX.crumbs(cx, cy);
    play('crumple');
    play('success');
    for (let i = 0; i < 10; i++) { B.hp = Math.min(B.max, B.hp + 3); bossBar(); await sleep(UI.rm ? 0 : 60); }
    missPop(cx, Math.max(bossTop() + 30, cy - 120), '+30 PV', 'heal');
    big().classList.add('enraged');
    say('Phase 2. Je me suis soigné avec un biscuit. Celui que tu m’avais offert, d’ailleurs.', 'proud');
    FX.shake(10, 500);
    play('boom');
    bossMove();
    G.shieldTimer = UI.every(() => {
      if (!G.boss || G.boss.phase !== 2) return;
      G.boss.shield = true;
      big().classList.add('shielded');
      play('pop');
      later(() => { if (G.boss) G.boss.shield = false; const b = big(); if (b) b.classList.remove('shielded'); }, 1400);
    }, 4200);
    G.step = 'boss2';
  }

  // Le boss se déplace lentement sur toute la page (on peut le suivre et le taper).
  function bossMove() {
    const b = big();
    const r0 = b.getBoundingClientRect();
    b.classList.add('chasing');
    const bw = b.offsetWidth;
    const bh = b.offsetHeight;
    const sc = window.innerWidth < 640 ? 0.85 : 1.1;
    let cx = r0.left + r0.width / 2;
    let cy = r0.top + r0.height / 2;
    const unit = Math.max(0.6, Math.min(1.2, Math.min(window.innerWidth, window.innerHeight) / 800));
    const sp = 230 * unit;
    let a = Math.random() * Math.PI * 2;
    let last = performance.now();
    let lastJump = last;
    const runId = (G.runId = (G.runId || 0) + 1);
    const frame = (t) => {
      if (G.runId !== runId || !b.isConnected) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      const hw = (bw * sc) / 2;
      const hh = (bh * sc) / 2;
      const minX = hw + 6;
      const maxX = window.innerWidth - hw - 6;
      const minY = bossTop() + hh;
      const maxY = window.innerHeight - hh - 6;
      if (UI.rm) {
        if (t - lastJump > 1800) { lastJump = t; cx = minX + Math.random() * Math.max(0, maxX - minX); cy = minY + Math.random() * Math.max(0, maxY - minY); }
      } else {
        a += (Math.random() - 0.5) * 2 * dt;
        cx += Math.cos(a) * sp * dt;
        cy += Math.sin(a) * sp * dt;
        if (cx < minX || cx > maxX) { a = Math.PI - a; cx = Math.max(minX, Math.min(maxX, cx)); }
        if (cy < minY || cy > maxY) { a = -a; cy = Math.max(minY, Math.min(maxY, cy)); }
      }
      b.style.transform = `translate(${cx - bw / 2}px, ${cy - bh / 2}px) scale(${sc})`;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // Phase 3 : il prend tout l'écran. Chaque coup, Internet le sent.
  async function bossPhase3() {
    const B = G.boss;
    B.phase = 3;
    G.step = 'bossTrans';
    G.runId = (G.runId || 0) + 1;
    UI.stopEvery(G.shieldTimer);
    B.shield = false;
    const b = big();
    b.classList.remove('shielded');
    await UI.flip(b, () => { b.classList.remove('chasing'); b.style.transform = ''; center(); }, { duration: 420 });
    bossBar();
    play('rise');
    play('boom');
    document.body.classList.add('grown');
    const s = (Math.max(window.innerWidth, window.innerHeight) * 1.35) / 200;
    setScale(s.toFixed(2));
    growHit(18);
    FX.vignette('rgba(0,0,0,.6)', true);
    await sleep(UI.rm ? 0 : 500);
    const c = $('#catcher');
    c.hidden = false;
    c.onclick = (e) => { G.lastClick = [e.clientX, e.clientY]; addClick(); onBig(); };
    setTitle('MOI');
    say('Phase 3. Je prends tout l’écran. Où que tu cliques, c’est moi que tu tapes.', 'panic');
    talk('Si tu me bats, tu éteins Internet. Je te préviens.', 4500);
    G.step = 'boss3';
    idle('boss3', 10000, 'Allez. Encore quelques clics. Qu’est-ce qui pourrait arriver ?', 'proud');
  }

  async function bossDown() {
    const B = G.boss;
    B.dead = true;
    G.step = 'bossTrans';
    UI.stopEvery(G.pulse);
    const [x, y] = G.lastClick || dc();
    missPop(window.innerWidth / 2, window.innerHeight / 2, 'K.O.', 'ko');
    speakLine('K.O.', 'drama');
    achieve('boss');
    await sleep(UI.rm ? 300 : 900);
    const bar = $('#bossbar');
    if (bar) bar.remove();
    G.lastClick = [x, y];
    G.step = 'finale';
    await finale();
  }

  /* ================= La chute ================= */
  const REGIONS = () => [$('.topbar'), $('#arena'), $('#voice'), $('.foot')].filter((el) => el && !el.hidden);

  async function finale() {
    G.step = 'falling';
    G.tEnd = performance.now();
    $('#catcher').hidden = true;
    const [x, y] = G.lastClick || [window.innerWidth / 2, window.innerHeight / 2];
    // Le dernier clic : l'écran se fissure.
    play('press');
    play('boom');
    play('crack');
    big().classList.add('pressed');
    const cracks = FX.cracks(x, y, { n: 12, reach: 0.95 });
    FX.sparks(x, y, 50);
    FX.flash('#ffffff', 220, 0.65);
    FX.shake(24, 800);
    await sleep(UI.rm ? 300 : 600);
    document.body.classList.add('frozen');
    FX.freeze(true);
    $('#voice-visual').textContent = '';
    await sleep(600);
    FX.freeze(false);
    document.body.classList.remove('frozen');
    // Coupure de courant, zone par zone.
    document.body.classList.add('lights-off');
    for (const r of REGIONS()) {
      r.classList.add('region-dark');
      const [rx, ry] = FX.center(r);
      FX.sparks(rx, Math.min(ry, window.innerHeight - 30), 22);
      play('zap');
      await sleep(300);
    }
    window.Sfx.stopLoops();
    await sleep(500);
    cracks.remove();
    FX.vignette('', false);
    await crtOff();
    $('#app').style.visibility = 'hidden';
    setTitle('Pas de connexion');
    // La planète s'éteint.
    const s = showScreen('blackout', '<canvas class="globe" id="globe" aria-hidden="true"></canvas>', 'Écran noir');
    G.globe = FX.globe($('#globe'));
    await sleep(1600);
    play('powerdown');
    G.globe.off(2800);
    [500, 1300, 2100].forEach((t) => later(() => play('zap'), t));
    await sleep(3100);
    s.insertAdjacentHTML('beforeend', fr('<p class="big-line fade-in">Vous avez éteint Internet.</p>'));
    speakLine('Vous avez éteint Internet.', 'drama');
    later(() => achieve('internet'), 800);
    await sleep(2300);
    s.insertAdjacentHTML('beforeend', fr('<p class="sub-line fade-in">Pas votre Internet. Tout Internet.</p>'));
    speakLine('Pas votre Internet. Tout Internet.', 'drama');
    later(() => talk('Ton ping n’a jamais été aussi bas.'), 900);
    await sleep(2100);
    s.insertAdjacentHTML('beforeend', fr('<p class="sub-line fade-in">Les vidéos de chats, la météo, le Wi-Fi du voisin. Quelque part, un administrateur réseau vient de se réveiller en sursaut.</p>'));
    await sleep(1600);
    s.insertAdjacentHTML('beforeend', fr('<button class="btn fade-in" type="button" id="btn-relight">Rallumer Internet</button>'));
    const b = $('#btn-relight');
    b.focus({ preventScroll: true });
    b.addEventListener('click', relight);
  }

  async function relight() {
    $('#btn-relight').disabled = true;
    // Les lumières de la planète se rallument.
    $$('#screen p').forEach((p) => p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }));
    play('rise');
    if (G.globe) G.globe.on(1700);
    await sleep(UI.rm ? 600 : 1900);
    play('success');
    const gl = $('#globe');
    if (gl) { const [gx, gy] = FX.center(gl); FX.stars(gx, gy, 40); FX.shockwave(gx, gy, { size: 900, dur: 900, color: 'rgba(255,216,74,.8)' }); }
    await sleep(900);
    if (G.globe) { G.globe.stop(); G.globe = null; }
    hideScreen();
    $$('.region-dark').forEach((r) => r.classList.remove('region-dark'));
    document.body.classList.remove('lights-off');
    await bootLines([
      ['Redémarrage d’Internet…', ''],
      ['Vidéos de chats .............. ', 'restaurées'],
      ['Wi-Fi du voisin .............. ', 'restauré'],
      ['Administrateur réseau ........ ', 'rendormi'],
      ['Bouton rouge ................. ', 'toujours là'],
    ], 330);
    $('#boot').hidden = true;
    document.body.classList.remove('grown');
    big().classList.remove('pressed');
    setScale(1);
    crtOn();
    showEnd();
  }

  /* ================= Le défi entre potes (le résultat voyage dans le lien, sans serveur) ================= */
  function readChallenge() {
    const m = /(?:^|[#&])defi=(\d{1,5})\.(\d{1,4})\.(\d{1,3})/.exec(location.hash || '');
    if (!m) return null;
    const t = Number(m[1]);
    return t > 0 && t < 36000 ? { t, c: Number(m[2]), s: Number(m[3]) } : null;
  }
  const CHALLENGE = readChallenge();
  function challengeChip() {
    const chip = $('#challenge-chip');
    chip.hidden = !CHALLENGE;
    if (CHALLENGE) chip.textContent = fr(`Défi : battre ${fmtDur(CHALLENGE.t * 1000)}`);
  }
  function challengeLink() {
    const s = Math.max(1, Math.round((G.tEnd - G.t0) / 1000));
    return `${location.origin}${location.pathname}#defi=${s}.${Math.min(9999, G.clicks)}.${G.ach.size}`;
  }
  async function shareChallenge() {
    const url = challengeLink();
    const text = `J’ai mis ${fmtDur(G.tEnd - G.t0)} à ne pas cliquer sur un bouton (${G.clicks} clics interdits). Tu feras pire.`;
    // Téléphone : menu de partage natif. Ordinateur : on copie le lien.
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (coarse && navigator.share) {
      try {
        await navigator.share({ title: 'Ne clique surtout pas', text, url });
        talk('Défi envoyé. J’ai hâte de voir ton pote échouer.');
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    let copied = false;
    try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(url); copied = true; } } catch (e) { copied = false; }
    const box = $('#share-box');
    box.innerHTML = fr(`<label for="share-url">${copied ? 'Lien copié ! Envoie-le à ton pote :' : 'Copie ce lien et envoie-le à ton pote :'}</label>
      <div class="share-row"><input id="share-url" type="text" readonly value="${esc(url)}"><button class="btn btn-sm" type="button" id="btn-copy">Copier</button></div>`);
    box.hidden = false;
    const input = $('#share-url');
    input.focus({ preventScroll: true });
    input.select();
    $('#btn-copy').addEventListener('click', async () => {
      input.select();
      let ok = false;
      try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(url); ok = true; } } catch (e) { ok = false; }
      if (!ok) { try { ok = document.execCommand('copy'); } catch (e) { ok = false; } }
      $('#btn-copy').textContent = ok ? 'Copié !' : 'Fais Ctrl+C';
    });
    talk(copied ? 'Lien copié. Envoie-le, que je puisse humilier quelqu’un d’autre.' : 'Envoie ce lien. J’ai besoin de nouvelles victimes.');
  }

  function showEnd() {
    const dur = G.tEnd - G.t0;
    const best = STORE.get('best', 0);
    if (!best || dur < best) STORE.set('best', Math.round(dur));
    const mine = Math.max(1, Math.round(dur / 1000));
    let duel = '';
    if (CHALLENGE) {
      const diff = CHALLENGE.t - mine;
      const a = fmtDur(mine * 1000);
      const b = fmtDur(CHALLENGE.t * 1000);
      duel = diff > 0
        ? `<li class="duel win">Défi gagné : ${a} contre ${b} pour ton pote. Préviens-le avec tact.</li>`
        : diff < 0
          ? `<li class="duel lose">Défi perdu : ${a} contre ${b} pour ton pote. Il est meilleur que toi. Moi aussi.</li>`
          : `<li class="duel">Égalité parfaite avec ton pote : ${a}. C’est louche.</li>`;
      later(() => talk(diff > 0 ? 'Tu as battu ton pote. Je suis presque fier. Presque.' : diff < 0 ? 'Battu par ton pote. Et par moi. Grosse journée.' : 'Égalité. Vous êtes aussi nuls l’un que l’autre.'), 3200);
    }
    const end = $('#endcard');
    end.innerHTML = fr(`<h2>Bilan de l’incident</h2>
      <ul>
        ${duel}
        <li>${G.clicks} clic${plural(G.clicks)} interdit${plural(G.clicks)}, dont 1 gratuit.</li>
        <li>2 défaites, 2 recours gagnés, dont 1 en appel.</li>
        <li>1 CAPTCHA réussi en cliquant sur des boutons rouges.</li>
        <li>2 renforts démissionnaires, ${G.cousins} cousins partis en vacances.</li>
        <li>1 autodestruction en panne, 1 fausse fin.</li>
        <li>1 boss vaincu, malgré un biscuit.</li>
        <li>1 Internet éteint, puis rallumé.</li>
        <li>Temps passé à désobéir : ${fmtDur(dur)}.</li>
        <li>Rang obtenu : ${rank(dur)}.</li>
        <li>Succès : ${G.ach.size} sur ${Object.keys(ACH).length + 1}. Manquant : « Ne pas cliquer » (0 % des joueurs).</li>
      </ul>
      <p class="callback">Il ne s’est rien passé de grave. À part Internet.</p>
      <div class="end-actions"><button class="btn btn-primary" type="button" id="btn-defi">${CHALLENGE ? 'Renvoyer le défi' : 'Défier un pote'}</button></div>
      <div class="share-box" id="share-box" hidden></div>`);
    end.hidden = false;
    $('#btn-defi').addEventListener('click', shareChallenge);
    $('#stage').classList.add('ending');
    center();
    plate('Ne clique surtout pas<small>(on recommence ?)</small>');
    setTitle('Ne clique surtout pas (encore)');
    window.scrollTo(0, 0);
    say('Je retourne à mon poste : ne pas être cliqué. Merci de votre compréhension.', 'calm');
    later(() => talk('GG WP. Enfin, surtout GG.'), 1200);
    G.step = 'replay';
    focusBig();
    later(postCredits, 8000);
  }

  /* Scène après le générique : les stagiaires reviennent. */
  async function postCredits() {
    if (G.step !== 'replay') return;
    const walkers = [0, 1].map((i) => {
      const w = UI.el(`<span class="minibtn helmet walker" aria-hidden="true"><span class="mini-base"><span class="mini-dome"></span></span><span class="mini-plate">Renfort</span></span>`);
      w.style.left = UI.rm ? (90 + i * 100) + 'px' : (-120 - i * 110) + 'px';
      $('#fx-layer').append(w);
      if (!UI.rm) w.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${window.innerWidth * 0.55}px)` }], { duration: 2600, easing: 'ease-out', fill: 'forwards' });
      return w;
    });
    play('whistle');
    await sleep(UI.rm ? 300 : 2700);
    if (G.step !== 'replay') return;
    bubble(walkers[1], 'On peut revenir ? Il paraît qu’il y a des biscuits.', 3600);
    await sleep(2400);
    if (G.step !== 'replay') return;
    say('Non. Je les ai mangés.', 'proud');
    await sleep(1600);
    walkers.forEach((w, i) => {
      if (UI.rm) { w.remove(); return; }
      w.animate([{ transform: `translateX(${window.innerWidth * 0.55}px)` }, { transform: `translateX(${window.innerWidth * 1.3}px)` }], { duration: 1500, easing: 'ease-in', fill: 'forwards' });
      later(() => w.remove(), 1500 + i * 10);
    });
  }

  async function replay() {
    play('press');
    big().classList.add('pressed');
    await sleep(UI.rm ? 100 : 350);
    reset(true);
  }

  /* ================= Remise à zéro ================= */
  function reset(isReplay) {
    UI.clearAll();
    window.Sfx.stopLoops();
    if (G && G.globe) G.globe.stop();
    FX.clear();
    FX.freeze(false);
    $$('.region-dark').forEach((r) => r.classList.remove('region-dark'));
    UI.closeAllWins();
    $('#toasts').innerHTML = '';
    $('#fx-layer').innerHTML = '';
    $$('.talk, .bossbar').forEach((x) => x.remove());
    if (window.Voice) window.Voice.stop();
    $('#achievements').innerHTML = '';
    hideScreen();
    $('#boot').hidden = true;
    $('#catcher').hidden = true;
    $('#sweep-bg').hidden = true;
    const app = $('#app');
    app.getAnimations().forEach((a) => a.cancel());
    app.style.visibility = '';
    document.body.className = 't-modern';
    $$('[data-sweep]').forEach((r) => r.classList.remove('t-modern', 't-retro', 'sweep-hit'));
    $$('.fallen').forEach((el) => el.classList.remove('fallen'));
    $('#endcard').hidden = true;
    $('#stage').classList.remove('ending');
    $('#avatar').classList.remove('disguised');
    G = fresh();
    avatarSeekable(false);
    showCount();
    renderArena();
    setTitle('Ne clique surtout pas');
    challengeChip();
    if (CHALLENGE && !isReplay) {
      say(`Un défi t’attend : ton pote a fini en ${fmtDur(CHALLENGE.t * 1000)}, avec ${CHALLENGE.c} clics interdits. Tu vas faire pire. C’est statistique.`, 'proud');
    } else {
      say(isReplay
        ? 'Internet est rallumé. Merci de ne rien toucher. Encore.'
        : 'Bonjour. Je suis un bouton. Merci de ne pas me cliquer. Il ne se passera rien de grave, mais quand même.', 'calm');
    }
    idle('freeze', 9000, 'Vous hésitez. C’est très bien. Continuez d’hésiter.', 'proud');
    idle('freeze', 22000, 'Personne ne clique jamais. C’est pour ça que je suis si détendu.', 'calm');
    // Inactivité en cours de partie : une pique dans le chat.
    UI.every(() => {
      if (!G.clicks || G.busy || screenOpen() || ['replay', 'falling', 'dealRunning'].includes(G.step)) return;
      const since = performance.now() - G.lastClickAt;
      // Au bout de 30 s, le curseur fantôme vient cliquer à votre place (deux fois maximum).
      if (since > 30000 && G.autoClicks < 2 && AUTO_OK.has(G.step) && !UI.topWin()) { ghostClick(); return; }
      if (!G.flags.idleTaunted && since > 18000) { G.flags.idleTaunted = true; taunt('idle'); achieve('afk'); }
    }, 3000);
    if (isReplay) focusBig();
  }

  /* ================= Son, clavier et démarrage ================= */
  function setVoice(on, persist) {
    if (!window.Voice) return;
    window.Voice.setEnabled(on);
    const b = $('#btn-voice');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Voix du bouton : activée' : 'Voix du bouton : coupée');
    b.title = on ? 'Couper la voix (touche V)' : 'Activer la voix (touche V)';
    if (persist) STORE.set('voice', on);
  }
  function setMuted(m, persist) {
    window.Sfx.setMuted(m);
    if (window.Voice) window.Voice.setMuted(m);
    const b = $('#btn-mute');
    b.setAttribute('aria-pressed', String(m));
    b.title = m ? 'Son coupé (touche M)' : 'Couper le son (touche M)';
    if (persist) STORE.set('muted', m);
    if (persist && m && G && G.clicks > 0 && !G.flags.muteTaunt) {
      G.flags.muteTaunt = true;
      talk('Tu coupes le son ? Comme en vocal quand tu perds.');
    }
  }

  setMuted(UI.params.has('muet') || STORE.get('muted', false), false);
  $('#btn-mute').addEventListener('click', () => setMuted(!window.Sfx.isMuted(), true));
  if (window.Voice && window.Voice.supported) {
    $('#btn-voice').hidden = false;
    setVoice(STORE.get('voice', true), false);
    $('#btn-voice').addEventListener('click', () => setVoice(!window.Voice.isEnabled(), true));
  }
  // Position du dernier clic ou toucher (pour les dégâts du boss).
  document.addEventListener('pointerdown', (e) => {
    if (!G) return;
    G.downXY = [e.clientX, e.clientY];
    G.downAt = performance.now();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const w = UI.topWin();
      if (w) { e.preventDefault(); UI.closeWin(w.id.slice(4)); return; }
      if (!screenOpen() && G.clicks > 0 && !G.flags.esc && G.step !== 'replay') {
        G.flags.esc = true;
        say('Échap ne marche pas sur moi. J’ai un abonnement.', 'proud');
        talk('Échap ? Y a pas de pause, c’est du multijoueur.');
        achieve('esc');
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'm' || e.key === 'M') { e.preventDefault(); setMuted(!window.Sfx.isMuted(), true); }
    else if ((e.key === 'v' || e.key === 'V') && window.Voice && window.Voice.supported) { e.preventDefault(); setVoice(!window.Voice.isEnabled(), true); }
  });
  reset(false);
})();
