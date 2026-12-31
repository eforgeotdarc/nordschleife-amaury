// Raccorde les fonctions ajoutées (chrono, manettes, son, effets, fantôme, course à deux, qualité)
// à main.js, qui n'appelle que les méthodes renvoyées ici.
import { creerChrono } from './chrono.js';
import { creerManettes } from './manettes.js';
import { creerSon } from './son.js';
import { creerMusique } from './musique.js';
import { basculerMuet, muet } from './audio.js';
import { creerEffets } from './effets.js';
import { creerDistante, entre } from './distante.js';
import { creerCourse } from './course-a-deux.js';
import { VOITURES } from './voitures.js';
import { creerDefis } from './defis.js';
import { creerProgression } from './progression.js';
import { creerEpreuves } from './epreuves.js';
import { creerEndurance } from './endurance.js';

const QUALITES = { basse: { ratio: 1, ombre: 0, foret: 500 }, moyenne: { ratio: 1.25, ombre: 1024, foret: 900 }, haute: { ratio: 1.75, ombre: 2048, foret: 1300 } };

export function brancherModules(api) {
  const { car, state, sessionCfg } = api;
  const calque = document.createElement('div');
  calque.className = 'infos hidden';
  calque.innerHTML = '<div id="mEcart"></div><div id="mMessage"></div><div id="mCourse"></div>';
  document.body.appendChild(calque);
  const $ = (id) => document.getElementById(id);
  let fin = 0;
  const message = (texte, couleur = '') => { $('mMessage').textContent = texte; $('mMessage').className = couleur; fin = performance.now() + 4000; };

  const chrono = creerChrono({
    piste: () => ({ longueur: api.piste().metadata.lengthMeters, checkpoints: api.piste().checkpoints, sectors: api.piste().sectors }),
    voiture: api.voiture, message,
  });
  const manettes = creerManettes({ enConduite: () => state.mode === 'driving' });
  const son = creerSon();
  const musique = creerMusique();
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' && e.key !== 'm') return;
    if (e.repeat || e.target.tagName === 'INPUT' || (e.code === 'KeyM' && e.key === ',')) return;
    message(basculerMuet() ? 'Son coupé (M pour le remettre)' : 'Son rétabli');
  });
  const effets = creerEffets(api.scene);
  const course = creerCourse(api, message);
  const carriere = creerProgression(message);
  const enCarriere = () => sessionCfg.mode === 'carriere';
  const epreuves = creerEpreuves(api, message, carriere);
  const defis = creerDefis(api, message);
  const endurance = creerEndurance(api, message);
  window.addEventListener('keydown', (e) => {
    if (!endurance.actif || e.target.tagName === 'INPUT') return;
    if (e.key.toLowerCase() === 'p') { endurance.changerPneus('pluie'); message('Pneus pluie au prochain arrêt'); }
    if (e.key.toLowerCase() === 'o') { endurance.changerPneus('sec'); message('Pneus secs au prochain arrêt'); }
  });
  let fantome = null, voirFantome = true, herbe = false, contact = false;

  // --- Réglages ajoutés au menu ----------------------------------------------
  let qualite = 'haute', lentDepuis = 0, images = 60;
  try { qualite = localStorage.getItem('nord-qualite') || 'haute'; } catch { /* rien */ }
  const rang = document.createElement('div');
  rang.className = 'settings-row';
  rang.innerHTML = `<label>Qualité<select id="qualite"><option value="basse">Basse</option><option value="moyenne">Moyenne</option><option value="haute">Haute</option></select></label>
    <label>Bruitages<select id="volume"><option value="0">Coupé</option><option value="0.35">Faible</option><option value="0.7">Moyen</option><option value="1">Fort</option></select></label>
    <label>Musique<select id="musique"><option value="partout">Menu et course</option><option value="menu">Menu seul</option><option value="non">Coupée</option></select></label>
    <label>Fantôme du record<select id="fantome"><option value="1">Affiché</option><option value="0">Masqué</option></select></label>
    <label>Commandes<button type="button" class="ghost-btn" id="reglerManette">MANETTES</button></label>`;
  document.querySelector('.sun-row').before(rang);
  function regler(q) {
    qualite = QUALITES[q] ? q : 'haute';
    const p = QUALITES[qualite];
    api.renderer.setPixelRatio(Math.min(window.devicePixelRatio, p.ratio));
    api.renderer.setSize(window.innerWidth, window.innerHeight);
    api.soleil.castShadow = p.ombre > 0;
    if (p.ombre && api.soleil.shadow.mapSize.x !== p.ombre) {
      api.soleil.shadow.mapSize.set(p.ombre, p.ombre);
      api.soleil.shadow.map?.dispose(); api.soleil.shadow.map = null;
    }
    api.reglerForet(p.foret);
    $('qualite').value = qualite;
  }
  regler(qualite);
  $('qualite').onchange = (e) => { regler(e.target.value); try { localStorage.setItem('nord-qualite', qualite); } catch { /* rien */ } };
  $('volume').value = String(son.volume); $('volume').onchange = (e) => { son.volume = Number(e.target.value); };
  $('musique').value = musique.mode; $('musique').onchange = (e) => { musique.mode = e.target.value; };
  $('fantome').onchange = (e) => { voirFantome = e.target.value === '1'; };
  $('reglerManette').onclick = () => manettes.ouvrir();

  const extra = document.createElement('div');
  extra.className = 'defis';
  extra.innerHTML = `<div class="settings-row">
      <label class="o-race">Adversaires<select id="niveau"><option value="facile">Faciles</option><option value="moyen" selected>Moyens</option><option value="difficile">Difficiles</option></select></label>
      <label class="o-pari">Mon temps au tour annoncé<input id="annonce" placeholder="ex. 9:30 (vide : automatique)"></label>
    </div>
    <div class="garage" id="garage"></div>
    <div class="ligne o-endurance"><button type="button" class="ghost-btn" id="relaisCode">COPIER LE CODE DE RELAIS</button><input id="relaisSaisie" placeholder="Code reçu"><button type="button" class="ghost-btn" id="relaisPrendre">REPRENDRE</button><button type="button" class="ghost-btn" id="relaisZero">NOUVELLE COURSE</button></div>
    <div class="ligne"><button type="button" class="ghost-btn" id="exporter">EXPORTER MON FANTÔME</button><label class="ghost-btn">IMPORTER UN FANTÔME<input type="file" id="importer" accept=".json" hidden></label><span id="avisFantome"></span></div>`;
  document.querySelector('.sun-row').before(extra);
  const garage = () => {
    const actif = sessionCfg.mode === 'carriere';
    $('garage').classList.toggle('hidden', !actif);
    if (actif) $('garage').innerHTML = carriere.html(api.voiture());
    for (const id of ['lapsSelect', 'durationSelect']) $(id).closest('label').classList.toggle('hidden', actif);
  };
  const options = () => extra.querySelectorAll('[class*="o-"]').forEach((el) => el.classList.toggle('hidden', !el.classList.contains('o-' + sessionCfg.mode)));
  $('modeSelect').addEventListener('change', () => setTimeout(options));
  $('niveau').onchange = (e) => { defis.niveau = e.target.value; };
  $('garage').onclick = (e) => {
    const bouton = e.target.closest('[data-a]');
    if (bouton) { carriere.action(bouton.dataset.a, api.voiture(), bouton.dataset.v); garage(); }
    e.stopPropagation();
  };
  $('modeSelect').addEventListener('change', () => setTimeout(() => {
    // En entrant dans la carrière, on se place sur une voiture que l'on possède.
    if (enCarriere() && !carriere.possede(api.voiture())) { document.querySelector('.onglets [data-cat="route"]').click(); document.querySelector('.car-card[data-car="puce"]').click(); }
    garage();
    // Le bouton de départ reste à portée malgré la liste des épreuves.
    document.querySelector('.menu-actions').classList.toggle('collant', enCarriere());
  }));
  document.querySelector('.menu').addEventListener('click', () => setTimeout(garage));
  $('relaisCode').onclick = async () => {
    const code = endurance.code();
    if (!code) return message('Aucune course en cours');
    $('relaisSaisie').value = code; try { await navigator.clipboard.writeText(code); } catch { $('relaisSaisie').select(); }
    $('avisFantome').textContent = 'Code de relais prêt : envoyez-le à votre coéquipier.';
  };
  $('relaisPrendre').onclick = () => { $('avisFantome').textContent = endurance.reprendre($('relaisSaisie').value) ? 'Relais prêt : lancez la session.' : 'Code non reconnu.'; };
  $('relaisZero').onclick = () => { endurance.oublier(); $('avisFantome').textContent = 'Nouvelle course au prochain départ.'; };
  $('exporter').onclick = () => {
    const cle = api.voiture(), r = localStorage.getItem('nord-record-' + cle);
    if (!r) { $('avisFantome').textContent = 'Pas encore de tour validé avec cette voiture.'; return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`{"voiture":"${cle}","record":${r}}`], { type: 'application/json' }));
    a.download = `fantome-${cle}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('importer').onchange = async (e) => {
    try {
      const f = JSON.parse(await e.target.files[0].text()), r = f.record;
      if (!VOITURES[f.voiture] || !Number.isFinite(r?.temps) || !Array.isArray(r.trace) || !Array.isArray(r.passages)) throw new Error();
      // Le fantôme importé est gardé à part du record personnel.
      adverse = f; if (fantome) { fantome.retirer(); fantome = null; }
      $('avisFantome').textContent = `Fantôme chargé : ${VOITURES[f.voiture].nom}, ${api.formatTime(r.temps)}. Il roulera avec vous.`;
    } catch { $('avisFantome').textContent = 'Fichier non reconnu.'; }
    e.target.value = '';
  };
  let adverse = null;
  options(); setTimeout(garage);

  return {
    get enLigne() { return course.actif; },
    commandes(clavier) {
      const m = manettes.lire();
      let c = !m ? clavier : { gaz: Math.max(clavier.gaz, m.gaz), frein: Math.max(clavier.frein, m.frein),
        direction: Math.abs(m.direction) > Math.abs(clavier.direction) ? m.direction : clavier.direction, freinMain: clavier.freinMain || m.freinMain };
      if (course.bloque || defis.bloque || epreuves.bloque) return { gaz: 0, frein: 1, direction: c.direction, freinMain: 1 };
      if (state.mode === 'paused') return { gaz: 0, frein: 0, direction: 0, freinMain: 0 };
      // Suspension abîmée : la voiture tire d'un côté.
      const tire = enCarriere() ? carriere.degats(api.voiture()).chassis * 0.12 : 0;
      if (tire && Math.abs(car.speed) > 3) c = { ...c, direction: Math.max(-1, Math.min(1, c.direction + tire)) };
      return endurance.commandes(c);
    },
    fiche: () => (enCarriere() ? carriere.fiche(api.voiture()) : VOITURES[api.voiture()]),
    adherence: (s) => endurance.adherence(s),
    impact: (vn) => { if (enCarriere()) carriere.choc(api.voiture(), vn); },
    peutPartir(cle) {
      if (!course.actif && enCarriere() && !carriere.pilote) { $('avisFantome').textContent = 'Carrière : choisissez d’abord votre pilote.'; return false; }
      if (course.actif || !enCarriere() || carriere.possede(cle)) return true;
      $('avisFantome').textContent = 'Carrière : achetez d’abord cette voiture, ou choisissez le Poussin Turbo.';
      return false;
    },
    /** Après le départ d'une session : met en place le mode choisi. */
    defi() {
      defis.arreter(); endurance.arreter(); epreuves.arreter();
      $('endBilan').textContent = '';
      if (course.actif) return;
      if (enCarriere()) { sessionCfg.laps = 0; sessionCfg.durationMin = 0; epreuves.demarrer(carriere.epreuve); return; }
      if (sessionCfg.mode === 'endurance') { sessionCfg.laps = 0; sessionCfg.durationMin = 0; endurance.demarrer(); message('Mini 24 Heures · 30 minutes · arrêt au stand : à l’arrêt dans la voie des stands'); }
      else {
        sessionCfg.laps = Number($('lapsSelect').value); sessionCfg.durationMin = Number($('durationSelect').value);
        if (sessionCfg.mode !== 'free') sessionCfg.durationMin = 0;
        const [a, b] = $('annonce').value.split(':').map(Number);
        defis.demarrer(sessionCfg.mode, b === undefined ? a || 0 : a * 60 + b);
      }
    },
    quitter() { defis.arreter(); endurance.arreter(); epreuves.arreter(); },
    pas(h, info, surHerbe) {
      herbe = surHerbe;
      course.pas();
      defis.pas(h, info, surHerbe, () => {});
      epreuves.pas(h, info, surHerbe);
      endurance.pas(h, info.s);
      if (car.wallContact && !contact) { son.choc(); manettes.vibrer(0.6); }
      contact = car.wallContact;
      if (enCarriere()) return;   // pièces améliorées : pas de records ni de fantôme
      const tour = chrono.pas(h, info.s, surHerbe, car.speed, api.simNow(),
        () => [car.pos.x, car.pos.y - 0.42, car.pos.z, car.heading, car.solTangage, car.solRoulis, car.dyn.angleRoue, car.wheelAngle, car.brake]);
      state.lapStartTime = chrono.etat.actif ? chrono.etat.debut : state.sessionStart;
      state.bestLap = chrono.record?.temps ?? Infinity;
      if (!tour) return;
      state.completedLaps += 1; state.lap += 1;
      course.tour(tour.temps);
      if (!defis.cacheChrono) message(`${tour.record ? 'RECORD · ' : tour.valide ? '' : 'Non classé · '}${api.formatTime(tour.temps)}  (${tour.secteurs.map((t) => api.formatTime(t)).join(' | ')})`, tour.record ? 'vert' : '');
      defis.tour(tour);
      api.finSiDistance();
    },
    replacer() {
      if (course.bloque) return;
      effets.remiseAZero();
      const s = chrono.replacer(state.lastS), debut = state.lapStartTime;
      api.placer(s, 0, 0);
      state.lapStartTime = debut;
    },
    remiseAZero() { chrono.remiseAZero(); effets.remiseAZero(); },
    depart() { course.presenter(); if (fantome && fantome.cle !== api.voiture()) { fantome.retirer(); fantome = null; } },
    carte(mm, versMini) { course.carte(mm, versMini); defis.carte(mm, versMini); epreuves.carte(mm, versMini); },
    image(dt) {
      const V = VOITURES[api.voiture()];
      effets.image(dt, car, herbe);
      course.image();
      const e = chrono.ecart(state.lastS);
      $('mEcart').textContent = e === null ? '' : `${e > 0 ? '+' : '−'}${Math.abs(e / 1000).toFixed(2)} s`;
      if (defis.cacheChrono) $('mEcart').textContent = '';
      $('mEcart').className = e > 0 ? 'rouge' : 'vert';
      $('mCourse').textContent = course.texte() || epreuves.texte() || endurance.image() || defis.texte();
      document.body.classList.toggle('pari', defis.cacheChrono);
      // Fantôme du meilleur tour, seul en piste.
      const r = adverse && adverse.voiture === api.voiture() ? adverse.record : chrono.record, i = chrono.etat.actif ? (api.simNow() - chrono.etat.debut) / 100 : -1;
      const n = Math.floor(i);
      if (voirFantome && !enCarriere() && !course.actif && !defis.cacheChrono && sessionCfg.mode !== 'race' && sessionCfg.mode !== 'trafic' && r?.trace && n >= 0 && n < r.trace.length - 1) {
        if (!fantome) fantome = creerDistante(api, api.voiture(), 0.28);
        fantome.poser(entre(r.trace[n], r.trace[n + 1], i - n));
      } else if (fantome) fantome.mesh.visible = false;
      return V;
    },
    /** Chaque image, quel que soit l'écran. */
    toujours(dt) {
      manettes.image();
      const roule = state.mode === 'driving' || (state.mode === 'paused' && course.actif);
      son.image(roule, car, VOITURES[api.voiture()], herbe, api.voiture());
      musique.image(state.mode === 'driving' || state.mode === 'paused' ? 'course' : 'menu');
      calque.classList.toggle('hidden', state.mode !== 'driving' && state.mode !== 'paused');
      if (fin && performance.now() > fin) { $('mMessage').textContent = ''; fin = 0; }
      // Qualité abaissée d'un cran après 4 s sous 40 images par seconde.
      if (roule && dt > 0 && !document.hidden) {
        images += (1 / Math.max(dt, 0.001) - images) * 0.03;
        lentDepuis = images < 40 ? lentDepuis + dt : 0;
        if (lentDepuis > 4 && qualite !== 'basse') {
          regler(qualite === 'haute' ? 'moyenne' : 'basse'); lentDepuis = 0; images = 60;
          message('Qualité réduite pour garder la fluidité');
        }
      }
    },
  };
}
