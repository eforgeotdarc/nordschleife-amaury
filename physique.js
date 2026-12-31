// Dynamique du véhicule : modèle « bicyclette » avec pneus qui glissent.
// Module pur (ni THREE, ni DOM) pour être testé avec `node outils/test-physique.mjs`.
//
// Ce que le modèle produit tout seul, sans effet scripté :
//  - sous-virage : l'avant sature avant l'arrière (tractions, vitesse d'entrée trop haute) ;
//  - survirage : l'arrière sature (propulsion trop accélérée, frein à main, lever de pied) ;
//  - freinage : le poids passe sur l'avant, l'arrière s'allège et devient mobile ;
//  - accélération : le poids passe sur l'arrière, l'avant s'allège et élargit.
//
// Repère : cap h, avant = (sin h, cos h) en (x, z), gauche = (cos h, -sin h).
// Braquage, vitesse latérale vy et lacet positifs vers la GAUCHE.
import { adherenceLaterale, freinageMax, transmission } from './voitures.js';

export const EMPATTEMENT = 2.7, BRAQUAGE_MAX = 0.62, PAS = 1 / 240;
const G = 9.81, C = 1.28, ANGLE_PIC = 0.12, B = Math.tan(Math.PI / 2 / C) / ANGLE_PIC;
const borne = (x, a, b) => Math.max(a, Math.min(b, x));

export function nouvelEtat() {
  return { x: 0, z: 0, cap: 0, vx: 0, vy: 0, lacet: 0, volant: 0, angleRoue: 0, ax: 0, ay: 0,
    deriveAvant: 0, deriveArriere: 0, glisseAvant: 0, glisseArriere: 0,
    roulis: 0, vRoulis: 0, tangage: 0, vTangage: 0 };
}

/** Force latérale d'un pneu (par kg) : monte, culmine vers 7° de dérive, puis redescend. */
function pneu(derive, maxi) { return -maxi * Math.sin(C * Math.atan(B * derive)); }

/**
 * Avance la simulation de `h` secondes (appeler avec PAS).
 * cmd : { gaz 0..1, frein 0..1, direction -1..1 (gauche > 0), freinMain 0|1, marcheArriere bool }
 * sol : { herbe bool, pente (dy/ds), adherence 0..1 (pluie), aide 0..1 facultatif }
 */
export function avancer(e, V, cmd, sol, h = PAS) {
  const L = EMPATTEMENT, b = L * V.poidsAvant, a = L - b;       // CG → essieu avant (a), arrière (b)
  const v = Math.hypot(e.vx, e.vy), sens = e.vx >= 0 ? 1 : -1;
  const aide = sol.aide ?? V.aide;
  const gripTotal = adherenceLaterale(V, v, sol.herbe) * (sol.adherence ?? 1);

  // --- Charges par essieu (par kg), avec transfert dû à l'accélération -------
  const transfert = borne(e.ax * V.hauteurCG / L, -0.36 * G, 0.36 * G);
  const nAv = Math.max(0.08 * G, G * b / L - transfert);
  const nAr = Math.max(0.08 * G, G * a / L + transfert);
  const k = 2 / (1 + V.gripArriere);                              // répartit sans changer le total
  // Sensibilité à la charge : un pneu deux fois moins chargé perd moins de la moitié de
  // son grip. L'appui aérodynamique, lui, ne se transfère pas.
  const n0Av = G * b / L, n0Ar = G * a / L, adh = sol.adherence ?? 1;
  const meca = (sol.herbe ? V.adherenceHerbe : V.adherence) * adh / G, aero = Math.max(0, gripTotal / G - meca);
  const maxAv = (meca * n0Av * (nAv / n0Av) ** 0.8 + aero * n0Av) * k;
  const maxAr = (meca * n0Ar * (nAr / n0Ar) ** 0.8 + aero * n0Ar) * k * V.gripArriere;

  // --- Volant : la butée suit l'angle utile du pneu avant --------------------
  e.volant += (borne(cmd.direction, -1, 1) - e.volant) * Math.min(1, h * V.reponseDirection * (Math.abs(cmd.direction) < 0.05 ? 1.3 : 1));
  const vxs = Math.max(3, Math.abs(e.vx));
  const virageLimite = L * gripTotal / (vxs * vxs);               // angle géométrique à la limite
  const butee = Math.min(BRAQUAGE_MAX, virageLimite + ANGLE_PIC * 1.25);
  // Contre-braquage assisté : seulement quand l'arrière décroche vraiment.
  const exces = Math.sign(e.deriveArriere) * Math.max(0, Math.abs(e.deriveArriere) - ANGLE_PIC * 0.7);
  const cible = e.volant * butee + (e.vx > 4 ? (0.25 + 1.0 * aide) * exces : 0);
  e.angleRoue += (borne(cible, -BRAQUAGE_MAX, BRAQUAGE_MAX) - e.angleRoue) * Math.min(1, h * 22);
  const d = e.angleRoue;

  // --- Forces longitudinales (par kg) ----------------------------------------
  const t = transmission(V, v, cmd.gaz);
  let mAv = 0, mAr = 0;
  if (cmd.marcheArriere) mAr = -3.2 * cmd.gaz * (e.vx > -5.8 ? 1 : 0);
  else if (V.transmission === 'avant') mAv = t.driveAccel;
  else if (V.transmission === 'integrale') { mAv = t.driveAccel * 0.42; mAr = t.driveAccel * 0.58; }
  else mAr = t.driveAccel;
  const freinMoteur = cmd.gaz < 0.05 && !cmd.marcheArriere && v > 1 ? 0.25 + Math.min(0.6, t.rpm * 0.00007) : 0;
  if (V.transmission === 'avant') mAv -= freinMoteur * sens; else mAr -= freinMoteur * sens;
  // Frein : répartition calée sur la charge réelle, un peu trop vers l'avant (stable).
  const f = cmd.frein * freinageMax(V, v) * (sol.herbe ? V.adherenceHerbe / V.adherence : 1) * (sol.adherence ?? 1);
  const partAv = borne(nAv / (nAv + nAr) + 0.03, 0.5, 0.85), arret = Math.min(1, v / 0.6);
  // Répartiteur : relâche l'arrière quand il glisse déjà (sinon tête-à-queue immédiat).
  const usage = Math.min(1, Math.abs(e.deriveArriere) / ANGLE_PIC);
  mAv -= f * partAv * sens * arret; mAr -= f * (1 - partAv) * sens * arret * (1 - (0.35 + 0.6 * aide) * usage);
  if (cmd.freinMain) mAr = -maxAr * 0.96 * sens * arret;
  // Antipatinage : garde de la réserve latérale quand le pneu travaille déjà en virage.
  if (mAr > 0) mAr = Math.min(mAr, maxAr * 1.1 * (1 - Math.min(0.85, 1.1 * aide) * usage));
  if (mAv > 0) mAv = Math.min(mAv, maxAv * 0.9);
  const plafF = Math.max(maxAv, freinageMax(V, v) * 0.8), plafR = Math.max(maxAr, freinageMax(V, v) * 0.2);
  mAv = borne(mAv, -plafF, maxAv); mAr = borne(mAr, -plafR, maxAr * 1.1);
  // Cercle d'adhérence : ce qui sert à freiner ou accélérer ne sert plus à tourner.
  const resteAv = Math.sqrt(Math.max(0.10, 1 - Math.min(1, Math.abs(mAv) / plafF) ** 2 * 0.70));
  const resteAr = Math.sqrt(Math.max(0.06, 1 - Math.min(1, Math.abs(mAr) / plafR) ** 2 * (cmd.freinMain ? 0.90 : mAr > 0 ? 0.70 + 0.28 * (1 - aide) : 0.70)));

  // --- Dérives et forces latérales -------------------------------------------
  const vxa = Math.max(2.5, Math.abs(e.vx));
  e.deriveAvant = Math.atan2(e.vy + a * e.lacet, vxa) - d * sens;
  e.deriveArriere = Math.atan2(e.vy - b * e.lacet, vxa);
  // Au pas, l'angle de dérive n'a pas de sens : sans ce fondu, les pneus avant braqués
  // freinent la voiture au point de l'immobiliser.
  const roule = borne((Math.abs(e.vx) - 1) / 5, 0, 1);
  const yAv = pneu(e.deriveAvant, maxAv * resteAv) * roule, yAr = pneu(e.deriveArriere, maxAr * resteAr) * roule;
  e.glisseAvant = Math.abs(e.deriveAvant) / ANGLE_PIC; e.glisseArriere = Math.abs(e.deriveArriere) / ANGLE_PIC;

  // --- Résistances ------------------------------------------------------------
  let res = t.drag * 1 + Math.min(1, v / 0.5) * sens * t.rolling + G * sol.pente * 0.95;
  if (sol.herbe) res += sens * Math.min(1, v / 0.5) * (1.2 + Math.min(3.0, v * 0.05));
  // Braquer ralentit moins à basse vitesse (la voiture reste vive en épingle).
  const frotte = borne(Math.abs(e.vx) / 35, 0.3, 1);
  const ax = mAv * Math.cos(d) - yAv * Math.sin(d) * frotte + mAr - res;
  const ay = yAv * Math.cos(d) + mAv * Math.sin(d) + yAr;
  const iz = a * b * 1.05;                                        // inertie de lacet / masse

  // --- Intégration ------------------------------------------------------------
  const vx0 = e.vx;
  e.vx += (ax + e.lacet * e.vy) * h;
  e.vy += (ay - e.lacet * vx0) * h;
  e.lacet += ((a * yAv * Math.cos(d) - b * yAr) / iz - e.lacet * (0.6 + 1.6 * aide)) * h;
  // Stabilité assistée : freine le lacet quand l'arrière dépasse son pic de grip.
  const trop = Math.max(0, e.glisseArriere - 0.9);
  if (trop > 0 && !cmd.freinMain && e.vx > 4) e.lacet -= e.lacet * Math.min(1, trop) * (0.5 + 5 * aide) * h;
  // À très basse vitesse, le modèle de pneu n'a plus de sens : on roule sans glisser.
  const lent = 1 - borne((Math.abs(e.vx) - 1.5) / 3, 0, 1);
  if (lent > 0) {
    const r = e.vx / L * Math.tan(d), kk = Math.min(1, h * 14 * lent);
    e.lacet += (r - e.lacet) * kk; e.vy += (r * b - e.vy) * kk;
  }
  // Maniabilité : à basse et moyenne vitesse, la voiture suit franchement le volant.
  // Sans effet en mode Expert, au frein à main ou quand l'arrière est déjà parti.
  if (aide > 0 && !cmd.freinMain && e.vx > 1.5) {
    const poids = borne(1 - (e.vx - 14) / 28, 0.25, 1) * (1 - borne(e.glisseArriere - 1.1, 0, 1));
    const maxi = gripTotal * 1.3 / e.vx;
    const r = borne(e.vx / L * Math.tan(d), -maxi, maxi), kk = Math.min(1, h * 7 * poids);
    e.lacet += (r - e.lacet) * kk; e.vy += (r * b * borne(1 - (e.vx - 4) / 12, 0.25, 1) - e.vy) * kk;
  }
  const inerte = cmd.gaz < 0.05 && v < 0.35;
  if (inerte || (vx0 * e.vx < 0 && cmd.frein > 0.2 && !cmd.marcheArriere)) { e.vx = 0; e.vy = 0; e.lacet = 0; }
  e.vx = Math.min(e.vx, V.vmax);
  e.ax += (ax - e.ax) * Math.min(1, h * 12); e.ay += (ay - e.ay) * Math.min(1, h * 12);
  e.cap += e.lacet * h;
  const s = Math.sin(e.cap), c = Math.cos(e.cap);
  e.x += (s * e.vx + c * e.vy) * h; e.z += (c * e.vx - s * e.vy) * h;

  // --- Caisse sur ses suspensions (visuel) : plonge, s'assoit, penche ----------
  const souple = 0.0022 + 0.0045 * V.hauteurCG, w = 11, z = 0.55;
  e.vTangage += (w * w * (-e.ax * souple * 0.75 - e.tangage) - 2 * z * w * e.vTangage) * h; e.tangage += e.vTangage * h;
  e.vRoulis += (w * w * (e.ay * souple - e.roulis) - 2 * z * w * e.vRoulis) * h; e.roulis += e.vRoulis * h;
  return e;                                                       // tangage > 0 : nez vers le bas ; roulis > 0 : penche à droite
}
