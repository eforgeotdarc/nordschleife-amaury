// Déroulement d'une épreuve de carrière : départ, adversaires, mesure, étoiles.
import { creerAdversaire } from './pilotes.js';
import { nouvelEtat, avancer } from './physique.js';
import { VOITURES } from './voitures.js';
import { CHAPITRES, TYPES, ameliorer, toutesPieces } from './progression.js';

const NOMS = ['Margaux', 'Léon', 'Inès'];

// Accélération à plein gaz sur le plat, mesurée avec la physique du jeu.
function accelerations(V) {
  const e = nouvelEtat(), a = [], sol = { herbe: false, pente: 0, adherence: 1, aide: 1 };
  const cmd = { gaz: 1, frein: 0, direction: 0, freinMain: 0, marcheArriere: false };
  for (let t = 0, prec = 0; t < 90; t += 1 / 240) {
    avancer(e, V, cmd, sol, 1 / 240);
    const i = Math.floor(e.vx);
    if (a[i] === undefined && i >= 0) a[i] = Math.max(0.05, (e.vx - prec) * 240);
    prec = e.vx;
  }
  return (v) => a[Math.max(0, Math.min(a.length - 1, Math.floor(v)))] ?? 0.05;
}

/** Temps et vitesse de sortie de la voiture de référence sur un tronçon. */
export function reference(piste, V, marge, depart, longueur, v0 = 0, freine = false) {
  const sm = piste.samples, n = sm.length, L = piste.metadata.lengthMeters, ds = L / n, acc = accelerations(V);
  const P = (i) => sm[((i % n) + n) % n].r, ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const i0 = Math.round(depart / ds), k = Math.round(longueur / ds);
  const lim = Array.from({ length: k + 1 }, (_, j) => {
    const a = P(i0 + j - 3), b = P(i0 + j), c = P(i0 + j + 3);
    const R = 1 / Math.max(1e-5, Math.abs(ang(Math.atan2(c[0] - b[0], c[2] - b[2]) - Math.atan2(b[0] - a[0], b[2] - a[2])) / (3 * ds)));
    const q = V.appui * marge * R;
    return Math.min(V.vmax, q >= 0.95 ? 95 : Math.sqrt(V.adherence * marge * R / (1 - q)));
  });
  if (freine) lim[k] = 1;
  for (let j = k - 1; j >= 0; j--) lim[j] = Math.min(lim[j], Math.sqrt(lim[j + 1] ** 2 + 2 * V.freinage * 0.6 * ds));
  let v = v0, temps = 0;
  for (let j = 0; j < k; j++) {
    const pente = (P(i0 + j + 1)[1] - P(i0 + j)[1]) / ds;
    const suivant = Math.min(lim[j + 1], Math.sqrt(Math.max(4, v * v + 2 * (acc(v) - 9.81 * pente) * ds)));
    temps += ds / Math.max(2, (v + suivant) / 2); v = suivant;
  }
  return { temps, vitesse: v };
}

export function creerEpreuves(api, message, progression) {
  let ep = null, rivaux = [], depart = 0, temps = 0, fait = 0, sPrec = 0, seuils = null, dehors = 0, fini = false, carte = '';
  const retirer = () => { rivaux.forEach((r) => r.a.retirer()); rivaux = []; ep = null; depart = 0; };
  const chiffre = (s) => api.formatTime(s * 1000);

  function terminer(etoiles, titre, detail) {
    fini = true;
    const { gain, chapitre, grade } = progression.resultat(ep, etoiles, !titre.startsWith('ÉCHEC'));
    const bilan = `${titre} ${'★'.repeat(etoiles)}${'☆'.repeat(3 - etoiles)}`;
    const suite = `${grade ? ` · vous passez ${grade} !` : ''}${chapitre ? ` · niveau ${chapitre} débloqué !` : ''}`;
    const mot = progression.replique(etoiles ? 'victoire' : 'defaite');
    message(`${detail} · +${gain} €${suite}`, etoiles ? 'vert' : 'rouge');
    carte = `${detail} · +${gain} €`;
    api.terminer(bilan);
    const fin = document.getElementById('endBilan');
    if (fin) fin.textContent = `${detail} · vous gagnez ${gain} €${suite}${mot ? ` · ${mot}` : ''}`;
  }

  return {
    get actif() { return !!ep; },
    get bloque() { return !!ep && depart > performance.now(); },
    demarrer(e) {
      retirer(); ep = e; temps = 0; fait = 0; dehors = 0; fini = false; carte = '';
      const piste = api.piste(), L = piste.metadata.lengthMeters, ch = CHAPITRES[e.chapitre], cle = api.voiture();
      const s = (d) => (((e.depart + d) % L) + L) % L;
      const v0 = e.type === 'radar' ? 25 : 0;
      api.placer(s(0), v0, e.type === 'course' ? 2 : 0); sPrec = s(0);
      const ref = ameliorer(ch.ref, toutesPieces(ch.niveau));
      const r = reference(piste, ref, ch.marge, e.depart, e.longueur, v0, e.type === 'freinage');
      if (e.type === 'radar') seuils = [r.vitesse * 3.6 * 0.95, r.vitesse * 3.6, r.vitesse * 3.6 * 1.05];
      else seuils = [r.temps * 1.22, r.temps * 1.1, r.temps * 1.01];
      if (e.type === 'course') {
        rivaux = ch.rivaux.map((k, i) => {
          const avance = 9 + i * 9;
          const a = creerAdversaire(api, k, ch.marge - i * 0.02, { s: s(avance), lateral: i % 2 ? 2 : -2 }, NOMS[i], ameliorer(k, toutesPieces(k === ch.ref ? ch.niveau : Math.max(0, ch.niveau - 1))));
          return { a, base: a.distance - avance, parcouru: avance, fini: false };
        });
      }
      depart = performance.now() + 3000;
      const but = { course: 'finissez dans les trois premiers', chrono: `3 étoiles sous ${chiffre(seuils[2])}, 1 sous ${chiffre(seuils[0])}`, propre: `sous ${chiffre(seuils[0])} sans quitter la piste`, radar: `3 étoiles à ${Math.round(seuils?.[2])} km/h, 1 à ${Math.round(seuils?.[0])}`, freinage: `arrêtez-vous sur la ligne, sous ${chiffre(seuils[0])}` }[e.type];
      message(`${TYPES[e.type]} · ${but} · ${VOITURES[cle].nom}`);
    },
    arreter: retirer,
    pas(h, info, herbe) {
      if (!ep || fini) return;
      if (depart) { if (performance.now() < depart) return; depart = 0; message(`PARTEZ ! ${progression.replique('depart')}`, 'vert'); }
      const L = api.piste().metadata.lengthMeters, { car } = api;
      temps += h;
      let d = info.s - sPrec; if (d > L / 2) d -= L; if (d < -L / 2) d += L;
      fait += d; sPrec = info.s;
      const autres = [{ distance: fait, lateral: info.lateral }, ...rivaux.map((r) => ({ distance: r.parcouru, lateral: r.a.lateral(), r }))];
      for (const r of rivaux) {
        // Repère commun : mètres parcourus depuis la ligne de départ.
        r.a.pas(h, autres.filter((o) => o.r !== r).map((o) => ({ distance: r.a.distance + o.distance - r.parcouru, lateral: o.lateral })));
        r.parcouru = r.a.distance - r.base;
        if (!r.fini && r.parcouru >= ep.longueur) r.fini = true;
        const e = car.dyn, dx = e.x - r.a.e.x, dz = e.z - r.a.e.z, dist = Math.hypot(dx, dz);
        if (dist < 2.2 && dist > 0.01) { const p = (2.2 - dist) / 4; e.x += dx / dist * p; e.z += dz / dist * p; r.a.e.x -= dx / dist * p; r.a.e.z -= dz / dist * p; }
      }
      const reste = ep.longueur - fait;
      if (ep.type === 'course' && reste <= 0) {
        const rang = 1 + rivaux.filter((r) => r.fini).length;
        terminer(Math.max(0, 4 - rang), rang === 1 ? 'VICTOIRE' : `${rang}E PLACE`, `${rang}${rang === 1 ? 'er' : 'e'} sur ${rivaux.length + 1} en ${chiffre(temps)}`);
      } else if (ep.type === 'chrono' || ep.type === 'propre') {
        dehors = herbe ? dehors + h : 0;
        if (ep.type === 'propre' && dehors > 0.25) terminer(0, 'ÉCHEC', 'Vous avez quitté la piste');
        else if (reste <= 0) terminer(seuils.filter((t) => temps <= t).length, 'ARRIVÉE', `Temps ${chiffre(temps)}`);
      } else if (ep.type === 'radar' && reste <= 0) {
        const v = Math.abs(car.speed) * 3.6;
        terminer(seuils.filter((x) => v >= x).length, 'FLASHÉ', `${Math.round(v)} km/h`);
      } else if (ep.type === 'freinage') {
        if (reste < -12) terminer(0, 'ÉCHEC', 'Ligne dépassée');
        else if (reste < 25 && reste > -12 && Math.abs(car.speed) < 0.6) terminer(seuils.filter((t) => temps <= t).length, 'ARRÊT RÉUSSI', `Arrêt à ${Math.abs(reste).toFixed(0)} m de la ligne en ${chiffre(temps)}`);
      }
    },
    texte() {
      if (!ep) return '';
      if (fini) return carte;
      const reste = Math.max(0, Math.round(ep.longueur - fait));
      if (ep.type === 'course') return `Position ${1 + rivaux.filter((r) => r.parcouru > fait).length}/${rivaux.length + 1} · arrivée dans ${reste} m`;
      return `${ep.type === 'freinage' ? 'Ligne d’arrêt' : ep.type === 'radar' ? 'Radar' : 'Arrivée'} dans ${reste} m · ${chiffre(temps)}`;
    },
    carte(mm, versMini) {
      mm.fillStyle = '#d7dde2';
      for (const r of rivaux) { const p = versMini(r.a.voiture.mesh.position.x, r.a.voiture.mesh.position.z); mm.beginPath(); mm.arc(p.x, p.y, 3, 0, Math.PI * 2); mm.fill(); }
    },
  };
}
