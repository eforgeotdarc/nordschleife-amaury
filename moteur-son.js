// Synthèse des moteurs : chaque explosion, cylindre par cylindre, excite la ligne
// d'échappement. On calcule des boucles à quatre régimes ; son.js les enchaîne.
// Module sans navigateur, pour pouvoir être vérifié avec node.

// res : résonances de l'échappement [Hz, amortissement en ms, force]
// inegal : volume de chaque cylindre (un V8 « gronde » quand ils sont inégaux)
// decale : avance ou retard d'allumage, en fraction d'intervalle · souffle : bruit de combustion
export const MOTEURS = {
  puce:     { res: [[130, 9, 1], [340, 4, .55], [900, 2, .25]], inegal: [1, .82, .95, .78], decale: [0, .03, 0, -.03], souffle: .25, drive: 1.6 },
  bourdon:  { res: [[75, 14, 1], [190, 7, .7], [1700, 1.2, .5]], inegal: [1, .9, 1, .88], decale: [0, .04, 0, -.02], souffle: .9, drive: 2.2 },
  renard70: { res: [[105, 12, 1], [290, 6, .8], [820, 2.5, .4]], inegal: [1, .8, .92, .85, 1, .76], decale: [0, .07, -.02, .05, 0, -.06], souffle: .35, drive: 2.6 },
  frelon:   { res: [[150, 8, 1], [430, 4, .6], [1200, 1.8, .3]], inegal: [1, .86, .97, .84], decale: [0, .02, 0, -.02], souffle: .3, drive: 2 },
  comet:    { res: [[68, 18, 1], [160, 9, .8], [520, 3, .35]], inegal: [1, .62, .9, .7, .97, .58, .86, .74], decale: [0, .16, -.05, .1, 0, -.14, .04, -.08], souffle: .3, drive: 2.4 },
  lynx:     { res: [[72, 17, 1], [200, 9, .9], [640, 3, .5]], inegal: [1, .55, .92, .66, 1, .5, .84, .72], decale: [0, .2, -.06, .12, 0, -.18, .05, -.1], souffle: .4, drive: 3 },
  orca:     { res: [[120, 10, .8], [420, 6, 1], [1150, 2.5, .6]], inegal: [1, .9, .96, .86, 1, .92, .94, .88, .98, .9], decale: [0, .05, 0, -.05, 0, .05, 0, -.05, 0, 0], souffle: .25, drive: 2.3 },
  falcon:   { res: [[160, 8, .8], [520, 5, 1], [1500, 2.5, .65]], inegal: [1, .93, .97, .9, .99, .92], decale: [0, .02, -.01, .02, 0, -.02], souffle: .35, drive: 2.4 },
  aquila:   { res: [[140, 9, .9], [480, 5, 1], [1400, 2, .5]], inegal: [1, .8, .95, .84, .98, .78, .92, .86], decale: [0, .06, -.02, .04, 0, -.06, .02, -.04], souffle: .3, drive: 2.8 },
  fleche:   { res: [[240, 5, .7], [760, 3.5, 1], [2300, 1.8, .7]], inegal: [1, .92, .97, .9, .99, .91], decale: [0, .03, 0, -.03, 0, 0], souffle: .3, drive: 3 },
};

export const regimes = (V) => [0, 0.22, 0.52, 1].map((f) => Math.round(V.ralenti + (V.regimeMax - V.ralenti) * f));

/** Une boucle qui se répète sans raccord : un nombre entier de cycles à 4 temps. */
export function boucle(cle, V, tr, taux = 44100) {
  const M = MOTEURS[cle] || MOTEURS.lynx, cyl = V.cylindres || 6, cycle = 120 / tr;
  const nb = Math.max(4, Math.ceil(0.8 / cycle)), n = Math.round(nb * cycle * taux), d = new Float32Array(n);
  let g = 12345;
  const hasard = () => ((g = (Math.imul(g, 1103515245) + 12345) >>> 0) / 4294967296) * 2 - 1;
  const duree = Math.round(taux * 0.04), pulse = Math.round(taux * Math.min(0.012, cycle / cyl * 0.6));
  for (let c = 0; c < nb; c++) for (let k = 0; k < cyl; k++) {
    const t = (c + (k + (M.decale[k % M.decale.length] || 0)) / cyl) * cycle + hasard() * 0.00025;
    const i0 = Math.round(t * taux), a = (M.inegal[k % M.inegal.length] || 1) * (1 + 0.12 * hasard());
    for (let i = 0; i < duree; i++) {
      const s = i / taux;
      let v = 0;
      for (const [f, tau, force] of M.res) v += force * Math.exp(-s * 1000 / tau) * Math.sin(2 * Math.PI * f * s);
      v += M.souffle * hasard() * Math.exp(-s * 450);
      if (i < pulse) v += 0.8 * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / pulse));
      d[(((i0 + i) % n) + n) % n] += a * v;
    }
  }
  // Recentrage, saturation douce (le « grain » de l'échappement), volume égal.
  let moy = 0; for (const v of d) moy += v; moy /= n;
  let eff = 0; for (let i = 0; i < n; i++) { d[i] -= moy; eff += d[i] * d[i]; }
  eff = Math.sqrt(eff / n) || 1;
  for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] / eff * 0.45 * M.drive) * 0.75;
  return d;
}
