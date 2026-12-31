// Modes de jeu contre l'ordinateur ou contre soi-même : course, Touristenfahrten, pari de chrono.
import { creerAdversaire, creerTrafic, profil } from './pilotes.js';
import { VOITURES, CATEGORIES } from './voitures.js';

const NOMS = ['Margaux', 'Léon', 'Inès', 'Hugo', 'Zoé'];
const NIVEAUX = { facile: 0.56, moyen: 0.66, difficile: 0.76 };

export function creerDefis(api, message, carriere) {
  let adversaires = [], trafic = [], depart = 0, permis = 12, hors = 0, horsCompte = false, tours = 0, pari = null, fautes = new Map(), temps = 0, arrivee = 0, niveau = 'moyen';
  const nettoyer = () => { [...adversaires, ...trafic].forEach((a) => a.retirer()); adversaires = []; trafic = []; depart = 0; pari = null; tours = 0; arrivee = 0; temps = 0; };
  const format = (ms) => api.formatTime(ms);

  /** Référence d'une voiture : temps d'un pilote automatique moyen. */
  function reference(cle) { return profil(api.piste(), VOITURES[cle], 0.7).temps * 1000; }
  function record(cle) { try { return JSON.parse(localStorage.getItem('nord-record-' + cle))?.temps ?? null; } catch { return null; } }

  return {
    set niveau(n) { niveau = n; },
    get bloque() { return depart > performance.now(); },
    get cacheChrono() { return !!pari; },
    /** mode : valeur du menu. annonce : secondes (pari). */
    demarrer(mode, annonce) {
      nettoyer();
      const piste = api.piste(), cle = api.voiture();
      if (mode === 'race') {
        const cat = VOITURES[cle].categorie;
        let choix = Object.keys(VOITURES).filter((k) => k !== cle && VOITURES[k].categorie === cat);
        if (!choix.length) choix = [cle];
        adversaires = NOMS.map((n, i) => creerAdversaire(api, choix[i % choix.length], NIVEAUX[niveau] * (1 - i * 0.015), piste.spawnGrid[i], n));
        const p = piste.spawnGrid[5];
        api.placer(p.s, 0, p.lateral);
        depart = performance.now() + 5000;
        message(`Course · 5 adversaires (${CATEGORIES[cat]}) · départ dans 5 secondes`);
      }
      if (mode === 'trafic') {
        permis = 12; fautes = new Map(); trafic = creerTrafic(api);
        message('Touristenfahrten · dépassez par la gauche · permis : 12 points');
      }
      if (mode === 'pari') {
        const base = record(cle) ?? reference(cle);
        const max = Math.round(base * 1.1 / 1000), voulu = annonce || Math.round(base / 1000);
        pari = { annonce: Math.min(voulu, max) * 1000, total: 0 };
        message(`${voulu > max ? 'Annonce ramenée à la limite : ' : 'Pari : '}${format(pari.annonce)} au tour · chrono masqué`);
      }
    },
    arreter: nettoyer,
    pas(h, info, herbe, choc) {
      temps += h;
      if (depart) { if (performance.now() < depart) return; depart = 0; message('PARTEZ !', 'vert'); }
      const { car, state, sessionCfg } = api, L = api.piste().metadata.lengthMeters, e = car.dyn;
      const obstacles = [];
      if (adversaires.length) {
        const moi = { distance: (state.completedLaps * L + state.lastS) - (state.completedLaps === 0 && state.lastS > L / 2 ? L : 0), lateral: info.lateral };
        obstacles.push(moi, ...adversaires.map((a) => ({ distance: a.distance, lateral: a.lateral(), a })));
        for (const a of adversaires) {
          a.pas(h, obstacles.filter((o) => o.a !== a));
          if (a.fini === null && sessionCfg.laps && a.distance >= sessionCfg.laps * L) a.fini = temps;
          // Contact doux avec le joueur.
          const dx = e.x - a.e.x, dz = e.z - a.e.z, d = Math.hypot(dx, dz);
          if (d < 2.2 && d > 0.01 && Math.abs(car.pos.y - 0.42 - a.y) < 2) {
            const nx = dx / d, nz = dz / d, p = (2.2 - d) / 2, dv = Math.min(0.3, p);
            e.x += nx * p * 0.5; e.z += nz * p * 0.5; a.e.x -= nx * p * 0.5; a.e.z -= nz * p * 0.5;
            const s = Math.sin(e.cap), c = Math.cos(e.cap);
            e.vx += (nx * s + nz * c) * dv; e.vy += (nx * c - nz * s) * dv;
          }
        }
      }
      if (trafic.length) {
        const joueur = { s: info.s, lateral: info.lateral, v: Math.abs(car.speed) };
        trafic.forEach((t, i) => {
          const ecart = t.pas(h, joueur), dl = info.lateral - t.lat;   // ecart > 0 : le joueur est devant
          if (Math.abs(ecart) < 4.3 && Math.abs(dl) < 2 && temps - t.touche > 3) {
            t.touche = temps; permis -= 4; choc(Math.max(3, Math.abs(car.speed - t.v)));
            e.vx *= 0.6; t.v *= 0.7; message(`CONTACT · −4 points (permis : ${Math.max(0, permis)})`, 'rouge');
          }
          // Dépassement par la droite : on passe devant en étant à sa droite.
          if (t.vuDerriere && ecart >= 0 && ecart < 8 && dl > 1.5 && dl < 7) { permis -= 2; message(`DÉPASSEMENT PAR LA DROITE · −2 points (permis : ${Math.max(0, permis)})`, 'rouge'); }
          t.vuDerriere = ecart < 0 && ecart > -30;
        });
        hors = herbe ? hors + h : 0;
        if (!herbe) horsCompte = false;
        if (hors > 0.6 && !horsCompte) { horsCompte = true; permis -= 1; message(`HORS PISTE · −1 point (permis : ${Math.max(0, permis)})`, 'rouge'); }
        if (permis <= 0) { permis = 0; message('PERMIS RETIRÉ · tour annulé', 'rouge'); nettoyer(); api.terminer('PERMIS RETIRÉ'); }
      }
    },
    /** Appelé à chaque tour terminé. */
    tour(t) {
      tours++;
      carriere.gagner(100, 'tour bouclé');
      if (trafic.length && permis > 0 && t.valide) carriere.gagner(300, `tour en trafic avec ${permis} points`);
      if (pari) {
        const ecart = Math.abs(t.temps - pari.annonce);
        pari.total += ecart;
        message(`Annoncé ${format(pari.annonce)} · réalisé ${format(t.temps)} · écart ${(ecart / 1000).toFixed(2)} s · total ${(pari.total / 1000).toFixed(2)} s`, ecart < 5000 ? 'vert' : '');
        if (ecart < 5000 && t.valide) carriere.gagner(250, 'pari gagné');
      }
      const laps = api.sessionCfg.laps;
      if (adversaires.length && laps && tours >= laps && !arrivee) {
        arrivee = 1 + adversaires.filter((a) => a.fini !== null).length;
        message(`ARRIVÉE · vous êtes ${arrivee}${arrivee === 1 ? 'er' : 'e'} sur ${adversaires.length + 1}`, 'vert');
        carriere.gagner([1000, 600, 300][arrivee - 1] ?? 0, 'podium');
      }
    },
    texte() {
      if (adversaires.length) {
        const L = api.piste().metadata.lengthMeters, { state } = api;
        const moi = (state.completedLaps * L + state.lastS) - (state.completedLaps === 0 && state.lastS > L / 2 ? L : 0);
        const devant = adversaires.filter((a) => a.distance > moi);
        const suivant = devant.sort((a, b) => a.distance - b.distance)[0];
        const rang = arrivee || devant.length + 1;
        return `Position ${rang}/${adversaires.length + 1}${suivant ? ` · ${suivant.nom} à ${Math.round(suivant.distance - moi)} m` : ''}`;
      }
      if (trafic.length) return `Permis : ${permis} / 12`;
      if (pari) return `Pari : ${format(pari.annonce)} au tour`;
      return '';
    },
    carte(mm, versMini) {
      mm.fillStyle = '#d7dde2';
      for (const a of adversaires) { const p = versMini(a.voiture.mesh.position.x, a.voiture.mesh.position.z); mm.beginPath(); mm.arc(p.x, p.y, 3, 0, Math.PI * 2); mm.fill(); }
    },
  };
}
