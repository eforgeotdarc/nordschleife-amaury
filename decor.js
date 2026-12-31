// Décor : grain et nuances de l'asphalte et de l'herbe, teintes des arbres.
import * as THREE from 'three';

const BRUIT = `
  float hDec(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float bDec(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hDec(i),hDec(i+vec2(1,0)),f.x), mix(hDec(i+vec2(0,1)),hDec(i+vec2(1,1)),f.x), f.y); }`;

function nuancer(m, nom, corps) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDec;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvDec = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDec;' + BRUIT)
      .replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 p = vDec.xz; float loin = smoothstep(25.0, 90.0, length(vDec - cameraPosition));\n' + corps + '\n}');
  };
  m.customProgramCacheKey = () => nom;
  m.needsUpdate = true;
}

export function embellirSol(routes, sols) {
  // Asphalte : grain fin de près, reprises de bitume et bandes d'usure plus larges.
  for (const m of routes) nuancer(m, 'decor-route', `
    float grain = bDec(p*14.0)*0.6 + bDec(p*37.0)*0.4;
    float plaques = bDec(p*0.11)*0.65 + bDec(p*0.43)*0.35;
    diffuseColor.rgb *= mix(0.68 + 0.64*grain, 1.0, loin);
    diffuseColor.rgb *= 0.80 + 0.40*plaques;`);
  // Herbe : touffes claires et sombres, zones sèches, pour casser la répétition.
  for (const m of sols) nuancer(m, 'decor-herbe', `
    float large = bDec(p*0.035)*0.6 + bDec(p*0.17)*0.4;
    float brin = bDec(p*5.0)*0.6 + bDec(p*13.0)*0.4;
    diffuseColor.rgb *= 0.70 + 0.62*large;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.35,1.08,0.62), smoothstep(0.55,0.85,bDec(p*0.06+31.0)));
    diffuseColor.rgb *= mix(0.72 + 0.56*brin, 1.0, loin);`);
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
