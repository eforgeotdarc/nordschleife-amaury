// Carrière : argent, voitures possédées, dix pièces à améliorer, dégâts, épreuves et étoiles.
// Tous les réglages d'équilibrage sont en tête de fichier.
import { VOITURES } from './voitures.js';
import { PERSOS, GRADES, QUALITES_PILOTE, MAX_QUALITE, rang, pointsLibres, replique, appliquerPilote, facteurGains, facteurCasse, facteurAtelier } from './joueur.js';

export const REGLAGES = { capital: 600, prixPiece: [0.12, 0.2, 0.32], reparation: 0.08, revente: 0.6, rejouer: 0.35, etoilesPourSuite: 6 };

export const PIECES = {
  moteur: ['Moteur', 'plus de couple partout', (V, n) => { V.couple = V.couple.map(([r, c]) => [r, c * (1 + 0.07 * n)]); }],
  turbo: ['Turbo', 'plus de poussée à haut régime', (V, n) => { V.couple = V.couple.map(([r, c]) => [r, r > V.regimeMax * 0.4 ? c * (1 + 0.06 * n) : c]); }],
  boite: ['Boîte de vitesses', 'plus de vitesse de pointe', (V, n) => { V.rapports = V.rapports.map((v) => v * (1 + 0.025 * n)); V.vmax *= 1 + 0.035 * n; V.rendement = Math.min(0.95, V.rendement + 0.015 * n); }],
  allegement: ['Allègement', 'voiture plus légère', (V, n) => { V.masse *= 1 - 0.05 * n; }],
  pneus: ['Pneus', 'plus d’adhérence, route et herbe', (V, n) => { V.adherence *= 1 + 0.05 * n; V.adherenceHerbe *= 1 + 0.08 * n; }],
  freins: ['Freins', 'freine plus court', (V, n) => { V.freinage *= 1 + 0.08 * n; }],
  suspension: ['Suspension', 'penche moins, réagit mieux', (V, n) => { V.hauteurCG *= 1 - 0.07 * n; V.reponseDirection *= 1 + 0.03 * n; }],
  aero: ['Aileron et appuis', 'colle à la route à haute vitesse', (V, n) => { V.appui += 0.0003 * n; V.trainee *= 1 + 0.015 * n; }],
  transmission: ['Différentiel', 'meilleurs départs et sorties de virage', (V, n) => { V.traction *= 1 + 0.08 * n; }],
  direction: ['Direction', 'volant plus précis', (V, n) => { V.reponseDirection *= 1 + 0.1 * n; }],
};

/** Fiche d'une voiture avec ses pièces ({piece: niveau}). */
export function ameliorer(cle, pieces) {
  const V = { ...VOITURES[cle] };
  for (const [p, n] of Object.entries(pieces)) if (n && PIECES[p]) PIECES[p][2](V, n);
  return V;
}
export const toutesPieces = (n) => Object.fromEntries(Object.keys(PIECES).map((p) => [p, n]));

// ref : voiture et niveau de pièces des adversaires et des temps à battre.
export const CHAPITRES = [
  { nom: 'Débutant', ref: 'puce', niveau: 0, marge: 0.5, prime: 350, rivaux: ['puce', 'puce', 'bourdon'] },
  { nom: 'Amateur', ref: 'puce', niveau: 2, marge: 0.55, prime: 900, rivaux: ['puce', 'bourdon', 'renard70'] },
  { nom: 'Confirmé', ref: 'frelon', niveau: 1, marge: 0.6, prime: 2200, rivaux: ['frelon', 'renard70', 'frelon'] },
  { nom: 'Expert', ref: 'comet', niveau: 1, marge: 0.65, prime: 4500, rivaux: ['comet', 'lynx', 'orca'] },
  { nom: 'Légende', ref: 'falcon', niveau: 2, marge: 0.72, prime: 8000, rivaux: ['falcon', 'aquila', 'lynx'] },
];
// depart et longueur en mètres le long du circuit.
const E = (type, nom, depart, longueur) => ({ type, nom, depart, longueur });
export const EPREUVES = [
  [E('course', 'Premier départ', 150, 1600), E('chrono', 'Flugplatz contre la montre', 2500, 1500), E('propre', 'Sans toucher l’herbe', 900, 1300), E('freinage', 'Arrêt au cordeau', 18600, 500)],
  [E('course', 'Descente sur Adenau', 6000, 2200), E('radar', 'Radar de la Döttinger Höhe', 17900, 1500), E('chrono', 'Montée du Kesselchen', 9200, 2000), E('course', 'Duel au Karussell', 12000, 2500)],
  [E('course', 'Hatzenbach', 200, 3500), E('propre', 'Wehrseifen sans faute', 6400, 2000), E('chrono', 'Pflanzgarten', 15000, 2200), E('radar', 'Record de vitesse', 17600, 2000)],
  [E('course', 'Le secteur 2', 7000, 4500), E('freinage', 'Freinage de la mort', 19300, 900), E('chrono', 'Secteur 3 à fond', 13900, 4000), E('propre', 'Sang-froid', 3000, 3500)],
  [E('course', 'Nuit des champions', 0, 6900), E('chrono', 'Chrono royal', 100, 7000), E('radar', 'Mur du son', 17400, 2400), E('course', 'La Grande Boucle', 30, 20700)],
].flatMap((liste, c) => liste.map((e, i) => ({ ...e, id: `${c}-${i}`, chapitre: c })));

export const TYPES = { course: 'Course', chrono: 'Contre-la-montre', propre: 'Sans faute', radar: 'Vitesse maximale', freinage: 'Freinage' };

const CLE = 'nord-progression';
const ZONES = { carrosserie: 'Carrosserie', moteur: 'Moteur', chassis: 'Châssis', gommes: 'Gommes' };
const neuve = () => ({ pieces: {}, degats: { carrosserie: 0, moteur: 0, chassis: 0, gommes: 0 } });
const argent = (n) => Math.round(n).toLocaleString('fr-FR') + ' €';

export function creerProgression(message) {
  const vierge = () => ({ argent: REGLAGES.capital, garage: { puce: neuve() }, etoiles: {}, choix: '0-0', pilote: null, qualites: {} });
  let c = vierge();
  try { c = { ...c, ...JSON.parse(localStorage.getItem(CLE)) }; } catch { /* rien */ }
  let cache = null, cacheCle = '';
  const sauver = () => { cacheCle = ''; try { localStorage.setItem(CLE, JSON.stringify(c)); } catch { /* rien */ } };
  const total = (chap) => EPREUVES.filter((e) => e.chapitre === chap).reduce((t, e) => t + (c.etoiles[e.id] || 0), 0);
  const ouvert = (chap) => chap === 0 || (ouvert(chap - 1) && total(chap - 1) >= REGLAGES.etoilesPourSuite);
  const prixPiece = (cle, p) => { const n = c.garage[cle]?.pieces[p] || 0; return n >= 3 ? null : Math.round(VOITURES[cle].prix * REGLAGES.prixPiece[n]); };
  const usure = (cle) => c.garage[cle] ? Object.values(c.garage[cle].degats).reduce((a, b) => a + b, 0) / 4 : 0;
  const coutReparation = (cle) => Math.round(VOITURES[cle].prix * REGLAGES.reparation * usure(cle) * facteurAtelier(c.pilote));
  const etoiles = () => Object.values(c.etoiles).reduce((a, b) => a + b, 0);

  return {
    get argent() { return c.argent; },
    get epreuve() { const e = EPREUVES.find((x) => x.id === c.choix); return e && ouvert(e.chapitre) ? e : EPREUVES[0]; },
    possede: (cle) => !!c.garage[cle],
    get pilote() { return c.pilote; },
    replique: (moment) => replique(c.pilote, moment),
    degats: (cle) => c.garage[cle]?.degats || neuve().degats,
    /** Fiche réellement conduite : pièces, puis dégâts. */
    fiche(cle) {
      if (cle === cacheCle) return cache;
      const g = c.garage[cle] || neuve(), d = g.degats, V = ameliorer(cle, g.pieces);
      V.trainee *= 1 + 0.7 * d.carrosserie; V.couple = V.couple.map(([r, n]) => [r, n * (1 - 0.35 * d.moteur)]);
      V.gripArriere *= 1 - 0.14 * d.chassis; V.reponseDirection *= 1 - 0.3 * d.chassis;
      V.adherence *= 1 - 0.18 * d.gommes; V.freinage *= 1 - 0.18 * d.gommes;
      appliquerPilote(V, c.pilote, c.qualites);
      cacheCle = cle; cache = V; return V;
    },
    choc(cle, vn) {
      const d = c.garage[cle]?.degats;
      if (!d || vn < 2.5) return;
      const f = Math.min(0.5, (vn - 2.5) * 0.025) * facteurCasse(c.pilote, c.qualites);
      d.carrosserie = Math.min(1, d.carrosserie + f); d.chassis = Math.min(1, d.chassis + f * 0.6);
      d.moteur = Math.min(1, d.moteur + f * 0.4); d.gommes = Math.min(1, d.gommes + f * 0.3);
      sauver(); message(`CHOC · carrosserie ${Math.round(100 - d.carrosserie * 100)} % · ${replique(c.pilote, 'choc')}`, 'rouge');
    },
    /** Résultat d'une épreuve : paie les étoiles nouvelles, ou une petite prime si on rejoue. */
    resultat(epreuve, note, participation) {
      const prime = CHAPITRES[epreuve.chapitre].prime, avant = c.etoiles[epreuve.id] || 0, nouvelles = Math.max(0, note - avant);
      const gain = Math.round((nouvelles * prime + (nouvelles ? 0 : note * prime * REGLAGES.rejouer) + (note ? 0 : participation ? prime * 0.25 : 0)) * facteurGains(c.pilote, c.qualites));
      const ouvertAvant = ouvert(epreuve.chapitre + 1), rangAvant = rang(etoiles());
      c.etoiles[epreuve.id] = Math.max(avant, note); c.argent += gain; sauver();
      return { gain, grade: rang(etoiles()) > rangAvant ? GRADES[rang(etoiles())][1] : null,
        chapitre: !ouvertAvant && epreuve.chapitre < CHAPITRES.length - 1 && ouvert(epreuve.chapitre + 1) ? CHAPITRES[epreuve.chapitre + 1].nom : null };
    },
    action(nom, cle, valeur) {
      const g = c.garage[cle];
      if (nom === 'choisir') c.choix = valeur;
      // Le pilote se choisit une fois ; il faut recommencer la carrière pour en changer.
      if (nom === 'pilote' && !c.pilote && PERSOS[valeur]) c.pilote = valeur;
      if (nom === 'qualite' && QUALITES_PILOTE[valeur] && pointsLibres(etoiles(), c.qualites) > 0 && (c.qualites[valeur] || 0) < MAX_QUALITE) c.qualites[valeur] = (c.qualites[valeur] || 0) + 1;
      if (nom === 'acheter' && !g && c.argent >= VOITURES[cle].prix) { c.argent -= VOITURES[cle].prix; c.garage[cle] = neuve(); }
      if (nom === 'piece' && g) { const p = prixPiece(cle, valeur); if (p !== null && c.argent >= p) { c.argent -= p; g.pieces[valeur] = (g.pieces[valeur] || 0) + 1; } }
      if (nom === 'reparer' && g) {
        const cout = coutReparation(cle), part = cout ? Math.min(1, c.argent / cout) : 1;
        for (const z in g.degats) g.degats[z] *= 1 - part;
        c.argent -= Math.round(cout * part);
      }
      if (nom === 'vendre' && g && cle !== 'puce') { c.argent += Math.round(VOITURES[cle].prix * REGLAGES.revente) - coutReparation(cle); delete c.garage[cle]; }
      if (nom === 'recommencer') c = vierge();
      sauver();
    },
    html(cle) {
      const V = VOITURES[cle], g = c.garage[cle], choisie = this.epreuve.id;
      const bouton = (a, texte, actif = true, v = '') => `<button type="button" class="ghost-btn" data-a="${a}" data-v="${v}" ${actif ? '' : 'disabled'}>${texte}</button>`;
      if (!c.pilote) return '<div class="chapitre">Choisissez votre pilote : jeune, amateur, et plein d’illusions</div><div class="persos">' + Object.entries(PERSOS).map(([k, p]) =>
        `<button type="button" class="perso" data-a="pilote" data-v="${k}"><b>${p.nom} « ${p.surnom} »</b><span>${p.histoire}</span><small>+ ${p.fort}</small><small>− ${p.faible}</small></button>`).join('') + '</div>';
      const perso = PERSOS[c.pilote], n = etoiles(), r = rang(n), libres = pointsLibres(n, c.qualites);
      let h = `<div class="fiche-pilote"><b>${perso.nom} « ${perso.surnom} » · ${GRADES[r][1]}</b>
        <span>${perso.histoire}</span><small>+ ${perso.fort} · − ${perso.faible}</small>
        <small>${GRADES[r + 1] ? `${n} étoiles · grade « ${GRADES[r + 1][1]} » à ${GRADES[r + 1][0]}` : `${n} étoiles · grade maximal`}${libres > 0 ? ` · ${libres} point(s) à placer` : ''}</small>
        <div class="ligne">${Object.entries(QUALITES_PILOTE).map(([k, [nom, effet]]) => { const v = c.qualites[k] || 0;
          return `<button type="button" class="ghost-btn" data-a="qualite" data-v="${k}" title="${effet}" ${libres > 0 && v < MAX_QUALITE ? '' : 'disabled'}>${nom} ${'●'.repeat(v)}${'○'.repeat(MAX_QUALITE - v)}</button>`; }).join('')}</div></div>`;
      h += `<div class="bourse"><b>${argent(c.argent)}</b><span>${V.nom}${g ? '' : ' · pas encore à vous'}</span></div>`;
      if (!g) h += `<div class="ligne">${bouton('acheter', `ACHETER · ${argent(V.prix)}`, c.argent >= V.prix)}<span>Choisissez une autre voiture ci-dessus pour rouler.</span></div>`;
      else {
        h += '<div class="pieces">' + Object.entries(PIECES).map(([p, [nom, effet]]) => {
          const n = g.pieces[p] || 0, prix = prixPiece(cle, p);
          return `<button type="button" class="piece" data-a="piece" data-v="${p}" ${prix === null || c.argent < prix ? 'disabled' : ''} title="${effet}">
            <b>${nom}</b><i>${'●'.repeat(n)}${'○'.repeat(3 - n)}</i><small>${effet}</small><em>${prix === null ? 'Au maximum' : argent(prix)}</em></button>`;
        }).join('') + '</div>';
        h += `<div class="ligne">${Object.entries(ZONES).map(([z, n]) => `<span>${n} ${Math.round(100 - g.degats[z] * 100)} %</span>`).join('')}
          ${bouton('reparer', `RÉPARER · ${argent(coutReparation(cle))}`, coutReparation(cle) > 0)}${cle === 'puce' ? '' : bouton('vendre', 'VENDRE')}</div>`;
      }
      h += CHAPITRES.map((ch, i) => {
        if (!ouvert(i)) return `<div class="chapitre ferme">${ch.nom} · verrouillé (${REGLAGES.etoilesPourSuite} étoiles au niveau précédent)</div>`;
        return `<div class="chapitre">${ch.nom} · ${total(i)}/12 étoiles · ${argent(ch.prime)} par étoile</div><div class="epreuves">` + EPREUVES.filter((e) => e.chapitre === i).map((e) => {
          const s = c.etoiles[e.id] || 0;
          return `<button type="button" class="epreuve${e.id === choisie ? ' active' : ''}" data-a="choisir" data-v="${e.id}"><small>${TYPES[e.type]} · ${(e.longueur / 1000).toFixed(1)} km</small><b>${e.nom}</b><i>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</i></button>`;
        }).join('') + '</div>';
      }).join('');
      return h + `<div class="ligne">${bouton('recommencer', 'RECOMMENCER LA CARRIÈRE')}</div>`;
    },
  };
}
