// Tours validés, secteurs, écart en direct, records et trace du meilleur tour (fantôme).
const PAS_ECART = 50;   // m entre deux temps de passage

export function creerChrono({ piste, voiture, message }) {
  let c = neuf(), record = null, cleRecord = null;
  function neuf() { return { actif: false, prochain: 0, valide: true, hors: 0, sPrec: null, debut: 0, secteurs: [], passages: [], trace: [], tTrace: 0 }; }
  function lire() {
    const cle = 'nord-record-' + voiture();
    if (cle !== cleRecord) {
      cleRecord = cle;
      try { record = JSON.parse(localStorage.getItem(cle)); } catch { record = null; }
    }
    return record;
  }
  function invalider(raison) {
    if (c.actif && c.valide) message(`TOUR INVALIDÉ · ${raison}`, 'rouge');
    c.valide = false;
  }
  return {
    get record() { return lire(); },
    get etat() { return c; },
    remiseAZero() { c = neuf(); },
    /** Un pas de simulation. Renvoie { temps, valide, record } quand un tour se termine. */
    pas(h, s, hors, vx, maintenant, pose) {
      const { longueur: L, checkpoints: cp, sectors } = piste();
      const s0 = c.sPrec ?? s; c.sPrec = s;
      let ds = s - s0; if (ds > L / 2) ds -= L; if (ds < -L / 2) ds += L;
      if (Math.abs(ds) > 60) { invalider('trajet coupé'); return null; }
      c.hors = hors ? c.hors + h : 0;
      if (c.hors > 2) invalider('hors piste');
      let fini = null;
      if (s0 > L - 120 && s < 120 && vx > 0.5) {            // passage de la ligne, en marche avant
        if (c.actif && c.prochain >= cp.length) {
          const temps = maintenant - c.debut, avant = lire();
          const nouveau = c.valide && (!avant || temps < avant.temps);
          c.secteurs.push(temps - c.secteurs.reduce((a, b) => a + b, 0));
          if (nouveau) {
            record = { temps, secteurs: c.secteurs, passages: c.passages, trace: c.trace };
            try { localStorage.setItem(cleRecord, JSON.stringify(record)); } catch { /* rien */ }
          }
          fini = { temps, valide: c.valide, record: nouveau, secteurs: c.secteurs };
        }
        c = neuf(); c.actif = true; c.prochain = 1; c.debut = maintenant; c.sPrec = s;
        return fini;
      }
      if (!c.actif) return null;
      if (c.prochain < cp.length && ds > 0 && s0 < cp[c.prochain].s && s >= cp[c.prochain].s) c.prochain++;
      const n = c.secteurs.length;
      if (n < 2 && ds > 0 && s0 < sectors[n].endS && s >= sectors[n].endS) c.secteurs.push(maintenant - c.debut - c.secteurs.reduce((a, b) => a + b, 0));
      const i = Math.floor(s / PAS_ECART);
      if (ds > 0 && c.passages[i] === undefined && s < L - 100) c.passages[i] = Math.round(maintenant - c.debut);
      c.tTrace += h;
      if (c.tTrace >= 0.1 && c.trace.length < 9000) { c.tTrace -= 0.1; c.trace.push(pose().map((x) => Math.round(x * 100) / 100)); }
      return null;
    },
    /** Écart en ms avec le meilleur tour au même endroit (négatif : en avance), ou null. */
    ecart(s) {
      const r = lire(), i = Math.floor(s / PAS_ECART);
      return c.actif && c.valide && r && r.passages[i] != null && c.passages[i] != null ? c.passages[i] - r.passages[i] : null;
    },
    /** Position où replacer la voiture (touche R) : dernier point de passage franchi. */
    replacer(sActuel) {
      const { checkpoints: cp } = piste();
      const s = c.actif ? cp[Math.max(0, c.prochain - 1)].s + 3 : sActuel;
      invalider('retour en piste');
      c.sPrec = s; c.hors = 0;
      return s;
    },
  };
}
