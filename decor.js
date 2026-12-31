// Décor : grain et nuances de l'asphalte et de l'herbe, teintes des arbres.
import * as THREE from 'three';

const BRUIT = `
  float hDec(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float bDec(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hDec(i),hDec(i+vec2(1,0)),f.x), mix(hDec(i+vec2(0,1)),hDec(i+vec2(1,1)),f.x), f.y); }`;

// Ombres des arbres « cuites » dans une image vue de dessus, recalculée quand le soleil change.
const toile = document.createElement('canvas'); toile.width = toile.height = 4096;
const texOmbres = new THREE.CanvasTexture(toile);
texOmbres.flipY = false; texOmbres.generateMipmaps = true;
const U = { uOmbre: { value: texOmbres }, uBoite: { value: new THREE.Vector4(0, 0, 0, 0) }, uForce: { value: 0.5 } };
const TACHES = `
  float couvert = texture2D(uOmbre, (vDec.xz - uBoite.xy) * uBoite.zw).r;
  float jours = smoothstep(0.46, 0.66, bDec(p*0.9)*0.6 + bDec(p*2.7)*0.4);
  diffuseColor.rgb *= 1.0 - uForce * smoothstep(0.06, 0.6, couvert) * (1.0 - 0.75 * jours);`;
let arbres = [];

export function releverArbres(racine) {
  const mat = new THREE.Matrix4(), pos = new THREE.Vector3(), rot = new THREE.Quaternion(), ech = new THREE.Vector3();
  const vus = new Map();
  racine.updateMatrixWorld(true);
  racine.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.some((m) => /tree_leaves|tree_impostor/.test(m.name))) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, mat); mat.premultiply(o.matrixWorld); mat.decompose(pos, rot, ech);
      const cle = `${Math.round(pos.x / 2)}|${Math.round(pos.z / 2)}`;
      if (!vus.has(cle)) vus.set(cle, { x: pos.x, z: pos.z, h: Math.min(30, (b.max.y - b.min.y) * ech.y), r: Math.min(9, Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * ech.x / 2) });
    }
  });
  arbres = [...vus.values()];
  const xs = arbres.map((a) => a.x), zs = arbres.map((a) => a.z);
  const min = (l) => l.reduce((a, b) => Math.min(a, b), Infinity) - 40, max = (l) => l.reduce((a, b) => Math.max(a, b), -Infinity) + 40;
  if (arbres.length) U.uBoite.value.set(min(xs), min(zs), 1 / (max(xs) - min(xs)), 1 / (max(zs) - min(zs)));
}

let dernier = '';
export function ombrer(soleil) {
  const cle = `${arbres.length}|${soleil.x.toFixed(3)}|${soleil.y.toFixed(3)}|${soleil.z.toFixed(3)}`;
  if (cle === dernier) return;
  dernier = cle;
  const g = toile.getContext('2d'), B = U.uBoite.value;
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, toile.width, toile.height);
  // Une tache floue, réutilisée pour chaque arbre.
  const tache = document.createElement('canvas'); tache.width = tache.height = 64;
  const t = tache.getContext('2d'), d = t.createRadialGradient(32, 32, 4, 32, 32, 32);
  d.addColorStop(0, 'rgba(255,255,255,0.95)'); d.addColorStop(0.6, 'rgba(255,255,255,0.6)'); d.addColorStop(1, 'rgba(255,255,255,0)');
  t.fillStyle = d; t.fillRect(0, 0, 64, 64);
  const plat = Math.max(0.2, Math.hypot(soleil.x, soleil.z)), pente = Math.max(0.25, soleil.y / plat);
  const dx = -soleil.x / plat, dz = -soleil.z / plat, kx = toile.width * B.z, kz = toile.height * B.w;
  g.globalCompositeOperation = 'lighter';
  for (const a of arbres) {
    // L'ombre s'allonge à l'opposé du soleil.
    const long = Math.min(28, a.h * 0.6 / pente);
    for (const f of [0.35, 1]) {
      const x = (a.x + dx * long * f - B.x) * kx, z = (a.z + dz * long * f - B.y) * kz;
      const rx = Math.max(1.5, a.r * 1.25 * kx), rz = Math.max(1.5, a.r * 1.25 * kz);
      g.drawImage(tache, x - rx, z - rz, rx * 2, rz * 2);
    }
  }
  texOmbres.needsUpdate = true;
  U.uForce.value = soleil.y > 0.05 ? 0.62 : 0.15;
}

function nuancer(m, nom, corps, brillance = '') {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDec;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 dec = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        dec = instanceMatrix * dec;
      #endif
      vDec = (modelMatrix * dec).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDec;\nuniform sampler2D uOmbre; uniform vec4 uBoite; uniform float uForce;' + BRUIT)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 p = vDec.xz; float loin = smoothstep(25.0, 90.0, length(vDec - cameraPosition));\n' + corps + '\n}');
    if (brillance) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ vec2 p = vDec.xz;\n' + brillance + '\n}');
  };
  m.customProgramCacheKey = () => nom;
  m.needsUpdate = true;
}

export function embellirSol(routes, sols) {
  // Asphalte : grain fin de près, reprises de bitume et bandes d'usure plus larges.
  for (const m of routes) nuancer(m, 'decor-route', `
    // Coordonnées repliées : au-delà, le bruit se raye sur la carte graphique.
    vec2 pg = mod(p, 32.0);
    float grain = bDec(pg*9.0)*0.6 + bDec(pg*21.0)*0.4;
    float plaques = bDec(p*0.11)*0.65 + bDec(p*0.43)*0.35;
    diffuseColor.rgb *= mix(0.76 + 0.48*grain, 1.0, loin);
    diffuseColor.rgb *= 0.80 + 0.40*plaques;` + TACHES, `
    // Zones lisses, comme humides : le ciel s'y reflète.
    roughnessFactor *= mix(0.6, 1.25, smoothstep(0.3, 0.7, bDec(p*0.09+7.0)*0.6 + bDec(p*0.5)*0.4));`);
  // Herbe : touffes claires et sombres, zones sèches, pour casser la répétition.
  for (const m of sols) nuancer(m, 'decor-herbe', `
    float large = bDec(p*0.035)*0.6 + bDec(p*0.17)*0.4;
    float brin = bDec(p*5.0)*0.6 + bDec(p*13.0)*0.4;
    diffuseColor.rgb *= 0.70 + 0.62*large;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.35,1.08,0.62), smoothstep(0.55,0.85,bDec(p*0.06+31.0)));
    diffuseColor.rgb *= mix(0.72 + 0.56*brin, 1.0, loin);` + TACHES);
}

// Feuillage en relief : bouquets clairs et creux sombres, pied de l'arbre dans l'ombre.
export function relieferArbres(racine) {
  const faits = new Set();
  racine.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (faits.has(m) || !/tree_leaves|tree_impostor/.test(m.name)) continue;
      faits.add(m);
      nuancer(m, 'decor-feuilles', `
        vec2 q = vec2(p.x + p.y*0.7, p.y*1.3 + vDec.y);
        float bouquet = bDec(q*0.55)*0.6 + bDec(q*1.7)*0.4;
        diffuseColor.rgb *= mix(0.42 + 1.25*smoothstep(0.2, 0.8, bouquet), 0.92, loin*0.6);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.22, 1.12, 0.72), smoothstep(0.6, 0.85, bouquet));`);
    }
  });
}

// Ce que la carrosserie reflète : ciel, lisière d'arbres, route et soleil.
let reflet = null;
function imageReflet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), ciel = g.createLinearGradient(0, 0, 0, 256);
  ciel.addColorStop(0, '#3f74b8'); ciel.addColorStop(1, '#eef5fc');
  g.fillStyle = ciel; g.fillRect(0, 0, 1024, 256);
  const sol = g.createLinearGradient(0, 256, 0, 512);
  sol.addColorStop(0, '#5a5f63'); sol.addColorStop(1, '#222426');
  g.fillStyle = sol; g.fillRect(0, 256, 1024, 256);
  for (let i = 0; i < 260; i++) {
    const x = (i * 397) % 1024, h = 14 + ((i * 131) % 52), r = 10 + ((i * 71) % 18);
    g.fillStyle = i % 3 ? '#1e3320' : '#35502c';
    g.beginPath(); g.ellipse(x, 262 - h / 2, r, h / 2 + 6, 0, 0, 7); g.fill();
  }
  g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(300, 120, 26, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function refleter(voiture) {
  reflet ||= imageReflet();
  voiture.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !(m.isMeshPhysicalMaterial || m.metalness >= 0.2 || /paint|glass/i.test(m.name))) continue;
      m.envMap = reflet; m.needsUpdate = true;
    }
  });
  return voiture;
}

// Chaque arbre reçoit sa nuance, calculée d'après sa position : elle reste la même
// quand le niveau de détail change.
export function varierArbres(racine) {
  const mat = new THREE.Matrix4(), pos = new THREE.Vector3(), c = new THREE.Color();
  const teintes = [[1, 1, 1], [0.72, 0.86, 0.72], [1.18, 1.14, 0.8], [0.86, 1.04, 0.92], [1.3, 1.02, 0.7], [0.62, 0.74, 0.7]];
  racine.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.some((m) => /tree_leaves|tree_impostor/.test(m.name))) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, mat); pos.setFromMatrixPosition(mat);
      const h = Math.abs(Math.sin(Math.round(pos.x) * 12.9898 + Math.round(pos.z) * 78.233) * 43758.5453) % 1;
      const t = teintes[Math.floor(h * teintes.length)], k = 0.9 + ((h * 97) % 1) * 0.3;
      o.setColorAt(i, c.setRGB(t[0] * k, t[1] * k, t[2] * k));
    }
    if (o.instanceColor) o.instanceColor.needsUpdate = true;
  });
}
