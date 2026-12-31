// Ronda de descarte, como jugador, como zar y en la pantalla grande.
import { montar, ver, hasta, ronda, comprobar, CAPTURAS } from './comun.mjs';

export default async function () {
  const m = await montar(8107); const c = await m.contexto();
  try {
    const a = await m.pagina(c, 'Ana'); await m.entrar(a, 'Ana'); const cod = await m.codigo(a); const b = await m.pagina(c, 'Berto'); await b.setViewportSize({ width: 390, height: 760 }); await m.entrar(b, 'Berto', cod); const d = await m.pagina(c, 'Cris'); await m.entrar(d, 'Cris', cod);
    const t = await m.pagina(c, 'Tele'); await t.click('text=Pantalla grande'); await t.fill('#codigo', cod); await t.click('.entrar .boton'); await t.waitForSelector('.sala');
    comprobar((await a.textContent('#reglas-casa')).includes('Cada 3 rondas'), 'la sala lo trae cada tres rondas'); await a.click('[aria-label="Menos: Ronda de descarte, hasta 5 cartas"]'); await a.click('#empezar');
    await ronda([a, b, d]); await a.click('#siguiente'); const todas = [a, b, d, t]; await Promise.all(todas.map((p) => hasta(p, () => pesame.vista.fase === 'descarte')));
    for (const p of todas) if (!(await p.isVisible('text=Ronda de descarte')) || await p.locator('.carta.negra').count() || await p.evaluate(() => pesame.vista.negra)) throw new Error('Falla: se ve la negra o no se anuncia el descarte');
    comprobar(true, 'se anuncia a todos y la carta negra no se ve ni se envía'); await t.waitForTimeout(700); await t.screenshot({ path: `${CAPTURAS}descarte-tele.png` });
    const zar = (await ver(a)).zar; const orden = [b, a, d]; let zarDescarta = false;
    for (const p of orden) {
      const e = await ver(p); const n = p === b ? 'móvil' : e.yo === zar ? 'zar' : 'jugador'; const antes = e.mano; zarDescarta ||= e.yo === zar;
      if (p === d) { await p.click('#conservar'); break; }
      const k = p.locator('.zona-descarte .en-mano > .carta'); for (let i = 0; i < 6; i++) await k.nth(i).click(); comprobar(await p.locator('.fuera').count() === 5, `${n}: no deja marcar más de cinco`); await p.waitForTimeout(500); await p.screenshot({ path: `${CAPTURAS}descarte-${p === b ? 'movil' : 'ordenador'}.png` });
      await p.click('#descartar'); await p.waitForSelector('dialog[open] #si-tirar'); comprobar(await p.locator('.lista-tirar li').count() === 5, `${n}: pide confirmación`); await p.click('#no-tirar'); comprobar((await ver(p)).mano.every((x, i) => x === antes[i]) && await p.locator('.fuera').count() === 5, `${n}: si dice que no, no se pierde nada`);
      await p.click('#descartar'); await p.click('#si-tirar'); await p.waitForSelector('.nueva'); const luego = (await ver(p)).mano; comprobar(luego.length === 10 && antes.slice(0, 5).every((x) => !luego.includes(x)) && await p.locator('.nueva').count() === 5, `${n}: cambia cinco cartas y señala las nuevas`);
      comprobar(await p.locator('#descartar').count() === 0 && (await ver(p)).fase === 'descarte', `${n}: solo una vez, y espera a los demás`); await p.screenshot({ path: `${CAPTURAS}descarte-hecho-${p === b ? 'movil' : 'ordenador'}.png` });
    }
    comprobar(zarDescarta, 'el zar también decide'); await Promise.all(todas.map((p) => hasta(p, () => pesame.vista.fase === 'jugar' && pesame.vista.negra))); await a.waitForSelector('.carta.negra'); comprobar(true, 'al acabar todos sale la negra'); await ronda([a, b, d]); comprobar(true, 'la ronda sigue con normalidad');
    comprobar(m.errores.length === 0, `sin errores en consola ${m.errores.join(' | ')}`);
  } finally { await m.cerrar(); }
}
