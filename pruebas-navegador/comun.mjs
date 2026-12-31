// Utilidades para las pruebas en navegador.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { servir } from '../herramientas/servidor.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
export { devices };
export const CAPTURAS = process.env.CAPTURAS || new URL('../capturas/', import.meta.url).pathname;
mkdirSync(CAPTURAS, { recursive: true });

export async function montar(puerto, { extra = 'red=local', args = [] } = {}) {
  const servidor = await servir(puerto); const nav = await chromium.launch({ args });
  const base = `http://localhost:${puerto}/?${extra}`; const errores = [];
  const vigilar = (p, n) => { p.on('pageerror', (e) => errores.push(`${n}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !/WebSocket|ERR_/.test(m.text())) errores.push(`${n}: ${m.text()}`); }); };
  return {
    nav, base, errores,
    contexto: async (o = {}) => { const c = await nav.newContext({ viewport: { width: 1280, height: 860 }, locale: 'es-ES', ...o }); await c.addInitScript(() => localStorage.setItem('pm.mayor', 'true')); return c; },
    pagina: async (c, n, url = base) => { const p = await c.newPage(); vigilar(p, n); await p.goto(url); return p; },
    entrar: async (p, nombre, codigo) => { await p.fill('#apodo', nombre); if (codigo) { await p.fill('#codigo', codigo); await p.click('.entrar .boton'); } else await p.click('#crear'); await p.waitForSelector('.sala, .mesa', { timeout: 45000 }); },
    codigo: (p) => p.evaluate(() => pesame.codigo),
    cerrar: async () => { await nav.close(); servidor.close(); },
  };
}
export const ver = (p) => p.evaluate(() => ({ fase: pesame.vista?.fase, ronda: pesame.vista?.ronda, yo: pesame.privada?.yo, zar: pesame.vista?.zarId, host: pesame.esHost, epoca: pesame.vista?.epoca, red: pesame.red, mano: pesame.privada?.mano.map((c) => c.id), puntos: pesame.vista?.jugadores.find((j) => j.id === pesame.privada?.yo)?.puntos, listo: pesame.vista?.jugadores.find((j) => j.id === pesame.privada?.yo)?.listo, conexiones: pesame.transporte?.conexiones() }));
export const hasta = (p, f, arg, timeout = 30000) => p.waitForFunction(f, arg, { timeout, polling: 100 });

/** Una ronda entera a golpe de clic con las páginas dadas. */
export async function ronda(ps, { captura } = {}) {
  await Promise.all(ps.map((p) => hasta(p, () => ['jugar', 'descarte'].includes(pesame.vista?.fase))));
  if ((await ver(ps[0])).fase === 'descarte') for (const p of ps) await p.click('#conservar');
  await Promise.all(ps.map((p) => hasta(p, () => pesame.vista?.fase === 'jugar')));
  const pide = await ps[0].evaluate(() => pesame.vista.negra.pide); let zar;
  for (const p of ps) {
    const e = await ver(p); if (e.zar === e.yo) { zar = p; continue; }
    for (let i = 0; i < pide; i++) await p.locator('.mano .en-mano > .carta').nth(i * 2).click();
    if (captura) await p.screenshot({ path: `${CAPTURAS}${captura}-mano-${e.yo}.png` });
    await p.click('#confirmar');
  }
  if (zar) {
    await hasta(zar, () => pesame.vista.fase === 'revelar');
    while ((await ver(zar)).fase === 'revelar') { const n = await zar.locator('.jugada.vista').count(); await zar.click('#destapar'); await hasta(zar, (k) => document.querySelectorAll('.jugada.vista').length > k, n); }
    await zar.waitForTimeout(700); if (captura) await zar.screenshot({ path: `${CAPTURAS}${captura}-elegir.png` });
    await zar.locator('.jugada .giro').first().click(); await zar.click('#decidir');
  }
  await Promise.all(ps.map((p) => hasta(p, () => pesame.vista.fase === 'resultado', null, 90000)));
}
export const comprobar = (v, t) => { if (!v) throw new Error(`Falla: ${t}`); console.log(`  ✔ ${t}`); };
