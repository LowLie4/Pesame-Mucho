// Móvil contra cuatro bots.
import { montar, ronda, comprobar, devices, CAPTURAS } from './comun.mjs';

export default async function () {
  const m = await montar(8102);
  try {
    const cm = await m.contexto({ ...devices['iPhone 13'], defaultBrowserType: undefined }); const t = await m.pagina(cm, 'móvil'); await t.screenshot({ path: `${CAPTURAS}movil-portada.png` }); comprobar(await t.evaluate(() => { const r = document.querySelector('.esquela').getBoundingClientRect().right; return [...document.querySelectorAll('.esquela *')].every((n) => n.getBoundingClientRect().right < r - 8); }), 'nada se sale de la esquela'); await m.entrar(t, 'Dani');
    for (let i = 0; i < 4; i++) await t.getByText('Añadir bot').tap(); await t.screenshot({ path: `${CAPTURAS}movil-sala.png` }); await t.locator('#empezar').tap();
    await ronda([t], { captura: 'movil' }); await t.screenshot({ path: `${CAPTURAS}movil-resultado.png` });
    comprobar(await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'en el móvil no hay desplazamiento horizontal'); comprobar(true, 'ronda en móvil contra cuatro bots');
    comprobar(m.errores.length === 0, `sin errores en consola ${m.errores.join(' | ')}`);
  } finally { await m.cerrar(); }
}
