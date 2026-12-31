// Une voiture seulement affichée (fantôme du meilleur tour ou ami en ligne).
export function creerDistante(api, cle, opacite = 1) {
  const mesh = api.makeGT3Car(cle);
  const mats = new Map();
  mesh.traverse((o) => {
    if (!o.isMesh) return;
    const copie = (m) => { if (!mats.has(m)) mats.set(m, m.clone()); return mats.get(m); };
    o.material = Array.isArray(o.material) ? o.material.map(copie) : copie(o.material); o.castShadow = opacite >= 1;
  });
  const caisse = mesh.getObjectByName('body');
  let courante = null;
  const transparence = (a) => {
    if (a === courante) return;
    courante = a;
    for (const m of mats.values()) { m.transparent = a < 1; m.opacity = a; m.depthWrite = a >= 1; m.needsUpdate = true; }
  };
  transparence(opacite);
  api.scene.add(mesh);
  return {
    cle, mesh, transparence,
    /** p = [x, ySol, z, cap, tangageSol, roulisSol, angleRoue, rotationRoues, frein] */
    poser([x, y, z, cap, tang = 0, roul = 0, braque = 0, roues = 0, frein = 0]) {
      mesh.visible = true;
      mesh.position.set(x, y, z);
      mesh.rotation.order = 'YXZ'; mesh.rotation.set(-tang, cap, roul);
      if (caisse) caisse.rotation.set(frein * 0.012, 0, 0);
      api.animateGT3Wheels(mesh, roues, braque / 0.5, frein);
    },
    retirer() { api.scene.remove(mesh); for (const m of mats.values()) m.dispose(); },
  };
}
/** Interpole deux poses ; les caps par le plus court chemin. */
export function entre(a, b, f) {
  return a.map((v, i) => {
    let d = b[i] - v;
    if (i === 3) d = Math.atan2(Math.sin(d), Math.cos(d));
    return v + d * f;
  });
}
