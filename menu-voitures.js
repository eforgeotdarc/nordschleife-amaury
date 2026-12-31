// Cartes du menu, générées depuis la bibliothèque : une fiche ajoutée dans voitures.js apparaît ici.
import { VOITURES, CATEGORIES, puissanceCh, transmission } from './voitures.js';

const ROUES = { avant: 'traction', arriere: 'propulsion', integrale: '4 roues motrices' };
function barres(v) {
  let s = 0, t = 0;                                      // accélération : temps de 0 à 100 km/h simulé
  while (s < 100 / 3.6 && t < 30) { s += transmission(v, s, 1).driveAccel * 0.05; t += 0.05; }
  const n = (x, a, b) => Math.max(0.08, Math.min(1, (x - a) / (b - a)));
  return [['Accélération', n(1 / t, 1 / 14, 1 / 2.4)], ['Vitesse', n(v.vmax, 40, 90)],
    ['Virage', n(v.adherence + v.appui * 2500, 7, 20.5)], ['Freinage', n(v.freinage + v.appui * 1250, 7.5, 23)]];
}

export function creerMenuVoitures(choisie, surChoix) {
  const zone = document.querySelector('.car-select');
  zone.innerHTML = '<div class="panel-label">CHOIX DU VÉHICULE</div><div class="onglets"></div><div class="car-cards"></div><p class="histoire-auto" id="histoireAuto"></p>';
  const onglets = zone.querySelector('.onglets'), cartes = zone.querySelector('.car-cards');
  const $ = (id) => document.getElementById(id);
  function detail(cle) {
    const v = VOITURES[cle];
    $('previewCarName').textContent = `${v.nom.toUpperCase()} · N°${v.numero}`;
    $('previewDetail').textContent = v.particularite;
    $('histoireAuto').textContent = `${v.nom} : ${v.histoire}`;
  }
  function categorie(c) {
    onglets.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.cat === c));
    cartes.innerHTML = '';
    for (const [cle, v] of Object.entries(VOITURES).filter(([, x]) => x.categorie === c)) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'car-card' + (cle === choisie ? ' selected' : ''); b.dataset.car = cle;
      b.innerHTML = `<div class="car-card-top"><span class="car-make">${ROUES[v.transmission]}</span><span class="car-badge">N°${v.numero}</span></div>
        <div class="car-name">${v.nom}</div>
        <div class="car-specs"><span>${puissanceCh(v)} ch</span><span>${v.masse} kg</span><span>${v.moteur}</span></div>
        <div class="jauges">${barres(v).map(([nom, x]) => `<i>${nom}<u><s style="width:${Math.round(x * 100)}%"></s></u></i>`).join('')}</div>`;
      b.addEventListener('click', () => {
        choisie = cle;
        cartes.querySelectorAll('.car-card').forEach((x) => x.classList.toggle('selected', x === b));
        detail(cle); surChoix(cle);
      });
      cartes.appendChild(b);
    }
  }
  for (const [c, nom] of Object.entries(CATEGORIES)) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.cat = c; b.textContent = nom;
    b.addEventListener('click', () => categorie(c));
    onglets.appendChild(b);
  }
  categorie(VOITURES[choisie].categorie);
  detail(choisie);
}
