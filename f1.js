// Monoplace de Formule 1, dessinée par le code : roues découvertes, pontons, ailerons, halo.
// Mêmes conventions que les autres carrosseries (+Z vers l'avant, origine au sol).
import * as THREE from 'three';

export function construireF1() {
  const M = (name, color, o = {}) => new THREE.MeshStandardMaterial({ name, color, roughness: 0.35, metalness: 0.4, ...o });
  const mats = {
    paint: M('paint', 0xc4c9ce, { metalness: 0.7, roughness: 0.25 }), accent: M('accent', 0x00b8a9),
    black: M('black', 0x0c0e10, { roughness: 0.7 }), rubber: M('rubber', 0x111213, { roughness: 0.9, metalness: 0 }),
    rim: M('rim', 0x2b2f33, { metalness: 0.8 }), head: M('head', 0xfff6e2), tail: M('tail', 0x7a0606),
  };
  const racine = new THREE.Group(), body = new THREE.Group();
  body.name = 'body'; racine.add(body);
  const ajout = (g, mat, x = 0, y = 0, z = 0, p = body) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  const boite = (mat, l, h, long, x, y, z) => ajout(new THREE.BoxGeometry(l, h, long), mat, x, y, z);
  // Fuseau de sections elliptiques : [z, centre y, demi-largeur, demi-hauteur, centre x].
  const fuseau = (mat, sections) => {
    const N = 24, pts = [], index = [];
    for (const [z, y, a, b, x = 0] of sections) for (let k = 0; k <= N; k++) {
      const t = k / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
      pts.push(x + a * Math.sign(c) * Math.abs(c) ** 0.75, y + b * Math.sign(s) * Math.abs(s) ** 0.75, z);
    }
    for (let i = 0; i < sections.length - 1; i++) for (let k = 0; k < N; k++) {
      const a = i * (N + 1) + k, b = a + 1, c = a + N + 1, d = c + 1;
      index.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(index); g.computeVertexNormals();
    mat.side = THREE.DoubleSide;
    return ajout(g, mat);
  };
  // Coque, nez, capot moteur.
  fuseau(mats.paint, [[-2.05, .42, .1, .1], [-1.5, .48, .17, .2], [-.85, .52, .25, .28], [-.35, .46, .36, .24], [.35, .46, .34, .22], [1.1, .45, .22, .17], [1.9, .36, .13, .1], [2.55, .25, .075, .05], [2.66, .24, .01, .01]]);
  fuseau(mats.black, [[-1.9, .6, .02, .02], [-1.3, .74, .07, .13], [-.75, .87, .12, .17], [-.55, .9, .13, .14], [-.54, .9, .01, .01]]);
  // Pontons et fond plat.
  for (const s of [-1, 1]) {
    fuseau(mats.paint, [[-1.55, .3, .06, .08, s * .3], [-.9, .36, .2, .16, s * .47], [.05, .4, .25, .19, s * .55], [.45, .42, .22, .15, s * .55], [.47, .42, .01, .01, s * .55]]);
    boite(mats.accent, .02, .045, 1.3, s * .765, .43, -.3);
    ajout(new THREE.SphereGeometry(1, 16, 12), mats.black, s * .55, .43, .44).scale.set(.17, .1, .04);
    // Rétroviseurs.
    boite(mats.black, .24, .025, .04, s * .47, .66, .45); boite(mats.accent, .14, .09, .07, s * .6, .68, .45);
  }
  boite(mats.black, 1.5, .05, 2.7, 0, .13, -.35);
  // Cockpit, casque et halo.
  ajout(new THREE.SphereGeometry(1, 20, 14), mats.black, 0, .66, .05).scale.set(.26, .08, .46);
  ajout(new THREE.SphereGeometry(.14, 20, 14), mats.accent, 0, .75, -.08);
  const tube = (pts) => ajout(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, .035, 8), mats.black);
  tube([[-.33, .66, -.45], [-.3, .9, -.1], [0, .94, .42], [.3, .9, -.1], [.33, .66, -.45]]);
  tube([[0, .94, .42], [0, .8, .52], [0, .66, .56]]);
  // Aileron avant : trois plans et dérives.
  for (let i = 0; i < 3; i++) boite(i ? mats.accent : mats.black, 1.9 - i * .08, .025, .2, 0, .12 + i * .055, 2.55 - i * .15).rotation.x = -.12 - i * .1;
  for (const s of [-1, 1]) boite(mats.paint, .03, .22, .55, s * .96, .21, 2.42);
  // Aileron arrière, dérives, support et feu de pluie.
  boite(mats.black, 1.04, .04, .34, 0, 1.0, -2.2).rotation.x = .18;
  boite(mats.accent, 1.04, .03, .16, 0, 1.1, -2.32).rotation.x = .5;
  for (const s of [-1, 1]) boite(mats.paint, .035, .52, .52, s * .54, .9, -2.22);
  boite(mats.black, .09, .5, .1, 0, .72, -2.14);
  boite(mats.black, 1.0, .03, .25, 0, .3, -2.18);
  boite(mats.tail, .11, .09, .05, 0, .38, -2.32);
  // Triangles de suspension.
  const bras = (a, b) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
    const o = ajout(new THREE.CylinderGeometry(.018, .018, d.length(), 8), mats.black); o.position.copy(va).addScaledVector(d, .5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };
  for (const s of [-1, 1]) for (const [z, x0] of [[1.6, .15], [-1.55, .2]]) for (const dz of [-.3, .25]) { bras([s * x0, .5, z + dz], [s * .72, .46, z]); bras([s * x0, .28, z + dz], [s * .72, .24, z]); }
  // Grandes roues découvertes.
  const roue = (cle, x, z, larg) => {
    const g = new THREE.Group(); g.name = 'wheel_' + cle; g.position.set(x, .36, z);
    const profil = [[.2, -.5], [.33, -.5], [.36, -.36], [.36, .36], [.33, .5], [.2, .5]].map(([r, l]) => new THREE.Vector2(r, l * larg));
    ajout(new THREE.LatheGeometry(profil, 36), mats.rubber, 0, 0, 0, g).rotation.z = Math.PI / 2;
    const c = Math.sign(x);
    ajout(new THREE.CylinderGeometry(.23, .23, .03, 32), mats.rim, c * (larg / 2 - .03), 0, 0, g).rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) ajout(new THREE.BoxGeometry(.02, .4, .04), mats.accent, c * (larg / 2 - .008), 0, 0, g).rotation.x = i * Math.PI / 3;
    ajout(new THREE.TorusGeometry(.285, .009, 8, 40), mats.head, c * (larg / 2 + .002), 0, 0, g).rotation.y = Math.PI / 2;
    racine.add(g);
  };
  roue('FL', .8, 1.6, .3); roue('FR', -.8, 1.6, .3); roue('RL', .78, -1.55, .4); roue('RR', -.78, -1.55, .4);
  racine.userData.rayonRoue = .36;
  racine.userData.capot = [.55, .78];
  return racine;
}
