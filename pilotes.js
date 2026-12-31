// Voitures menées par l'ordinateur : adversaires (physique complète) et trafic (suit la piste).
import { nouvelEtat, avancer } from './physique.js';
import { VOITURES } from './voitures.js';
import { creerDistante } from './distante.js';

const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** Vitesses cibles le long de la trajectoire, pour une voiture et une « marge » (0,6 prudent, 0,8 rapide). */
export function profil(piste, V, marge) {
  const sm = piste.samples, n = sm.length, ds = piste.metadata.lengthMeters / n, P = (i) => sm[((i % n) + n) % n].r;
  const virage = sm.map((_, i) => {
    const a = P(i - 3), b = P(i), c = P(i + 3);
    return angle(Math.atan2(c[0] - b[0], c[2] - b[2]) - Math.atan2(b[0] - a[0], b[2] - a[2])) / (3 * ds);
  });
  const vit = sm.map((_, i) => {
    const R = 1 / Math.max(1e-5, ...[-1, 0, 1].map((k) => Math.abs(virage[(i + k + n) % n]))), k = V.appui * marge * R;
    return Math.min(V.vmax, Math.sqrt(26 * marge * R), k >= 0.95 ? 95 : Math.sqrt(V.adherence * marge * R / (1 - k)));
  });
  for (let p = 0; p < 2; p++) for (let i = n - 1; i >= 0; i--) vit[i] = Math.min(vit[i], Math.sqrt(vit[(i + 1) % n] ** 2 + V.freinage * 0.9 * ds));
  return { vit, virage, ds, n, temps: vit.reduce((t, v) => t + ds / Math.max(8, v), 0) };
}

/** Un adversaire : mêmes pneus et même moteur que le joueur, piloté par l'ordinateur. */
export function creerAdversaire(api, cle, marge, place, nom, fiche) {
  const piste = api.piste(), V = fiche || VOITURES[cle], pr = profil(piste, V, marge), sm = piste.samples, L = piste.metadata.lengthMeters;
  const P = (i) => sm[((i % pr.n) + pr.n) % pr.n].r;
  const voiture = creerDistante(api, cle), e = nouvelEtat();
  const g = api.sampleAtS(place.s);
  e.x = g.p.x + g.right.x * place.lateral; e.z = g.p.z + g.right.z * place.lateral;
  e.cap = Math.atan2(g.tangent.x, g.tangent.z);
  let hint = Math.round(place.s / pr.ds) % pr.n, info = api.hauteur(e.x, e.z, hint).info, roues = 0, sPrec = info.s, decal = place.lateral, bloque = 0;
  const a = { nom, cle, e, voiture, distance: info.s - L, fini: null, get s() { return info.s; }, get y() { return voiture.mesh.position.y; } };
  const poser = (frein = 0) => {
    const h = api.hauteur(e.x, e.z, hint);
    voiture.poser([e.x, h.y, e.z, e.cap, Math.atan(h.info.slope), 0, e.angleRoue, roues, frein]);
  };
  poser();
  /** obstacles : [{ distance, lateral }] des autres voitures. */
  a.pas = (dt, obstacles) => {
    info = api.hauteur(e.x, e.z, hint).info; hint = info.idx;
    let d = info.s - sPrec; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
    a.distance += d; sPrec = info.s;
    const i = Math.round(info.s / pr.ds), sp = Math.hypot(e.vx, e.vy);
    // Dépassement : on se décale de 3 m du côté libre si quelqu'un est devant.
    let voulu = 0;
    for (const o of obstacles) {
      const ecart = o.distance - a.distance;
      if (ecart > 0 && ecart < 8 + sp * 0.7 && Math.abs(o.lateral - info.lateral) < 3) voulu = o.lateral > 0 ? o.lateral - 3.4 : o.lateral + 3.4;
    }
    decal += borne(voulu - decal, -3 * dt, 3 * dt);
    const q = P(i), q0 = P(i - 2), q1 = P(i + 2), cl = Math.atan2(q1[0] - q0[0], q1[2] - q0[2]);
    const lat = (e.x - q[0]) * Math.cos(cl) - (e.z - q[2]) * Math.sin(cl) + decal;   // + : à gauche de la cible
    const er = angle(e.cap + Math.atan2(e.vy, Math.max(3, e.vx)) - cl);
    const gmax = Math.min(26, V.adherence + V.appui * sp * sp), w = Math.max(3, sp), j = Math.round(sp * 0.22 / pr.ds);
    const k = (pr.virage[(i + j) % pr.n] + pr.virage[(i + j + 1) % pr.n]) / 2 - (1.7 * lat + 2.34 * er * sp) / Math.max(sp * sp, 60);
    const dem = borne(k * sp * sp / gmax, -1, 1);
    const u = borne((2.7 * borne(k, -gmax / w / w, gmax / w / w) + 0.075 * Math.sign(dem) * Math.abs(dem) ** 1.5) / Math.min(0.52, 2.7 * gmax / w / w + 0.15), -1, 1);
    const cible = pr.vit[(i + Math.round(sp * 0.2 / pr.ds)) % pr.n] * (a.fini === null ? 1 : 0.5);
    const cmd = { gaz: sp < cible && Math.abs(dem) < 0.75 ? 1 : 0, frein: sp > cible * 1.03 ? Math.min(1, (sp - cible) / 5) : 0, direction: u, freinMain: 0, marcheArriere: false };
    // Coincé contre un rail plus de 3 s : on le remet au milieu de la piste.
    bloque = sp < 2 ? bloque + dt : 0;
    if (bloque > 3) { const m = api.sampleAtS(info.s + 4); Object.assign(e, nouvelEtat(), { x: m.p.x, z: m.p.z, cap: Math.atan2(m.tangent.x, m.tangent.z) }); bloque = 0; hint = Math.round((info.s + 4) / pr.ds) % pr.n; return; }
    const sol = { herbe: info.lateral < info.edgeL - 1 || info.lateral > info.edgeR + 1, pente: info.slope, adherence: 1, aide: 1 };
    for (let t = 0; t < dt - 1e-9; t += 1 / 240) avancer(e, V, cmd, sol, 1 / 240);
    // Rails : on ramène la voiture et on casse la vitesse.
    const trop = info.lateral > info.wallR - 1.2 ? info.lateral - (info.wallR - 1.2) : info.lateral < info.wallL + 1.2 ? info.lateral - (info.wallL + 1.2) : 0;
    if (trop) { e.x -= info.right.x * trop; e.z -= info.right.z * trop; e.vx *= 0.99; e.vy *= 0.5; }
    roues += e.vx * dt / 0.34;
    poser(cmd.frein);
  };
  a.lateral = () => info.lateral;
  a.retirer = () => voiture.retirer();
  return a;
}

/** Générateur pseudo-aléatoire : même graine, même trafic et même météo. */
export function alea(graine) {
  let a = graine >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const graineDuJour = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };

/** Trafic des Touristenfahrten : des voitures lentes qui tiennent leur droite. */
export function creerTrafic(api, nombre = 30) {
  const piste = api.piste(), L = piste.metadata.lengthMeters, pr = profil(piste, VOITURES.frelon, 0.6), r = alea(graineDuJour());
  const types = [['bourdon', 0.55], ['puce', 0.68], ['frelon', 0.82], ['renard70', 0.75], ['comet', 0.9]];
  return Array.from({ length: nombre }, (_, i) => {
    const [cle, allure] = types[Math.floor(r() * types.length)];
    const t = { s: (350 + i * (L - 700) / nombre + r() * 200) % L, cle, allure: allure * (0.93 + r() * 0.14), lat: 2, serre: r() > 0.25, v: 12, voiture: null, roues: 0, touche: 0, vuDerriere: false };
    t.pas = (dt, joueur) => {
      let ecart = joueur.s - t.s; if (ecart > L / 2) ecart -= L; if (ecart < -L / 2) ecart += L;
      const k = Math.floor(t.s / pr.ds) % pr.n;
      let cible = pr.vit[k] * t.allure;
      if (ecart > 0 && ecart < 25 && Math.abs(joueur.lateral - t.lat) < 2.2) cible = Math.min(cible, Math.max(0, joueur.v - 2));
      t.v += borne(cible - t.v, -9 * dt, 3 * dt);
      t.s = (t.s + t.v * dt) % L; t.roues += t.v * dt / 0.34;
      // Se rabat quand le joueur arrive derrière (sauf les conducteurs du dimanche).
      const voulu = t.serre && ecart < 0 && ecart > -60 ? 3.2 : 1.6;
      t.lat += borne(voulu - t.lat, -1.5 * dt, 1.5 * dt);
      const proche = Math.abs(ecart) < 450;
      if (proche && !t.voiture) t.voiture = creerDistante(api, t.cle);
      if (t.voiture) t.voiture.mesh.visible = proche;
      if (proche) {
        const g = api.sampleAtS(t.s), x = g.p.x + g.right.x * t.lat, z = g.p.z + g.right.z * t.lat;
        const h = api.hauteur(x, z, Math.round(t.s / L * piste.samples.length) % piste.samples.length);
        t.voiture.poser([x, h.y, z, Math.atan2(g.tangent.x, g.tangent.z), Math.atan(h.info.slope), 0, 0, t.roues, 0]);
      }
      return ecart;
    };
    t.retirer = () => t.voiture?.retirer();
    return t;
  });
}
