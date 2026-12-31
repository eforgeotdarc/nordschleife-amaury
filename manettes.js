// Manettes (Switch Pro, Joy-Con, ou toute manette « standard ») via la Gamepad API.
const DEFAUT = { direction: { a: 0, s: -1 }, gaz: { b: 7 }, frein: { b: 6 }, pedales: { a: 3, s: -1 },
  freinMain: { b: 0 }, camera: { b: 3 }, pause: { b: 9 }, replacer: { b: 8 } };
const NOMS = { direction: 'Direction (poussez à GAUCHE)', gaz: 'Accélérer', frein: 'Freiner', pedales: 'Stick gaz / frein (poussez vers le HAUT)',
  freinMain: 'Frein à main', camera: 'Caméra', pause: 'Pause', replacer: 'Retour en piste' };

export function creerManettes({ enConduite }) {
  let avant = {}, apprend = null, vu = null;
  const reglages = {};
  const reglage = (id) => {
    if (!reglages[id]) {
      try { reglages[id] = { ...DEFAUT, ...JSON.parse(localStorage.getItem('nord-manette-' + id)) }; } catch { reglages[id] = { ...DEFAUT }; }
    }
    return reglages[id];
  };
  const pads = () => Array.from(navigator.getGamepads?.() || []).filter(Boolean);
  const bouton = (p, x) => (x && x.b !== undefined ? p.buttons[x.b]?.value ?? 0 : 0);
  const axe = (p, x) => {
    if (!x || x.a === undefined) return 0;
    const v = (p.axes[x.a] ?? 0) * x.s, m = Math.abs(v);
    return m < 0.12 ? 0 : Math.sign(v) * Math.min(1, (m - 0.12) / 0.88);
  };
  const touche = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code }));

  // --- Écran de réglage ------------------------------------------------------
  const ecran = document.createElement('div');
  ecran.className = 'calque hidden';
  ecran.innerHTML = `<div class="panel boite"><div class="panel-label">MANETTES</div><div id="mVues"></div><div id="mListe"></div>
    <p class="note">Jumelez la manette en Bluetooth puis appuyez sur un bouton. Utilisez Chrome.</p>
    <button type="button" class="ghost-btn" id="mFin">FERMER</button></div>`;
  document.body.appendChild(ecran);
  ecran.querySelector('#mFin').onclick = () => { apprend = null; ecran.classList.add('hidden'); };
  const liste = ecran.querySelector('#mListe');
  for (const [cle, nom] of Object.entries(NOMS)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ligne'; b.innerHTML = `<span>${nom}</span><b>Réassigner</b>`;
    b.onclick = () => { if (vu) { apprend = { cle, el: b, repos: null }; b.querySelector('b').textContent = 'Actionnez la commande…'; } };
    liste.appendChild(b);
  }

  function apprendre(p) {
    const axes = cle => cle === 'direction' || cle === 'pedales';
    if (!apprend.repos) { apprend.repos = { a: [...p.axes], b: p.buttons.map((x) => x.value) }; return; }
    let trouve = null;
    if (axes(apprend.cle)) p.axes.forEach((v, i) => { if (Math.abs(v - apprend.repos.a[i]) > 0.6) trouve = { a: i, s: Math.sign(v - apprend.repos.a[i]) }; });
    else p.buttons.forEach((x, i) => { if (x.value > 0.6 && apprend.repos.b[i] < 0.3) trouve = { b: i }; });
    if (!trouve) return;
    const r = reglage(p.id); r[apprend.cle] = trouve;
    try { localStorage.setItem('nord-manette-' + p.id, JSON.stringify(r)); } catch { /* rien */ }
    apprend.el.querySelector('b').textContent = 'Réglé ✓';
    apprend = null;
  }

  // --- Navigation des menus : croix = se déplacer, A = valider ---------------
  function naviguer(dir, valider) {
    const els = Array.from(document.querySelectorAll('button, select')).filter((e) => e.offsetParent !== null);
    if (!els.length) return;
    let i = els.indexOf(document.activeElement);
    const e = els[i];
    if (dir.x && e?.tagName === 'SELECT') {
      e.selectedIndex = (e.selectedIndex + dir.x + e.options.length) % e.options.length;
      e.dispatchEvent(new Event('change'));
    } else if (dir.x || dir.y) els[i = (i + (dir.x || dir.y) + els.length) % els.length].focus();
    if (valider && e && e.tagName === 'BUTTON') e.click();
  }

  return {
    ouvrir() { ecran.classList.remove('hidden'); },
    get active() { return !!vu; },
    /** À appeler à chaque image, même hors conduite. */
    image() {
      const p = pads()[0];
      if (!p) {
        if (vu && enConduite()) touche('Escape');        // manette débranchée en course : pause
        vu = null;
        ecran.querySelector('#mVues').textContent = 'Aucune manette détectée.';
        return;
      }
      vu = p.id;
      if (!ecran.classList.contains('hidden'))
        ecran.querySelector('#mVues').textContent = `${p.id} · axes ${p.axes.map((a) => a.toFixed(1)).join(' ')} · boutons ${p.buttons.map((b, i) => (b.value > 0.3 ? i : null)).filter((x) => x !== null).join(' ') || '—'}`;
      if (apprend) return apprendre(p);
      const r = reglage(p.id);
      const etat = { camera: bouton(p, r.camera), pause: bouton(p, r.pause), replacer: bouton(p, r.replacer),
        h: p.buttons[12]?.value || 0, bas: p.buttons[13]?.value || 0, g: p.buttons[14]?.value || 0, d: p.buttons[15]?.value || 0, a: p.buttons[1]?.value || 0, b0: p.buttons[0]?.value || 0 };
      const front = (k) => etat[k] > 0.5 && !(avant[k] > 0.5);
      if (front('pause')) touche('Escape');
      else if (enConduite()) {
        if (front('camera')) touche('KeyC');
        if (front('replacer')) touche('KeyR');
      } else naviguer({ x: front('d') - front('g'), y: front('bas') - front('h') }, front('a') || front('b0'));
      avant = etat;
    },
    /** Commandes de conduite, ou null sans manette. */
    lire() {
      const p = pads()[0];
      if (!p) return null;
      const r = reglage(p.id), dir = axe(p, r.direction), ped = axe(p, r.pedales);
      return {
        direction: Math.sign(dir) * Math.abs(dir) ** 1.6,
        gaz: ped ? Math.max(0, ped) : bouton(p, r.gaz),
        frein: ped ? Math.max(0, -ped) : bouton(p, r.frein),
        freinMain: bouton(p, r.freinMain) > 0.5 ? 1 : 0,
      };
    },
    vibrer(force) {
      try { pads()[0]?.vibrationActuator?.playEffect('dual-rumble', { duration: 120, strongMagnitude: force, weakMagnitude: force }); } catch { /* non géré */ }
    },
  };
}
