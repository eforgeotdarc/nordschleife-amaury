// Bibliothèque de voitures : toutes les différences de conduite sont ici.
// Aucun import, aucune logique d'affichage. Valeurs calibrées au banc d'essai
// sur le tour complet (20,8 km) ; voir BIBLIOTHEQUE_VOITURES.md.
//
// Unités : masse kg · couple [tr/min, N·m] · rapports = km/h de passage au rapport
// suivant · traction, freinage, adherence, adherenceHerbe en m/s² · appui en
// m/s² par (m/s)² · trainee en 1/m · roulement en m/s² · vmax en m/s
// · reponseDirection en 1/s · poidsAvant : part du poids sur l'avant (0 à 1)
// · hauteurCG : hauteur du centre de gravité en m (plus haut = plus de transfert)
// · gripArriere : grip arrière / grip avant (sous 1 = survireuse, au-dessus = sûre)
// · aide : 0 = aucune aide, 1 = antipatinage et contre-braquage assistés au maximum.
export const VOITURES = {
  puce: {
    cylindres: 4,
    nom: 'Poussin Turbo', categorie: 'route', prix: 5000, forme: 'puce',
    peinture: '#e8b923', accent: '#222222', numero: '7', moteur: 'Essence 1.2', transmission: 'avant',
    particularite: 'Râleur en côte, héros en ville. Se faufile partout, mais il faut garder son élan.',
    histoire: 'Offert par une tante qui ne s’en servait plus que pour aller au marché. Il sent encore le poireau. En descente, il se prend pour un avion.',
    masse: 940, regimeMax: 6500, ralenti: 850, rendement: 0.86, couple: [[850, 95], [2500, 140], [4000, 155], [5500, 145], [6500, 118]],
    rapports: [48, 86, 126, 165], traction: 5.0, trainee: 0.00062, roulement: 0.14, vmax: 51,
    freinage: 9.6, adherence: 8.6, appui: 0, adherenceHerbe: 4.4, reponseDirection: 10,
    poidsAvant: 0.62, hauteurCG: 0.52, gripArriere: 1.12, aide: 0.9,
  },
  bourdon: {
    cylindres: 4,
    nom: 'Tonton Diesel', categorie: 'route', prix: 9000, forme: 'bourdon',
    peinture: '#f4f1e6', accent: '#d9481c', numero: '13', moteur: 'Diesel 2.0', transmission: 'arriere',
    particularite: 'Jamais pressé, jamais impressionné. Il penche, freine tard, mais traverse l’herbe en sifflotant.',
    histoire: 'Deux tonnes de bonne volonté. Démarre le lundi ce qu’on lui a demandé le vendredi. Personne n’a jamais retrouvé le fond de son coffre.',
    masse: 2150, regimeMax: 4200, ralenti: 800, rendement: 0.86, couple: [[800, 220], [1600, 420], [2800, 430], [3600, 380], [4200, 290]],
    rapports: [36, 66, 100, 134], traction: 4.2, trainee: 0.00068, roulement: 0.18, vmax: 47,
    freinage: 8.2, adherence: 7.2, appui: 0, adherenceHerbe: 5.8, reponseDirection: 5,
    poidsAvant: 0.54, hauteurCG: 0.8, gripArriere: 1.14, aide: 0.9,
  },
  renard70: {
    cylindres: 6,
    nom: 'Papy Glissade', categorie: 'sport', prix: 15000, forme: 'renard70',
    peinture: '#c4491d', accent: '#f3e9d2', numero: '70', moteur: '6 cylindres 2.8', transmission: 'arriere',
    particularite: 'Il a connu 1970 et refuse toute assistance. L’arrière glisse : contre-braquez.',
    histoire: 'Il commence toutes ses phrases par « de mon temps ». Pas d’ABS, pas d’antipatinage, pas de pitié. Il perd un peu d’huile, il appelle ça marquer son territoire.',
    masse: 1020, regimeMax: 7200, ralenti: 900, rendement: 0.85, couple: [[900, 170], [3000, 240], [4800, 265], [6200, 245], [7200, 210]],
    rapports: [62, 104, 150, 198], traction: 6.2, trainee: 0.00058, roulement: 0.15, vmax: 64,
    freinage: 9.8, adherence: 8.8, appui: 0, adherenceHerbe: 4.6, reponseDirection: 7,
    poidsAvant: 0.52, hauteurCG: 0.48, gripArriere: 1.06, aide: 0.35,
  },
  frelon: {
    cylindres: 4,
    nom: 'Frelon Vexé', categorie: 'sport', prix: 18000, forme: 'frelon',
    peinture: '#1f9d55', accent: '#111111', numero: '22', moteur: 'Turbo 2.0', transmission: 'avant',
    particularite: 'Petit, nerveux, susceptible. Facile à mener, mais il élargit si on accélère trop tôt.',
    histoire: 'Petit et persuadé d’être grand. Se vexe quand on le double, se vexe quand on ne le double pas. Son turbo souffle comme un ado à qui on demande de ranger sa chambre.',
    masse: 1380, regimeMax: 6800, ralenti: 850, rendement: 0.87, couple: [[850, 170], [2000, 400], [4500, 420], [5800, 380], [6800, 300]],
    rapports: [60, 98, 142, 188, 232], traction: 6.4, trainee: 0.00055, roulement: 0.15, vmax: 72,
    freinage: 11.2, adherence: 9.9, appui: 0.0001, adherenceHerbe: 4.6, reponseDirection: 9,
    poidsAvant: 0.62, hauteurCG: 0.5, gripArriere: 1.14, aide: 0.75,
  },
  comet: {
    cylindres: 8,
    nom: 'Madame Relance', categorie: 'gt', prix: 42000, modele: 'comet_rs', echelle: [1, 1, 1],
    peinture: null, accent: null, numero: '48', moteur: 'Biturbo', transmission: 'arriere',
    particularite: 'Élégante jusqu’à la sortie de virage, puis elle vous plaque au siège.',
    histoire: 'Sac à main, gants en cuir et 700 Nm de couple. Elle vous dit « après vous » au virage et vous reprend dans la ligne droite.',
    masse: 1420, regimeMax: 7500, ralenti: 1800, rendement: 0.86, couple: [[1800, 520], [3500, 700], [5000, 710], [6000, 680], [7000, 595], [7500, 555]],
    rapports: [62, 104, 148, 192, 240, 295], traction: 9.2, trainee: 0.00050, roulement: 0.20, vmax: 83,
    freinage: 14.2, adherence: 11.0, appui: 0.0007, adherenceHerbe: 4.8, reponseDirection: 6.8,
    poidsAvant: 0.51, hauteurCG: 0.47, gripArriere: 1.12, aide: 0.5,
  },
  lynx: {
    cylindres: 8,
    nom: 'Grand Nez', categorie: 'gt', prix: 45000, modele: 'lynx_r', echelle: [1, 1, 1],
    peinture: null, accent: null, numero: '64', moteur: 'V8 atmosphérique', transmission: 'arriere',
    particularite: 'Son nez arrive toujours le premier. Imbattable en ligne droite, moins à l’aise en virage.',
    histoire: 'Son capot passe la ligne d’arrivée un bon moment avant le conducteur. En créneau, prévoir un quart d’heure et un ami.',
    masse: 1360, regimeMax: 7500, ralenti: 1800, rendement: 0.87, couple: [[1800, 360], [3500, 530], [5200, 665], [6500, 640], [7500, 575]],
    rapports: [62, 106, 150, 200, 252, 308], traction: 8.9, trainee: 0.00039, roulement: 0.18, vmax: 90,
    freinage: 14.0, adherence: 10.8, appui: 0.0004, adherenceHerbe: 4.6, reponseDirection: 7.2,
    poidsAvant: 0.5, hauteurCG: 0.45, gripArriere: 1.10, aide: 0.5,
  },
  orca: {
    cylindres: 10,
    nom: 'Gros Pépère', categorie: 'gt', prix: 40000, modele: 'orca_s', echelle: [1, 1, 1],
    peinture: null, accent: null, numero: '52', moteur: 'V10', transmission: 'integrale',
    particularite: 'Quatre roues motrices et bon appétit. Départ canon, à l’aise dans l’herbe, lourd au freinage.',
    histoire: 'Quatre roues motrices, dix cylindres, zéro régime. Traverse une pelouse comme d’autres traversent le salon. Le pompiste l’appelle par son prénom.',
    masse: 1620, regimeMax: 7500, ralenti: 1800, rendement: 0.84, couple: [[1800, 340], [3500, 500], [5000, 640], [6000, 690], [7000, 670], [7500, 630]],
    rapports: [60, 102, 146, 190, 236, 295], traction: 11.2, trainee: 0.00054, roulement: 0.22, vmax: 80,
    freinage: 12.8, adherence: 10.7, appui: 0.0006, adherenceHerbe: 7.0, reponseDirection: 5.8,
    poidsAvant: 0.53, hauteurCG: 0.58, gripArriere: 1.14, aide: 0.8,
  },
  falcon: {
    cylindres: 6,
    nom: 'Premier de la Classe', categorie: 'gt', prix: 50000, modele: 'falcon_gt', echelle: [1, 1, 1],
    peinture: null, accent: null, numero: '27', moteur: 'Flat-six atmosphérique', transmission: 'arriere',
    particularite: 'Propre, précis, un peu agaçant. Virages rapides et freinage parfaits, moins vite en pointe.',
    histoire: 'Toujours à l’heure, toujours propre, toujours la main levée. Les autres voitures ne l’invitent plus à leurs anniversaires.',
    masse: 1280, regimeMax: 8800, ralenti: 1800, rendement: 0.85, couple: [[1800, 240], [3500, 340], [5000, 430], [6100, 465], [7600, 470], [8800, 440]],
    rapports: [60, 100, 142, 186, 230, 285], traction: 9.6, trainee: 0.00060, roulement: 0.20, vmax: 78,
    freinage: 16.6, adherence: 11.2, appui: 0.0016, adherenceHerbe: 4.2, reponseDirection: 9,
    poidsAvant: 0.43, hauteurCG: 0.42, gripArriere: 1.14, aide: 0.55,
  },
  volta: {
    cylindres: 0,
    nom: 'Miss Pile', categorie: 'extreme', prix: 95000, forme: 'volta',
    peinture: '#dfe9f2', accent: '#1ea7ff', numero: '88', moteur: 'Électrique', transmission: 'integrale',
    particularite: 'Silencieuse et foudroyante, mais 2 100 kg à ralentir et à inscrire.',
    histoire: 'Part si vite qu’on laisse son estomac au départ. Ne fait aucun bruit : les vaches ne lèvent même pas la tête. Demande sa prise le soir.',
    masse: 2100, regimeMax: 16000, ralenti: 1500, rendement: 0.92, couple: [[1500, 1150], [5600, 1150], [8000, 805], [12000, 537], [16000, 403]],
    rapports: [290], traction: 12.0, trainee: 0.00042, roulement: 0.20, vmax: 77,
    freinage: 12.6, adherence: 10.4, appui: 0.0004, adherenceHerbe: 5.2, reponseDirection: 6,
    poidsAvant: 0.5, hauteurCG: 0.45, gripArriere: 1.14, aide: 0.8,
  },
  aquila: {
    cylindres: 8,
    nom: 'La Ventouse', categorie: 'extreme', prix: 120000, forme: 'aquila',
    peinture: '#0d0d12', accent: '#ffcc00', numero: '1', moteur: 'V8 hybride', transmission: 'arriere',
    particularite: 'Plus elle va vite, plus elle colle. Lentement, elle boude, et dans l’herbe elle vous abandonne.',
    histoire: 'Un aileron grand comme une table à repasser. À 250, elle colle au plafond. À 40, elle fait la tête et exige des explications.',
    masse: 1030, regimeMax: 8500, ralenti: 1800, rendement: 0.88, couple: [[1800, 420], [3500, 580], [5500, 680], [7000, 680], [8500, 590]],
    rapports: [78, 122, 168, 214, 262, 315], traction: 9.8, trainee: 0.00068, roulement: 0.18, vmax: 90,
    freinage: 19.0, adherence: 11.2, appui: 0.0036, adherenceHerbe: 3.2, reponseDirection: 11,
    poidsAvant: 0.46, hauteurCG: 0.33, gripArriere: 1.12, aide: 0.5,
  },
  fleche: {
    cylindres: 6,
    nom: 'Diva F1', categorie: 'extreme', prix: 180000, forme: 'f1',
    peinture: '#c4c9ce', accent: '#00b8a9', numero: '44', moteur: 'V6 turbo hybride', transmission: 'arriere',
    particularite: '800 kg de caprices : appui énorme, freinage violent. Elle n’obéit qu’aux pilotes décidés.',
    histoire: 'Exige des pneus tièdes, un volant à boutons et qu’on ne lui parle pas avant le premier virage. Trouve le reste du parking très vulgaire.',
    masse: 800, regimeMax: 12500, ralenti: 4000, rendement: 0.9, couple: [[4000, 380], [7000, 560], [10000, 610], [11500, 560], [12500, 490]],
    rapports: [95, 130, 165, 200, 235, 270, 305], traction: 12.5, trainee: 0.00078, roulement: 0.18, vmax: 95,
    freinage: 22.0, adherence: 12.5, appui: 0.0042, adherenceHerbe: 3.0, reponseDirection: 12,
    poidsAvant: 0.45, hauteurCG: 0.28, gripArriere: 1.14, aide: 0.6,
  },
};
export const CATEGORIES = { route: 'Route', sport: 'Sport', gt: 'GT', extreme: 'Extrême' };
export const ADHERENCE_PLAFOND = 26;

/** Adhérence latérale disponible (m/s²) : elle augmente avec la vitesse grâce à l'appui. */
export function adherenceLaterale(v, vitesse, dansHerbe = false) {
  const g = dansHerbe ? v.adherenceHerbe : v.adherence + v.appui * vitesse * vitesse;
  return Math.min(ADHERENCE_PLAFOND, g);
}
/** Freinage disponible (m/s²) : l'appui aide aussi à freiner. */
export function freinageMax(v, vitesse) { return v.freinage + 0.5 * v.appui * vitesse * vitesse; }
function coupleA(v, regime) {
  const p = v.couple;
  if (regime <= p[0][0]) return p[0][1];
  for (let i = 0; i < p.length - 1; i++) if (regime <= p[i + 1][0]) {
    const f = (regime - p[i][0]) / (p[i + 1][0] - p[i][0]);
    return p[i][1] + (p[i + 1][1] - p[i][1]) * f;
  }
  return p[p.length - 1][1];
}
/** Remplace gt3Drivetrain : même format de retour. */
export function transmission(v, vitesse, gaz = 1) {
  const s = Math.abs(vitesse), kmh = s * 3.6, r = v.rapports;
  let i = 0; while (i < r.length - 1 && kmh > r[i]) i++;
  const rpm = Math.min(v.regimeMax, Math.max(v.ralenti, v.regimeMax * kmh / r[i]));
  const puissance = coupleA(v, rpm) * Math.max(rpm, 300) * Math.PI / 30 * v.rendement;
  const driveAccel = Math.min(v.traction, puissance / (v.masse * Math.max(s, 4))) * gaz;
  return { gear: i + 1, rpm, driveAccel, drag: v.trainee * vitesse * s, rolling: v.roulement, vmax: v.vmax };
}
export function puissanceCh(v) { return Math.round(Math.max(...v.couple.map(([n, c]) => c * n * Math.PI / 30)) / 735.5); }
