import { refleter } from './decor.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { VOITURES, CATEGORIES } from './voitures.js';
import { ajouterArriere } from './arriere.js';
import { construire } from './carrosseries.js';

// -----------------------------------------------------------------------------
// Voitures jouables : quatre modèles GLB (assets/cars/) et six carrosseries
// dessinées par le code (carrosseries.js). La clé est celle de VOITURES.
// Conventions : mètres, Y vers le haut, +Z vers l'avant, origine au sol ;
// nœuds `body` et `wheel_FL / wheel_FR / wheel_RL / wheel_RR`.
// -----------------------------------------------------------------------------

export const LIVERY_SPECS = Object.fromEntries(Object.entries(VOITURES).map(([k, v]) =>
  [k, { number: v.numero, team: v.nom.toUpperCase(), subtitle: `${CATEGORIES[v.categorie]} · N°${v.numero}` }]));

const GLB = { falcon_gt: 'assets/cars/falcon_gt_v2.glb', comet_rs: 'assets/cars/comet_rs_v2.glb',
  lynx_r: 'assets/cars/lynx_r_v2.glb', orca_s: 'assets/cars/orca_s_v2.glb' };
const carTemplates = {};

export async function loadGT3Template() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(Object.entries(GLB).map(async ([nom, fichier]) => {
    const gltf = await loader.loadAsync(fichier);
    gltf.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    carTemplates[nom] = gltf;
  }));
  return carTemplates;
}

// Matériaux d'autocollants (textures PNG alpha intégrées au GLB).
const DECAL_MAT = /^(numL|sp1L|sp2L|numR|sp1R|sp2R|hood|banner)$/;

// Les primitives du GLB partagent leurs matériaux : on les clone une fois par
// voiture pour pouvoir régler les reflets / feux sans toucher l'aperçu.
function tuneCarMaterials(carRoot) {
  const cache = new Map();
  const out = { tailMat: null, headMat: null, paintMat: null, accentMat: null };

  const tune = (src) => {
    if (cache.has(src)) return cache.get(src);
    const m = src.clone();
    m.envMapIntensity = 1.1;

    if (m.name === 'paint') {
      // Carrosserie brillante : vernis (clearcoat) pour accrocher le ciel et le soleil.
      const p = new THREE.MeshPhysicalMaterial({
        name: 'paint',
        color: m.color.clone(),
        roughness: 0.34,
        metalness: 0.42,
        // Vernis présent mais pas miroir : sans cela, les reflets du ciel rasent
        // le capot en vue capot et le transforment en bandeau blanc (surtout la
        // voiture noire), ce qui efface la livrée.
        clearcoat: 0.6,
        clearcoatRoughness: 0.19,
        envMapIntensity: 1.28,
        side: m.side,
      });
      out.paintMat = p;
      cache.set(src, p);
      return p;
    }
    if (m.name === 'accent') {
      m.roughness = 0.3; m.metalness = 0.3; m.envMapIntensity = 1.4;
      out.accentMat = m;
    } else if (m.name === 'second') {
      m.roughness = 0.32; m.metalness = 0.35; m.envMapIntensity = 1.25;
    } else if (m.name === 'glass') {
      m.roughness = 0.06; m.metalness = 0.65; m.envMapIntensity = 1.7;
    } else if (m.name === 'carbon') {
      m.roughness = 0.34; m.metalness = 0.42; m.envMapIntensity = 1.05;
    } else if (m.name === 'head') {
      m.color.setHex(0xfff6e2);
      m.emissive = new THREE.Color(0xffd9a0);
      m.emissiveIntensity = 0.85;
      m.roughness = 0.14; m.metalness = 0.1; m.envMapIntensity = 1.2;
      out.headMat = m;
    } else if (m.name === 'tail') {
      m.color.setHex(0x7a0606);
      m.emissive = new THREE.Color(0xff1608);
      m.emissiveIntensity = 1.25;
      m.roughness = 0.2; m.metalness = 0.1;
      out.tailMat = m;
    } else if (m.name === 'rim') {
      m.envMapIntensity = 1.25;
    } else if (m.name === 'rubber') {
      m.roughness = 0.88; m.envMapIntensity = 0.5;
    } else if (m.name === 'black') {
      m.envMapIntensity = 0.8;
    } else if (m.name === 'steel') {
      m.envMapIntensity = 1.0;
    } else if (DECAL_MAT.test(m.name)) {
      // Autocollants alpha : pas d'écriture de profondeur, priorité de profondeur
      // pour éviter tout z-fighting avec la peinture.
      m.transparent = true;
      m.depthWrite = false;
      m.alphaTest = 0.02;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -3;
      m.polygonOffsetUnits = -3;
      m.envMapIntensity = 0.8;
      m.roughness = 0.5;
    }
    m.needsUpdate = true;
    cache.set(src, m);
    return m;
  };

  carRoot.traverse((o) => {
    if (!o.isMesh) return;
    o.material = Array.isArray(o.material) ? o.material.map(tune) : tune(o.material);
  });
  return out;
}

// -----------------------------------------------------------------------------
// Construction d'une voiture jouable à partir de son GLB
// -----------------------------------------------------------------------------
export function makeGT3Car(specKey) {
  const key = VOITURES[specKey] ? specKey : 'lynx';
  const V = VOITURES[key];
  const root = new THREE.Group();
  root.name = `Car_${key}`;

  let model;
  if (V.forme) model = construire(V.forme);
  else {
    if (!carTemplates[V.modele]) throw new Error(`Modèle voiture non chargé : ${V.modele}`);
    model = carTemplates[V.modele].scene.clone(true);
  }
  model.name = V.forme || V.modele;
  root.add(model);
  root.updateMatrixWorld(true);

  const mats = tuneCarMaterials(model);
  if (V.peinture) mats.paintMat?.color.set(V.peinture);
  if (V.accent) mats.accentMat?.color.set(V.accent);

  // Le modèle est encore à l'origine : on peut lui poser son arrière.
  root.userData.feuArriere = ajouterArriere(key, model, V);

  // Dimensions réelles du GLB (mètres) -> utilisées pour la collision simple,
  // la hauteur de caméra capot et les vérifications d'échelle / pose au sol.
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  // Roues : pivot au centre de roue. Ordre YXZ = lacet (direction) puis
  // rotation X (roulement) autour de l'essieu dirigeable.
  const wheels = ['FL', 'FR', 'RL', 'RR'].map((k) => model.getObjectByName('wheel_' + k));
  wheels.forEach((w) => {
    if (!w) return;
    w.rotation.order = 'YXZ';
    w.userData.restPos = w.position.clone();
  });

  const height = +size.y.toFixed(3);
  root.userData.wheels = wheels;
  root.userData.frontWheels = wheels.slice(0, 2);
  root.userData.carKey = key;
  root.userData.tailMat = mats.tailMat;
  root.userData.headMat = mats.headMat;
  root.userData.paintMat = mats.paintMat;
  root.userData.accentMat = mats.accentMat;
  root.userData.baseScale = new THREE.Vector3(1, 1, 1);
  root.userData.isRealGT3 = true; // compatibilité (anim roues / phares)
  root.userData.groundLift = 0.42; // car.pos.y = sol + 0.42 -> roues au sol
  root.userData.wheelRadius = model.userData.rayonRoue ?? 0.35;
  root.userData.bbox = {
    size: size.toArray().map((v) => +v.toFixed(3)),
    min: box.min.toArray().map((v) => +v.toFixed(3)),
    max: box.max.toArray().map((v) => +v.toFixed(3)),
    center: center.toArray().map((v) => +v.toFixed(3)),
  };
  // Collision simple : boîte orientée (demi-largeur / demi-longueur / hauteur).
  root.userData.collision = {
    halfWidth: +(size.x * 0.5).toFixed(3),
    halfLength: +(size.z * 0.5).toFixed(3),
    height,
  };
  // Caméra capot : au-dessus du capot, juste devant la base du pare-brise.
  // On mesure la ligne de capot réelle du GLB (vertices au centre, z ∈ [1.1, 1.5])
  // pour que la vue montre le capot et sa livrée sans jamais entrer dans
  // l'habitacle, quelle que soit la hauteur de la voiture.
  let hoodTop = 0;
  {
    const v = new THREE.Vector3();
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.some((m) => m && m.name === 'glass')) return;
      const pos = o.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pos.count / 3000));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        if (Math.abs(v.x) < 0.5 && v.z > 1.1 && v.z < 1.5 && v.y > hoodTop) hoodTop = v.y;
      }
    });
  }
  root.userData.hoodCamZ = 1.15;
  // car.pos est à 0.42 m au-dessus du sol : hoodCamY est exprimé par rapport à
  // car.pos, d'où la soustraction de groundLift (0.42). La caméra est placée
  // ~26 cm au-dessus du capot : le capot reste visible en bas de cadre, sans
  // occuper le tiers de l'écran ni raser les reflets.
  root.userData.hoodCamY = +(Math.max(0.60, hoodTop + 0.26 - 0.42)).toFixed(3);
  root.userData.hoodTop = +hoodTop.toFixed(3);
  if (model.userData.capot) {                    // carrosseries dessinées : vue capot fixée par la forme
    const [z, y] = model.userData.capot;
    root.userData.hoodCamZ = z; root.userData.hoodCamY = y + 0.34 - 0.42;
  }
  return refleter(root);
}

// Sens de rotation : X local pour rouler, Y local pour braquer les roues avant.
export function animateGT3Wheels(root, wheelAngle, steer, brake = 0) {
  if (!root) return;
  const wheels = root.userData.wheels || [];
  const steerAngle = steer * 0.5;
  wheels.forEach((w, i) => {
    if (!w) return;
    w.rotation.x = wheelAngle;
    if (i < 2) w.rotation.y = steerAngle;
  });
  if (root.userData.feuArriere) root.userData.feuArriere.emissiveIntensity = 0.8 + brake * 3.5;
  const tail = root.userData.tailMat;
  if (tail) tail.emissiveIntensity = 1.25 + brake * 4.8;
  const head = root.userData.headMat;
  if (head) head.emissiveIntensity = 0.85 + (1 - Math.min(1, brake)) * 0.15;
}
