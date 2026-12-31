// Mini 24 Heures : 30 minutes, essence, pneus, arrêts au stand, nuit, pluie par secteur, relais.
import * as THREE from 'three';
import { alea, graineDuJour } from './pilotes.js';

const DUREE = 30 * 60, AUTONOMIE = 8 * 60, PNEUS = 12 * 60, ARRET = 20;
const CLE = 'nord-24h';

export function creerEndurance(api, message) {
  let e = null, phares = null, pluie = null, ciel = '', base = 'lever', demande = null;
  const neuf = (graine) => {
    const r = alea(graine), meteo = [];
    for (let k = 0; k < 10; k++) meteo.push([0, 1, 2].map(() => k > 1 && r() < 0.22));   // tranches de 3 min, 3 secteurs
    return { graine, t: 0, distance: 0, essence: 1, usure: 0, pneus: 'sec', meteo, arret: 0, sPrec: null, fini: false, relais: 1 };
  };
  const mouille = (s) => !!e && e.meteo[Math.min(9, Math.floor(e.t / 180))][s < api.piste().sectors[0].endS ? 0 : s < api.piste().sectors[1].endS ? 1 : 2];
  function equiper() {
    if (phares) return;
    phares = new THREE.SpotLight(0xfff2d6, 0, 260, 0.55, 0.5, 1.1);
    api.scene.add(phares, phares.target);
    const n = 1400, p = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const x = Math.random() * 60 - 30, y = Math.random() * 20, z = Math.random() * 60 - 30;
      p.set([x, y, z, x, y - 0.7, z], i * 6);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    pluie = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xbfd4ea, transparent: true, opacity: 0.45 }));
    pluie.frustumCulled = false; pluie.visible = false; api.scene.add(pluie);
  }
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(e)); } catch { /* rien */ } };
  return {
    get actif() { return !!e; },
    get etat() { return e; },
    enCours() { try { const s = JSON.parse(localStorage.getItem(CLE)); return s && !s.fini ? s : null; } catch { return null; } },
    /** Code à donner au coéquipier : il reprend la voiture dans l'état où elle est. */
    code() { const s = this.enCours(); return s ? btoa(JSON.stringify({ ...s, meteo: undefined })) : ''; },
    reprendre(code) {
      try { const s = JSON.parse(atob(code.trim())); if (!Number.isFinite(s.t) || !Number.isFinite(s.graine)) return false;
        localStorage.setItem(CLE, JSON.stringify({ ...neuf(s.graine), ...s, meteo: neuf(s.graine).meteo, relais: s.relais + 1, fini: false })); return true; } catch { return false; }
    },
    oublier() { try { localStorage.removeItem(CLE); } catch { /* rien */ } },
    demarrer() { equiper(); base = api.sessionCfg.sunPreset; e = this.enCours() ?? neuf(graineDuJour()); e.sPrec = null; e.arret = 0; ciel = ''; },
    arreter() {
      if (e) { sauver(); api.ambiance(base); }
      e = null;
      if (phares) { phares.intensity = 0; pluie.visible = false; }
    },
    adherence(s) { if (!e) return 1; const m = mouille(s), usure = 1 - 0.14 * Math.max(0, e.usure - 0.5) * 2; return (m ? (e.pneus === 'pluie' ? 0.82 : 0.65) : (e.pneus === 'pluie' ? 0.9 : 1)) * usure; },
    changerPneus(type) { demande = type; },
    commandes(c) {
      if (!e) return c;
      if (e.arret > 0) return { gaz: 0, frein: 1, direction: c.direction, freinMain: 1 };
      return e.essence <= 0 ? { ...c, gaz: 0 } : c;
    },
    pas(h, s) {
      if (!e || e.fini) return;
      const { car } = api, L = api.piste().metadata.lengthMeters;
      let d = s - (e.sPrec ?? s); e.sPrec = s; if (d < -L / 2) d += L; if (d > L / 2) d -= L;
      if (Math.abs(d) < 30) e.distance += d;
      e.t += h;
      const v = Math.abs(car.speed);
      e.essence = Math.max(0, e.essence - h / AUTONOMIE * (0.35 + 0.65 * car.throttle) / 0.8);
      if (v > 5) e.usure = Math.min(1, e.usure + h / PNEUS * (1 + Math.min(1, car.dyn.glisseArriere)) * 0.8);
      if (e.arret > 0) {
        e.arret -= h;
        if (e.arret <= 0) { e.essence = 1; e.usure = 0; if (demande) e.pneus = demande; demande = null; message(`Plein fait, pneus ${e.pneus} neufs. En piste !`, 'vert'); e.essence = 1; sauver(); }
      } else if (car.inPit && v < 0.6 && (e.essence < 0.9 || e.usure > 0.1 || demande)) { e.arret = ARRET; message('ARRÊT AU STAND · 20 secondes (P pour les pneus pluie, O pour les pneus secs)'); }
      if (e.essence <= 0 && v < 0.6 && !car.inPit) { e.essence = 0.12; e.t += 60; message('Panne sèche : dépannage, 1 minute perdue', 'rouge'); }
      if (e.t >= DUREE) { e.fini = true; sauver(); message(`ARRIVÉE · ${(e.distance / 1000).toFixed(1)} km parcourus`, 'vert'); }
    },
    image() {
      if (!e) return '';
      const { car, state } = api;
      const nuit = e.t > 600 && e.t < 1200;
      const voulu = nuit ? 'nuit' : e.t >= 1200 && e.t < 1350 ? 'lever' : base;
      if (voulu !== ciel) { ciel = voulu; api.ambiance(voulu); }
      phares.intensity = nuit ? 900 : 0;
      phares.position.set(car.pos.x + Math.sin(car.heading) * 2, car.pos.y + 0.7, car.pos.z + Math.cos(car.heading) * 2);
      phares.target.position.set(car.pos.x + Math.sin(car.heading) * 40, car.pos.y - 1.5, car.pos.z + Math.cos(car.heading) * 40);
      const m = mouille(state.lastS);
      pluie.visible = m;
      if (m) pluie.position.set(car.pos.x, car.pos.y - (performance.now() / 45) % 6, car.pos.z);
      const reste = Math.max(0, DUREE - e.t), mm = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`;
      const annonce = !m && e.meteo[Math.min(9, Math.floor(e.t / 180) + 1)].some(Boolean) ? ' · pluie annoncée' : m ? ' · PLUIE' : '';
      return `24 H · reste ${mm(reste)} · ${(e.distance / 1000).toFixed(1)} km · essence ${Math.round(e.essence * 100)} % · pneus ${e.pneus} ${Math.round(100 - e.usure * 100)} %${annonce}${e.arret > 0 ? ` · stand ${Math.ceil(e.arret)} s` : ''}`;
    },
  };
}
