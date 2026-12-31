// Carrosseries dessinées par le code pour les voitures sans modèle 3D.
// Mêmes conventions que les GLB : mètres, Y vers le haut, +Z vers l'avant, origine au sol,
// nœuds `body` et `wheel_FL/FR/RL/RR`, matériaux `paint`, `accent`, `glass`, `head`, `tail`…
// Une forme = un profil de côté (z, hauteur) extrudé sur la largeur. Pour en ajouter une,
// copier une entrée de FORMES et changer les points.
import * as THREE from 'three';
import { construireF1 } from './f1.js';

const FORMES = {
  // Mini citadine : courte, haute, ronde.
  puce: {
    largeur: 1.62, garde: 0.24, roue: 0.29, av: 1.20, ar: -1.20, rond: 0.09,
    caisse: [[-1.66, 0.82], [-1.62, 0.96], [0.70, 0.90], [1.45, 0.76], [1.68, 0.58], [1.70, 0.36]],
    vitres: [[-1.56, 0.94], [-1.42, 1.48], [0.20, 1.50], [0.86, 0.90]],
    toit: [[-1.45, 1.46], [-1.30, 1.55], [0.10, 1.57], [0.30, 1.47]], montants: [-0.45],
    phares: 'ronds', capot: [0.75, 1.30],
  },
  // Fourgon : grande caisse arrière pleine, cabine avancée.
  bourdon: {
    largeur: 2.02, garde: 0.36, roue: 0.37, av: 1.55, ar: -1.40, rond: 0.07,
    caisse: [[-2.45, 2.28], [-2.38, 2.40], [0.55, 2.40], [0.75, 2.26], [1.00, 1.18], [2.10, 1.08], [2.38, 0.86], [2.42, 0.46]],
    vitres: [[0.80, 1.34], [0.66, 2.06], [1.01, 2.04], [1.74, 1.26]], vitresLarges: true,
    toit: [[0.60, 2.04], [0.66, 2.20], [1.00, 2.14], [1.10, 2.00]], montants: [],
    phares: 'barres', capot: [1.95, 1.05], bandes: 1.05,
  },
  // Coupé ancien : long capot plat, habitacle reculé, arrière fuyant.
  renard70: {
    largeur: 1.74, garde: 0.22, roue: 0.32, av: 1.36, ar: -1.22, rond: 0.06,
    caisse: [[-2.05, 0.72], [-1.98, 0.90], [-1.30, 0.94], [0.40, 0.86], [2.00, 0.72], [2.16, 0.52], [2.14, 0.34]],
    vitres: [[-1.40, 0.92], [-0.78, 1.28], [0.02, 1.30], [0.52, 0.86]],
    toit: [[-0.98, 1.24], [-0.74, 1.34], [-0.02, 1.35], [0.14, 1.27]], montants: [-0.55],
    phares: 'ronds', capot: [0.65, 1.9], bandes: 'capot', parechocs: 'chrome',
  },
  // Compacte sportive : hayon, nez court, becquet de toit.
  frelon: {
    largeur: 1.82, garde: 0.22, roue: 0.33, av: 1.34, ar: -1.30, rond: 0.08,
    caisse: [[-2.05, 0.92], [-1.98, 1.04], [0.75, 0.98], [1.80, 0.78], [2.10, 0.56], [2.10, 0.32]],
    vitres: [[-1.90, 1.02], [-1.55, 1.42], [0.05, 1.44], [0.90, 0.97]],
    toit: [[-1.62, 1.40], [-1.45, 1.49], [-0.05, 1.50], [0.20, 1.40]], montants: [-0.55],
    phares: 'barres', capot: [0.9, 1.6], becquet: 1.44, jupes: true,
  },
  // Électrique : un seul galbe, vitrage continu, barre lumineuse.
  volta: {
    largeur: 1.94, garde: 0.21, roue: 0.36, av: 1.45, ar: -1.45, rond: 0.11,
    caisse: [[-2.34, 0.78], [-2.24, 1.02], [-1.40, 1.06], [1.05, 0.90], [1.95, 0.70], [2.36, 0.48], [2.36, 0.33]],
    vitres: [[-1.95, 1.04], [-1.05, 1.38], [0.15, 1.40], [1.18, 0.88]],
    toit: [[-1.20, 1.34], [-0.90, 1.43], [0.05, 1.44], [0.35, 1.34]], montants: [-0.45],
    phares: 'bande', capot: [1.2, 1.7], jupes: true,
  },
  // Prototype d'endurance : très bas, bulle centrale, dérive et grand aileron.
  aquila: {
    largeur: 1.98, garde: 0.08, roue: 0.33, av: 1.38, ar: -1.32, rond: 0.05,
    caisse: [[-2.38, 0.48], [-2.30, 0.78], [-1.10, 0.86], [-0.30, 0.66], [0.75, 0.60], [1.40, 0.76], [1.95, 0.58], [2.40, 0.26], [2.40, 0.12]],
    vitres: [[-0.62, 0.64], [-0.28, 1.04], [0.28, 1.04], [0.98, 0.60]], cabine: 0.96,
    toit: [[-0.40, 0.99], [-0.24, 1.09], [0.22, 1.09], [0.40, 0.98]], montants: [],
    phares: 'barres', capot: [0.8, 1.6], aileron: { z: -2.22, y: 1.14 }, derive: true, lame: true,
  },
};

export const aUneForme = (nom) => nom === 'f1' || !!FORMES[nom];

function materiaux() {
  const m = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.5, metalness: 0.2, ...o });
  return {
    paint: m('paint', 0x888888), accent: m('accent', 0x222222),
    glass: m('glass', 0x18222c), black: m('black', 0x0c0e10, { roughness: 0.8 }),
    carbon: m('carbon', 0x17191c), rubber: m('rubber', 0x101112, { roughness: 0.9 }),
    rim: m('rim', 0xc9ced4, { metalness: 0.85, roughness: 0.3 }), steel: m('steel', 0xaeb4ba, { metalness: 0.9, roughness: 0.25 }),
    head: m('head', 0xfff6e2), tail: m('tail', 0x7a0606),
  };
}

function ajouter(parent, geometrie, mat, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geometrie, mat);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
  parent.add(o);
  return o;
}
const boite = (p, mat, l, h, long, x, y, z) => ajouter(p, new THREE.BoxGeometry(l, h, long), mat, x, y, z);

// Extrude un contour (z, y) sur la largeur, avec des arêtes adoucies.
function extrude(forme, largeur, rond) {
  const g = new THREE.ExtrudeGeometry(forme, {
    depth: largeur - 2 * rond, bevelEnabled: true, bevelThickness: rond, bevelSize: rond,
    bevelOffset: -rond, bevelSegments: 3, curveSegments: 14,
  });
  g.rotateY(-Math.PI / 2);
  g.translate(largeur / 2 - rond, 0, 0);
  g.computeVertexNormals();
  return g;
}
function polygone(points) {
  const s = new THREE.Shape();
  points.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  return s;
}

function caisseAvecPassages(f) {
  const s = polygone(f.caisse);
  const rayon = f.roue + 0.09, angle = Math.asin(Math.max(-0.9, Math.min(0.9, (f.garde - f.roue) / rayon)));
  const dx = rayon * Math.cos(angle);
  // Bas de caisse parcouru d'avant en arrière, avec les deux passages de roue.
  const [zAr, yAr] = f.caisse[0];
  s.lineTo(f.caisse.at(-1)[0] - 0.05, f.garde);
  for (const zr of [f.av, f.ar]) {
    s.lineTo(zr + dx, f.garde);
    s.absarc(zr, f.roue, rayon, angle, Math.PI - angle, false);
  }
  s.lineTo(zAr + 0.05, f.garde);
  s.lineTo(zAr, yAr);
  return s;
}

function roue(f, mats, cote) {
  const g = new THREE.Group(), r = f.roue, l = 0.25;
  const cyl = (rayon, larg, mat, x = 0, seg = 28) => {
    const o = ajouter(g, new THREE.CylinderGeometry(rayon, rayon, larg, seg), mat, x, 0, 0);
    o.rotation.z = Math.PI / 2;
    return o;
  };
  cyl(r, l, mats.rubber);
  cyl(r * 0.66, 0.02, mats.black, cote * (l / 2 + 0.002));
  const tore = ajouter(g, new THREE.TorusGeometry(r * 0.64, 0.022, 8, 28), mats.rim, cote * (l / 2 + 0.015));
  tore.rotation.y = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const branche = boite(g, mats.rim, 0.025, r * 1.24, 0.055, cote * (l / 2 + 0.014), 0, 0);
    branche.rotation.x = i * Math.PI / 5;
  }
  cyl(r * 0.16, 0.04, mats.accent, cote * (l / 2 + 0.03), 12);
  return g;
}

// ----- Carrosserie galbée : des sections arrondies, mises bout à bout -----
// Largeur vue de dessus : [arrière, hanche, taille, aile avant, nez], en fraction de la largeur.
const GALBE = {
  puce: [0.88, 1.0, 0.96, 0.98, 0.76], renard70: [0.82, 1.0, 0.90, 0.95, 0.72], frelon: [0.87, 1.0, 0.93, 0.98, 0.72],
  volta: [0.82, 1.0, 0.89, 0.97, 0.64], aquila: [0.88, 1.0, 0.80, 0.96, 0.62],
};
const borne01 = (x) => Math.max(0, Math.min(1, x));
const lisse = (a, b, t) => a + (b - a) * (1 - Math.cos(Math.PI * borne01(t))) / 2;
/** Interpolation adoucie dans une liste de points [z, valeur] triés. */
function courbe(points, z) {
  const n = points.length;
  if (z <= points[0][0]) return points[0][1];
  if (z >= points[n - 1][0]) return points[n - 1][1];
  let i = 0; while (z > points[i + 1][0]) i++;
  const p0 = points[Math.max(0, i - 1)][1], p1 = points[i][1], p2 = points[i + 1][1], p3 = points[Math.min(n - 1, i + 2)][1];
  const t = (z - points[i][0]) / (points[i + 1][0] - points[i][0]), t2 = t * t, t3 = t2 * t;
  const v = 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
  return Math.max(Math.min(p1, p2) - 0.03, Math.min(Math.max(p1, p2) + 0.03, v));
}
/** Surface tendue entre des sections de même nombre de points ; matiere(i, k) choisit le matériau. */
function tendre(sections, matiere, nbMat) {
  const sommets = [], groupes = Array.from({ length: nbMat }, () => []);
  const m = sections[0].length;
  for (const sec of sections) for (const p of sec) sommets.push(...p);
  for (let i = 0; i < sections.length - 1; i++) for (let k = 0; k < m - 1; k++) {
    const a = i * m + k, b = a + 1, c = a + m, d = c + 1;
    groupes[matiere(i, k)].push(a, c, b, b, c, d);
  }
  // Bouchons aux deux bouts.
  for (const [i, sens] of [[0, 1], [sections.length - 1, -1]]) {
    const sec = sections[i], cy = sec.reduce((t, p) => t + p[1], 0) / m, centre = sommets.length / 3;
    sommets.push(0, cy, sec[0][2]);
    for (let k = 0; k < m - 1; k++) {
      const a = i * m + k, b = a + 1;
      if (sens > 0) groupes[0].push(centre, a, b); else groupes[0].push(centre, b, a);
    }
  }
  const g = new THREE.BufferGeometry(), index = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute(sommets, 3));
  groupes.forEach((liste, n) => { g.addGroup(index.length, liste.length, n); index.push(...liste); });
  g.setIndex(index); g.computeVertexNormals();
  return g;
}
// Demi-section miroir : de la ligne médiane gauche à la droite en passant par le bas et le haut.
const miroir = (demi, z) => [...demi.map(([x, y]) => [x, y, z]), ...demi.slice(0, -1).reverse().map(([x, y]) => [-x, y, z])];

function corpsGalbe(nom, f) {
  const haut = f.caisse, zA = haut[0][0], zB = haut.at(-1)[0], demi = f.largeur / 2, g = GALBE[nom];
  const plan = [[zA, g[0]], [f.ar, g[1]], [(f.ar + f.av) / 2, g[2]], [f.av, g[3]], [zB, g[4]]];
  const R = f.roue + 0.075, sections = [], pas = 0.055, n = Math.ceil((zB - zA) / pas);
  for (let i = 0; i <= n; i++) {
    const z = zA + (zB - zA) * i / n;
    const bout = Math.min(z - zA, zB - z);
    const arrondi = 0.9 + 0.1 * Math.sqrt(borne01(bout / 0.22));                // angles adoucis aux extrémités
    const w = demi * courbe(plan, z) * arrondi;
    const aile = Math.max(0, ...[f.av, f.ar].map((zr) => Math.cos(borne01(Math.abs(z - zr) / (R * 1.7)) * Math.PI / 2)));
    const yHaut = courbe(haut, z) - (1 - Math.sqrt(borne01(bout / 0.16))) * 0.07;
    let yBas = f.garde + (z > zB - 0.45 ? lisse(0, 0.06, (z - zB + 0.45) / 0.45) : 0) + (z < zA + 0.4 ? lisse(0, 0.1, (zA + 0.4 - z) / 0.4) : 0);
    let arche = yBas;
    for (const zr of [f.av, f.ar]) if (Math.abs(z - zr) < R) arche = Math.max(arche, f.roue + Math.sqrt(R * R - (z - zr) ** 2));
    const h = Math.max(0.12, yHaut - yBas);
    const epaule = Math.max(arche + 0.07, yHaut - 0.13 + aile * 0.035);
    const flanc = Math.max(arche + 0.03, yBas + h * 0.45);
    sections.push(miroir([
      [0, yBas], [w * 0.55, yBas], [w * 0.9, arche], [w * (0.975 + 0.025 * aile), arche + 0.012],
      [w * (0.985 + 0.035 * aile), flanc], [w * (0.955 + 0.03 * aile), epaule], [w * 0.86, Math.max(epaule + 0.03, yHaut - 0.035 + aile * 0.04)],
      [w * 0.66, yHaut + aile * 0.022], [w * 0.36, yHaut + 0.008], [0, yHaut + 0.018],
    ], z));
  }
  return tendre(sections, () => 0, 1);
}

/** Habitacle : vitrage rentrant vers le haut, toit peint. */
function habitacleGalbe(f, largeur) {
  const v = f.vitres, zA = v[0][0], zB = v.at(-1)[0];
  const zT0 = f.toit[0][0] + 0.06, zT1 = f.toit.at(-1)[0] - 0.08;
  const sections = [], zs = [], n = 40;
  for (let i = 0; i <= n; i++) {
    const z = zA + (zB - zA) * i / n;
    const yToit = courbe(v, z), ySol = courbe(f.caisse, z) - 0.05, h = Math.max(0.02, yToit - ySol);
    const wb = largeur / 2 * (0.9 + 0.1 * Math.sin(Math.PI * borne01((z - zA) / (zB - zA))));
    const rentre = borne01(h / 0.6), wh = wb * (1 - 0.27 * rentre);
    zs.push(z);
    sections.push(miroir([
      [wb, ySol], [wb * 0.965, ySol + h * 0.3], [wh * 1.04, ySol + h * 0.8], [wh * 0.93, ySol + h * 0.95],
      [wh * 0.55, ySol + h * 1.01], [0, ySol + h * 1.03],
    ], z));
  }
  const m = 11;   // points par section
  return tendre(sections, (i, k) => {
    const z = (zs[i] + zs[i + 1]) / 2, cote = Math.min(k, m - 2 - k);   // 0 = bas du flanc, 4 = milieu du toit
    if (cote >= 3 && z > zT0 && z < zT1) return 1;                     // toit
    if (cote <= 2 && f.montants.some((p) => Math.abs(z - p) < 0.05)) return 1;
    if (cote === 2 && z > zT0 - 0.1 && z < zT1 + 0.1) return 1;        // cadre de toit
    return 0;
  }, 2);
}

/** Point de la face avant, pour y poser phares et calandre. */
function faceAvant(maillage, x, y, defaut) {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, y, defaut + 1), new THREE.Vector3(0, 0, -1));
  maillage.updateMatrixWorld(true);
  return ray.intersectObject(maillage)[0]?.point.z ?? defaut;
}
const galet = (p, mat, rx, ry, rz, x, y, z) => { const o = ajouter(p, new THREE.SphereGeometry(1, 20, 14), mat, x, y, z); o.scale.set(rx, ry, rz); return o; };

export function construire(nom) {
  if (nom === 'f1') return construireF1();
  const f = FORMES[nom], mats = materiaux();
  const racine = new THREE.Group(), body = new THREE.Group();
  body.name = 'body'; racine.add(body);
  const w = f.largeur, demi = w / 2;

  const [zMin, zMax] = [f.caisse[0][0], f.caisse.at(-1)[0]];
  const galbe = !!GALBE[nom];
  mats.paint.side = mats.glass.side = THREE.DoubleSide;
  mats.paint.metalness = 0.45; mats.paint.roughness = 0.28; mats.glass.metalness = 0.6; mats.glass.roughness = 0.08;
  const caisse = galbe
    ? ajouter(body, corpsGalbe(nom, f), mats.paint)
    : ajouter(body, extrude(caisseAvecPassages(f), w, f.rond), mats.paint);
  // Plancher et cloisons sombres : on ne voit pas au travers des passages de roue.
  boite(body, mats.black, w - 0.64, 0.2, zMax - zMin - 0.5, 0, f.garde + 0.11, (zMin + zMax) / 2);

  const lv = w * (f.cabine ? f.cabine / w : f.vitresLarges ? 1.012 : galbe ? 0.82 : 0.86);
  if (galbe) ajouter(body, habitacleGalbe(f, lv), [mats.glass, mats.paint]);
  else {
    ajouter(body, extrude(polygone(f.vitres), lv, 0.03), mats.glass);
    ajouter(body, extrude(polygone(f.toit), w * 0.97, 0.04), mats.paint);
  }

  const [zAv, yAv] = f.caisse.at(-2), yPhare = Math.max(f.garde + 0.24, yAv - 0.08);
  for (const x of [-1, 1]) {
    const px = x * demi * (galbe ? GALBE[nom][4] * 0.72 : 0.62);
    const z = faceAvant(caisse, px, yPhare, zMax);
    if (f.phares === 'ronds') { galet(body, mats.rim, 0.125, 0.125, 0.07, px, yPhare, z - 0.01); galet(body, mats.head, 0.1, 0.1, 0.07, px, yPhare, z + 0.01); }
    else { const o = galet(body, mats.head, w * 0.11, 0.035, 0.07, px, yPhare + 0.02, z - 0.02); o.rotation.z = x * 0.18; o.rotation.y = x * 0.35; }
    // Rétroviseurs.
    const vz = f.vitres.at(-1)[0] - 0.18, vy = courbe(f.caisse, vz) + 0.13;
    galet(body, mats.paint, 0.11, 0.065, 0.08, x * (demi * 0.99), vy, vz);
    boite(body, mats.black, 0.16, 0.025, 0.05, x * demi * 0.89, vy - 0.045, vz);
    if (f.jupes) galet(body, mats.accent, 0.035, 0.05, (f.av - f.ar) / 2 - f.roue - 0.1, x * demi * 0.93, f.garde + 0.08, (f.av + f.ar) / 2);
    if (f.bandes === 1.05) boite(body, mats.accent, 0.012, 0.16, zMax - zMin - 0.5, x * (demi + 0.004), 1.02, 0);
  }
  if (f.phares === 'bande') { const z = faceAvant(caisse, 0, yPhare, zMax); galet(body, mats.head, w * 0.27, 0.022, 0.06, 0, yPhare + 0.02, z - 0.02); }
  // Calandre et lame avant.
  const yCal = Math.max(f.garde + 0.12, yPhare - 0.19), zCal = faceAvant(caisse, 0, yCal, zMax);
  galet(body, mats.black, w * 0.2, 0.075, 0.07, 0, yCal, zCal - 0.02);
  if (f.parechocs === 'chrome') galet(body, mats.steel, w * 0.36, 0.045, 0.07, 0, f.garde + 0.1, zMax - 0.06);
  else galet(body, mats.black, w * 0.32, 0.035, 0.2, 0, f.garde + 0.04, zMax - 0.2);

  if (f.bandes === 'capot') {                    // bandes qui épousent le capot
    const ray = new THREE.Raycaster(), bas = new THREE.Vector3(0, -1, 0);
    caisse.updateMatrixWorld(true);
    for (const x of [-0.2, 0.2]) {
      const pts = [], index = [];
      for (let i = 0; i <= 30; i++) {
        const z = 0.56 + i / 30 * (zMax - 0.7);
        for (const dx of [-0.08, 0.08]) { ray.set(new THREE.Vector3(x + dx, 3, z), bas); pts.push(x + dx, (ray.intersectObject(caisse)[0]?.point.y ?? 0.6) + 0.008, z); }
        if (i) { const k = i * 2; index.push(k - 2, k, k - 1, k - 1, k, k + 1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(index); g.computeVertexNormals();
      mats.accent.side = THREE.DoubleSide;
      ajouter(body, g, mats.accent);
    }
  }
  if (f.becquet) galet(body, mats.accent, w * 0.36, 0.03, 0.18, 0, f.becquet - 0.01, -1.62);
  if (f.lame) boite(body, mats.carbon, w + 0.04, 0.04, 0.42, 0, f.garde, zMax - 0.1);
  if (f.derive) boite(body, mats.paint, 0.04, 0.34, 1.5, 0, 0.98, -1.35);
  if (f.aileron) {
    const { z, y } = f.aileron;
    boite(body, mats.carbon, w + 0.02, 0.045, 0.34, 0, y, z);
    for (const x of [-1, 1]) {
      boite(body, mats.accent, 0.03, 0.2, 0.44, x * (demi + 0.02), y, z);
      boite(body, mats.black, 0.05, y - 0.74, 0.09, x * 0.5, (y + 0.74) / 2, z);
    }
  }

  for (const [cle, x, z] of [['FL', 1, f.av], ['FR', -1, f.av], ['RL', 1, f.ar], ['RR', -1, f.ar]]) {
    const r = roue(f, mats, x);
    r.name = 'wheel_' + cle;
    r.position.set(x * (demi - 0.11), f.roue, z);
    racine.add(r);
  }
  racine.userData.rayonRoue = f.roue;
  racine.userData.capot = f.capot;          // [z, hauteur] de référence pour la vue capot
  return racine;
}
