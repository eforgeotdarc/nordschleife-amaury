// Musique originale, composée et jouée par le jeu (aucun fichier audio, aucun droit à gérer).
// Deux ambiances en la mineur : « menu » (posée) et « course » (avec batterie).
import { contexte, muet } from './audio.js';

const note = (n) => 440 * 2 ** ((n - 69) / 12);
// Am, F, C, G : basse et accord de chaque mesure.
const ACCORDS = [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]]];
const MELODIE = [[76, 0, 72, 0, 74, 76, 0, 0], [77, 0, 76, 0, 72, 0, 69, 0], [76, 0, 79, 0, 76, 74, 0, 72], [74, 0, 71, 0, 67, 0, 71, 74]];

export function creerMusique() {
  let mode = 'partout', volume = 0.5, ctx = null, sortie = null, bruit = null, pas = 0, quand = 0;
  try { mode = localStorage.getItem('nord-musique') || mode; } catch { /* rien */ }

  function construire() {
    if (sortie || !(ctx = contexte())) return;
    sortie = ctx.createGain(); sortie.gain.value = 0; sortie.connect(ctx.destination);
    bruit = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function jouer(type, freq, t, duree, force, coupure = 4000, attaque = 0.01) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = coupure;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(force, t + attaque); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
    o.connect(f).connect(g).connect(sortie); o.start(t); o.stop(t + duree + 0.02);
  }
  function souffle(t, duree, force, type, freq) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = bruit; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(force, t); g.gain.exponentialRampToValueAtTime(0.001, t + duree);
    s.connect(f).connect(g).connect(sortie); s.start(t); s.stop(t + duree);
  }
  function grosseCaisse(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.connect(g).connect(sortie); o.start(t); o.stop(t + 0.2);
  }
  function croche(t, course, d) {
    const mesure = Math.floor(pas / 8), i = pas % 8, [basse, accord] = ACCORDS[mesure % 4];
    if (i === 0) for (const n of accord) jouer('sawtooth', note(n), t, d * 8, 0.035, 900, 0.4);
    if (course) {
      jouer('sawtooth', note(basse - (i % 2 ? 0 : 12)), t, d * 0.9, 0.16, 500);
      if (i % 2 === 0) grosseCaisse(t);
      if (i === 2 || i === 6) souffle(t, 0.14, 0.22, 'bandpass', 1800);
      souffle(t + d / 2, 0.04, 0.09, 'highpass', 7000);
    } else if (i === 0 || i === 4) jouer('triangle', note(basse), t, d * 3.5, 0.2, 700);
    // La mélodie entre une reprise sur deux, pour ne pas lasser.
    if (Math.floor(mesure / 4) % 2 && MELODIE[mesure % 4][i]) jouer('square', note(MELODIE[mesure % 4][i]), t, d * 1.6, 0.05, 2500);
    else if (!course) jouer('triangle', note(accord[i % 3] + 12), t, d * 1.4, 0.05, 3000);
    pas = (pas + 1) % 64;
  }
  return {
    get mode() { return mode; },
    set mode(m) { mode = m; try { localStorage.setItem('nord-musique', m); } catch { /* rien */ } },
    /** Chaque image. ecran : 'menu' | 'course' */
    image(ecran) {
      construire();
      if (!sortie) return;
      const joue = mode !== 'non' && !(mode === 'menu' && ecran === 'course') && !muet() && !document.hidden;
      sortie.gain.setTargetAtTime(joue ? volume * (ecran === 'course' ? 0.45 : 0.8) : 0, ctx.currentTime, 0.15);
      if (!joue) { quand = 0; return; }
      const d = 60 / (ecran === 'course' ? 126 : 92) / 2;
      if (quand < ctx.currentTime) quand = ctx.currentTime + 0.05;
      while (quand < ctx.currentTime + 0.25) { croche(quand, ecran === 'course', d); quand += d; }
    },
  };
}
