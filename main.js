import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { loadGT3Template, makeGT3Car, animateGT3Wheels, LIVERY_SPECS } from './gt3Real.js';
import { VOITURES, transmission } from './voitures.js';
import { nouvelEtat, avancer, PAS } from './physique.js';
import { creerMenuVoitures } from './menu-voitures.js';
import { brancherModules } from './modules.js';
import { embellirSol, varierArbres, releverArbres, relieferArbres, ombrer } from './decor.js';

const ficheVoiture = () => modules.fiche();   // fiche de la voiture, dégâts de carrière compris

// -----------------------------------------------------------------------------
// Nordschleife GT3 Sim — relevé laser réel (LibreCorsa / Rhénanie-Palatinate)
// Circuit : CC BY-NC-SA 4.0 — https://librecorsa.org
// GT3 3D  : LC-GT3 by LibreCorsa (AGPL-3.0) — https://librecorsa.org/cars
// HDRI    : aarfontein_sunrise (Poly Haven, CC0)
// -----------------------------------------------------------------------------

const $ = (id) => document.getElementById(id);
const canvas = $('game'), previewCanvas = $('preview');
const hud = $('hud'), menu = $('menu'), loading = $('loading'), sessionEnd = $('sessionEnd');
const pauseEl = $('pause');
const startBtn = $('startBtn');
const minimap = $('minimap'), mm = minimap.getContext('2d');

let selectedCar = 'lynx';
try { const c = localStorage.getItem('nord-voiture'); if (VOITURES[c]) selectedCar = c; } catch { /* stockage indisponible */ }
// Éclairage : quatre ambiances seulement (aucun réglage numérique de hauteur).
const SUN_PRESETS = {
  lever: {
    elevation: 5, azimuth: 32,
    top: 0x2f6fc0, mid: 0x9cc4ea, bot: 0xfbdcc0,
    sunCol: 0xffd6a6, sunPower: 1.1, sun: 0xffd9b0, sunIntensity: 2.5,
    hemiSky: 0xffd6b4, hemiGround: 0x4a5a3c, hemiIntensity: 0.66,
    fog: 0xc9cbd0, exposure: 1.06, clearcoat: 0.58, clearcoatRough: 0.24, env: 1.05,
  },
  matin: {
    elevation: 24, azimuth: 38,
    top: 0x1565c8, mid: 0x78b6ee, bot: 0xd6ecfa,
    sunCol: 0xfff0c8, sunPower: 1.0, sun: 0xfff0d2, sunIntensity: 3.0,
    hemiSky: 0xe2f1ff, hemiGround: 0x4c5c3e, hemiIntensity: 0.78,
    fog: 0xc4d9eb, exposure: 1.08, clearcoat: 0.6, clearcoatRough: 0.16, env: 1.05,
  },
  midi: {
    elevation: 64, azimuth: 50,
    top: 0x1a6de0, mid: 0x9fd0ff, bot: 0xe4f3ff,
    sunCol: 0xffffff, sunPower: 1.0, sun: 0xffffff, sunIntensity: 3.6,
    hemiSky: 0xeaf5ff, hemiGround: 0x53603f, hemiIntensity: 0.92,
    fog: 0xbcdaf6, exposure: 1.12, clearcoat: 0.4, clearcoatRough: 0.12, env: 0.88,
  },
  nuit: {
    elevation: 24, azimuth: 38,
    top: 0x02040c, mid: 0x0a1226, bot: 0x121c33,
    sunCol: 0x8fa6d0, sunPower: 0.25, sun: 0x93a9d6, sunIntensity: 0.22,
    hemiSky: 0x2a3a60, hemiGround: 0x0a0e0a, hemiIntensity: 0.3,
    fog: 0x0a1020, exposure: 0.85, clearcoat: 0.6, clearcoatRough: 0.2, env: 0.12,
  },
  crepuscule: {
    elevation: 1.2, azimuth: 24,
    top: 0x27336e, mid: 0xd96d86, bot: 0xff9950,
    sunCol: 0xff6a2a, sunPower: 1.4, sun: 0xff7a3a, sunIntensity: 1.5,
    hemiSky: 0xffae88, hemiGround: 0x2a3344, hemiIntensity: 0.52,
    fog: 0xd98a6c, exposure: 0.94, clearcoat: 0.88, clearcoatRough: 0.22, env: 1.28,
  },
};
const sessionCfg = { mode: 'free', laps: 3, durationMin: 15, sunPreset: 'matin',
  aide: undefined }; // aide à la conduite : undefined = celle de la voiture, 0 = aucune, 1 = maximum

// -----------------------------
// Renderers & scenes
// -----------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xb9cde0, 0.00042);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.4, 4000);
camera.position.set(0, 40, 80);

const previewRenderer = new THREE.WebGLRenderer({ canvas: previewCanvas, antialias: true, alpha: true });
previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
previewRenderer.outputColorSpace = THREE.SRGBColorSpace;
previewRenderer.toneMapping = THREE.ACESFilmicToneMapping;
previewRenderer.toneMappingExposure = 1.38;
const previewScene = new THREE.Scene();
const previewCamera = new THREE.PerspectiveCamera(38, 1.5, 0.1, 100);

const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;

const hemi = new THREE.HemisphereLight(0xdff0ff, 0x4a5a3c, 0.7);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe0b0, 2.1);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sd = 85; // tighter frustum around the car -> crisp, readable shadow on the asphalt
sun.shadow.camera.left = -sd; sun.shadow.camera.right = sd;
sun.shadow.camera.top = sd; sun.shadow.camera.bottom = -sd;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 560;
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.025;
sun.shadow.radius = 1.6;
scene.add(sun, sun.target);

// Sky with adjustable rising sun disc & halo
const skyUniforms = {
  top: { value: new THREE.Color(0x3a7cc4) },
  mid: { value: new THREE.Color(0xc4d8ec) },
  bot: { value: new THREE.Color(0xf3d4ab) },
  sunDir: { value: new THREE.Vector3(0.5, 0.14, -0.85).normalize() },
  sunCol: { value: new THREE.Color(0xffc478) },
  sunPower: { value: 1.0 },
};
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: skyUniforms,
  vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    varying vec3 vPos;
    uniform vec3 top, mid, bot, sunCol, sunDir;
    uniform float sunPower;
    float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      float a = fract(sin(dot(i, vec2(127.1,311.7)))*43758.5453), b = fract(sin(dot(i+vec2(1,0), vec2(127.1,311.7)))*43758.5453);
      float c = fract(sin(dot(i+vec2(0,1), vec2(127.1,311.7)))*43758.5453), e = fract(sin(dot(i+vec2(1,1), vec2(127.1,311.7)))*43758.5453);
      return mix(mix(a,b,f.x), mix(c,e,f.x), f.y); }
    float nuages(vec2 p){ float s = 0.0, a = 0.5; for (int k = 0; k < 5; k++) { s += a*bruit(p); p = p*2.07 + 11.3; a *= 0.5; } return s; }
    void main(){
      vec3 d = normalize(vPos);
      float h = d.y * 0.5 + 0.5;
      // Dégradé lisible dans le champ de vision d'une caméra de poursuite : la
      // teinte haute (bleu profond, pourpre…) apparaît dès ~15° d'élévation.
      vec3 col = mix(bot, mid, smoothstep(0.455, 0.535, h));
      col = mix(col, top, smoothstep(0.535, 0.76, h));
      float s = max(dot(d, normalize(sunDir)), 0.0);
      // Cumulus : bruit projeté sur un plafond, ombré du côté opposé au soleil.
      vec2 p = d.xz / (max(d.y, 0.0) + 0.16) * 1.5;
      float n = nuages(p + nuages(p * 2.0) * 0.55);
      float vers = nuages(p + normalize(sunDir.xz + 0.001) * 0.16 + nuages(p * 2.0) * 0.55);
      float couv = smoothstep(0.47, 0.66, n) * smoothstep(0.012, 0.11, d.y);
      float jour = smoothstep(0.02, 0.3, dot(bot, vec3(0.333)));
      vec3 clair = mix(bot, vec3(1.0), 0.72) * mix(0.16, 1.08, jour) + sunCol * pow(s, 4.0) * 0.3 * sunPower;
      vec3 ombre = mix(mid, top, 0.35) * mix(0.55, 0.9, jour);
      float lumiere = clamp(0.62 + (n - vers) * 4.5, 0.0, 1.0);
      col = mix(col, mix(ombre, clair, lumiere), couv * 0.93);
      // Voile de cirrus très léger en altitude.
      float cirrus = smoothstep(0.52, 0.8, nuages(vec2(p.x * 0.5, p.y * 3.2) + 7.0)) * smoothstep(0.1, 0.4, d.y);
      col = mix(col, clair, cirrus * 0.12);
      col += sunCol * pow(s, 14.0) * 0.28 * sunPower;
      col += sunCol * pow(s, 320.0) * 1.6 * sunPower;
      col += vec3(1.0, 0.95, 0.85) * smoothstep(0.9992, 0.99985, s) * 3.0 * sunPower;
      gl_FragColor = vec4(col, 1.0);
    }`
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(3200, 32, 20), skyMat);
skyDome.frustumCulled = false;
scene.add(skyDome);

// -----------------------------
// Assets / loading
// -----------------------------
const loadingBar = document.querySelector('.loading-bar-fill');
const loadingSub = $('loadingSub');
const worldStatus = $('worldStatus');
const manager = new THREE.LoadingManager();
manager.onProgress = (_url, loaded, total) => {
  const pct = Math.round(loaded / Math.max(1, total) * 100);
  loadingBar.style.width = `${Math.max(4, pct)}%`;
  loadingSub.textContent = `Chargement des modèles 3D réels… ${pct}%`;
};

const gltfLoader = new GLTFLoader(manager);
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

let trackData = null, trackRoot = null, forestRoot = null;
let roadMaterials = [], paintMaterials = [], groundMaterials = [];
const asphaltes = new Map();
const forestGroups = [];
let worldReady = false;

const worldPromise = (async () => {
  const [data, trackGltf, forestGltf] = await Promise.all([
    fetch('assets/track_data.json').then(r => r.json()),
    gltfLoader.loadAsync('assets/nordschleife-web.glb'),
    gltfLoader.loadAsync('assets/nordschleife-web-forest.glb'),
  ]);
  trackData = data;
  initTrackLookup(data);
  trackRoot = trackGltf.scene;
  forestRoot = forestGltf.scene;
  configureTrackMaterials(trackRoot);
  configureForest(forestRoot);
  embellirSol(roadMaterials, groundMaterials);
  varierArbres(forestRoot);
  releverArbres(forestRoot);
  relieferArbres(forestRoot);
  scene.add(trackRoot, forestRoot);
  buildMinimapPoints();
  worldReady = true;
  worldStatus.textContent = `Circuit laser ${ (data.metadata.lengthMeters/1000).toFixed(3) } km · ${(data.metadata.elevationRangeM[1]).toFixed(0)} m de dénivelé · 116 006 arbres · 78 208 touffes d'herbe — PRÊT`;
  worldStatus.classList.add('ready');
  loading.classList.add('hidden');
  sunDir = applySun();
  return data;
})();

const previewPromise = (async () => {
  const [hdr, gltf] = await Promise.all([
    new RGBELoader().loadAsync('assets/sunrise.hdr'),
    loadGT3Template(),
  ]);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  envRT = pmrem.fromEquirectangular(hdr);
  scene.environment = envRT.texture;
  previewScene.environment = envRT.texture;
  initPreviewScene();
  initMenuEvents();
  loadingBar.style.width = '100%';
  loadingSub.textContent = 'Modèles GT3 et HDRI prêts — chargement du circuit en arrière-plan…';
})();

// -----------------------------
// Real track lookup (5 m laser samples)
// -----------------------------
const N = trackDataRef => trackDataRef?.samples?.length || 0;
let SAMPLES = [], LAT_PROFILE = [], TRACK_LENGTH = 20778.37;
let BOUND = null, BOUND_SPACING = 10;
let PIT_PTS = [], PIT_WIDTH = 10, PIT_ENTRY_S = 20598.3, PIT_EXIT_S = 245;
let lastSampleIdx = 0;

function initTrackLookup(data) {
  SAMPLES = data.samples;
  LAT_PROFILE = data.metadata.latProfileOffsets;
  TRACK_LENGTH = data.metadata.lengthMeters;
  PIT_PTS = data.pitLane.centerline.map(p => new THREE.Vector3(p[0], p[1], p[2]));
  PIT_WIDTH = data.pitLane.widthM;
  PIT_ENTRY_S = data.pitLane.entryS;
  PIT_EXIT_S = data.pitLane.exitS;
  // Measured asphalt edges & guardrail positions, projected to signed lateral
  // offsets from the centreline (right = positive). Used for solid collisions.
  const b = data.boundaries;
  const nB = b.wallLeft.length;
  BOUND_SPACING = TRACK_LENGTH / nB;
  BOUND = {};
  for (const key of ['left', 'right', 'wallLeft', 'wallRight']) {
    const arr = new Float32Array(nB);
    for (let k = 0; k < nB; k++) {
      const q = b[key][k];
      const si = Math.round(k * SAMPLES.length / nB) % SAMPLES.length;
      const sp = SAMPLES[si];
      const tl = Math.hypot(sp.t[0], sp.t[2]) || 1;
      const rx = -sp.t[2] / tl, rz = sp.t[0] / tl;
      arr[k] = (q[0] - sp.p[0]) * rx + (q[2] - sp.p[2]) * rz;
    }
    BOUND[key] = arr;
  }
}

function boundAt(key, lapS) {
  const arr = BOUND[key], n = arr.length;
  const f = lapS / BOUND_SPACING;
  const k0 = Math.floor(f) % n, k1 = (k0 + 1) % n;
  return arr[k0] + (arr[k1] - arr[k0]) * (f - Math.floor(f));
}

function nearestSampleIndex(x, z, hint = lastSampleIdx) {
  const len = SAMPLES.length;
  let best = -1, bestD = Infinity;
  if (hint >= 0 && hint < len) {
    for (let k = -50; k <= 50; k++) {
      const i = (hint + k + len) % len;
      const p = SAMPLES[i].p;
      const dx = x - p[0], dz = z - p[2];
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (bestD < 900) return lastSampleIdx = best;
  }
  for (let i = 0; i < len; i += 4) {
    const p = SAMPLES[i].p;
    const dx = x - p[0], dz = z - p[2];
    const d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = i; }
  }
  const base = best;
  for (let k = -5; k <= 5; k++) {
    const i = (base + k + len) % len;
    const p = SAMPLES[i].p;
    const dx = x - p[0], dz = z - p[2];
    const d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = i; }
  }
  return lastSampleIdx = best;
}

function profHeight(yProf, lat) {
  const offs = LAT_PROFILE;
  if (lat <= offs[0]) return yProf[0];
  if (lat >= offs[offs.length - 1]) return yProf[yProf.length - 1];
  for (let i = 0; i < offs.length - 1; i++) {
    if (lat >= offs[i] && lat <= offs[i + 1]) {
      const f = (lat - offs[i]) / (offs[i + 1] - offs[i]);
      return yProf[i] + (yProf[i + 1] - yProf[i]) * f;
    }
  }
  return yProf[4];
}

function trackInfoAt(x, z, hint) {
  const i = nearestSampleIndex(x, z, hint);
  const s = SAMPLES[i];
  const tLen = Math.hypot(s.t[0], s.t[2]) || 1;
  const tx = s.t[0] / tLen, tz = s.t[2] / tLen;
  const rx = -tz, rz = tx; // right of driver (matches boundaries.left / .right)
  const dx = x - s.p[0], dz = z - s.p[2];
  const along = dx * tx + dz * tz;
  const lateral = dx * rx + dz * rz;
  const sampleIdx = (i + (along >= 0 ? 1 : -1) + SAMPLES.length) % SAMPLES.length;
  const s2 = SAMPLES[sampleIdx];
  const f = Math.max(0, Math.min(1, Math.abs(along) / 5.0008));
  const p = [
    s.p[0] + (s2.p[0] - s.p[0]) * f,
    s.p[1] + (s2.p[1] - s.p[1]) * f,
    s.p[2] + (s2.p[2] - s.p[2]) * f,
  ];
  const yProf = s.yProf.map((v, k) => v + (s2.yProf[k] - v) * f);
  const wL = s.wL + (s2.wL - s.wL) * f;
  const wR = s.wR + (s2.wR - s.wR) * f;
  const slope = s.t[1] + (s2.t[1] - s.t[1]) * f;
  let lapS = s.s + along;
  if (lapS < 0) lapS += TRACK_LENGTH;
  if (lapS >= TRACK_LENGTH) lapS -= TRACK_LENGTH;
  return {
    idx: i, s: lapS, p, lateral, slope, wL, wR,
    width: s.w + (s2.w - s.w) * f,
    edgeL: boundAt('left', lapS), edgeR: boundAt('right', lapS),
    wallL: boundAt('wallLeft', lapS), wallR: boundAt('wallRight', lapS),
    elevation: profHeight(yProf, lateral),
    tangent: new THREE.Vector3(tx, slope, tz),
    right: new THREE.Vector3(rx, 0, rz),
  };
}

function sampleAtS(lapS) {
  let s = lapS % TRACK_LENGTH;
  if (s < 0) s += TRACK_LENGTH;
  const idx = Math.floor(s / (TRACK_LENGTH / SAMPLES.length)) % SAMPLES.length;
  const a = SAMPLES[idx], b = SAMPLES[(idx + 1) % SAMPLES.length];
  const f = (s - a.s) / Math.max(1e-4, b.s - a.s);
  const t = new THREE.Vector3(
    a.t[0] + (b.t[0] - a.t[0]) * f,
    a.t[1] + (b.t[1] - a.t[1]) * f,
    a.t[2] + (b.t[2] - a.t[2]) * f
  ).normalize();
  return {
    p: new THREE.Vector3(
      a.p[0] + (b.p[0] - a.p[0]) * f,
      a.p[1] + (b.p[1] - a.p[1]) * f,
      a.p[2] + (b.p[2] - a.p[2]) * f
    ),
    tangent: t,
    right: new THREE.Vector3(-t.z, 0, t.x).normalize(),
  };
}

function nearestPit(x, z, hint = -1) {
  const len = PIT_PTS.length;
  let best = -1, bestD = Infinity;
  if (hint >= 0 && hint < len) {
    for (let k = -25; k <= 25; k++) {
      const i = (hint + k + len) % len;
      const p = PIT_PTS[i];
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  if (bestD > 200) {
    for (let i = 0; i < len; i++) {
      const p = PIT_PTS[i];
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const i = best;
  const a = PIT_PTS[i], b = PIT_PTS[(i + 1) % len];
  const vx = b.x - a.x, vz = b.z - a.z;
  const seg = Math.max(1e-5, vx * vx + vz * vz);
  const f = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / seg));
  const px = a.x + vx * f, py = a.y + (b.y - a.y) * f, pz = a.z + vz * f;
  const dx = x - px, dz = z - pz;
  const tl = Math.hypot(vx, vz) || 1;
  const rx = -vz / tl, rz = vx / tl;
  return {
    idx: i, dist: Math.hypot(dx, dz), lateral: dx * rx + dz * rz,
    pos: new THREE.Vector3(px, py, pz),
    tangent: new THREE.Vector3(vx / tl, (b.y - a.y) / tl, vz / tl),
    right: new THREE.Vector3(rx, 0, rz),
  };
}

function groundHeightAt(x, z, hint) {
  const info = trackInfoAt(x, z, hint);
  const pit = nearestPit(x, z);
  // La voie des stands n'a sa propre hauteur qu'à DROITE de l'asphalte principal.
  // Fondu sur 3 m : l'ancien test « à moins de 7,5 m des stands » s'appliquait aussi
  // au milieu de la piste et créait des marches invisibles jusqu'à 82 cm.
  const nearGate = info.s > TRACK_LENGTH - 380 || info.s < 320;
  let k = 0;
  if (nearGate && pit.dist < PIT_WIDTH * 0.75) {
    const u = Math.max(0, Math.min(1, (info.lateral - info.edgeR - 0.5) / 3));
    k = u * u * (3 - 2 * u);
  }
  return { y: info.elevation + (pit.pos.y - info.elevation) * k, info, pit, nearPit: k > 0.5 };
}

// -----------------------------
// Real GLB scene configuration
// -----------------------------
// -----------------------------------------------------------------------------
// Root cause of the "giant white wall" and the "distant cities":
// in nordschleife-web.glb, every Track_Model child was exported with the scale of
// its 300-800 m spatial chunk, while singleton props (walls, houses, masts, signs,
// bridges) kept that huge scale although their geometry is normalised to [-1,1].
// Result: a 13 m / 139 m white wall and 2 km wide "houses" beside the road.
// We restore each prop to physical metres FIRST, then remove only the non-safety
// wall/building categories that the real Nordschleife does not have here.
// -----------------------------------------------------------------------------
const CHUNK_FAMILIES = /^(Road_Asphalt|far_road|Road_Line|far_line|Kerb|far_kerb|Grass_Verge|far_verge|Grass_Field|Grass_Rim|Grass_PitEdge|ground_near|ground_wood|terrain_|Runoff_Side_|Runoff_Rows|Kerb_Rows|Kerb_Strip|Gravel_Trap_gravel|Wall_Armco_|far_rail_|post_(armco|fence)|fence_mesh_mesh|Wall_Tyres_wall|PitLane_|skid_decal|seal_decal|graffiti|lane_decal|Prop_StartLights|Track_)/i;
const PROP_TARGET_HEIGHT = [
  [/^(post_number|sign_post|sign_back)/i, 1.5],
  [/^(tall_wall|wall_|board_wall|board_wrap|pit_wrap)/i, 1.6],
  [/^(sign|billboard|gantry)/i, 3.2],
  [/^(house|hall|marshal|view_tower|telecom|mast|stand_t13|castle|footbridge|bridge_)/i, 9.0],
  [/^Runoff_Far_/i, 3.0],
];
// Barriers here are Armco rails + catch fences only; no giant white walls,
// no decorative townscape in the distance (matches the real Eifel section).
const REMOVE_PROP_NAME = /^(house_|tall_wall_|wall_white|wall_concrete|wall_parapet|wall_noise|wall_boards|wall_planks|wall_graffiti|board_wall|bridge_|castle|stand_t13|footbridge)/i;
const REMOVE_PROP_MAT = /^(house_wall|house_roof|wall_white|wall_concrete|wall_parapet|wall_noise|wall_boards|wall_planks|wall_graffiti)$/i;

let propScaleDiagnostics = { corrected: 0, removedOnRoad: 0, removedCategory: 0, removedDuplicates: 0, removedRunoff: 0 };
function normalizeTrackProps(root) {
  propScaleDiagnostics = { corrected: 0, removedOnRoad: 0, removedCategory: 0, removedDuplicates: 0, removedRunoff: 0 };
  const model = root.getObjectByName('Track_Model') || root;
  model.updateMatrixWorld(true);
  const V = root.position.constructor;
  model.children.forEach((obj) => {
    if (!obj.isMesh || !obj.geometry || CHUNK_FAMILIES.test(obj.name)) return;
    obj.geometry.computeBoundingBox();
    const bb = obj.geometry.boundingBox;
    const size = bb.getSize(new V());
    const h = size.y * Math.abs(obj.scale.y);
    const span = Math.max(size.x * Math.abs(obj.scale.x), size.z * Math.abs(obj.scale.z));
    let factor = 1;
    const target = PROP_TARGET_HEIGHT.find(([re]) => re.test(obj.name));
    if (target) factor = Math.min(1, target[1] / Math.max(0.01, h));
    if (factor === 1 && (h > 10 || span > 40)) factor = Math.min(10 / h, 40 / span);
    const maxSpan = /^Runoff_Far_/i.test(obj.name) ? 60 : 24;
    factor = Math.min(factor, maxSpan / Math.max(0.01, span));
    if (factor < 0.995) {
      const base = bb.min.y * obj.scale.y;
      obj.scale.multiplyScalar(factor);
      obj.position.y += base * (1 - factor);
      obj.updateMatrix();
      propScaleDiagnostics.corrected++;
    }
    const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
    if (REMOVE_PROP_NAME.test(obj.name) || REMOVE_PROP_MAT.test(m?.name || '')) {
      obj.visible = false;
      propScaleDiagnostics.removedCategory++;
      return;
    }
    // After restoring physical scale, props with a destroyed aspect ratio
    // (flat 24 m slivers) are unrecoverable source-data errors: drop them.
    const finalH = size.y * Math.abs(obj.scale.y);
    const finalSpan = Math.max(size.x * Math.abs(obj.scale.x), size.z * Math.abs(obj.scale.z));
    if (!/^(PitLane|Runoff_Far)/i.test(obj.name) && (finalH < 0.6 || finalSpan / Math.max(0.01, finalH) > 8)) {
      obj.visible = false;
      propScaleDiagnostics.removedCategory++;
      return;
    }
    // A prop whose corrected footprint still sits on the driving surface is
    // misplaced in the source data: keep it off the chaussée.
    model.updateMatrixWorld(true);
    const center = bb.getCenter(new V()).applyMatrix4(obj.matrixWorld);
    const radius = Math.min(12, span * factor * 0.5);
    if (SAMPLES.length && center.y < 400) {
      const info = trackInfoAt(center.x, center.z, 0);
      const halfRoad = Math.max(4, (info.edgeR - info.edgeL) * 0.5 + 2.5);
      if (Math.abs(info.lateral) < halfRoad + radius && Math.abs(center.y - info.elevation) < 15) {
        obj.visible = false;
        propScaleDiagnostics.removedOnRoad++;
      }
    }
  });
}

// LibreCorsa exports its invisible physics/conform helpers as plain white meshes
// inside the same GLB. Rendering them produces the giant white wall along the
// circuit (Track_Collider_Wall_*) and white surfaces overlapping the tarmac,
// grass and kerbs (Track_Surface_*, Rail_Pit_Wall). Our collision & surface
// logic uses track_data.json, so these helpers must never be drawn.
const PHYSICS_HELPER_MESH = /^(Track_Collider_|Track_Surface_|Rail_Pit_Wall$)/;

// Les familles « far_* » (far_road, far_line, far_kerb, far_verge, far_rail_*)
// ne sont pas des maillages différents : le dump du GLB montre qu'elles ont
// exactement les mêmes bornes monde que les maillages proches avec 3 à 5 fois
// moins de sommets (ex. Road_Asphalt_00 : 10 234 sommets / far_road_00 : 2 212).
// Ce sont les LOD basse résolution des mêmes surfaces. Les maillages proches
// étant rendus à toute distance, superposer le LOD "far" ne produit qu'un double
// dessin et du z-fighting (le "décor déchiré" à l'horizon). On masque donc ces
// doublons, ainsi que terrain_woods_* qui est le calque de canopée superposé à
// la photo aérienne terrain_photo_* (deux textures pour le même sol).
const DUPLICATE_LOD_MESH = /^(far_(road|line|kerb|verge|rail_)|terrain_woods_)/i;

// Éléments du GLB source réellement corrompus ou orphelins (constatés dans le
// dump des nœuds, pas un masquage arbitraire) :
//  - Runoff_Far_* : 8 plaques uniques exportées avec des échelles brutes de 460
//    à 2 445 (au lieu de ~1) et des altitudes incohérentes (ex. Runoff_Far_beige
//    flotte à y ≈ 83 m au lieu du sol à ~290 m) → retirées ;
//  - billboard_1 : panneau publicitaire isolé à ~3 m au-dessus du sol, sans
//    pieds ni portique dans le GLB → retiré ;
//  - Grass_PitEdge : unique pavé de 198 × 13 × 115 m en béton clair posé en
//    travers de la voie des stands ; la voie réelle est PitLane_* + ground_near_*.
const BROKEN_SCENERY_MESH = /^(Runoff_Far_|billboard|Grass_PitEdge)/i;

// Grillage de sécurité : la texture d'origine « fence2 » (16_fence2.webp) est un
// aplat gris opaque sans transparence — le matériau d'origine produisait donc
// soit un voile plein, soit (avec alphaTest) un grillage invisible. On génère
// une vraie maille losange (chain-link) en shader. Les UV du GLB sont mesurées
// anisotropes dans le dump (≈ 0,45 m par unité en U le long du tracé, ≈ 1,25 m
// par unité en V sur la hauteur) : on les ramène en mètres avant de tisser la
// maille. Le filtrage par boîte (fwidth) évite le moiré : de près on voit les
// fils, de loin/rasant la maille devient un léger voile translucide.
let fenceWireMaterial = null;
function createFenceWireMaterial() {
  if (fenceWireMaterial) return fenceWireMaterial;
  fenceWireMaterial = new THREE.ShaderMaterial({
    name: 'catch_fence_wire', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
    uniforms: {
      color: { value: new THREE.Color(0xc4c9cc) },
      cell: { value: 0.36 }, wire: { value: 0.045 },
      uvScale: { value: new THREE.Vector2(0.45, 1.25) },
      fogColor: { value: scene.fog.color }, fogDensity: { value: scene.fog.density },
    },
    vertexShader: `
      varying vec2 vUv; varying float vFogDepth;
      void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vFogDepth = -mv.z; }`,
    fragmentShader: `
      uniform vec3 color; uniform float cell; uniform float wire; uniform vec2 uvScale;
      varying vec2 vUv;
      #include <common>
      #include <fog_pars_fragment>
      float wireCov(float coord, float fw, float hw) {
        // Couverture d'un pixel par un fil centré sur les entiers de coord.
        float dd = abs(fract(coord + 0.5) - 0.5);
        float f = max(fw, 1e-4);
        float lo = max(dd - f * 0.5, 0.0);
        float hi = min(dd + f * 0.5, hw);
        float crisp = clamp((hi - lo) / f, 0.0, 1.0);
        float avg = clamp(2.0 * hw, 0.0, 1.0);
        return mix(crisp, avg, smoothstep(0.6, 1.6, f));
      }
      void main(){
        vec2 m = vUv * uvScale;              // position en mètres le long du grillage
        vec2 d = vec2(m.x + m.y, m.x - m.y) / cell;
        vec2 fw = fwidth(d);
        float cx = wireCov(d.x, fw.x, wire);
        float cy = wireCov(d.y, fw.y, wire);
        float a = (1.0 - (1.0 - cx) * (1.0 - cy)) * 0.92;
        if (a < 0.01) discard;
        gl_FragColor = vec4(color, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return fenceWireMaterial;
}

// Portique de départ : dans le GLB, le panneau « Prop_StartLights_0 » (2,2 ×
// 1,2 m, matière dark_plastic) flotte à ~7 m au-dessus de la piste, à 15 m après
// la ligne : son portique n'a pas été exporté. On reconstruit la structure
// porteuse (2 poteaux + poutre treillis) aux coordonnées du panneau.
function buildStartGantry(root, panel) {
  panel.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(panel);
  const c = box.getCenter(new THREE.Vector3());
  const info = trackInfoAt(c.x, c.z, 0);
  const topY = box.max.y;
  const latL = info.edgeL - 1.2, latR = info.edgeR + 1.4;
  const groundY = info.p[1] - 0.8;
  const chordTop = topY + 0.55, chordBottom = box.min.y - 0.22;
  const grp = new THREE.Group();
  grp.name = 'StartGantry';
  grp.position.set(info.p[0], 0, info.p[2]);
  grp.rotation.y = -Math.atan2(info.right.z, info.right.x);
  const steel = new THREE.MeshStandardMaterial({ name: 'gantry_steel', color: 0x24282d, metalness: 0.62, roughness: 0.5, envMapIntensity: 0.85 });
  const addBox = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), steel);
    m.position.set(x, y, z); m.castShadow = false; m.receiveShadow = false; grp.add(m); return m;
  };
  const span = latR - latL + 0.7, midLat = (latL + latR) * 0.5;
  addBox(span, 0.5, 0.55, midLat, chordTop, 0);            // poutre treillis supérieure
  addBox(span, 0.16, 0.22, midLat, chordBottom, 0);        // membrure inférieure
  const postH = chordTop + 0.25 - groundY;
  for (const lat of [latL, latR]) {
    addBox(0.34, postH, 0.34, lat, groundY + postH * 0.5, 0);
    addBox(0.5, 0.22, 0.7, lat, groundY + 0.11, 0);        // embase
    // diagonale de contreventement entre poteau et membrure
    const y1 = chordBottom + 0.1, y2 = chordTop - 0.25;
    const len = Math.hypot(y2 - y1, 0.9);
    const d = addBox(0.12, len, 0.12, lat + (lat === latL ? 0.42 : -0.42) * 0, (y1 + y2) * 0.5, 0);
    d.rotation.z = (lat === latL ? 1 : -1) * 0.55;
  }
  root.add(grp);
}

// Sol de secours : les tuiles d'herbe / terrain exportées présentent des trous
// (corridor découpé autour du tracé plus large que le bord de l'herbe à
// l'intérieur de certains virages : ex. à s ≈ 12 000, aucun maillage entre 58 et
// 70 m du centre → le ciel orangé apparaissait comme une « plaque orange »).
// Ce ruban d'herbe continu suit le profil laser de chaque côté de la piste et
// passe 0,26 à 3,2 m SOUS le sol existant : invisible là où le décor est présent,
// il bouche les trous sans recouvrir la chaussée ni créer de z-fighting.
function buildGroundUnderlay() {
  const n = SAMPLES.length;
  if (!n) return null;
  const baseMat = groundMaterials.find(m => m.name === 'ground_grass') || groundMaterials[0];
  const tileM = baseMat?.userData?.groundDetail?.tileM || 3.0;
  const mat = new THREE.MeshStandardMaterial({
    name: 'ground_underlay', color: new THREE.Color(0.68, 1.38, 0.47),
    map: baseMat?.map || null, roughness: 1.0, metalness: 0, envMapIntensity: 0.28,
  });
  const OFFS = [0.9, 4.5, 10, 19, 32, 50, 70]; // m au-delà du bord d'asphalte
  const COLS = OFFS.length;
  const verts = [], uvs = [], idx = [];
  for (let i = 0; i < n; i++) {
    const q = SAMPLES[i];
    const L = Math.hypot(q.t[0], q.t[2]) || 1;
    const rx = -q.t[2] / L, rz = q.t[0] / L; // droite conducteur
    const edgeL = boundAt('left', q.s), edgeR = boundAt('right', q.s);
    const yL = profHeight(q.yProf, edgeL), yR = profHeight(q.yProf, edgeR);
    const a = SAMPLES[(i - 3 + n) % n], b = SAMPLES[(i + 3) % n];
    const h1 = Math.atan2(a.t[0], a.t[2]), h2 = Math.atan2(b.t[0], b.t[2]);
    let dh = h2 - h1; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    const ds = Math.max(1, ((b.s - a.s) + TRACK_LENGTH) % TRACK_LENGTH);
    const R = Math.abs(dh) > 1e-4 ? ds / Math.abs(dh) : 1e6;
    // dh > 0 : le cap augmente → virage à gauche → l'intérieur est à gauche.
    const floorL = Math.min(edgeL - 0.6, -0.80 * R);
    const ceilR = Math.max(edgeR + 0.6, 0.80 * R);
    for (let j = 0; j < COLS; j++) {
      const d = OFFS[j];
      const latL = Math.max(edgeL - d, floorL);
      const latR = Math.min(edgeR + d, ceilR);
      const yl = yL - Math.min(3.2, 0.26 + 0.042 * Math.abs(edgeL - latL));
      const yr = yR - Math.min(3.2, 0.26 + 0.042 * Math.abs(latR - edgeR));
      verts.push(q.p[0] + rx * latL, yl, q.p[2] + rz * latL, q.p[0] + rx * latR, yr, q.p[2] + rz * latR);
      uvs.push(latL / tileM, q.s / tileM, latR / tileM, q.s / tileM);
    }
  }
  const rowW = COLS * 2;
  for (let i = 0; i < n; i++) {
    const i2 = (i + 1) % n;
    for (const base of [0, COLS]) {
      for (let j = 0; j < COLS - 1; j++) {
        const a = i * rowW + base + j, b = i2 * rowW + base + j;
        const c = i2 * rowW + base + j + 1, d = i * rowW + base + j + 1;
        idx.push(a, b, c, a, c, d);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Ground_Underlay';
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = true;
  mesh.renderOrder = -1;
  scene.add(mesh);
  return mesh;
}

function configureTrackMaterials(root) {
  normalizeTrackProps(root);
  const fenceMat = createFenceWireMaterial();
  let gantryBuilt = false;
  root.traverse((obj) => {
    if (PHYSICS_HELPER_MESH.test(obj.name)) {
      obj.visible = false;
      obj.layers.disableAll();
      obj.layers.enable(1);
      return;
    }
    if (DUPLICATE_LOD_MESH.test(obj.name)) {
      propScaleDiagnostics.removedDuplicates++;
      obj.visible = false;
      obj.layers.disableAll();
      obj.layers.enable(1);
      return;
    }
    if (BROKEN_SCENERY_MESH.test(obj.name)) {
      propScaleDiagnostics.removedCategory++;
      obj.visible = false;
      obj.layers.disableAll();
      obj.layers.enable(1);
      return;
    }
    if (!obj.isMesh || !obj.material || !obj.visible) return;
    // Le panneau de départ est conservé : on lui reconstruit son portique.
    if (obj.name === 'Prop_StartLights_0' && !gantryBuilt) {
      gantryBuilt = true;
      buildStartGantry(root, obj);
    }
    // Le grillage reçoit un matériau shader dédié (vraie maille, pas de voile).
    if (obj.material.name === 'catch_fence_mesh') {
      obj.material = fenceMat;
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = true;
      return;
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    obj.castShadow = false;
    obj.receiveShadow = /Road_|Runoff|Grass|ground|terrain|Kerb|Line/.test(obj.name);
    obj.frustumCulled = true;
    for (const m of mats) {
      // Les dalles suivantes d'un même asphalte reprennent le matériau déjà refait.
      const refait = asphaltes.get(m);
      if (refait) { obj.material = Array.isArray(obj.material) ? obj.material.map(x => x === m ? refait : x) : refait; continue; }
      if (!m.userData._patched) {
        m.userData._patched = true;
        if (m.map) {
          m.map.anisotropy = 8;
          m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
        }
        if (/asphalt|concrete|brick/i.test(m.name)) {
          // Clean, coherent tarmac: neutral grey with morning-dew clearcoat,
          // clearly separated from green grass and white lane markings.
          const baseCol = m.color ? m.color.clone() : new THREE.Color(0xbbbbbb);
          if (/asphalt/i.test(m.name)) baseCol.multiplyScalar(0.92);
          else baseCol.multiplyScalar(0.84);
          const pm = new THREE.MeshPhysicalMaterial({
            name: m.name, color: baseCol, map: m.map,
            normalMap: m.normalMap, normalScale: m.normalScale,
            roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap,
            aoMap: m.aoMap, aoMapIntensity: m.aoMapIntensity,
            emissive: m.emissive, emissiveMap: null, emissiveIntensity: 0,
            vertexColors: m.vertexColors, transparent: m.transparent, opacity: m.opacity,
            alphaTest: m.alphaTest, side: m.side, flatShading: m.flatShading,
            roughness: /asphalt/i.test(m.name) ? 0.68 : 0.72, metalness: 0.02,
            envMapIntensity: 1.0,
            clearcoat: /asphalt/i.test(m.name) ? 0.58 : 0.26,
            clearcoatRoughness: /asphalt/i.test(m.name) ? 0.24 : 0.2,
          });
          roadMaterials.push(pm);
          asphaltes.set(m, pm);
          if (Array.isArray(obj.material)) obj.material = obj.material.map(x => x === m ? pm : x);
          else obj.material = pm;
        } else if (/road_line_paint|kerb_paint|kerb_concrete|kerb_rows/i.test(m.name)) {
          m.roughness = 0.58;
          m.envMapIntensity = 1.1;
          m.polygonOffset = true;
          m.polygonOffsetFactor = -2;
          m.polygonOffsetUnits = -2;
          if (/road_line_paint/.test(m.name)) m.color.setRGB(1.0, 1.0, 0.98);
          paintMaterials.push(m);
        } else if (/^ground_/.test(m.name)) {
          // The grass/bank/forest detail photos are stored only in emissiveTexture
          // with a black emissiveFactor. Move that photo to the base colour map and
          // clear emissiveMap so the two textures never overlap or double-blend.
          if (!m.map && m.emissiveMap) {
            m.map = m.emissiveMap;
            m.map.colorSpace = THREE.SRGBColorSpace;
            m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
            m.map.anisotropy = 16;
            m.map.needsUpdate = true;
          }
          m.emissiveMap = null;
          m.emissive.setHex(0x000000);
          m.roughness = 0.98;
          m.envMapIntensity = 0.45;
          // La texture réelle est de la paille sèche (straw) : on la teinte en
          // vert prairie lisible sans néon, différenciée herbe / talus / sous-bois.
          if (/grass/.test(m.name)) m.color.setRGB(0.70, 1.46, 0.48);
          else if (/bank/.test(m.name)) m.color.setRGB(0.62, 1.2, 0.44);
          else m.color.setRGB(0.6, 1.05, 0.42);
          m.polygonOffset = true;
          m.polygonOffsetFactor = -1;
          m.polygonOffsetUnits = -1;
          m.needsUpdate = true;
          groundMaterials.push(m);
        } else if (/^terrain_/.test(m.name)) {
          // Distant aerial photo tiles: keep only their base map (never stack the
          // bank/canopy emissive photo on top) and push them behind roadside grass.
          m.emissiveMap = null;
          m.emissive.setHex(0x000000);
          m.color.setRGB(0.82, 0.88, 0.80);
          m.roughness = 0.98;
          m.envMapIntensity = 0.45;
          m.polygonOffset = true;
          m.polygonOffsetFactor = 2;
          m.polygonOffsetUnits = 2;
          m.needsUpdate = true;
        } else if (/skid_decal|seal_decal|graffiti_decal|lane_decal/i.test(m.name)) {
          // Decals sit just above the tarmac without z-fighting or blending into it
          m.envMapIntensity = 1.0;
          m.roughness = 0.68;
          m.polygonOffset = true;
          m.polygonOffsetFactor = -3;
          m.polygonOffsetUnits = -3;
          m.depthWrite = false;
        } else if (/armco_/i.test(m.name)) {
          m.metalness = /steel/.test(m.name) ? 0.72 : 0.25;
          m.roughness = /steel/.test(m.name) ? 0.38 : 0.48;
          m.envMapIntensity = 1.15;
        } else if (/tyre_wall|fence_cloth|post_/i.test(m.name)) {
          m.envMapIntensity = 0.45;
          m.roughness = 0.9;
          if (m.name === 'post_concrete') {
            // Poteaux béton du grillage : gris béton mat (ils étaient blancs).
            m.color.setRGB(0.42, 0.43, 0.42);
          }
          if (m.name === 'fence_cloth') {
            // Bâche publicitaire claire : teinte plus neutre et mate pour ne pas
            // ressortir comme un panneau blanc dans le paysage.
            m.color.setRGB(0.38, 0.4, 0.38);
          }
          m.needsUpdate = true;
        } else {
          m.envMapIntensity = 0.85;
        }
      }
      // ground_bank / ground_forest / grass fields have no UVs in the GLB:
      // build real-world tiled UVs from the mesh scale and LibreCorsa's tileM.
      if (/^ground_/.test(m.name) && !obj.geometry.attributes.uv) {
        const tileM = m.userData.groundDetail?.tileM || 2.8;
        const pos = obj.geometry.attributes.position;
        const uv = new Float32Array(pos.count * 2);
        const sx = obj.scale.x || 1, sz = obj.scale.z || 1;
        for (let i = 0; i < pos.count; i++) {
          uv[i * 2] = pos.getX(i) * sx / tileM;
          uv[i * 2 + 1] = pos.getZ(i) * sz / tileM;
        }
        obj.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      }
    }
    if (obj.geometry) obj.geometry.computeBoundingSphere();
  });
  buildGroundUnderlay();
}

function configureForest(root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.frustumCulled = true;
    if (obj.isInstancedMesh) obj.computeBoundingSphere();
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m.userData._forestPatched) continue;
      m.userData._forestPatched = true;
      if (m.map) { m.map.anisotropy = 4; m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; }
      if (/tree_leaves|tree_impostor/.test(m.name)) {
        // Feuillages mats et profonds : l'ancien réglage (roughness 0,40,
        // envMapIntensity 1,45, émissif vert) transformait la canopée lointaine
        // en une frange blanche déchiquetée à l'horizon.
        m.roughness = 0.94;
        m.metalness = 0;
        m.envMapIntensity = 0.22;
        m.emissive = new THREE.Color(0x000000);
        m.emissiveIntensity = 0;
        m.alphaTest = /impostor/.test(m.name) ? 0.50 : 0.62;
        m.side = THREE.DoubleSide;
      } else if (/tree_bark/.test(m.name)) {
        m.roughness = 0.95;
        m.metalness = 0;
        m.envMapIntensity = 0.2;
      } else if (/dry_grass/.test(m.name)) {
        // Teinte prairie naturelle sur les vraies touffes instanciées, assortie
        // à la texture du sol (l'ancien 0,72/1,38/0,56 virait au vert néon).
        m.color.setRGB(0.58, 1.02, 0.46);
        m.roughness = 0.9;
        m.envMapIntensity = 0.35;
        m.alphaTest = 0.42;
        m.side = THREE.DoubleSide;
      } else {
        m.envMapIntensity = 0.3;
        if (m.alphaTest > 0) m.side = THREE.DoubleSide;
      }
      m.needsUpdate = true;
    }
  });
  // Collect all LOD tiles: each tile's userData.from / .until defines the exact
  // camera-distance band where that LOD is meant to be displayed (LibreCorsa scheme).
  const lods = (root.children.length === 1 && root.children[0].children.length > 100)
    ? root.children[0].children : root.children;
  const mat = new THREE.Matrix4();
  for (const child of lods) {
    const ud = child.userData || {};
    if (ud.level === undefined) continue;
    const pts = [];
    child.traverse((m) => {
      if (!m.isInstancedMesh) return;
      const stride = Math.max(1, Math.floor(m.count / 24));
      for (let i = 0; i < m.count; i += stride) {
        m.getMatrixAt(i, mat);
        pts.push(new THREE.Vector3(mat.elements[12], mat.elements[13], mat.elements[14]));
      }
    });
    const center = new THREE.Vector3();
    if (pts.length) {
      for (const p of pts) center.add(p);
      center.divideScalar(pts.length);
    } else child.getWorldPosition(center);
    let rad = 20;
    for (const p of pts) rad = Math.max(rad, Math.hypot(p.x - center.x, p.z - center.z) + 10);
    forestGroups.push({ group: child, center, radius: rad, level: ud.level,
      from: ud.from ?? 0, until: ud.until ?? 1500 });
  }
}

let distanceForet = 1300;
const tmpSphere = new THREE.Sphere();
const frustum = new THREE.Frustum();
const projScreen = new THREE.Matrix4();
function updateForestLOD(camPos) {
  if (!forestGroups.length) return;
  projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projScreen);
  for (const fg of forestGroups) {
    const dx = fg.center.x - camPos.x, dz = fg.center.z - camPos.z;
    const dist = Math.max(0, Math.hypot(dx, dz) - fg.radius * 0.55);
    tmpSphere.set(fg.center, fg.radius);
    const visible = frustum.intersectsSphere(tmpSphere);
    fg.group.visible = visible && dist >= fg.from && dist < Math.min(fg.until, distanceForet);
  }
}

// -----------------------------
// Sun / sky from menu settings
// -----------------------------
function applySun() {
  const p = SUN_PRESETS[sessionCfg.sunPreset] || SUN_PRESETS.lever;
  const el = THREE.MathUtils.degToRad(p.elevation);
  const az = THREE.MathUtils.degToRad(p.azimuth);
  const dir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
  skyUniforms.sunDir.value.copy(dir);
  skyUniforms.top.value.setHex(p.top);
  skyUniforms.mid.value.setHex(p.mid);
  skyUniforms.bot.value.setHex(p.bot);
  skyUniforms.sunCol.value.setHex(p.sunCol);
  skyUniforms.sunPower.value = p.sunPower;
  sun.color.setHex(p.sun);
  sun.intensity = p.sunIntensity;
  hemi.color.setHex(p.hemiSky);
  hemi.groundColor.setHex(p.hemiGround);
  hemi.intensity = p.hemiIntensity;
  scene.fog.color.setHex(p.fog);
  renderer.toneMappingExposure = p.exposure;
  for (const m of roadMaterials) {
    // Asphalte humide du petit matin : le clearcoat pilote les reflets du soleil.
    m.clearcoat = p.clearcoat * 0.16;
    m.clearcoatRoughness = p.clearcoatRough;
    m.envMapIntensity = 0.3 * p.env;
  }
  ombrer(dir);
  for (const m of paintMaterials) m.envMapIntensity = 1.15 * p.env;
  for (const m of groundMaterials) m.envMapIntensity = 0.85 * p.env;
  if (car.mesh) car.mesh.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || m.envMapIntensity === undefined) continue;
      // Les matériaux déjà réglés par voiture (peinture, vernis, feux) suivent
      // l'ambiance sans perdre leur éclat.
      const base = m.userData._sunBaseEnv ?? (m.userData._sunBaseEnv = m.envMapIntensity);
      m.envMapIntensity = base * p.env;
    }
  });
  return dir;
}
let sunDir = new THREE.Vector3(0.5, 0.14, -0.85).normalize();

// -----------------------------
// Menu 3D GT3 showcase
// -----------------------------
const showcaseCars = {};
const showcasePlatform = new THREE.Group();
let previewTarget = new THREE.Vector3(0, 0.7, 0);
let showcaseAngle = 0;

function initPreviewScene() {
  previewScene.add(new THREE.HemisphereLight(0xdbeaff, 0x4a5e42, 1.15));
  const key = new THREE.DirectionalLight(0xffd7a0, 3.6);
  key.position.set(6, 7, 8);
  previewScene.add(key);
  const rim = new THREE.DirectionalLight(0x8fc8ff, 1.7);
  rim.position.set(-7, 4, -6);
  previewScene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(16, 64),
    new THREE.MeshStandardMaterial({ color: 0x1d2820, roughness: 0.52, metalness: 0.15, envMapIntensity: 0.8 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  showcasePlatform.add(floor);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(9.6, 9.72, 96),
    new THREE.MeshBasicMaterial({ color: 0x9be15d, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.01;
  showcasePlatform.add(ring);

  previewScene.add(showcasePlatform);
  layoutShowcase();
  resizePreview();
}

function layoutShowcase() {
  if (!showcaseCars[selectedCar]) {
    showcaseCars[selectedCar] = makeGT3Car(selectedCar);
    showcasePlatform.add(showcaseCars[selectedCar]);
  }
  for (const [key, obj] of Object.entries(showcaseCars)) obj.visible = key === selectedCar;
}

function updateShowcase(dt, now) {
  if (menu.classList.contains('hidden')) return;
  showcasePlatform.rotation.y = 0.6 + now * 0.00022;
  previewTarget.set(0, 0.68, 0);
  previewCamera.position.set(0, 2.1, previewCamera.aspect < 1.2 ? 10.5 : 8.2);
  previewCamera.lookAt(previewTarget);
  previewRenderer.render(previewScene, previewCamera);
}

function resizePreview() {
  const r = previewCanvas.getBoundingClientRect();
  if (r.width < 10 || r.height < 10) return;
  previewRenderer.setSize(r.width, r.height, false);
  previewCamera.aspect = r.width / r.height;
  previewCamera.updateProjectionMatrix();
}

// -----------------------------
// Driving car & state
// -----------------------------
const state = {
  mode: 'menu', // 'menu' | 'driving' | 'paused' | 'ended'
  cameraMode: 'chase',
  lap: 1, completedLaps: 0,
  lapStartTime: 0, bestLap: Infinity, sessionStart: 0,
  sector: 1, lastS: 0, shake: 0,
};
// Horloge de simulation (ms) : n'avance que pendant la conduite. En pause, elle
// est gelée, donc chronos de tour, temps de session et durée restent exacts.
let simNow = 0;

const car = {
  mesh: null, pos: new THREE.Vector3(), speed: 0, heading: 0,
  steer: 0, throttle: 0, brake: 0, handbrake: 0,
  yawRate: 0, wheelAngle: 0, rpm: 900, gear: 1,
  inPit: false, pitHint: -1, sampleHint: 0, wallContact: false,
  reverse: false, stopHold: 0,
  dyn: nouvelEtat(),            // état physique complet (voir physique.js)
  solTangage: 0, solRoulis: 0,  // inclinaison du sol sous les quatre roues, filtrée
};
let reliquat = 0;               // temps réel pas encore simulé (s)
let capCamera = 0;              // cap suivi par la caméra (retard volontaire)

const keys = {};

// Neutralise toutes les entrées : utilisée à l'ouverture / fermeture de la pause
// et quand la fenêtre perd le focus, pour qu'aucune touche maintenue ni aucune
// direction / accélération fantôme ne survive.
function clearInputs() {
  for (const k in keys) keys[k] = false;
  car.throttle = 0; car.brake = 0; car.handbrake = 0;
}

window.addEventListener('keydown', (e) => {
  // Échap : bascule UNIQUEMENT entre conduite et pause. Les répétitions de
  // touche (maintien) sont ignorées pour ne jamais enchaîner deux transitions.
  if (e.code === 'Escape') {
    e.preventDefault();
    if (e.repeat) return;
    if (state.mode === 'driving') pauseDriving();
    else if (state.mode === 'paused') resumeDriving();
    else if (state.mode === 'ended') showMenu();
    return;
  }
  // Toute autre répétition automatique est ignorée (pas de ré-armement d'une
  // touche relâchée, pas de double bascule caméra, etc.).
  if (e.repeat) return;
  if (state.mode === 'paused') {
    if (e.code === 'Enter') { e.preventDefault(); resumeDriving(); }
    return;
  }
  if (state.mode === 'menu' || state.mode === 'ended') {
    if (e.code === 'Enter' && state.mode === 'menu') startBtn.click();
    return;
  }
  // À partir d'ici : mode conduite uniquement.
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyC') {
    state.cameraMode = state.cameraMode === 'chase' ? 'hood' : state.cameraMode === 'hood' ? 'tv' : 'chase';
    // Repositionne immédiatement la caméra sur la nouvelle vue.
    camSnap = true;
    updateHUD();
    return;
  }
  if (e.code === 'KeyR') { modules.replacer(); return; }
  // Seules les touches de conduite sont mémorisées (pas de résidu C / R).
  keys[e.code] = true;
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { if (state.mode === 'driving' || state.mode === 'paused') clearInputs(); });

function spawnCar(type) {
  if (car.mesh) scene.remove(car.mesh);
  car.mesh = makeGT3Car(type);
  scene.add(car.mesh);
  resetCar();
}

function resetCar() {
  // Start on the real grid just before the start line (s = TRACK_LENGTH - 28 m)
  const g = sampleAtS(TRACK_LENGTH - 28);
  car.pos.copy(g.p).addScaledVector(g.right, 2.2);
  car.pos.y = g.p.y + 0.45;
  car.heading = Math.atan2(g.tangent.x, g.tangent.z);
  car.speed = 0; car.yawRate = 0; car.steer = 0; car.throttle = 0; car.brake = 0; car.wheelAngle = 0;
  car.inPit = false; car.pitHint = -1; car.sampleHint = 0; car.wallContact = false;
  car.reverse = false; car.stopHold = 0; car.handbrake = 0;
  placerDynamique();
  state.lap = 1; state.completedLaps = 0; state.sector = 1;
  state.lastS = TRACK_LENGTH - 28;
  state.lapStartTime = simNow;
  state.sessionStart = simNow;
  state.bestLap = Infinity;
  camSnap = true;
  modules.remiseAZero();
  syncCarMesh();
}

// Recopie la position posée à la main (départ, reset) dans l'état physique.
// Pose la voiture à l'abscisse s du circuit, à la vitesse v, décalée de lat (m, positif à droite).
function placerSur(s, v = 0, lat = 0) {
  const g = sampleAtS(s);
  car.pos.copy(g.p).addScaledVector(g.right, lat);
  car.heading = Math.atan2(g.tangent.x, g.tangent.z); car.speed = v; car.reverse = false;
  car.sampleHint = Math.round(s / TRACK_LENGTH * SAMPLES.length) % SAMPLES.length;
  state.lastS = s; placerDynamique(); camSnap = true; syncCarMesh();
}

function placerDynamique() {
  car.dyn = nouvelEtat();
  car.dyn.x = car.pos.x; car.dyn.z = car.pos.z;
  car.dyn.cap = car.heading; car.dyn.vx = car.speed;
  reliquat = 0; capCamera = car.heading;
  const sol = assietteSol();
  car.pos.y = sol.y + 0.42; car.solTangage = sol.tangage; car.solRoulis = sol.roulis;
}

// Plan moyen du sol sous les quatre roues. Repère : avant = (sin h, cos h),
// gauche = (cos h, -sin h). tangage > 0 : ça monte ; roulis > 0 : gauche plus haute.
const EMP = 1.35, VOIE = 0.85;
function assietteSol() {
  const s = Math.sin(car.heading), c = Math.cos(car.heading);
  const y = (av, ga) => groundHeightAt(car.pos.x + s * av + c * ga, car.pos.z + c * av - s * ga, car.sampleHint).y;
  const avG = y(EMP, VOIE), avD = y(EMP, -VOIE), arG = y(-EMP, VOIE), arD = y(-EMP, -VOIE);
  return {
    y: (avG + avD + arG + arD) / 4,
    tangage: Math.atan2((avG + avD - arG - arD) / 2, 2 * EMP),
    roulis: Math.atan2((avG + arG - avD - arD) / 2, 2 * VOIE),
  };
}

function syncCarMesh() {
  if (!car.mesh) return;
  car.mesh.position.copy(car.pos);
  // car.pos.y = sol + 0,42 m ; les GLB ont leur origine au bas des pneus.
  car.mesh.position.y -= car.mesh.userData.groundLift ?? 0.42;
  // Le châssis (et donc les roues) épouse exactement le sol…
  car.mesh.rotation.order = 'YXZ';
  car.mesh.rotation.set(-car.solTangage, car.heading, car.solRoulis);
  // … et seule la caisse bouge sur ses suspensions : elle plonge au freinage,
  // s'assoit à l'accélération et penche vers l'extérieur du virage.
  const caisse = car.mesh.userData.caisse ?? (car.mesh.userData.caisse = car.mesh.getObjectByName('body') || null);
  if (caisse) caisse.rotation.set(car.dyn.tangage, 0, car.dyn.roulis);
  // Angle réel des roues (l'ancien affichage braquait à 17° quand 1° suffisait).
  animateGT3Wheels(car.mesh, car.wheelAngle, car.dyn.angleRoue / 0.5, car.brake);
}

// -----------------------------
// Physics (real elevation, banking, slopes, walls, pit lane)
// -----------------------------
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// Contact avec le rail (ou le mur des stands). La vitesse est décomposée : la part qui
// pousse vers le rail rebondit légèrement, l'autre frotte. Le cap n'est jamais imposé
// d'un coup : la voiture s'aligne progressivement et ne se retrouve plus de travers.
function resolveWalls(g, h) {
  const info = g.info, pit = g.pit, e = car.dyn;
  const nearPitGate = info.s > TRACK_LENGTH - 380 || info.s < 320;
  const usePit = nearPitGate && pit.dist < PIT_WIDTH * 0.45 && info.lateral > info.edgeR - 1.0;
  const ref = usePit ? pit : info;
  const capPiste = Math.atan2(ref.tangent.x, ref.tangent.z);
  const ecart = wrapAngle(e.cap - capPiste);
  const col = car.mesh?.userData?.collision;
  const marge = (col?.halfWidth ?? 1.07) * Math.abs(Math.cos(ecart)) + (col?.halfLength ?? 2.4) * Math.abs(Math.sin(ecart)) + 0.08;
  const limG = usePit ? -PIT_WIDTH * 0.5 + marge : info.wallL + marge;
  const limD = usePit ? PIT_WIDTH * 0.5 - marge : info.wallR - marge;
  const lat = ref.lateral;
  if (limG > limD || (lat >= limG && lat <= limD)) { car.wallContact = false; return false; }
  const cote = lat > limD ? 1 : -1;                 // 1 : rail de droite
  const nx = ref.right.x * cote, nz = ref.right.z * cote;
  const pen = Math.min(0.5, cote > 0 ? lat - limD : limG - lat);
  e.x -= nx * pen; e.z -= nz * pen;
  const s = Math.sin(e.cap), c = Math.cos(e.cap);
  let wx = s * e.vx + c * e.vy, wz = c * e.vx - s * e.vy;
  const vn = wx * nx + wz * nz;
  if (vn > 0) {
    if (!car.wallContact) modules.impact(vn);
    wx -= nx * vn * 1.25; wz -= nz * vn * 1.25;
    const perte = car.wallContact ? 1 : Math.max(0.6, 1 - vn * 0.035);
    wx *= perte; wz *= perte;
    if (!car.wallContact) state.shake = Math.min(1, state.shake + 0.1 + vn * 0.06);
  }
  const frot = Math.pow(0.8, h); wx *= frot; wz *= frot;
  const sens = Math.abs(ecart) > Math.PI / 2 ? wrapAngle(ecart - Math.PI) : ecart;
  e.cap -= sens * Math.min(1, h * 5);
  e.lacet *= Math.pow(0.02, h);
  const s2 = Math.sin(e.cap), c2 = Math.cos(e.cap);
  e.vx = wx * s2 + wz * c2; e.vy = wx * c2 - wz * s2;
  car.wallContact = true;
  return true;
}

// Un pas de simulation de durée fixe : même résultat à 30, 60 ou 144 images/s.
const PAS_JEU = 1 / 120;
function pasDeJeu(cmd) {
  const h = PAS_JEU, V = ficheVoiture(), e = car.dyn;
  const g = groundHeightAt(car.pos.x, car.pos.z, car.sampleHint);
  const info = g.info, pit = g.pit;
  car.sampleHint = info.idx; car.pitHint = pit.idx;
  const pitZone = info.s > PIT_ENTRY_S - 150 || info.s < PIT_EXIT_S + 150;
  car.inPit = pitZone && pit.dist < PIT_WIDTH * 0.45 && info.lateral > info.edgeR - 1.0;
  const surPiste = info.lateral > info.edgeL - 1.0 && info.lateral < info.edgeR + 1.0;
  const herbe = !surPiste && !car.inPit;

  car.throttle += (cmd.gaz - car.throttle) * Math.min(1, h * 6);
  car.brake += (cmd.frein - car.brake) * Math.min(1, h * 9);
  car.handbrake = cmd.freinMain;

  // Marche arrière : frein maintenu 0,3 s à l'arrêt ; accélérer la quitte.
  if (!car.reverse) {
    if (cmd.frein > 0.3 && cmd.gaz < 0.1 && Math.abs(e.vx) < 0.35) {
      car.stopHold += h;
      if (car.stopHold > 0.3) { car.reverse = true; car.stopHold = 0; }
    } else car.stopHold = 0;
  } else if (cmd.gaz > 0.1 && e.vx > -0.35) car.reverse = false;

  let gaz = car.reverse ? car.brake : car.throttle, frein = car.reverse ? car.throttle : car.brake;
  if (gaz < 0.02) gaz = 0;
  if (car.inPit && Math.abs(e.vx) > 80 / 3.6) { gaz = 0; frein = Math.max(frein, 0.5); }
  const pente = info.slope * Math.cos(wrapAngle(e.cap - Math.atan2(info.tangent.x, info.tangent.z)));
  const sol = { herbe, pente, adherence: modules.adherence(info.s), aide: sessionCfg.aide };
  const ordre = { gaz, frein, direction: cmd.direction, freinMain: cmd.freinMain, marcheArriere: car.reverse };
  for (let t = 0; t < h - 1e-9; t += PAS) avancer(e, V, ordre, sol, PAS);
  car.pos.x = e.x; car.pos.z = e.z; car.heading = e.cap;
  resolveWalls(groundHeightAt(e.x, e.z, car.sampleHint), h);

  // Recopie vers l'affichage.
  car.pos.x = e.x; car.pos.z = e.z; car.heading = e.cap;
  car.speed = e.vx; car.yawRate = e.lacet; car.steer = e.volant;
  car.wheelAngle += e.vx * h / (car.mesh?.userData?.wheelRadius ?? 0.35);
  const plan = assietteSol(), k = 1 - Math.exp(-h * 18);
  car.pos.y += (plan.y + 0.42 - car.pos.y) * (1 - Math.exp(-h * 30));
  car.solTangage += (plan.tangage - car.solTangage) * k;
  car.solRoulis += (plan.roulis - car.solRoulis) * k;
  capCamera += wrapAngle(e.cap + (Math.abs(e.vx) > 4 ? 0.5 * Math.atan2(e.vy, Math.abs(e.vx)) : 0) - capCamera) * (1 - Math.exp(-h * 7));
  simNow += h * 1000;
  modules.pas(h, info, herbe);
}

// Clavier, puis manette et départ de course via modules.js.
function lireCommandes() {
  return modules.commandes({
    gaz: keys['KeyW'] || keys['ArrowUp'] ? 1 : 0,
    frein: keys['KeyS'] || keys['ArrowDown'] ? 1 : 0,
    direction: (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) - (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0),
    freinMain: keys['Space'] ? 1 : 0,
  });
}

function update(dt, realDt = dt) {
  // Simulation strictement gelée hors du mode conduite (pause, menu, fin).
  if (!(state.mode === 'driving' || (state.mode === 'paused' && modules.enLigne)) || !worldReady) return;
  const cmd = lireCommandes();
  reliquat += Math.min(0.25, Math.max(0, realDt));
  let fait = 0;
  while (reliquat >= PAS_JEU - 1e-9 && fait < 30) { pasDeJeu(cmd); reliquat -= PAS_JEU; fait++; }
  if (!fait) return;
  const g2 = groundHeightAt(car.pos.x, car.pos.z, car.sampleHint);

  // Tours et secteurs : voir chrono.js.
  const curS = g2.info.s;
  state.lastS = curS;
  const sector = curS < trackData.sectors[1].endS ? 1 : curS < trackData.sectors[2].endS ? 2 : 3;
  state.sector = sector;

  if (sessionCfg.durationMin > 0 && simNow - state.sessionStart > sessionCfg.durationMin * 60000) {
    endSession('TEMPS ÉCOULÉ');
  }

  updateDrivetrain();
  syncCarMesh();
  updateCamera(dt);
  updateHUD();
  modules.image(dt);
}

function updateDrivetrain() {
  if (car.reverse) {
    // Rapport de marche arrière (affiché « R ») : régime de rappel modéré.
    car.gear = -1;
    car.rpm = Math.floor(1050 + Math.abs(car.speed) * 380 + car.brake * 900);
    return;
  }
  const driv = transmission(ficheVoiture(), Math.abs(car.speed), car.throttle);
  car.gear = driv.gear;
  car.rpm = Math.floor(driv.rpm + car.throttle * 250);
  if (Math.abs(car.speed) * 3.6 < 2) {
    car.gear = 0;
    car.rpm = 950 + Math.floor(car.throttle * 2200);
  }
}

function checkSessionEnd() {
  if (sessionCfg.laps > 0 && state.completedLaps >= sessionCfg.laps) endSession('DISTANCE ATTEINTE');
}

function endSession(reason) {
  state.mode = 'ended';
  $('endTitle').textContent = reason;
  $('endLaps').textContent = String(state.completedLaps);
  $('endBest').textContent = isFinite(state.bestLap) ? formatTime(state.bestLap) : '--:--.---';
  const total = simNow - state.sessionStart;
  $('endTotal').textContent = formatTime(total);
  sessionEnd.classList.remove('hidden');
}

// -----------------------------
// Camera
// -----------------------------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let camSnap = true; // recadrage immédiat (changement de caméra, départ, reset, reprise)
// Paramètres de la caméra poursuite : la voiture reste entière dans le tiers
// inférieur du cadre (jamais coupée au bas de l'image) et la piste occupe le
// centre / la moitié haute du champ.
const CHASE_CAM = { dist: 9.0, distFast: 2.0, height: 2.75, heightFast: 0.45, lookAhead: 7.2, lookAheadFast: 7.5, lookUp: 0.95, lookUpFast: 0.2, fov: 56, fovFast: 7, side: 0.55, stiff: 7 };
function updateCamera(dt) {
  // En poursuite, la caméra suit un cap retardé : on voit la voiture se mettre en glisse.
  const cap = state.cameraMode === 'chase' ? capCamera : car.heading;
  const forward = new THREE.Vector3(Math.sin(cap), 0, Math.cos(cap));
  const right = new THREE.Vector3(Math.cos(cap), 0, -Math.sin(cap));
  const up = new THREE.Vector3(0, 1, 0);
  let targetPos, targetLook, stiffness = 6;

  if (state.cameraMode === 'hood') {
    const ud = car.mesh?.userData || {};
    const hoodY = ud.hoodCamY ?? 0.6;
    const hoodZ = ud.hoodCamZ ?? 1.15;
    targetPos = car.pos.clone().addScaledVector(forward, hoodZ).addScaledVector(up, hoodY);
    targetLook = car.pos.clone().addScaledVector(forward, 36).addScaledVector(up, hoodY - 0.26);
    stiffness = 16;
    camera.fov = 70;
  } else if (state.cameraMode === 'tv') {
    const s = sampleAtS(state.lastS + 28);
    const side = (Math.floor(state.lastS / 350) % 2 === 0) ? 1 : -1;
    targetPos = s.p.clone().addScaledVector(s.right, side * 14).addScaledVector(up, 5.2).addScaledVector(s.tangent, -8);
    targetLook = car.pos.clone().addScaledVector(up, 0.7);
    stiffness = 3.5;
    camera.fov = 52;
  } else {
    const C = CHASE_CAM;
    const sf = Math.min(1, Math.abs(car.speed) / 72);
    const dist = C.dist + sf * C.distFast, height = C.height + sf * C.heightFast;
    targetPos = car.pos.clone().addScaledVector(forward, -dist).addScaledVector(up, height).addScaledVector(right, -car.steer * C.side);
    targetLook = car.pos.clone().addScaledVector(forward, C.lookAhead + sf * C.lookAheadFast).addScaledVector(up, C.lookUp + sf * C.lookUpFast);
    stiffness = C.stiff;
    camera.fov = C.fov + sf * C.fovFast;
  }
  camera.near = 0.25;
  state.shake *= Math.pow(0.04, dt);
  if (state.shake > 0.004) {
    targetPos.x += (Math.random() - 0.5) * state.shake * 0.35;
    targetPos.y += (Math.random() - 0.5) * state.shake * 0.25;
  }
  if (camSnap) {
    camPos.copy(targetPos);
    camLook.copy(targetLook);
    camSnap = false;
  } else {
    const k = 1 - Math.exp(-stiffness * dt);
    camPos.lerp(targetPos, k);
    camLook.lerp(targetLook, k);
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.updateProjectionMatrix();
}

// -----------------------------
// HUD & minimap
// -----------------------------
function formatTime(ms) {
  const t = Math.max(0, ms);
  const m = Math.floor(t / 60000), s = Math.floor((t % 60000) / 1000), r = Math.floor(t % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
}

function updateHUD() {
  $('speedValue').textContent = String(Math.round(Math.abs(car.speed) * 3.6));
  $('rpmValue').textContent = String(car.rpm);
  $('gearValue').textContent = car.gear === 0 ? 'N' : car.gear === -1 ? 'R' : String(car.gear);
  $('gearValue').style.color = car.gear === -1 ? '#ffb347' : '';
  const revBadge = $('reverseInfo');
  if (revBadge) revBadge.classList.toggle('hidden', !car.reverse);
  $('timeValue').textContent = formatTime(simNow - state.lapStartTime);
  $('throttleBar').style.width = `${Math.round(car.throttle * 100)}%`;
  $('brakeBar').style.width = `${Math.round(car.brake * 100)}%`;
  const maxLaps = sessionCfg.laps > 0 ? `/ ${sessionCfg.laps}` : '/ ∞';
  const camTxt = state.cameraMode === 'chase' ? 'POURSUIVANTE' : state.cameraMode === 'hood' ? 'CAPOT' : 'TV';
  $('lapInfo').textContent = `TOUR ${state.lap} ${maxLaps} · ${car.reverse ? 'MARCHE ARRIÈRE' : car.inPit ? 'VOIE DES STANDS · 80 KM/H' : camTxt}`;
  $('sectorInfo').textContent = `SECTEUR ${state.sector} / 3 · MEILLEUR : ${isFinite(state.bestLap) ? formatTime(state.bestLap) : '--:--.---'}`;
  drawMinimap();
}

let minimapPoints = [], miniBounds = null;
function buildMinimapPoints() {
  minimapPoints = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < SAMPLES.length; i += 6) {
    const p = SAMPLES[i].p;
    minimapPoints.push({ x: p[0], z: p[2] });
    if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
    if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
  }
  miniBounds = { minX: minX - 80, maxX: maxX + 80, minZ: minZ - 80, maxZ: maxZ + 80 };
}
function mapToMini(x, z) {
  const b = miniBounds, pad = 12, w = minimap.width, h = minimap.height;
  return { x: pad + (x - b.minX) / (b.maxX - b.minX) * (w - pad * 2),
           y: pad + (1 - (z - b.minZ) / (b.maxZ - b.minZ)) * (h - pad * 2) };
}
function drawMinimap() {
  if (!minimapPoints.length) return;
  mm.clearRect(0, 0, minimap.width, minimap.height);
  mm.fillStyle = 'rgba(10,18,12,0.35)';
  mm.fillRect(0, 0, minimap.width, minimap.height);
  mm.beginPath();
  minimapPoints.forEach((p, i) => {
    const m = mapToMini(p.x, p.z);
    if (i === 0) mm.moveTo(m.x, m.y); else mm.lineTo(m.x, m.y);
  });
  mm.closePath();
  mm.strokeStyle = 'rgba(225,238,224,0.85)';
  mm.lineWidth = 2.2;
  mm.stroke();
  mm.beginPath();
  PIT_PTS.forEach((p, i) => {
    const m = mapToMini(p.x, p.z);
    if (i === 0) mm.moveTo(m.x, m.y); else mm.lineTo(m.x, m.y);
  });
  mm.strokeStyle = '#ffcc4d';
  mm.lineWidth = 1.8;
  mm.stroke();
  const start = mapToMini(SAMPLES[0].p[0], SAMPLES[0].p[2]);
  mm.fillStyle = '#ffcc4d';
  mm.fillRect(start.x - 3, start.y - 3, 6, 6);
  const me = mapToMini(car.pos.x, car.pos.z);
  const ahead = mapToMini(car.pos.x + Math.sin(car.heading) * 110, car.pos.z + Math.cos(car.heading) * 110);
  mm.strokeStyle = 'rgba(125,255,122,0.55)';
  mm.lineWidth = 1.5;
  mm.beginPath(); mm.moveTo(me.x, me.y); mm.lineTo(ahead.x, ahead.y); mm.stroke();
  mm.fillStyle = '#7dff7a';
  mm.beginPath(); mm.arc(me.x, me.y, 4.2, 0, Math.PI * 2); mm.fill();
  mm.strokeStyle = '#0b140c'; mm.lineWidth = 1.2; mm.stroke();
  modules.carte(mm, mapToMini);
}

// -----------------------------
// Menu events
// -----------------------------
function initMenuEvents() {
  creerMenuVoitures(selectedCar, (cle) => {
    selectedCar = cle;
    try { localStorage.setItem('nord-voiture', cle); } catch { /* rien */ }
    layoutShowcase();
  });
  $('modeSelect').addEventListener('change', e => {
    sessionCfg.mode = e.target.value;
    $('sessionModeLabel').textContent = { free: 'ESSAIS LIBRES', race: 'COURSE', carriere: 'CARRIÈRE', trafic: 'TOURISTENFAHRTEN', pari: 'PARI DE CHRONO', endurance: '24 HEURES' }[sessionCfg.mode];
  });
  $('lapsSelect').addEventListener('change', e => { sessionCfg.laps = Number(e.target.value); });
  $('durationSelect').addEventListener('change', e => { sessionCfg.durationMin = Number(e.target.value); });
  $('aideSelect').addEventListener('change', e => { sessionCfg.aide = e.target.value === '' ? undefined : Number(e.target.value); });
  // Les quatre ambiances : Lever / Matin / Midi / Crépuscule. Chaque bouton
  // règle direction, couleurs, intensité, brume et reflets du soleil.
  const sunButtons = Array.from(document.querySelectorAll('.sun-presets button'));
  sunButtons.forEach(b => b.addEventListener('click', () => {
    if (!SUN_PRESETS[b.dataset.sun]) return;
    sessionCfg.sunPreset = b.dataset.sun;
    sunButtons.forEach(x => x.classList.toggle('active', x === b));
    sunDir = applySun();
    if (state.mode === 'paused') {
      // Aperçu immédiat de l'ambiance sur la scène figée.
      skyDome.position.copy(camera.position);
      renderer.render(scene, camera);
    }
  }));

  startBtn.addEventListener('click', async () => {
    await worldPromise;
    await previewPromise;
    loading.classList.add('hidden');
    if (!modules.peutPartir(selectedCar)) return;
    spawnCar(selectedCar);
    sunDir = applySun();
    startDriving();
    modules.defi();
  });
  $('restartBtn').addEventListener('click', async () => {
    await worldPromise;
    resetCar();
    sunDir = applySun();
    startDriving();
    modules.defi();
  });
  $('backMenuBtn').addEventListener('click', () => {
    sessionEnd.classList.add('hidden');
    showMenu();
  });

  // Menu de pause (Échap en conduite).
  $('resumeBtn').addEventListener('click', () => resumeDriving());
  $('pauseMenuBtn').addEventListener('click', () => showMenu());
  $('pauseRestartBtn').addEventListener('click', () => {
    if (state.mode !== 'paused') return;
    resetCar();
    resumeDriving();
  });

  sunDir = applySun();
  resizePreview();
}

function setPauseVisible(visible) {
  pauseEl.classList.toggle('hidden', !visible);
}

function pauseDriving() {
  if (state.mode !== 'driving') return false;
  state.mode = 'paused';
  // Gèle tout : plus aucun update() n'est exécuté, l'horloge simNow n'avance
  // plus, la caméra et le rendu restent sur la dernière image. Les entrées en
  // cours sont neutralisées (touches, accélérateur, frein, direction, lacet).
  clearInputs();
  const spec = LIVERY_SPECS[selectedCar];
  $('pauseState').textContent = `${spec ? spec.team : ''} · FIGÉ À ${Math.round(Math.abs(car.speed) * 3.6)} KM/H · TOUR ${state.lap}`;
  setPauseVisible(true);
  return true;
}

function resumeDriving() {
  if (state.mode !== 'paused') return false;
  setPauseVisible(false);
  clearInputs();
  state.mode = 'driving';
  camSnap = true; // la caméra se recale sur la voiture, sans interpolation fantôme
  updateHUD();
  return true;
}

function showMenu() {
  state.mode = 'menu';
  clearInputs();
  setPauseVisible(false);
  modules.quitter();
  menu.classList.remove('hidden');
  hud.classList.add('hidden');
  sessionEnd.classList.add('hidden');
  resizePreview();
}
// Nouvelle session depuis l'accueil : chronos remis à zéro et caméra recalée.
function startDriving() {
  menu.classList.add('hidden');
  hud.classList.remove('hidden');
  sessionEnd.classList.add('hidden');
  setPauseVisible(false);
  clearInputs();
  state.mode = 'driving';
  // Nouvelle session : on repart toujours en vue poursuite (le joueur peut
  // ensuite passer en capot / TV avec C).
  state.cameraMode = 'chase';
  state.lapStartTime = simNow;
  state.sessionStart = simNow;
  camSnap = true;
  modules.depart();
  if (car.mesh) {
    updateCamera(0);
  }
}

// -----------------------------
// Resize & loop
// -----------------------------
function onResize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  resizePreview();
}
window.addEventListener('resize', onResize);

let last = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const realDt = Math.max(0, (now - last) / 1000);
  const dt = Math.min(0.05, realDt);
  last = now;
  modules.toujours(realDt);

  if (state.mode === 'menu') {
    updateShowcase(dt, now);
    // Slow cinematic sweep over the real laser-scanned start/finish area behind the menu
    if (worldReady) {
      const t = (now * 0.000012) % 1;
      const s = sampleAtS(t * TRACK_LENGTH);
      const p = s.p;
      camera.position.set(p.x + s.right.x * 22 + Math.sin(now * 0.0002) * 6, p.y + 14, p.z + s.right.z * 22);
      camera.lookAt(p.x + s.tangent.x * 30, p.y + 1, p.z + s.tangent.z * 30);
      skyDome.position.copy(camera.position);
      sun.position.copy(camera.position).addScaledVector(sunDir, 220);
      sun.target.position.copy(camera.position);
      updateForestLOD(camera.position);
    } else {
      camera.position.set(0, 40, 80);
      camera.lookAt(0, 0, 0);
    }
  } else if (state.mode === 'paused' && !modules.enLigne) {
    // Pause : STRICTEMENT aucune mise à jour (ni update(), ni dôme de ciel, ni
    // soleil, ni LOD de forêt, ni caméra). Seule l'image figée est redessinée
    // sous l'overlay ; simNow, position, vitesse, roues, chronos et effets
    // restent exactement dans l'état où ils étaient à l'appui sur Échap.
  } else {
    update(dt, realDt);
    skyDome.position.copy(camera.position);
    sun.position.copy(car.pos).addScaledVector(sunDir, 220);
    sun.target.position.copy(car.pos);
    updateForestLOD(camera.position);
  }
  renderer.render(scene, camera);
}
const modules = brancherModules({
  scene, renderer, soleil: sun, car, state, sessionCfg, formatTime, makeGT3Car, animateGT3Wheels,
  voiture: () => selectedCar, piste: () => trackData, simNow: () => simNow, placer: placerSur, finSiDistance: checkSessionEnd,
  reglerForet: (d) => { distanceForet = d; },
  sampleAtS, hauteur: (x, z, hint) => groundHeightAt(x, z, hint), terminer: endSession,
  ambiance(nom) { sessionCfg.sunPreset = nom; sunDir = applySun(); },
  async demarrer() { await worldPromise; await previewPromise; spawnCar(selectedCar); sunDir = applySun(); startDriving(); },
});
requestAnimationFrame(animate);

// Expose diagnostics for testing
window.__SIM__ = {
  get state() { return state; }, get car() { return car; },
  get worldReady() { return worldReady; },
  get track() { return trackData; },
  get selectedCar() { return selectedCar; },
  get forestVisible() { return forestGroups.filter(f => f.group.visible).length; },
  get forestTotal() { return forestGroups.length; },
  get forestChildren() { return (forestRoot?.children || []).slice(0, 6).map(c => ({ type: c.type, name: c.name, userData: c.userData, children: c.children.length })); },
  get propDiagnostics() { return propScaleDiagnostics; },
  get simNow() { return simNow; },
  get keys() { return keys; },
  get config() { return sessionCfg; },
  get sunPresets() { return SUN_PRESETS; },
  get chaseCam() { return CHASE_CAM; },
  get showcaseCars() { return showcaseCars; },
  pauseDriving, resumeDriving, clearInputs,
  scene, camera, renderer, previewScene, previewCamera, previewRenderer,
  applySun, startDriving, showMenu, resetCar,
  // Banc d'essai (outils/banc-essai.js) : piloter la simulation sans affichage.
  VOITURES, update, spawnCar, trackInfoAt, groundHeightAt,
  choisirVoiture(k) { selectedCar = k; },
  placer: placerSur,
  debug() {
    const stats = (r, s, c) => {
      r.render(s, c);
      const gl = r.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const buf = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let sum = 0, bright = 0, colored = 0;
      const step = 4 * 16;
      let n = 0;
      for (let i = 0; i < buf.length; i += step) {
        const lum = (buf[i] + buf[i + 1] + buf[i + 2]) / 3;
        sum += lum; n++;
        if (lum > 35) bright++;
        if (Math.max(buf[i], buf[i+1], buf[i+2]) - Math.min(buf[i], buf[i+1], buf[i+2]) > 18) colored++;
      }
      return { avgLum: +(sum / n).toFixed(1), brightPct: +(bright / n * 100).toFixed(1), coloredPct: +(colored / n * 100).toFixed(1), calls: r.info.render.calls, triangles: r.info.render.triangles, w, h };
    };
    return { main: stats(renderer, scene, camera), preview: stats(previewRenderer, previewScene, previewCamera), forestVisible: forestGroups.filter(f => f.group.visible).length, forestTotal: forestGroups.length };
  },
};
