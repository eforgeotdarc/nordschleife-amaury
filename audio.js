// Contexte audio partagé et coupure générale (touche M).
let ctx = null, coupe = false;
try { coupe = localStorage.getItem('nord-muet') === '1'; } catch { /* rien */ }
const reveiller = () => {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } }
  if (ctx.state === 'suspended') ctx.resume();
};
// Les navigateurs n'autorisent le son qu'après un premier geste.
window.addEventListener('pointerdown', reveiller);
window.addEventListener('keydown', reveiller);
export const contexte = () => ctx;
export const muet = () => coupe;
export function basculerMuet() {
  coupe = !coupe;
  try { localStorage.setItem('nord-muet', coupe ? '1' : '0'); } catch { /* rien */ }
  return coupe;
}
