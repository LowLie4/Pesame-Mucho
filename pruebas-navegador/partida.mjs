// Partida de tres pestañas con señalización local, con clics reales.
import { montar, ver, hasta, ronda, comprobar, CAPTURAS } from './comun.mjs';

export default async function () {
  const m = await montar(8101); const c = await m.contexto();
  try {
    const a = await m.pagina(c, 'Ana'); await a.screenshot({ path: `${CAPTURAS}portada.png` });
    await m.entrar(a, 'Ana'); const cod = await m.codigo(a);
    const b = await m.pagina(c, 'Berto'); await m.entrar(b, 'Berto', cod);
    const d = await m.pagina(c, 'Cris', `${m.base}&sala=${cod}`); await m.entrar(d, 'Cris', cod);
    await hasta(a, () => pesame.vista.jugadores.length === 3); comprobar(true, 'tres pestañas en la misma sala');
    comprobar((await ver(b)).conexiones === 1, 'los clientes solo se conectan con el anfitrión');
    await a.screenshot({ path: `${CAPTURAS}sala.png`, fullPage: true });
    await a.click('#empezar'); await ronda([a, b, d], { captura: 'partida' });
    await a.waitForTimeout(500); await a.screenshot({ path: `${CAPTURAS}resultado.png` });
    const pts = (await Promise.all([a, b, d].map(ver))).reduce((s, x) => s + x.puntos, 0); comprobar(pts === 1, 'ronda completa a clics, un punto repartido');
    await a.click('#siguiente'); await hasta(b, () => pesame.vista.ronda === 2 && pesame.vista.fase === 'jugar');
    comprobar((await ver(b)).mano.length === 10, 'la mano vuelve a 10 cartas');
    const antes = await ver(b); await b.reload(); await hasta(b, () => globalThis.pesame?.vista?.fase === 'jugar'); const luego = await ver(b);
    comprobar(antes.yo === luego.yo && String(antes.mano) === String(luego.mano), 'al recargar se recuperan identidad y mano');
    const ha = await ver(a); await a.reload(); await hasta(a, () => globalThis.pesame?.esHost && pesame.vista?.fase === 'jugar'); await hasta(b, () => pesame.red === 'ok' && pesame.vista.jugadores.filter((j) => j.conectado).length === 3);
    comprobar((await ver(a)).yo === ha.yo, 'el anfitrión recarga y retoma la sala');
    // Teclado
    const js = [a, b, d]; for (const p of js) { const e = await ver(p); if (e.yo !== e.zar) { const n = await p.evaluate(() => pesame.vista.negra.pide); for (let i = 1; i <= n; i++) await p.keyboard.press(String(i)); await p.keyboard.press('Enter'); await hasta(p, () => pesame.vista.fase !== 'jugar' || pesame.vista.jugadores.find((j) => j.id === pesame.privada.yo).listo); } }
    await hasta(a, () => pesame.vista.fase === 'revelar'); comprobar(true, 'se juega con el teclado');
    // Relevo del anfitrión
    await a.close(); await hasta(b, () => pesame.esHost || pesame.vista.epoca > 1, null, 25000);
    await hasta(d, () => pesame.vista.epoca === 2 && pesame.red === 'ok', null, 25000); const [eb, ed] = [await ver(b), await ver(d)];
    comprobar(eb.host !== ed.host, 'se va el anfitrión y otro toma el mando');
    comprobar(eb.mano.length + ed.mano.length > 0 && ed.ronda === 2, 'la partida sigue donde estaba');
    const h = eb.host ? b : d; const o = eb.host ? d : b; await h.click('[aria-label=Salir]'); await h.click('text=Salir de la sala'); await hasta(o, () => pesame.esHost, null, 5000);
    comprobar((await ver(o)).epoca === 3, 'si el anfitrión sale a propósito, el relevo es inmediato');
    comprobar(m.errores.length === 0, `sin errores en consola ${m.errores.join(' | ')}`);
  } catch (e) {
    for (const p of c.pages()) console.log('  estado:', JSON.stringify(await p.evaluate(() => [pesame.red, pesame.motivo, pesame.esHost, pesame.peers.size, pesame.vista?.epoca, pesame.vista?.suplente, pesame.privada?.yo, pesame.vista?.fase, !!pesame.copia?.cartas]).catch(String)));
    throw e;
  } finally { await m.cerrar(); }
}
