// Le pilote du joueur (carrière) : caractère, grade, qualités et répliques.
// Personnages inventés. Les adversaires menés par l'ordinateur sont dans pilotes.js.

// Étoiles à gagner pour chaque grade. Chaque nouveau grade donne un point de qualité.
export const GRADES = [[0, 'Apprenti'], [4, 'Amateur'], [10, 'Espoir'], [20, 'Confirmé'], [32, 'As du Ring'], [46, 'Légende']];
export const QUALITES_PILOTE = {
  freinage: ['Freinage', 'freine un peu plus court'],
  maitrise: ['Maîtrise', 'rattrape mieux les glisses'],
  sangfroid: ['Sang-froid', 'abîme moins la voiture'],
  affaires: ['Sens des affaires', 'primes plus grosses'],
};
export const MAX_QUALITE = 3;

export const PERSOS = {
  capucine: {
    nom: 'Capucine', surnom: 'Métronome',
    histoire: 'Elle range ses chaussettes par couleur et ses trajectoires au centimètre. A eu son permis du premier coup, et le rappelle souvent.',
    fort: 'rattrape mieux les glisses', faible: 'gagne moins de primes',
    aide: 0.08, gains: 0.9,
    repliques: { depart: 'Comme à l’entraînement. Donc parfaitement.', victoire: 'Conforme à mes prévisions, à deux dixièmes près.', defaite: 'Je vais refaire mon tableau.', choc: 'Ceci n’était pas prévu au planning.' },
  },
  tonio: {
    nom: 'Tonio', surnom: 'Dernier-Freinage',
    histoire: 'Pense que la pédale de gauche est décorative. Parle en roulant, parle à l’arrivée, parle même dans le bac à graviers.',
    fort: 'freine plus court', faible: 'abîme davantage la voiture',
    frein: 1.05, casse: 1.25,
    repliques: { depart: 'Regardez bien, je ne freinerai qu’une fois !', victoire: 'Trop facile ! Quelqu’un a filmé, au moins ?', defaite: 'C’est le soleil. Ou le vent. Ou les deux.', choc: 'C’est le rail qui a bougé !' },
  },
  zoe: {
    nom: 'Zoé', surnom: 'Turbo',
    histoire: 'Petite-fille d’une championne de rallye. Mamie lui a appris à démarrer avant de lui apprendre à lacer ses chaussures.',
    fort: 'départs canon', faible: 'freine un peu tard',
    traction: 1.08, frein: 0.97,
    repliques: { depart: 'Mamie, celui-là est pour toi !', victoire: 'Mamie va encore dire qu’elle allait plus vite.', defaite: 'Ne le dites pas à Mamie.', choc: 'Mamie appelle ça « saluer le paysage ».' },
  },
  basile: {
    nom: 'Basile', surnom: 'Bricol’',
    histoire: 'Répare tout avec du ruban adhésif et de l’optimisme. A toujours une clé de 10 dans la poche, même à la piscine.',
    fort: 'réparations moins chères', faible: 'un peu moins précis au volant',
    atelier: 0.6, volant: 0.93,
    repliques: { depart: 'Si ça fait un bruit bizarre, c’est normal.', victoire: 'Et tout tient encore ! Presque tout.', defaite: 'C’est la faute du boulon qui me restait en trop.', choc: 'Pas grave, j’ai du scotch.' },
  },
  lena: {
    nom: 'Léna', surnom: 'Carnet-de-Chèques',
    histoire: 'A trouvé un sponsor avant de trouver ses gants. Son casque affiche une boulangerie, un garage et un marchand de matelas.',
    fort: 'gagne plus d’argent', faible: 'se débrouille seule dans les glisses',
    aide: -0.08, gains: 1.15,
    repliques: { depart: 'Souriez, les sponsors regardent.', victoire: 'Le marchand de matelas va être ravi.', defaite: 'On dira que c’était une sortie publicitaire.', choc: 'Ça, c’est le logo de la boulangerie qui est parti.' },
  },
};

export const rang = (etoiles) => GRADES.reduce((r, [seuil], i) => (etoiles >= seuil ? i : r), 0);
export const pointsLibres = (etoiles, q) => rang(etoiles) - Object.values(q).reduce((a, b) => a + b, 0);
export const replique = (perso, moment) => (PERSOS[perso] ? `${PERSOS[perso].nom} : « ${PERSOS[perso].repliques[moment]} »` : '');

/** Applique le caractère et les qualités du pilote à la fiche (copie) de la voiture. */
export function appliquerPilote(V, perso, q) {
  const p = PERSOS[perso] || {};
  V.freinage *= (p.frein || 1) * (1 + 0.025 * (q.freinage || 0));
  V.traction *= p.traction || 1;
  V.reponseDirection *= p.volant || 1;
  V.aide = Math.max(0, Math.min(1, V.aide + (p.aide || 0) + 0.06 * (q.maitrise || 0)));
  return V;
}
export const facteurGains = (perso, q) => (PERSOS[perso]?.gains || 1) * (1 + 0.06 * (q.affaires || 0));
export const facteurCasse = (perso, q) => (PERSOS[perso]?.casse || 1) * (1 - 0.1 * (q.sangfroid || 0));
export const facteurAtelier = (perso) => PERSOS[perso]?.atelier || 1;
