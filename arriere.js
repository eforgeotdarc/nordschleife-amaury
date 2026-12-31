// L'arrière des voitures : feux, plaque, sorties d'échappement, diffuseur.
// Chaque élément est posé sur la surface réelle de la carrosserie, trouvée par lancer de rayons.
import * as THREE from 'three';

const STYLE = {
  puce: { feux: 'verticaux', sorties: [-0.45] }, bourdon: { feux: 'fourgon', sorties: [-0.6] }, renard70: { feux: 'ronds', sorties: [-0.5, -0.36] },
  frelon: { feux: 'larges', sorties: [-0.55, 0.55] }, comet: { feux: 'larges', sorties: [-0.55, -0.4, 0.4, 0.55], bandeau: true },
  lynx: { feux: 'ronds', sorties: [-0.3, -0.16, 0.16, 0.3] }, orca: { feux: 'larges', sorties: [-0.62, 0.62], bandeau: true },
  falcon: { feux: 'bande', sorties: [-0.12, 0.12] }, volta: { feux: 'bande', sorties: [] }, aquila: { feux: 'larges', sorties: [0], bandeau: true },
};

export function ajouterArriere(cle, modele, V) {
  if (cle === 'fleche') return null;          // monoplace : son arrière est déjà dessiné
  const st = STYLE[cle] ?? STYLE.lynx;
  const corps = modele.getObjectByName('body') ?? modele;
  modele.updateMatrixWorld(true);
  const boite = new THREE.Box3().setFromObject(corps), ray = new THREE.Raycaster();
  const avant = new THREE.Vector3(0, 0, 1), depart = new THREE.Vector3();
  const surface = (x, y) => {
    ray.set(depart.set(x, y, boite.min.z - 1), avant);
    const t = ray.intersectObject(corps, true)[0];
    return t && t.point.z < boite.min.z + 0.6 ? t.point.z : null;
  };
  // La face arrière est continue : on part du milieu et on s'arrête au premier décrochement
  // (lunette, aileron, ailes), pour que rien ne flotte dans le vide.
  const plafond = cle === 'bourdon' ? boite.max.y : 1.12, hits = [];
  for (let y = boite.min.y + 0.06; y < plafond; y += 0.04) { const z = surface(0.45, y); if (z !== null) hits.push([y, z]); }
  const bas = Math.max(hits[0]?.[0] ?? 0.3, 0.2);
  const zRef = surface(0.45, bas + 0.3) ?? boite.min.z + 0.1;
  let haut = bas + 0.3;
  for (let y = haut; y < plafond; y += 0.04) { const z = surface(0.45, y); if (z === null || Math.abs(z - zRef) > 0.22) break; haut = y; }
  const h = haut - bas, yFeu = cle === 'bourdon' ? bas + 0.62 : haut - Math.min(0.14, h * 0.2);
  let demi = 0.5;
  for (let x = 0.5; x < 1.2; x += 0.03) { const z = surface(x, yFeu), zg = surface(-x, yFeu); if (z === null || zg === null || Math.abs(z - zRef) > 0.28) break; demi = x; }
  if (cle === 'bourdon') demi = 0.96;

  const groupe = new THREE.Group(); groupe.name = 'arriere';
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.3, ...o });
  const noir = M(0x0b0c0e, { roughness: 0.8 }), chrome = M(0xd5dade, { metalness: 0.95, roughness: 0.2 }), gris = M(0x3a4046);
  const verre = M(0x5c0505, { emissive: 0x3a0000, roughness: 0.2 }), blanc = M(0xf2f4f6, { emissive: 0x333333 }), ambre = M(0xff9a1f, { emissive: 0x7a3d00 });
  const feu = M(0xd01010, { emissive: 0xff1500, emissiveIntensity: 1.2 }); feu.name = 'tail';
  const teinte = new THREE.Color(V.peinture ?? '#000000');
  if (!V.peinture) modele.traverse((o) => { if (o.isMesh && o.material?.name === 'paint') teinte.copy(o.material.color); });
  const peint = M(teinte, { metalness: 0.45, roughness: 0.3 });

  // z de pose : juste devant la face, au point le plus reculé sur l'emprise de la pièce.
  const poser = (mesh, x, y, l, ht, saillie = 0.012) => {
    const zs = [-0.5, 0, 0.5].flatMap((a) => [-0.4, 0.4].map((b) => surface(x + a * l, y + b * ht))).filter((z) => z !== null);
    const z = zs.length ? Math.min(...zs) : boite.min.z + 0.1;
    mesh.position.set(x, y, z - saillie);
    mesh.castShadow = true;
    groupe.add(mesh);
    return z - saillie;
  };
  // Pièces aux angles arrondis.
  const arrondi = (l, ht, p) => {
    const r = Math.min(l, ht) * 0.45, s = new THREE.Shape(), a = -l / 2, b = -ht / 2;
    s.moveTo(a + r, b); s.lineTo(-a - r, b); s.quadraticCurveTo(-a, b, -a, b + r); s.lineTo(-a, -b - r); s.quadraticCurveTo(-a, -b, -a - r, -b);
    s.lineTo(a + r, -b); s.quadraticCurveTo(a, -b, a, -b - r); s.lineTo(a, b + r); s.quadraticCurveTo(a, b, a + r, b);
    const g = new THREE.ExtrudeGeometry(s, { depth: p, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -p / 2);
    return g;
  };
  const pave = (mat, l, ht, p, x, y, saillie) => poser(new THREE.Mesh(arrondi(l, ht, p), mat), x, y, l, ht, saillie ?? p / 2 + 0.006);
  const disque = (mat, r, p, x, y, saillie) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, p, 24), mat); m.rotation.x = Math.PI / 2;
    return poser(m, x, y, r * 2, r * 2, saillie ?? p / 2 + 0.006);
  };

  const xFeu = demi - 0.2;
  for (const s of [-1, 1]) {
    if (st.feux === 'ronds') for (const dx of [0, -0.2]) {
      disque(chrome, 0.092, 0.03, s * (xFeu + dx), yFeu);
      disque(dx ? verre : feu, 0.072, 0.03, s * (xFeu + dx), yFeu, 0.045);
      disque(dx ? blanc : ambre, 0.025, 0.02, s * (xFeu + dx), yFeu, 0.064);
    } else if (st.feux === 'verticaux' || st.feux === 'fourgon') {
      const ht = st.feux === 'fourgon' ? 0.62 : 0.34, x = s * (demi - (st.feux === 'fourgon' ? 0.06 : 0.13)), y = yFeu - 0.06;
      pave(noir, 0.16, ht + 0.04, 0.04, x, y);
      pave(feu, 0.12, ht * 0.55, 0.03, x, y + ht * 0.2, 0.05);
      pave(ambre, 0.12, ht * 0.2, 0.03, x, y - ht * 0.17, 0.05);
      pave(blanc, 0.12, ht * 0.18, 0.03, x, y - ht * 0.38, 0.05);
    } else if (st.feux === 'larges') {
      pave(noir, 0.5, 0.15, 0.04, s * (xFeu - 0.07), yFeu);
      pave(feu, 0.44, 0.05, 0.03, s * (xFeu - 0.07), yFeu + 0.03, 0.05);
      pave(feu, 0.3, 0.025, 0.03, s * (xFeu - 0.0), yFeu - 0.035, 0.05);
      pave(blanc, 0.09, 0.03, 0.03, s * (xFeu - 0.25), yFeu - 0.035, 0.05);
    }
  }
  if (st.feux === 'bande') {
    pave(noir, demi * 2, 0.13, 0.035, 0, yFeu);
    pave(feu, demi * 1.92, 0.04, 0.03, 0, yFeu + 0.01, 0.048);
    for (const s of [-1, 1]) pave(feu, 0.3, 0.08, 0.03, s * (demi - 0.2), yFeu - 0.005, 0.052);
  }
  if (st.bandeau) pave(peint, demi * 1.9, 0.06, 0.04, 0, haut - 0.035, 0.03);

  if (cle === 'bourdon') {                       // portes battantes, poignées, vitres
    pave(gris, 0.025, h * 0.88, 0.015, 0, bas + h * 0.5);
    for (const s of [-1, 1]) {
      pave(noir, 0.62, 0.42, 0.02, s * 0.42, haut - 0.5);
      pave(chrome, 0.14, 0.035, 0.03, s * 0.13, bas + h * 0.4, 0.03);
      pave(gris, 0.02, h * 0.88, 0.015, s * demi * 0.98, bas + h * 0.5);
    }
  }

  // Plaque : fond blanc, numéro de la voiture.
  const toile = document.createElement('canvas'); toile.width = 256; toile.height = 56;
  const c = toile.getContext('2d');
  c.fillStyle = '#f4f4ee'; c.fillRect(0, 0, 256, 56); c.fillStyle = '#1b4fa0'; c.fillRect(0, 0, 26, 56);
  c.fillStyle = '#111'; c.font = 'bold 36px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(`NORD ${V.numero}`, 141, 30);
  const tex = new THREE.CanvasTexture(toile); tex.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.115), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: 0x222222, emissiveMap: tex }));
  plaque.rotation.y = Math.PI;
  const yPlaque = bas + h * (cle === 'bourdon' ? 0.16 : 0.43);
  pave(noir, 0.6, 0.17, 0.03, 0, yPlaque);
  poser(plaque, 0, yPlaque, 0.52, 0.11, 0.045);

  // Pare-chocs, diffuseur à lames, échappements.
  const yBas = bas + 0.09;
  pave(noir, demi * 1.75, 0.17, 0.09, 0, yBas, 0.03);
  if (cle !== 'bourdon' && cle !== 'puce' && cle !== 'renard70') for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) pave(gris, 0.025, 0.15, 0.14, x * demi * 1.15, yBas - 0.02, 0.08);
  for (const x of st.sorties) {
    const tube = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.016, 10, 24), chrome);
    const z = poser(tube, x * demi, yBas + 0.01, 0.12, 0.12, 0.165);
    const fond = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.12, 20, 1, false), noir);
    fond.rotation.x = Math.PI / 2; fond.position.set(x * demi, yBas + 0.01, z + 0.065); groupe.add(fond);
  }

  corps.attach(groupe);            // suit la caisse sur ses suspensions
  return feu;
}
