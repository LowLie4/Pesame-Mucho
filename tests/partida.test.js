import test from 'node:test';
import assert from 'node:assert/strict';
import { mesa, mazoPrueba } from './util.js';
import { entrar, desconectar, vistaPublica, vistaPrivada, GRACIA, tic } from '../js/motor/partida.js';

const todas = (e) => [...e.mazoB, ...e.descB, ...e.jugadores.flatMap((j) => j.mano.map((c) => c.id)), ...e.jugadas.flatMap((x) => x.cartas.map((c) => c.id)).filter(Boolean)];

test('reparto: 10 cartas por cabeza y sin repetir', () => {
  const { e } = mesa({ n: 12 });
  assert.ok(e.jugadores.every((j) => j.mano.length === 10));
  assert.equal(new Set(todas(e)).size, 300);
});
test('hacen falta 3 jugadores y cartas suficientes', () => {
  assert.match(mesa({ n: 2, empezar: false }).hacer('j1', 'iniciar').error, /3 jugadores/);
  assert.match(mesa({ n: 4, empezar: false, mazos: [mazoPrueba(1, 20)] }).hacer('j1', 'iniciar').error, /cartas blancas/);
});
test('solo el anfitrión configura, inicia y echa', () => {
  const m = mesa({ empezar: false });
  for (const a of ['configurar', 'iniciar', 'ponerBot', 'expulsar', 'terminar']) assert.match(m.hacer('j2', a).error, /anfitrión/);
});
test('ronda completa: punto, robo y rotación del zar', () => {
  const m = mesa(); const { e } = m;
  const orden = e.jugadores.map((j) => j.id); const z = e.zarId;
  const g = m.ganaRonda();
  assert.equal(e.fase, 'resultado'); assert.equal(m.puntos(g), 1);
  m.siguiente();
  assert.equal(e.zarId, orden[(orden.indexOf(z) + 1) % 4]);
  assert.ok(e.jugadores.every((j) => j.mano.length === 10));
  assert.equal(new Set(todas(e)).size, 300, 'no se pierde ni se duplica ninguna carta');
});
test('el zar pasa por todos antes de repetir', () => {
  const m = mesa({ n: 5, config: { puntos: 30 } }); const v = [];
  for (let i = 0; i < 5; i++) { v.push(m.e.zarId); m.ganaRonda(); m.siguiente(); }
  assert.equal(new Set(v).size, 5);
});
test('jugadas inválidas', () => {
  const m = mesa({ pide: 2 }); const { e } = m; const [a, b] = m.noZar();
  const ids = a.mano.map((c) => c.id);
  assert.ok(m.hacer(e.zarId, 'jugar', { respuestas: [ids.slice(0, 2)] }).error);
  assert.ok(m.hacer(a.id, 'jugar', { respuestas: [ids.slice(0, 1)] }).error);
  assert.ok(m.hacer(a.id, 'jugar', { respuestas: [[ids[0], ids[0]]] }).error);
  assert.ok(m.hacer(a.id, 'jugar', { respuestas: [b.mano.slice(0, 2).map((c) => c.id)] }).error);
  for (const mal of [undefined, null, 'x', [null], [[null, null]], [[{}, {}]]]) assert.ok(m.hacer(a.id, 'jugar', { respuestas: mal }).error);
  assert.equal(a.mano.length, 10);
  assert.deepEqual(m.hacer(a.id, 'jugar', { respuestas: [[ids[3], ids[1]]] }), {});
  assert.deepEqual(m.de(a.id).cartas.map((c) => c.id), [ids[3], ids[1]], 'respeta el orden');
  assert.ok(m.jugar(a).error, 'no se juega dos veces');
});
test('las respuestas son anónimas y las manos, privadas', () => {
  const m = mesa(); const { e } = m;
  const [a] = m.noZar(); m.jugar(a);
  let v = vistaPublica(e, 0); const txt = JSON.stringify(v);
  for (const j of e.jugadores) { assert.ok(!txt.includes(`"${j.clave}"`)); j.mano.forEach((c) => assert.ok(!txt.includes(`"${c.id}"`))); }
  assert.equal(v.jugadas.length, 0);
  m.noZar().slice(1).forEach((j) => m.jugar(j));
  m.hacer(e.zarId, 'revelar'); v = vistaPublica(e, 0);
  assert.equal(v.jugadas.filter((x) => x.cartas).length, 1);
  assert.ok(v.jugadas.every((x) => x.autor === null));
  m.revelarTodo(); assert.ok(vistaPublica(e, 0).jugadas.every((x) => x.autor === null));
  m.hacer(e.zarId, 'elegir', { jugada: e.jugadas[0].id });
  assert.ok(vistaPublica(e, 0).jugadas.every((x) => x.autor));
  assert.equal(vistaPrivada(e, a.id).misJugadas.length, 1);
});
test('tiempo agotado: al azar o fuera', () => {
  let m = mesa(); m.jugar(m.noZar()[0]); m.pasar(76_000);
  assert.equal(m.e.fase, 'revelar'); assert.equal(m.e.jugadas.length, 3);
  m = mesa({ config: { alAgotar: 'fuera' } }); m.jugar(m.noZar()[0]); m.pasar(76_000);
  assert.equal(m.e.jugadas.length, 1);
  m = mesa({ config: { alAgotar: 'fuera' } }); m.pasar(76_000);
  assert.equal(m.e.fase, 'resultado'); assert.ok(m.e.nula);
  m.pasar(60_000); assert.equal(m.e.fase, 'jugar');
});
test('15 s más por hueco extra y 0 es sin límite', () => {
  assert.equal(vistaPublica(mesa({ pide: 3 }).e, 1000).restante, 105_000);
  assert.equal(mesa({ config: { tJugar: 0 } }).e.limite, null);
});
test('si el zar no elige, decide el azar', () => {
  const m = mesa(); m.todosJuegan(); m.revelarTodo(); m.pasar(61_000);
  assert.equal(m.e.fase, 'resultado'); assert.equal(m.e.jugadores.reduce((s, j) => s + j.puntos, 0), 1);
});
test('fin por puntos, rondas y tiempo', () => {
  let m = mesa({ config: { puntos: 1 } }); m.ganaRonda(); m.siguiente(); assert.equal(m.e.fase, 'fin'); assert.equal(m.e.historial.length, 1);
  m.hacer('j1', 'volverSala'); assert.equal(m.e.fase, 'sala'); assert.deepEqual(m.hacer('j1', 'iniciar'), {});
  m = mesa({ config: { fin: 'rondas', rondas: 3 } }); for (let i = 0; i < 3; i++) { assert.equal(m.e.fase, 'jugar'); m.ganaRonda(); m.siguiente(); } assert.equal(m.e.fase, 'fin');
  m = mesa({ config: { fin: 'tiempo', minutos: 5 } }); m.ctx.ahora += 300_000; m.ganaRonda(); m.siguiente(); assert.equal(m.e.fase, 'fin');
});
test('reconexión: vuelve con su mano y sus puntos', () => {
  const m = mesa(); const g = m.ganaRonda(); const j = m.e.jugadores.find((x) => x.id === g); const mano = JSON.stringify(j.mano);
  desconectar(m.e, g, m.ctx);
  const v = entrar(m.e, { clave: j.clave, nombre: 'Otro' }, m.ctx);
  assert.equal(v.id, g); assert.equal(v.puntos, 1); assert.equal(JSON.stringify(v.mano), mano); assert.equal(m.e.jugadores.length, 4);
});
test('un ausente deja de bloquear pasada la gracia', () => {
  const m = mesa(); const [a, b, c] = m.noZar(); m.jugar(a); m.jugar(b); desconectar(m.e, c.id, m.ctx);
  m.pasar(GRACIA - 1); assert.equal(m.e.fase, 'jugar'); m.pasar(2); assert.equal(m.e.fase, 'revelar');
});
for (const f of ['jugar', 'revelar', 'elegir']) test(`si se va el zar en «${f}», juzga el siguiente`, () => {
  const m = mesa({ n: 5 }); const { e } = m; const z = e.zarId;
  if (f === 'jugar') m.jugar(m.noZar()[0]); else m.todosJuegan();
  if (f === 'elegir') m.revelarTodo();
  desconectar(e, z, m.ctx); m.pasar(GRACIA + 1);
  assert.notEqual(e.zarId, z); assert.ok(!m.de(e.zarId), 'el nuevo zar no se juzga a sí mismo');
  assert.match(e.aviso, /Ahora juzga/);
  if (f === 'jugar') m.noZar().filter((j) => j.conectado && !m.de(j.id)).forEach((j) => m.jugar(j)), m.pasar(1);
  m.revelarTodo(); assert.deepEqual(m.hacer(e.zarId, 'elegir', { jugada: e.jugadas[0].id }), {});
});
test('con menos de 3 se pausa y se reanuda', () => {
  const m = mesa({ n: 3 }); m.ganaRonda(); desconectar(m.e, 'j3', m.ctx); m.siguiente();
  assert.equal(m.e.fase, 'espera'); entrar(m.e, { clave: 'k2' }, m.ctx); m.pasar(1); assert.equal(m.e.fase, 'jugar');
});
test('entrar a media partida, mesa llena y nombres repetidos', () => {
  const m = mesa({ n: 12 }); assert.equal(entrar(m.e, { clave: 'x', nombre: 'J1' }, m.ctx).rol, 'espectador');
  const p = mesa(); const j = entrar(p.e, { clave: 'x', nombre: 'J1' }, p.ctx); assert.equal(j.mano.length, 10); assert.equal(j.nombre, 'J1 2');
});
test('expulsar a cualquiera en cualquier fase no rompe la partida', () => {
  for (let paso = 0; paso < 4; paso++) for (const quien of ['zar', 'otro']) {
    const m = mesa({ n: 6, semilla: 9 }); const { e } = m;
    if (paso) m.todosJuegan(); if (paso > 1) m.revelarTodo(); if (paso > 2) m.hacer(e.zarId, 'elegir', { jugada: e.jugadas[0].id });
    const id = quien === 'zar' && e.zarId !== 'j1' ? e.zarId : m.noZar().find((j) => j.id !== 'j1').id;
    m.hacer('j1', 'expulsar', { id }); assert.equal(e.jugadores.length, 5);
    for (let i = 0; i < 60; i++) m.pasar(80_000);
    assert.ok(e.ronda > 5 || e.fase === 'fin');
  }
});
test('vetar: no vuelve a salir y se repone en la mano', () => {
  const m = mesa(); const j = m.noZar()[0]; const id = j.mano[0].id; m.hacer(j.id, 'vetar', { carta: id });
  assert.equal(j.mano.length, 10); assert.ok(!todas(m.e).includes(id));
  m.hacer(j.id, 'vetar', { carta: m.e.negra.id }); assert.ok(!m.e.descN.includes(m.e.negra.id));
});
test('reacciones: una por persona y emoji, y no a lo propio', () => {
  const m = mesa({ config: { puntos: 1 } }); m.todosJuegan(); m.hacer(m.e.zarId, 'revelar'); const x = m.e.jugadas[0];
  for (let i = 0; i < 3; i++) for (const j of m.e.jugadores) m.hacer(j.id, 'reaccionar', { jugada: x.id, emoji: '😂' });
  assert.equal(x.reacciones['😂'].length, 3);
  m.hacer('j1', 'reaccionar', { jugada: m.e.jugadas[1].id, emoji: '😂' }); assert.ok(!m.e.jugadas[1].reacciones['😂'], 'las tapadas no reciben');
  m.revelarTodo(); m.hacer(m.e.zarId, 'elegir', { jugada: m.e.jugadas[1].id }); m.siguiente();
  assert.equal(m.e.masReida.risas, 3); assert.equal(m.e.masReida.autor.id, x.jugadorId);
});
test('solo bots: la partida llega al final con cualquier regla', () => {
  for (const config of [{}, { democracia: true }, { supervivencia: true, fantasma: true }, { traca: true, refuerzos: 2, fin: 'rondas', rondas: 6 }]) for (const pide of [1, 2, 3]) {
    const m = mesa({ n: 1, empezar: false, pide, config: { ...config, puntos: 3 } });
    for (let i = 0; i < 4; i++) m.hacer('j1', 'ponerBot');
    m.hacer('j1', 'rol', { rol: 'espectador' }); assert.deepEqual(m.hacer('j1', 'iniciar'), {});
    let k = 0; while (m.e.fase !== 'fin' && k++ < 20000) { m.pasar(500); assert.equal(new Set(todas(m.e)).size, todas(m.e).length); }
    assert.equal(m.e.fase, 'fin');
    assert.doesNotThrow(() => tic(JSON.parse(JSON.stringify(m.e)), m.ctx));
  }
});
