// Son synthétisé (Web Audio) : une voix de moteur par voiture, crissements, herbe, vent, chocs.
// Aucun fichier audio. « Coupé » dans le menu, ou touche M, pour tout faire taire.
import { contexte, muet } from './audio.js';
import { boucle, regimes } from './moteur-son.js';

// h : harmoniques de la fréquence d'allumage · a : leurs volumes · o : formes d'onde
// f : [coupure de base, Hz par tr/min, Hz à pleine charge] · bat : battement irrégulier (gros moteurs)
// claq : claquement diesel · turbo : sifflement et soupape de décharge · adm : souffle d'admission
export const VOIX = {
  puce:     { h: [1, 2, 3.02], a: [.45, .25, .08], o: ['square', 'triangle', 'square'], f: [500, .30, 500], adm: .08, vol: .8 },
  bourdon:  { h: [1, .5, 1.5], a: [.45, .4, .15], o: ['square', 'sawtooth', 'square'], f: [220, .16, 350], claq: .55, turbo: .025, adm: .06, vol: 1.1 },
  renard70: { h: [1, .5, 1.5], a: [.5, .25, .3], o: ['sawtooth', 'triangle', 'sawtooth'], f: [320, .30, 1100], bat: .16, adm: .22, vol: 1 },
  frelon:   { h: [1, 2, .5], a: [.45, .22, .2], o: ['sawtooth', 'square', 'triangle'], f: [350, .26, 700], turbo: .09, adm: .12, vol: .95 },
  comet:    { h: [1, .5, .25], a: [.45, .35, .2], o: ['sawtooth', 'square', 'sawtooth'], f: [280, .22, 900], bat: .22, turbo: .06, adm: .14, vol: 1.05 },
  lynx:     { h: [.5, 1, .25], a: [.45, .4, .25], o: ['sawtooth', 'sawtooth', 'square'], f: [300, .28, 1300], bat: .32, adm: .2, vol: 1.1 },
  orca:     { h: [1, 1.25, .5], a: [.45, .25, .25], o: ['sawtooth', 'sawtooth', 'square'], f: [450, .36, 1400], bat: .06, adm: .16, vol: 1 },
  falcon:   { h: [1, 1.5, 3], a: [.45, .3, .12], o: ['sawtooth', 'square', 'triangle'], f: [500, .42, 1600], adm: .26, vol: 1 },
  volta:    { h: [1, 2.51, 4.02], a: [.5, .22, .1], o: ['sine', 'sine', 'triangle'], f: [5000, 0, 0], adm: 0, vol: .55, electrique: true },
  fleche:   { h: [1, 2, 3], a: [.45, .3, .15], o: ['sawtooth', 'square', 'sawtooth'], f: [900, .5, 2200], turbo: .06, sifflet: .07, adm: .24, vol: 1 },
  aquila:   { h: [1, 2, .5], a: [.4, .28, .25], o: ['sawtooth', 'sawtooth', 'square'], f: [650, .46, 1800], bat: .1, turbo: .05, sifflet: .05, adm: .2, vol: 1 },
};

export function creerSon() {
  let n = null, volume = 0.7, cle = null, gazAvant = 0;
  try { const v = localStorage.getItem('nord-volume'); if (v !== null) volume = Number(v); } catch { /* rien */ }
  let ctx = null, rpmAvant = 0, petard = 0;
  const boucles = new Map();
  // Les quatre boucles du moteur en cours ; les précédentes sont arrêtées.
  function charger(voiture, V) {
    n.lecteurs.forEach((l) => { l.s.stop(); l.s.disconnect(); });
    n.lecteurs = [];
    if (VOIX[voiture]?.electrique) return;
    if (!boucles.has(voiture)) boucles.set(voiture, regimes(V).map((tr) => {
      const d = boucle(voiture, V, tr, ctx.sampleRate), b = ctx.createBuffer(1, d.length, ctx.sampleRate);
      b.copyToChannel(d, 0); return { tr, b };
    }));
    n.lecteurs = boucles.get(voiture).map(({ tr, b }) => {
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0;
      s.connect(g).connect(n.echappement.f); s.start(); return { tr, s, g };
    });
  }

  function construire() {
    if (n || !(ctx = contexte())) return;
    const sortie = ctx.createGain(); sortie.gain.value = 0; sortie.connect(ctx.destination);
    const bruit = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const source = () => { const s = ctx.createBufferSource(); s.buffer = bruit; s.loop = true; s.start(0, Math.random()); return s; };
    const voie = (entree, type, freq, q = 1) => {
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      entree.connect(f).connect(g).connect(sortie);
      return { f, g };
    };
    const osc = (type, freq = 100) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.start(); return o; };
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const melange = gain(1), moteur = [0, 1, 2].map(() => { const o = osc('sawtooth'), g = gain(0); o.connect(g).connect(melange); return { o, g }; });
    // Battement et claquement : modulations d'amplitude du mélange.
    const lfoBat = osc('sine', 20), bat = gain(0); lfoBat.connect(bat).connect(melange.gain);
    const lfoClaq = osc('square', 30), claq = gain(0); lfoClaq.connect(claq).connect(melange.gain);
    const sifflet = osc('sine', 2000), gSifflet = gain(0); sifflet.connect(gSifflet).connect(sortie);
    // Échappement : filtre qui s'ouvre quand on met les gaz, et un peu de coffre.
    const filtre = ctx.createBiquadFilter(); filtre.type = 'lowpass'; filtre.frequency.value = 1500; filtre.Q.value = 0.7;
    const coffre = ctx.createBiquadFilter(); coffre.type = 'peaking'; coffre.frequency.value = 130; coffre.gain.value = 6; coffre.Q.value = 1;
    const gEch = gain(0); filtre.connect(coffre).connect(gEch).connect(sortie);
    n = { lecteurs: [], echappement: { f: filtre, g: gEch }, sortie, moteur, lfoBat, bat, lfoClaq, claq, sifflet, gSifflet, m: voie(melange, 'lowpass', 900, 2),
      admission: voie(source(), 'bandpass', 600, 0.8), decharge: voie(source(), 'bandpass', 3200, 1.2),
      crisAv: voie(source(), 'bandpass', 1500, 9), crisAr: voie(source(), 'bandpass', 950, 9),
      roulement: voie(source(), 'lowpass', 260), vent: voie(source(), 'highpass', 700), choc: voie(source(), 'lowpass', 500) };
  }
  const vers = (param, v, t = 0.04) => param.setTargetAtTime(v, ctx.currentTime, t);

  return {
    get volume() { return volume; },
    set volume(v) { volume = v; try { localStorage.setItem('nord-volume', String(v)); } catch { /* rien */ } },
    choc() { if (n) { n.choc.g.gain.setValueAtTime(0.9, ctx.currentTime); vers(n.choc.g.gain, 0, 0.08); } },
    image(actif, car, V, herbe, voiture) {
      construire();
      if (!n) return;
      vers(n.sortie.gain, actif && !document.hidden && !muet() ? volume * 0.5 : 0);
      if (!actif) return;
      const x = VOIX[voiture] ?? VOIX.lynx;
      if (cle !== voiture) { cle = voiture; n.moteur.forEach((m, i) => { m.o.type = x.o[i]; }); charger(voiture, V); }
      const e = car.dyn, v = Math.abs(car.speed), gaz = car.throttle, rpm = car.rpm, charge = Math.min(1, v / 75);
      // Fréquence d'allumage ; l'électrique monte avec la vitesse, sans rapports.
      const f = x.electrique ? 160 + v * 21 : rpm / 60 * (V.cylindres || 6) / 2;
      n.moteur.forEach((m, i) => {
        vers(m.o.frequency, Math.max(18, f * x.h[i]), 0.02);
        vers(m.g.gain, x.a[i] * (x.electrique ? 0.15 + gaz * 0.45 + charge * 0.2 : 1));
      });
      vers(n.m.f.frequency, x.f[0] + rpm * x.f[1] + gaz * x.f[2]);
      // Les oscillateurs ne servent plus qu'à la voiture électrique.
      vers(n.m.g.gain, x.electrique ? x.vol * 0.16 : 0);
      // Fondu entre les deux boucles qui encadrent le régime.
      const L = n.lecteurs;
      let i0 = 0; while (i0 < L.length - 2 && rpm > L[i0 + 1].tr) i0++;
      const t = L.length ? Math.max(0, Math.min(1, (rpm - L[i0].tr) / (L[i0 + 1].tr - L[i0].tr))) : 0;
      L.forEach((l, i) => {
        vers(l.g.gain, i === i0 ? Math.cos(t * Math.PI / 2) : i === i0 + 1 ? Math.sin(t * Math.PI / 2) : 0, 0.03);
        vers(l.s.playbackRate, Math.max(0.4, Math.min(2.2, rpm / l.tr)), 0.025);
      });
      vers(n.echappement.f.frequency, 500 + rpm * 0.25 + gaz * 3800, 0.06);
      // Coupure brève au passage de rapport.
      const rapport = rpmAvant - rpm > 700 && gaz > 0.5;
      if (rapport) { n.echappement.g.gain.setValueAtTime(0.08, ctx.currentTime); petard = 1; }
      rpmAvant = rpm;
      vers(n.echappement.g.gain, x.vol * (0.35 + gaz * 0.55), 0.05);
      // Pétarades au lâcher des gaz à haut régime.
      if (!x.electrique && (petard || (gaz < 0.1 && rpm > V.regimeMax * 0.55 && Math.random() < 0.06))) {
        n.decharge.f.frequency.setValueAtTime(350 + Math.random() * 500, ctx.currentTime);
        n.decharge.g.gain.setValueAtTime(petard ? 0.5 : 0.35 + Math.random() * 0.4, ctx.currentTime + (petard ? 0.06 : 0));
        n.decharge.g.gain.setTargetAtTime(0, ctx.currentTime + (petard ? 0.08 : 0.01), 0.025);
        petard = 0;
      }
      vers(n.lfoBat.frequency, Math.max(6, rpm / 120)); vers(n.bat.gain, (x.bat ?? 0) * (1.3 - 0.6 * charge));
      vers(n.lfoClaq.frequency, Math.max(10, f / 2)); vers(n.claq.gain, (x.claq ?? 0) * (1 - 0.5 * charge));
      // Turbo : sifflement qui monte, et « pschitt » quand on lève le pied.
      const souffle = Math.max(0, rpm - 2500) / 5000;
      vers(n.sifflet.frequency, 1800 + souffle * 3200 + (x.sifflet ? v * 25 : 0), 0.15);
      vers(n.gSifflet.gain, gaz * souffle * (x.turbo ?? 0) * 0.25 + charge * (x.sifflet ?? 0) * 0.2, 0.12);
      if (x.turbo && gazAvant > 0.6 && gaz < 0.45 && rpm > 3500) { n.decharge.f.frequency.setValueAtTime(3200, ctx.currentTime); n.decharge.g.gain.setValueAtTime(x.turbo * 3, ctx.currentTime); n.decharge.g.gain.setTargetAtTime(0, ctx.currentTime + 0.05, 0.09); }
      gazAvant = gaz;
      vers(n.admission.f.frequency, 300 + rpm * 0.12); vers(n.admission.g.gain, gaz * x.adm * 0.7);
      const cris = (g) => (v > 4 && !herbe ? Math.min(0.5, Math.max(0, g - 0.85) * 0.55) : 0);
      vers(n.crisAv.g.gain, cris(e.glisseAvant)); vers(n.crisAr.g.gain, cris(e.glisseArriere) * 1.2);
      vers(n.roulement.f.frequency, herbe ? 900 : 260); vers(n.roulement.g.gain, Math.min(1, v / 40) * (herbe ? 0.9 : 0.25));
      vers(n.vent.g.gain, Math.min(1, (v / 85) ** 2) * 0.25);
    },
  };
}
