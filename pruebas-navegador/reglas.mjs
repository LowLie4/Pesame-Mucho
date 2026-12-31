// Reglas de la casa, con dos humanos y bots.
import { montar, ver, hasta, comprobar, CAPTURAS } from './comun.mjs';

export default async function () {
  const m = await montar(8104); const c = await m.contexto();
  try {
    const a = await m.pagina(c, 'Ana'); await m.entrar(a, 'Ana'); const b = await m.pagina(c, 'Berto'); await m.entrar(b, 'Berto', await m.codigo(a));
    for (let i = 0; i < 2; i++) await a.click('text=Añadir bot');
    const regla = (n) => a.click(`#reglas-casa button:has-text("${n}")`);
    await regla('Que pase el siguiente'); await regla('Velatorio asambleario'); await regla('Don Nadie'); await regla('Doble o nada'); await regla('Borrón');
    await hasta(b, () => pesame.vista.config.democracia && !pesame.vista.config.supervivencia && pesame.vista.config.fantasma); comprobar(true, 'las reglas llegan a todos y las incompatibles se excluyen');
    await a.locator('#reglas-casa').screenshot({ path: `${CAPTURAS}reglas.png` });
    await a.click('#empezar'); await hasta(a, () => pesame.vista.fase === 'jugar'); comprobar((await ver(a)).zar === null, 'sin zar');
    // Un punto de regalo para poder apostar
    await a.evaluate(() => { pesame.estado.jugadores[0].puntos = 2; pesame.difundir(); }); await a.click('text=Doble o nada'); const pide = await a.evaluate(() => pesame.vista.negra.pide);
    for (let i = 0; i < pide * 2; i++) await a.locator('.mano .en-mano > .carta').nth(i).click(); await a.waitForTimeout(500); await a.screenshot({ path: `${CAPTURAS}apuesta.png` }); await a.click('#confirmar'); await hasta(a, () => pesame.vista.jugadores[0].listo); comprobar((await ver(a)).puntos === 1, 'la apuesta gasta un punto');
    for (let i = 0; i < pide; i++) await b.locator('.mano .en-mano > .carta').nth(i).click(); await b.click('#confirmar');
    await hasta(a, () => pesame.vista.fase === 'revelar'); const n = await a.evaluate(() => pesame.vista.jugadas.length); comprobar(n === 6, 'dos de la apuesta, una de Berto, dos de bots y la de Don Nadie');
    for (let i = 0; i < n; i++) { await a.evaluate(() => pesame.enviar('siguiente')); await a.waitForTimeout(80); }
    await hasta(b, () => pesame.vista.fase === 'votar'); const votar = async (p) => { const id = await p.evaluate(() => pesame.vista.jugadas.find((x) => !pesame.privada.misJugadas.includes(x.id)).id); await p.click(`[data-jugada="${id}"] .giro`); await p.click('.reacciones button'); await p.click('#decidir'); };
    await votar(a); await votar(b); await hasta(b, () => pesame.vista.fase === 'resultado', null, 20000); await b.waitForTimeout(700); await b.screenshot({ path: `${CAPTURAS}votos.png` }); comprobar(true, 'votación completa con reacciones');
    // Supervivencia y traca
    await a.evaluate(() => { const e = pesame.estado; Object.assign(e.config, { democracia: false, supervivencia: true, fantasma: false, traca: true, fin: 'rondas', rondas: 2 }); e.zarId = 'j4'; pesame.enviar('siguiente'); });
    await hasta(a, () => pesame.vista.fase === 'negra'); comprobar(true, 'la traca final pide elegir carta negra'); await a.waitForTimeout(300); await a.screenshot({ path: `${CAPTURAS}traca.png` });
    const e = await a.evaluate(() => pesame.vista.eligeNegra); const q = e === (await ver(a)).yo ? a : e === (await ver(b)).yo ? b : null; if (q) await q.locator('.opciones-negra button').first().click();
    await hasta(a, () => pesame.vista.fase === 'jugar', null, 15000); const z = (await ver(a)).zar; comprobar(z === (await ver(a)).yo, 'con zar otra vez'); const pd = await a.evaluate(() => pesame.vista.negra.pide);
    for (let i = 0; i < pd; i++) await b.locator('.mano .en-mano > .carta').nth(i).click(); await b.click('#confirmar'); await hasta(a, () => pesame.vista.fase === 'revelar', null, 15000);
    while ((await ver(a)).fase === 'revelar') { const k = await a.locator('.jugada.vista').count(); await a.click('#destapar'); await hasta(a, (x) => document.querySelectorAll('.jugada.vista').length > x, k); }
    for (let i = 0; i < 2; i++) { await a.locator('.jugada:not(.enterrada) .giro').first().click(); await a.click('#decidir'); await hasta(a, (x) => document.querySelectorAll('.enterrada').length > x || pesame.vista.fase === 'resultado', i); }
    await hasta(a, () => pesame.vista.fase === 'resultado'); comprobar(await a.evaluate(() => { const v = pesame.vista; return v.jugadores.reduce((s, j) => s + j.puntos, 0) >= 2; }), 'enterrar hasta que queda una'); await a.waitForTimeout(500); await a.screenshot({ path: `${CAPTURAS}supervivencia.png` });
    await a.click('#siguiente'); await hasta(b, () => pesame.vista.fase === 'fin'); await b.waitForTimeout(400); await b.screenshot({ path: `${CAPTURAS}fin.png`, fullPage: true }); comprobar(true, 'la partida termina tras la traca');
    comprobar(m.errores.length === 0, `sin errores en consola ${m.errores.join(' | ')}`);
  } finally { await m.cerrar(); }
}
