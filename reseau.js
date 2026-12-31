// Course à deux : liaison directe entre navigateurs (WebRTC via PeerJS). Sans THREE.
export const VERSION = 1;
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function chargerPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  return new Promise((ok, non) => {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
    s.onload = () => ok(window.Peer); s.onerror = () => non(new Error('PeerJS inaccessible'));
    document.head.appendChild(s);
  });
}

export function creerReseau({ surEvenement, surEtat, surStatut }) {
  let peer = null, fiable = null, rapide = null, hote = false, decalage = 0, meilleurPing = Infinity, pings = 0, numero = 0, recu = -1, minuteur = null;
  const ouvert = () => !!(fiable?.open && rapide?.open);
  const envoyer = (msg) => { if (fiable?.open) fiable.send(msg); };

  function brancher(c) {
    if (c.label === 'rapide') rapide = c; else fiable = c;
    c.on('data', (m) => {
      if (c.label === 'rapide') { if (m[0] > recu) { recu = m[0]; surEtat(m); } return; }
      if (m.type === 'ping') return envoyer({ type: 'pong', t: m.t, moi: performance.now() });
      if (m.type === 'pong') {
        const maintenant = performance.now(), aller = maintenant - m.t;
        if (aller < meilleurPing) { meilleurPing = aller; decalage = m.moi - (m.t + aller / 2); }
        if (++pings === 8) surStatut('pret', Math.round(meilleurPing));
        return;
      }
      if (m.type === 'bonjour' && m.version !== VERSION) return surStatut('erreur', 'Versions différentes : rechargez la page des deux côtés.');
      surEvenement(m);
    });
    const ouverte = () => {
      if (!ouvert()) return;
      surStatut('connecte');
      let i = 0;
      const t = setInterval(() => { envoyer({ type: 'ping', t: performance.now() }); if (++i >= 8) clearInterval(t); }, 120);
    };
    if (c.open) ouverte(); else c.on('open', ouverte);
    c.on('close', () => { if (fiable || rapide) { fermer(); surStatut('perdu', 'Liaison coupée.'); } });
  }
  function fermer() {
    clearTimeout(minuteur);
    const p = peer; peer = fiable = rapide = null; meilleurPing = Infinity; pings = 0; recu = -1;
    p?.destroy();
  }
  const echec = (e) => surStatut('erreur', e?.type === 'peer-unavailable' ? 'Code inconnu.' : e?.type === 'unavailable-id' ? 'Code déjà pris, réessayez.'
    : 'Connexion impossible. Certains réseaux (entreprise, école, partage 4G) la bloquent : essayez-en un autre.');

  return {
    get actif() { return ouvert(); },
    get hote() { return hote; },
    get ping() { return Math.round(meilleurPing); },
    /** Horloge de l'autre ordinateur, en ms. */
    horlogeAutre: () => performance.now() + decalage,
    envoyer,
    envoyerEtat(valeurs) { if (rapide?.open) rapide.send([++numero, performance.now(), ...valeurs]); },
    async creer() {
      fermer(); hote = true;
      const Peer = await chargerPeer();
      const code = Array.from({ length: 5 }, () => LETTRES[Math.floor(Math.random() * LETTRES.length)]).join('');
      peer = new Peer(`nord-${VERSION}-${code}`);
      peer.on('connection', brancher); peer.on('error', echec);
      return code;
    },
    async rejoindre(code) {
      fermer(); hote = false;
      const Peer = await chargerPeer();
      peer = new Peer(); peer.on('error', echec);
      peer.on('open', () => {
        const id = `nord-${VERSION}-${code.toUpperCase().trim()}`;
        brancher(peer.connect(id, { label: 'fiable', reliable: true, serialization: 'json' }));
        brancher(peer.connect(id, { label: 'rapide', reliable: false, serialization: 'json' }));
      });
      minuteur = setTimeout(() => { if (!ouvert()) echec(); }, 15000);
    },
    fermer,
  };
}
