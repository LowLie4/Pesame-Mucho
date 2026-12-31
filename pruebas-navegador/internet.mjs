// Camino real de red: Trystero, WebRTC y Nostr, con un relé Nostr mínimo en esta misma máquina.
// Necesita el paquete «ws» solo para la prueba: NODE_WS=/ruta/a/node_modules/ws node pruebas-navegador/todo.mjs internet
import { createRequire } from 'node:module';
import { montar, ver, hasta, ronda, comprobar } from './comun.mjs';

function rele(puerto, WebSocketServer) {
  const s = new WebSocketServer({ port: puerto }); const subs = new Map();
  s.on('connection', (c) => {
    subs.set(c, new Map());
    c.on('message', (b) => {
      const [t, x, ...f] = JSON.parse(b);
      if (t === 'REQ') { subs.get(c).set(x, f); c.send(JSON.stringify(['EOSE', x])); } else if (t === 'CLOSE') subs.get(c).delete(x);
      else if (t === 'EVENT') {
        c.send(JSON.stringify(['OK', x.id, true, '']));
        for (const [o, m] of subs) for (const [id, fs] of m) if (fs.some((q) => (!q.kinds || q.kinds.includes(x.kind)) && (!q['#x'] || x.tags.some((g) => g[0] === 'x' && q['#x'].includes(g[1]))))) o.send(JSON.stringify(['EVENT', id, x]));
      }
    });
    c.on('close', () => subs.delete(c));
  });
  return s;
}

export default async function () {
  let ws; try { ws = createRequire(import.meta.url)(process.env.NODE_WS || 'ws'); } catch { console.log('  – omitida: falta el paquete ws (ver cabecera)'); return; }
  const r = rele(7101, ws.WebSocketServer); const m = await montar(8103, { extra: 'reles=ws://localhost:7101', args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] });
  try {
    const cs = await Promise.all([1, 2, 3].map(() => m.contexto()));
    const a = await m.pagina(cs[0], 'Ana'); await m.entrar(a, 'Ana'); const cod = await m.codigo(a);
    const [b, d] = await Promise.all([['Berto', 1], ['Cris', 2]].map(async ([n, i]) => { const p = await m.pagina(cs[i], n); await m.entrar(p, n, cod); return p; }));
    await hasta(a, () => pesame.vista.jugadores.length === 3); comprobar(true, 'tres navegadores aislados unidos por WebRTC');
    comprobar((await ver(b)).conexiones === 1 && (await ver(d)).conexiones === 1, 'topología en estrella: una conexión por cliente');
    await a.click('#empezar'); await ronda([a, b, d]); comprobar(true, 'ronda completa por WebRTC');
    await a.close(); await hasta(d, () => pesame.vista.epoca === 2 && pesame.red === 'ok', null, 45000); comprobar((await ver(b)).host !== (await ver(d)).host, 'relevo del anfitrión por WebRTC');
    comprobar(m.errores.length === 0, `sin errores en consola ${m.errores.join(' | ')}`);
  } finally { await m.cerrar(); r.close(); }
}
