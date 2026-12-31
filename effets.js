// Fumée et traces noires sous les roues qui glissent.
import * as THREE from 'three';

const FUMEES = 60, SEGMENTS = 400;

export function creerEffets(scene) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  d.addColorStop(0, 'rgba(235,235,235,0.85)'); d.addColorStop(1, 'rgba(235,235,235,0)');
  g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const fumee = Array.from({ length: FUMEES }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; scene.add(s);
    return { s, age: 9, force: 0 };
  });
  // Traces : un ruban de SEGMENTS quadrilatères réutilisés en boucle.
  const pos = new Float32Array(SEGMENTS * 18);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const traces = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.45,
    depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  traces.frustumCulled = false; scene.add(traces);
  let seg = 0, nf = 0, attente = 0;
  const derniers = [null, null, null, null];

  function trace(i, p) {
    const a = derniers[i]; derniers[i] = p;
    if (!a) return;
    const dx = p.x - a.x, dz = p.z - a.z, l = Math.hypot(dx, dz);
    if (l < 0.05 || l > 6) return;
    const nx = -dz / l * 0.13, nz = dx / l * 0.13;
    pos.set([a.x + nx, a.y, a.z + nz, a.x - nx, a.y, a.z - nz, p.x + nx, p.y, p.z + nz,
      p.x + nx, p.y, p.z + nz, a.x - nx, a.y, a.z - nz, p.x - nx, p.y, p.z - nz], seg * 18);
    seg = (seg + 1) % SEGMENTS;
    geo.attributes.position.needsUpdate = true;
  }

  return {
    remiseAZero() { pos.fill(0); geo.attributes.position.needsUpdate = true; derniers.fill(null); },
    image(dt, car, herbe) {
      attente -= dt;
      const e = car.dyn, v = Math.hypot(e.vx, e.vy);
      const sn = Math.sin(car.heading), cs = Math.cos(car.heading), sol = car.pos.y - 0.42;
      const roues = [[1.35, 0.8], [1.35, -0.8], [-1.35, 0.8], [-1.35, -0.8]];
      roues.forEach(([av, ga], i) => {
        const glisse = (i < 2 ? e.glisseAvant : e.glisseArriere);
        const blocage = car.brake > 0.9 && e.ax < -9;
        const actif = v > 6 && !herbe && (glisse > 1.3 || (car.handbrake && i > 1) || (blocage && i < 2 && glisse > 0.8));
        if (!actif) { derniers[i] = null; return; }
        const p = new THREE.Vector3(car.pos.x + sn * av + cs * ga, sol + 0.02 + Math.sin(car.solTangage) * av + Math.sin(car.solRoulis) * ga, car.pos.z + cs * av - sn * ga);
        trace(i, p);
        if (attente <= 0 && i > 0) {
          const f = fumee[nf = (nf + 1) % FUMEES];
          f.age = 0; f.force = Math.min(1, (glisse - 1) * 0.7); f.s.position.copy(p).y += 0.2; f.s.visible = true;
        }
      });
      if (attente <= 0) attente = 0.04;
      for (const f of fumee) {
        if (!f.s.visible) continue;
        f.age += dt;
        f.s.scale.setScalar(0.6 + f.age * 3);
        f.s.position.y += dt * 0.7;
        f.s.material.opacity = Math.max(0, 0.4 * f.force * (1 - f.age / 1.2));
        if (f.age > 1.2) f.s.visible = false;
      }
    },
  };
}
