/* La voix du bouton : synthèse vocale intégrée au navigateur (aucun fichier audio).
   Elle préfère les voix installées sur l'appareil, ne parle qu'après une première interaction,
   se tait en mode muet et peut être coupée seule avec le bouton « Voix » (touche V). */
(function () {
  'use strict';

  const synth = window.speechSynthesis;
  let enabled = true;
  let muted = false;
  let unlocked = false;
  let voice = null;

  function pickVoice() {
    if (!synth) return;
    const fr = synth.getVoices().filter((v) => /^fr/i.test(v.lang));
    const local = fr.filter((v) => v.localService !== false);
    const pool = local.length ? local : fr;
    voice = pool.find((v) => /^fr[-_]FR/i.test(v.lang) && /google|microsoft|paul|henri|thomas/i.test(v.name))
      || pool.find((v) => /^fr[-_]FR/i.test(v.lang)) || pool[0] || null;
  }
  if (synth) {
    pickVoice();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', pickVoice);
  }
  const unlock = () => { unlocked = true; };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);

  // Petits ajustements pour que la voix française prononce correctement le jargon.
  const FIX = [
    [/GG EZ/g, 'gé gé, izi'], [/GG WP/g, 'gé gé, bien joué'], [/\bGG\b/g, 'gé gé'], [/\bAFK\b/g, 'A F K'], [/\bAPM\b/g, 'A P M'],
    [/\bLoL\b/g, 'lol'], [/NE_CLIQUE_PAS\.EXE/g, 'ne clique pas point exe'], [/\bOK\b/g, 'oké'], [/\bPV\b/g, 'points de vie'],
    [/Whiff/g, 'ouif'], [/Rocket League/g, 'Rocket Ligue'], [/K\.O\./g, 'K O'], [/[«»“”"]/g, ''], [/…/g, '.'], [/\s+/g, ' '],
  ];

  function speak(text, o = {}) {
    if (!synth || !enabled || muted || !unlocked) return;
    let t = String(text);
    FIX.forEach(([a, b]) => { t = t.replace(a, b); });
    t = t.trim();
    if (!t || /^[.\s]+$/.test(t)) return;
    if (o.interrupt) synth.cancel();
    else if (synth.pending) return; // pas d'embouteillage de répliques
    const u = new SpeechSynthesisUtterance(t);
    u.lang = voice ? voice.lang : 'fr-FR';
    if (voice) u.voice = voice;
    u.pitch = o.pitch == null ? 0.8 : o.pitch;
    u.rate = o.rate == null ? 1.05 : o.rate;
    u.volume = 1;
    synth.speak(u);
  }

  window.Voice = {
    supported: !!synth,
    speak,
    stop() { if (synth) synth.cancel(); },
    setEnabled(b) { enabled = !!b; if (!enabled && synth) synth.cancel(); },
    isEnabled() { return enabled; },
    setMuted(m) { muted = !!m; if (muted && synth) synth.cancel(); },
  };
})();
