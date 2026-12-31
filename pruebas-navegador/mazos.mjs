// Mazos propios, cartas en blanco, veto y arrastrar para ordenar.
import { writeFileSync, readFileSync } from 'node:fs';
import { montar, ver, hasta, comprobar, CAPTURAS } from './comun.mjs';

export default async function () {
  const m = await montar(8105); const c = await m.contexto({ acceptDownloads: true });
  try {
    const a = await m.pagina(c, 'Ana'); await m.entrar(a, 'Ana'); const b = await m.pagina(c, 'Berto'); await m.entrar(b, 'Berto', await m.codigo(a));
    await a.click('text=Crear o importar mazos'); await a.click('text=Escribir un mazo'); await a.fill('#mazo-nombre', 'Los del pueblo');
    await a.fill('#mazo-texto', [...Array.from({ length: 6 }, (_, i) => `Propia ${i}: _ contra _.`), ...Array.from({ length: 70 }, (_, i) => `un chiste interno ${i}`), 'una niña'].join('\n')); await a.click('text=Guardar mazo');
    await a.waitForSelector('.errores'); comprobar((await a.textContent('.lista-mazos')).includes('6 negras y 70 blancas'), 'se crea un mazo pegando texto y avisa de lo que no entra'); await a.screenshot({ path: `${CAPTURAS}mazos.png` });
    const [d] = await Promise.all([a.waitForEvent('download'), a.click('text=Exportar >> nth=0')]); const ruta = `${CAPTURAS}mazo.json`; await d.saveAs(ruta); const j = JSON.parse(readFileSync(ruta, 'utf8')); comprobar(j.negras.length === 6 && j.id.startsWith('p-los-del-pueblo'), 'se exporta en JSON');
    writeFileSync(ruta, JSON.stringify({ ...j, id: 'p-otro-00001', nombre: 'Importado' })); await a.setInputFiles('.archivo input', ruta); await a.waitForSelector('text=Importado'); comprobar(true, 'se importa un JSON'); await a.keyboard.press('Escape');
    await a.click('#mazos button:has-text("Mazo de la casa")'); await a.click('[aria-label="Más: Cartas en blanco por persona"]'); await a.click('text=Añadir bot'); await hasta(b, () => pesame.vista.config.blancas === 1 && !pesame.vista.config.mazos.includes('oficial'));
    await a.click('#empezar'); await Promise.all([a, b].map((p) => hasta(p, () => pesame.vista.fase === 'jugar'))); comprobar((await a.evaluate(() => pesame.vista.negra.t)).startsWith('Propia'), 'la partida usa solo los mazos propios');
    const p = (await ver(a)).zar === (await ver(a)).yo ? b : a;
    const id = (await ver(p)).mano[0]; const v = p.locator('.en-mano .veto').first(); await v.click(); await v.click(); await hasta(p, (x) => !pesame.privada.mano.some((k) => k.id === x), id); comprobar((await ver(p)).mano.length === 10, 'vetar quita la carta y repone'); comprobar(await p.evaluate((x) => localStorage['pm.vetadas'].includes(x), id), 'el veto se guarda en local');
    await p.locator('.mano .en-mano > .carta').nth(1).click(); await p.click('text=Carta en blanco'); await p.fill('.en-blanco textarea', 'una niña'); await p.click('text=Usar'); await p.waitForSelector('.avisos >> text=Sin niños'); await p.fill('.en-blanco textarea', 'un chiste recién escrito'); await p.click('text=Usar'); comprobar(true, 'la carta en blanco pasa por el filtro');
    const f = p.locator('.bandeja li'); const [x, y] = [await f.nth(0).boundingBox(), await f.nth(1).boundingBox()]; await p.mouse.move(x.x + 40, x.y + 15); await p.mouse.down(); await p.mouse.move(y.x + y.width / 2, y.y + 15, { steps: 12 }); await p.mouse.up();
    comprobar((await f.nth(0).textContent()).includes('recién escrito'), 'arrastrar cambia el orden'); await p.screenshot({ path: `${CAPTURAS}blanca.png` });
    await p.click('#confirmar'); await hasta(p, () => pesame.vista.fase !== 'jugar' || pesame.vista.jugadores.find((k) => k.id === pesame.privada.yo).listo); await hasta(p, () => pesame.privada.blancas === 0); comprobar(await p.evaluate(() => pesame.privada.blancas) === 0, 'se juega y se gasta la carta en blanco');
    comprobar(m.errores.length === 0, `sin errores en consola ${m.errores.join(' | ')}`);
  } finally { await m.cerrar(); }
}
