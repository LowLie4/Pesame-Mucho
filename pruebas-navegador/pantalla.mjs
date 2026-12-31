// Pantalla grande como anfitriona, tres móviles, salón de la vergüenza e imagen.
import { montar, ver, hasta, ronda, comprobar, CAPTURAS } from './comun.mjs';

export default async function () {
  const m = await montar(8106); const c = await m.contexto({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true });
  try {
    const t = await m.pagina(c, 'tele', `${m.base}&modo=tele`); await t.click('#crear'); await t.waitForSelector('.sala .qr'); const cod = await m.codigo(t); const ps = [];
    for (const n of ['Ana', 'Berto', 'Cris']) { const p = await m.pagina(c, n); await p.setViewportSize({ width: 390, height: 760 }); await m.entrar(p, n, cod); ps.push(p); }
    await hasta(t, () => pesame.vista.jugadores.length === 4); await t.screenshot({ path: `${CAPTURAS}tele-sala.png` });
    await t.evaluate(() => pesame.enviar('configurar', { config: { fin: 'rondas', rondas: 2 } })); await t.click('#empezar'); await hasta(t, () => pesame.vista.fase === 'jugar');
    const e = await ver(t); comprobar(e.mano.length === 0 && await t.locator('.zona-mano').count() === 0, 'la pantalla no tiene mano ni juega'); await t.waitForTimeout(500); await t.screenshot({ path: `${CAPTURAS}tele-jugar.png` });
    await ronda(ps, { captura: 'mano' }); for (const p of ps) { const r = p.locator('.reacciones button').first(); if (await r.isEnabled()) await r.click(); } await hasta(t, () => document.querySelector('.conteo')); await t.waitForTimeout(500); await t.screenshot({ path: `${CAPTURAS}tele-resultado.png` });
    comprobar(await t.locator('.jugada.vista').count() === 2, 'la mesa se ve en la pantalla'); await t.click('#siguiente'); await ronda(ps); await t.click('#siguiente'); await hasta(t, () => pesame.vista.fase === 'fin');
    comprobar(await t.locator('.salon li').count() === 2, 'el salón enseña las dos ganadoras'); await t.waitForTimeout(600); await t.screenshot({ path: `${CAPTURAS}salon.png`, fullPage: true });
    const [d] = await Promise.all([t.waitForEvent('download'), t.click('.salon .boton >> nth=0')]); await d.saveAs(`${CAPTURAS}imagen.png`); comprobar(d.suggestedFilename().endsWith('.png'), 'se descarga la imagen');
    await t.click('#otra'); await hasta(ps[0], () => pesame.vista.fase === 'sala'); comprobar(true, 'se vuelve a la sala para otra partida');
    comprobar(m.errores.length === 0, `sin errores en consola ${m.errores.join(' | ')}`);
  } finally { await m.cerrar(); }
}
