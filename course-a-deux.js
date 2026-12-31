// Interface et déroulement de la course à deux : salon, départ, voiture de l'ami, écart.
import { creerReseau, VERSION } from './reseau.js';
import { creerDistante, entre } from './distante.js';
import { VOITURES } from './voitures.js';

export function creerCourse(api, message) {
  let autre = null, etats = [], cleAutre = 'lynx', pseudoAutre = 'Ami', depart = 0, contacts = false, tourAutre = 0, sAutre = 0, pretAutre = false;
  const $ = (id) => document.getElementById(id);
  const bloc = document.createElement('section');
  bloc.className = 'panel deux';
  bloc.innerHTML = `<div class="panel-label">JOUER À DEUX, CHACUN CHEZ SOI</div>
    <div class="rang"><input id="pseudo" maxlength="12" placeholder="Pseudo">
      <button type="button" class="ghost-btn" id="creer">CRÉER UNE PARTIE</button>
      <input id="code" maxlength="5" placeholder="CODE"><button type="button" class="ghost-btn" id="rejoindre">REJOINDRE</button></div>
    <div class="rang"><label><input type="checkbox" id="contacts"> Contacts entre voitures</label>
      <button type="button" class="start-btn petit hidden" id="partir"><span class="start-btn-main">DONNER LE DÉPART</span></button></div>
    <div class="menu-note" id="liaison">L'un crée la partie, l'autre tape le code.</div>`;
  document.querySelector('.menu-col-right').appendChild(bloc);
  const feux = document.createElement('div');
  feux.className = 'feux hidden'; feux.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
  document.body.appendChild(feux);
  const statut = (t) => { $('liaison').textContent = t; };
  const pseudo = () => $('pseudo').value.trim().slice(0, 12) || (net.hote ? 'Joueur 1' : 'Joueur 2');
  try { $('pseudo').value = localStorage.getItem('nord-pseudo') || ''; } catch { /* rien */ }
  const presenter = () => {
    try { localStorage.setItem('nord-pseudo', $('pseudo').value); } catch { /* rien */ }
    net.envoyer({ type: 'bonjour', version: VERSION, pseudo: pseudo(), voiture: api.voiture() });
  };
  function oublier() { autre?.retirer(); autre = null; etats = []; }

  const net = creerReseau({
    surStatut(type, info) {
      if (type === 'connecte') { statut('Connecté, réglage des horloges…'); presenter(); }
      if (type === 'pret') {
        statut(`Relié à ${pseudoAutre} · ${info} ms · ${net.hote ? 'choisissez vos voitures puis donnez le départ' : 'l’hôte donne le départ'}`);
        $('partir').classList.toggle('hidden', !net.hote);
      }
      if (type === 'erreur' || type === 'perdu') {
        statut(info); $('partir').classList.add('hidden'); oublier(); depart = 0; feux.classList.add('hidden');
        if (type === 'perdu') message('AMI DÉCONNECTÉ · vous pouvez finir seul', 'rouge');
      }
    },
    surEvenement(m) {
      if (m.type === 'bonjour') {
        pseudoAutre = String(m.pseudo).slice(0, 12); pretAutre = true;
        if (VOITURES[m.voiture]) cleAutre = m.voiture;
        statut(`${pseudoAutre} est là avec ${VOITURES[cleAutre].nom}.`);
      }
      if (m.type === 'depart' && !net.hote) { contacts = !!m.contacts; lancer(m.quand - net.horlogeAutre() + performance.now(), m); }
      if (m.type === 'tour') message(`${pseudoAutre} : ${api.formatTime(m.temps)}`);
    },
    surEtat([, t, ...v]) {
      etats.push({ t, p: v.slice(0, 9) });
      sAutre = v[9]; tourAutre = v[10];
      if (etats.length > 40) etats.shift();
    },
  });

  async function lancer(quand, cfg) {
    Object.assign(api.sessionCfg, { laps: cfg.laps, durationMin: 0, sunPreset: cfg.soleil });
    await api.demarrer();
    const place = api.piste().spawnGrid[net.hote ? 0 : 1];
    api.placer(place.s, 0, place.lateral);
    depart = quand;
    feux.classList.remove('hidden');
  }
  $('creer').onclick = async () => {
    statut('Création…');
    try { const code = await net.creer(); statut(`Code à donner à votre ami : ${code}`); } catch { statut('Service de mise en relation inaccessible.'); }
  };
  $('rejoindre').onclick = async () => {
    if ($('code').value.trim().length !== 5) return statut('Le code compte 5 caractères.');
    statut('Connexion…');
    try { await net.rejoindre($('code').value); } catch { statut('Service de mise en relation inaccessible.'); }
  };
  $('partir').onclick = () => {
    if (!pretAutre) return;
    contacts = $('contacts').checked;
    const msg = { type: 'depart', quand: performance.now() + 7000, laps: api.sessionCfg.laps, soleil: api.sessionCfg.sunPreset, contacts };
    net.envoyer(msg);
    lancer(msg.quand, msg);
  };

  let dernierEnvoi = 0;
  return {
    get actif() { return net.actif; },
    get bloque() { return depart > performance.now(); },
    presenter() { if (net.actif) presenter(); },
    tour(temps) { net.envoyer({ type: 'tour', temps }); },
    /** À chaque image de conduite. */
    image() {
      const maintenant = performance.now(), { car, state } = api;
      if (depart) {
        const reste = depart - maintenant;
        const allumes = reste > 0 ? Math.min(5, Math.floor((6000 - reste) / 1000) + 1) : 0;
        feux.querySelectorAll('i').forEach((f, i) => f.classList.toggle('on', i < allumes));
        if (reste < -800) { depart = 0; feux.classList.add('hidden'); }
      }
      if (!net.actif) return;
      if (maintenant - dernierEnvoi >= 50) {
        dernierEnvoi = maintenant;
        net.envoyerEtat([car.pos.x, car.pos.y - 0.42, car.pos.z, car.heading, car.solTangage, car.solRoulis, car.dyn.angleRoue, car.wheelAngle, car.brake, state.lastS, state.completedLaps].map((x) => Math.round(x * 1000) / 1000));
      }
      if (!etats.length) return;
      if (!autre || autre.cle !== cleAutre) { autre?.retirer(); autre = creerDistante(api, cleAutre); }
      // Affichage 120 ms en retard, interpolé entre les deux états qui encadrent cet instant.
      const t = net.horlogeAutre() - 120;
      let i = etats.length - 1;
      while (i > 0 && etats[i].t > t) i--;
      const a = etats[i], b = etats[i + 1];
      let p;
      if (b) p = entre(a.p, b.p, Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t || 1))));
      else {
        const z = etats[i - 1], f = z ? Math.min(250, Math.max(0, t - a.t)) / (a.t - z.t || 50) : 0;
        p = z ? entre(z.p, a.p, 1 + f) : a.p;
      }
      autre.poser(p);
      autre.transparence(t - a.t > 400 ? 0.4 : 1);
    },
    /** Choc doux : chacun ne repousse que sa propre voiture. */
    pas() {
      if (!contacts || !autre?.mesh.visible || !net.actif) return;
      const e = api.car.dyn, o = autre.mesh;
      for (const moi of [-1.3, 1.3]) for (const lui of [-1.3, 1.3]) {
        const dx = e.x + Math.sin(e.cap) * moi - (o.position.x + Math.sin(o.rotation.y) * lui);
        const dz = e.z + Math.cos(e.cap) * moi - (o.position.z + Math.cos(o.rotation.y) * lui);
        const d = Math.hypot(dx, dz);
        if (d >= 2 || d < 0.01 || Math.abs(api.car.pos.y - 0.42 - o.position.y) > 2) continue;
        const nx = dx / d, nz = dz / d, pen = Math.min(0.06, (2 - d) / 2), dv = Math.min(0.25, (2 - d) * 0.4);
        e.x += nx * pen; e.z += nz * pen;
        const s = Math.sin(e.cap), c = Math.cos(e.cap);
        e.vx += (nx * s + nz * c) * dv; e.vy += (nx * c - nz * s) * dv;
      }
    },
    /** Ligne d'écart affichée en haut de l'écran. */
    texte() {
      if (!net.actif || !etats.length) return '';
      const L = api.piste().metadata.lengthMeters, { state, car } = api;
      const metres = (state.completedLaps * L + state.lastS) - (tourAutre * L + sAutre);
      // Sur la grille et au premier passage, l'abscisse reboucle : on ramène l'écart au plus court.
      const m = Math.abs(metres) > L / 2 && state.completedLaps === tourAutre ? metres - Math.sign(metres) * L : metres;
      return `${m >= 0 ? '1er' : '2e'} · ${pseudoAutre} ${m >= 0 ? 'derrière' : 'devant'} : ${(Math.abs(m) / Math.max(20, Math.abs(car.speed))).toFixed(1)} s · ${net.ping} ms`;
    },
    carte(mm, versMini) {
      if (!autre?.mesh.visible || !net.actif) return;
      const p = versMini(autre.mesh.position.x, autre.mesh.position.z);
      mm.fillStyle = '#ff7043'; mm.beginPath(); mm.arc(p.x, p.y, 4.2, 0, Math.PI * 2); mm.fill();
    },
  };
}
