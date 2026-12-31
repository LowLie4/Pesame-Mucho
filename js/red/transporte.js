// Transportes. Todos comparten la misma forma:
//   crear({codigo, activo, alEntrar(peer), alSalir(peer), alMensaje(peer, evento, datos), alError(err)})
//   → {enviar(peer, evento, datos), cerrar()}
// Topología en estrella: solo el anfitrión es «activo» (se anuncia); los demás escuchan.

const APP = 'pesame-mucho/v1';
let trystero = null;

async function porInternet(o) {
  trystero ||= await import('../../vendor/trystero-nostr.js');
  const q = new URLSearchParams(location.search);
  const extra = globalThis.PESAME_RED || {};
  const reles = q.get('reles')?.split(',') || extra.reles;
  const sala = trystero.joinRoom({
    appId: APP, password: `pm-${o.codigo}`, identity: 'none',
    passive: !o.activo, // los pasivos no se anuncian, así que nunca se conectan entre ellos
    ...(reles ? { relayConfig: { urls: reles } } : {}),
    ...(extra.turn ? { turnConfig: extra.turn } : {}),
  }, o.codigo);
  const canal = sala.makeAction('pm');
  canal.onMessage((d, { peerId }) => { if (Array.isArray(d)) o.alMensaje(peerId, d[0], d[1]); });
  sala.onPeerJoin(({ peerId }) => o.alEntrar(peerId));
  sala.onPeerLeave(({ peerId }) => o.alSalir(peerId));
  sala.onError((err) => o.alError?.(err));
  return {
    enviar: (peer, ev, datos = null) => canal.send([ev, datos], { target: peer }).catch(() => {}),
    cerrar: () => sala.leave().catch(() => {}),
    conexiones: () => Object.keys(sala.getPeers()).length,
  };
}

/** Pestañas del mismo navegador, sin internet. Para pruebas y para trastear (?red=local). */
async function entrePestanas(o) {
  const yo = crypto.randomUUID();
  const c = new BroadcastChannel(`pm-${o.codigo}`);
  const peers = new Set();
  const di = (para, tipo, extra) => c.postMessage({ de: yo, para, tipo, ...extra });
  const conectar = (p) => { if (!peers.has(p)) { peers.add(p); o.alEntrar(p); } };
  c.onmessage = ({ data: m }) => {
    if (m.para && m.para !== yo) return;
    if (m.tipo === 'busco' && o.activo) { di(m.de, 'aqui'); conectar(m.de); }
    else if (m.tipo === 'activo') { di(m.de, 'busco'); }
    else if (m.tipo === 'aqui') { conectar(m.de); }
    else if (m.tipo === 'adios') { if (peers.delete(m.de)) o.alSalir(m.de); }
    else if (m.tipo === 'msg') { conectar(m.de); o.alMensaje(m.de, m.ev, m.datos); }
  };
  const adios = () => di(null, 'adios');
  addEventListener('pagehide', adios);
  setTimeout(() => di(null, o.activo ? 'activo' : 'busco'), 0);
  return {
    enviar: (peer, ev, datos = null) => di(peer, 'msg', { ev, datos }),
    cerrar: async () => { adios(); removeEventListener('pagehide', adios); c.close(); },
    conexiones: () => peers.size,
  };
}

export const crearTransporte = (o) => (new URLSearchParams(location.search).get('red') === 'local' ? entrePestanas : porInternet)(o);
