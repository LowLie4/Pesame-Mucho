// Descarte gratis, como jugador y como zar, en escritorio y en móvil.
import { montar, ver, hasta, comprobar, CAPTURAS } from './comun.mjs';

export default async function () {
  const m = await montar(8107); const c = await m.contexto();
  try {
    const a = await m.pagina(c, 'Ana'); await m.entrar(a, 'Ana'); const b = await m.pagina(c, 'Berto'); await b.setViewportSize({ width: 390, height: 760 }); await m.entrar(b, 'Berto', await m.codigo(a)); await a.click('text=Añadir bot');
    comprobar((await a.textContent('#reglas-casa')).includes('Cada 3 rondas'), 'la sala lo trae cada tres rondas'); for (let i = 0; i < 2; i++) await a.click('[aria-label="Menos: Descarte gratis de hasta 5 cartas"]'); await a.click('#empezar'); await Promise.all([a, b].map((p) => hasta(p, () => pesame.vista.fase === 'jugar')));
    // Que juzgue Ana, para probar las dos caras
    await a.evaluate(() => { const e = pesame.estado; e.zarId = 'j1'; e.jugadas = []; pesame.difundir(); }); await hasta(b, () => pesame.vista.zarId === 'j1');
    for (const [p, n] of [[a, 'zar'], [b, 'jugador']]) {
      if (p === b) await p.click('#abrir-descarte'); const antes = (await ver(p)).mano; const k = p.locator('.mano .en-mano > .carta'); for (let i = 0; i < 6; i++) await k.nth(i).click();
      comprobar(await p.locator('.fuera').count() === 5, `${n}: no deja marcar más de cinco`); await p.waitForTimeout(500); await p.screenshot({ path: `${CAPTURAS}descarte-${n}.png` }); await p.click('#descartar');
      await p.waitForSelector('dialog[open] #si-tirar'); comprobar(await p.locator('.lista-tirar li').count() === 5, `${n}: avisa y enseña lo que va a tirar`); await p.waitForTimeout(400); await p.screenshot({ path: `${CAPTURAS}aviso-${n}.png` });
      await p.click('#no-tirar'); comprobar((await ver(p)).mano.every((x, i) => x === antes[i]) && await p.locator('.fuera').count() === 5, `${n}: si dice que no, no se pierde nada`); await p.click('#descartar'); await p.click('#si-tirar');
      await hasta(p, () => pesame.privada.descarte === 0); const luego = (await ver(p)).mano; comprobar(luego.length === 10 && antes.slice(0, 5).every((x) => !luego.includes(x)), `${n}: cambia cinco cartas`);
    }
    comprobar(await a.locator('.zona-mano').count() === 0 && await b.locator('#abrir-descarte').count() === 0, 'solo una vez por ronda'); const pide = await b.evaluate(() => pesame.vista.negra.pide);
    for (let i = 0; i < pide; i++) await b.locator('.mano .en-mano > .carta').nth(i).click(); await b.click('#confirmar'); await hasta(b, () => pesame.vista.fase !== 'jugar' || pesame.vista.jugadores[1].listo); comprobar(true, 'después se juega con normalidad');
    comprobar(m.errores.length === 0, `sin errores en consola ${m.errores.join(' | ')}`);
  } finally { await m.cerrar(); }
}
