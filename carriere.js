// Carrière : on gagne des crédits en roulant, les chocs abîment la voiture, le garage répare et vend.
import { VOITURES } from './voitures.js';

const CLE = 'nord-carriere';
export const REGLAGES = { capital: 2000, tour: 100, tourPropre: 300, pari: 250, podium: [1000, 600, 300], reparation: 0.15, revente: 0.6 };
const ZONES = { carrosserie: 'Carrosserie', moteur: 'Moteur', suspension: 'Suspension', pneus: 'Pneus' };
const neuve = () => ({ carrosserie: 0, moteur: 0, suspension: 0, pneus: 0 });

export function creerCarriere(message) {
  let c = { active: false, credits: REGLAGES.capital, garage: { puce: neuve() } };
  try { c = { ...c, ...JSON.parse(localStorage.getItem(CLE)) }; } catch { /* rien */ }
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(c)); } catch { /* rien */ } };
  let cache = null, cacheCle = '', surChange = () => {};
  const changer = () => { sauver(); cacheCle = ''; surChange(); };
  return {
    get active() { return c.active; },
    set active(v) { c.active = !!v; changer(); },
    get credits() { return c.credits; },
    set surChange(f) { surChange = f; },
    possede: (cle) => !c.active || !!c.garage[cle],
    degats: (cle) => (c.active && c.garage[cle]) || neuve(),
    /** Fiche réellement conduite : une copie abîmée de la fiche neuve. */
    fiche(cle) {
      const V = VOITURES[cle], d = this.degats(cle), sig = cle + Object.values(d).map((x) => x.toFixed(2)).join();
      if (sig === cacheCle) return cache;
      cacheCle = sig;
      cache = d.carrosserie + d.moteur + d.suspension + d.pneus < 0.01 ? V : {
        ...V, trainee: V.trainee * (1 + 0.7 * d.carrosserie), couple: V.couple.map(([r, n]) => [r, n * (1 - 0.35 * d.moteur)]),
        traction: V.traction * (1 - 0.25 * d.moteur), gripArriere: V.gripArriere * (1 - 0.14 * d.suspension), reponseDirection: V.reponseDirection * (1 - 0.3 * d.suspension),
        adherence: V.adherence * (1 - 0.18 * d.pneus), freinage: V.freinage * (1 - 0.18 * d.pneus),
      };
      return cache;
    },
    /** vn : vitesse du choc contre l'obstacle (m/s). */
    choc(cle, vn) {
      if (!c.active || vn < 2.5 || !c.garage[cle]) return;
      const d = c.garage[cle], f = Math.min(0.5, (vn - 2.5) * 0.03);
      d.carrosserie = Math.min(1, d.carrosserie + f); d.suspension = Math.min(1, d.suspension + f * 0.6);
      d.moteur = Math.min(1, d.moteur + f * 0.4); d.pneus = Math.min(1, d.pneus + f * 0.3);
      changer(); message(`CHOC · voiture abîmée (carrosserie ${Math.round(100 - d.carrosserie * 100)} %)`, 'rouge');
    },
    gagner(montant, motif) {
      if (!c.active || !montant) return;
      c.credits += montant; changer(); message(`+${montant} crédits · ${motif}`, 'vert');
    },
    coutReparation(cle) { const d = c.garage[cle]; return d ? Math.round(VOITURES[cle].prix * REGLAGES.reparation * (d.carrosserie + d.moteur + d.suspension + d.pneus) / 4) : 0; },
    reparer(cle) {
      const cout = this.coutReparation(cle);
      if (!cout) return;
      // Sans assez d'argent, on répare ce qu'on peut payer.
      const part = Math.min(1, c.credits / cout);
      for (const z in c.garage[cle]) c.garage[cle][z] *= 1 - part;
      c.credits -= Math.round(cout * part); changer();
    },
    acheter(cle) { const p = VOITURES[cle].prix; if (c.garage[cle] || c.credits < p) return false; c.credits -= p; c.garage[cle] = neuve(); changer(); return true; },
    vendre(cle) { if (cle === 'puce' || !c.garage[cle]) return; c.credits += Math.round(VOITURES[cle].prix * REGLAGES.revente - this.coutReparation(cle)); delete c.garage[cle]; changer(); },
    recommencer() { c = { active: true, credits: REGLAGES.capital, garage: { puce: neuve() } }; changer(); },
    /** Texte HTML du garage pour la voiture choisie. */
    fichier(cle) {
      const V = VOITURES[cle], d = c.garage[cle];
      const tete = `<div class="ligne"><b>${c.credits.toLocaleString('fr-FR')} crédits</b><span>${V.nom}</span></div>`;
      if (!d) return `${tete}<div class="ligne"><span>Pas encore à vous · ${V.prix.toLocaleString('fr-FR')} crédits</span>
        <button type="button" class="ghost-btn" data-g="acheter" ${c.credits < V.prix ? 'disabled' : ''}>ACHETER</button></div>`;
      return `${tete}<div class="ligne">${Object.entries(ZONES).map(([z, n]) => `<span>${n} ${Math.round(100 - d[z] * 100)} %</span>`).join('')}</div>
        <div class="ligne"><button type="button" class="ghost-btn" data-g="reparer" ${this.coutReparation(cle) ? '' : 'disabled'}>RÉPARER (${this.coutReparation(cle)})</button>
        ${cle === 'puce' ? '' : '<button type="button" class="ghost-btn" data-g="vendre">VENDRE</button>'}<button type="button" class="ghost-btn" data-g="recommencer">REPARTIR À ZÉRO</button></div>`;
    },
  };
}
