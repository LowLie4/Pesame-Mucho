import test from 'node:test';
import assert from 'node:assert/strict';
import { mesa } from './util.js';
import { vistaPublica, vistaPrivada } from '../js/motor/partida.js';
import { sanear } from '../js/motor/config.js';

const dar = (m, id, n) => { m.e.jugadores.find((j) => j.id === id).puntos = n; };

test('Don Nadie juega, puede ganar y se burla', () => {
  const m = mesa({ config: { fantasma: true } }); m.todosJuegan(); assert.equal(m.e.jugadas.length, 4);
  m.revelarTodo(); m.hacer(m.e.zarId, 'elegir', { jugada: m.de('fantasma').id });
  assert.equal(m.e.fantasma, 1); const v = vistaPublica(m.e, 0); assert.ok(v.burla); assert.equal(v.jugadas.find((x) => v.ganadoras.includes(x.id)).autor.nombre, 'Don Nadie');
});
function apostar(ganaApostador) {
  const m = mesa({ config: { apuesta: true } }); const [a, b, c] = m.noZar(); dar(m, a.id, 2);
  const ids = a.mano.map((x) => x.id);
  assert.deepEqual(m.hacer(a.id, 'jugar', { respuestas: [[ids[0]], [ids[1]]] }), {}); assert.equal(a.puntos, 1);
  m.jugar(b); m.jugar(c); assert.equal(m.e.jugadas.length, 4); m.revelarTodo();
  m.hacer(m.e.zarId, 'elegir', { jugada: m.de(ganaApostador ? a.id : b.id).id }); return [a.puntos, b.puntos];
}
test('doble o nada: ganar recupera, perder paga al ganador', () => {
  assert.deepEqual(apostar(true), [3, 0]); assert.deepEqual(apostar(false), [1, 2]);
});
test('doble o nada: sin puntos o sin la regla, no', () => {
  let m = mesa({ config: { apuesta: true } }); let a = m.noZar()[0]; const r = { respuestas: [[a.mano[0].id], [a.mano[1].id]] };
  assert.match(m.hacer(a.id, 'jugar', r).error, /puntos/);
  m = mesa(); a = m.noZar()[0]; assert.match(m.hacer(a.id, 'jugar', { respuestas: [[a.mano[0].id], [a.mano[1].id]] }).error, /activa/);
});
test('mano nueva: cuesta un punto y cambia todo', () => {
  const m = mesa({ config: { reinicio: true } }); const a = m.noZar()[0]; const antes = a.mano.map((c) => c.id);
  assert.ok(m.hacer(a.id, 'reiniciarMano').error); a.puntos = 1; assert.deepEqual(m.hacer(a.id, 'reiniciarMano'), {});
  assert.equal(a.puntos, 0); assert.equal(a.mano.length, 10); assert.ok(a.mano.every((c) => !antes.includes(c.id)));
});
test('refuerzos solo en Pide 2 y Pide 3', () => {
  const m = mesa({ pide: 3, config: { refuerzos: 2 } }); assert.ok(m.noZar().every((j) => j.mano.length === 12));
  assert.equal(m.e.jugadores.find((j) => j.id === m.e.zarId).mano.length, 10);
  assert.ok(mesa({ config: { refuerzos: 2 } }).noZar().every((j) => j.mano.length === 10));
});
test('democracia: sin zar, sin autovoto y con empates', () => {
  const m = mesa({ config: { democracia: true } }); const { e } = m; assert.equal(e.zarId, null);
  m.todosJuegan(); assert.equal(e.jugadas.length, 4); m.revelarTodo(); assert.equal(e.fase, 'votar');
  assert.ok(m.hacer('j1', 'votar', { jugada: m.de('j1').id }).error);
  m.hacer('j1', 'votar', { jugada: m.de('j3').id }); m.hacer('j1', 'votar', { jugada: m.de('j2').id }); // cambia el voto
  m.hacer('j2', 'votar', { jugada: m.de('j1').id }); m.hacer('j3', 'votar', { jugada: m.de('j1').id }); m.hacer('j4', 'votar', { jugada: m.de('j2').id });
  assert.equal(e.fase, 'resultado'); assert.deepEqual(['j1', 'j2', 'j3', 'j4'].map(m.puntos), [1, 1, 0, 0]);
});
test('supervivencia: se elimina hasta que queda una', () => {
  const m = mesa({ config: { supervivencia: true } }); m.todosJuegan(); m.revelarTodo(); assert.equal(m.e.fase, 'eliminar');
  const [a, b, c] = m.e.jugadas; m.hacer(m.e.zarId, 'eliminar', { jugada: a.id }); assert.ok(m.hacer(m.e.zarId, 'eliminar', { jugada: a.id }).error);
  m.hacer(m.e.zarId, 'eliminar', { jugada: b.id }); assert.deepEqual(m.e.ganadoras, [c.id]);
});
test('democracia y supervivencia se excluyen: manda la última', () => {
  const d = sanear({ democracia: true }); const s = sanear({ supervivencia: true }, d);
  assert.deepEqual([s.democracia, s.supervivencia], [false, true]); assert.equal(sanear({ democracia: true }, s).supervivencia, false);
});
test('traca final: elige el último y vale doble', () => {
  const m = mesa({ config: { traca: true, puntos: 1 } }); m.ganaRonda(); m.siguiente(); const { e } = m;
  assert.equal(e.fase, 'negra'); assert.equal(m.puntos(e.eligeNegra), 0); assert.equal(e.opciones.length, 3);
  assert.ok(m.hacer(e.jugadores.find((j) => j.id !== e.eligeNegra).id, 'elegirNegra', { carta: e.opciones[0].id }).error);
  const o = e.opciones[1]; m.hacer(e.eligeNegra, 'elegirNegra', { carta: o.id }); assert.equal(e.negra.id, o.id);
  const antes = Object.fromEntries(e.jugadores.map((j) => [j.id, j.puntos])); const g = m.ganaRonda(); assert.equal(m.puntos(g), antes[g] + 2); m.siguiente(); assert.equal(e.fase, 'fin');
});
test('con rondas, la traca es la última y no una de más', () => {
  const m = mesa({ config: { traca: true, fin: 'rondas', rondas: 3 } }); m.ganaRonda(); m.siguiente(); m.ganaRonda(); m.siguiente(); assert.ok(m.e.traca); assert.equal(m.e.ronda, 3);
});
test('cartas en blanco: cupo, filtro y no gastan mano', () => {
  const m = mesa({ config: { blancas: 1 } }); const a = m.noZar()[0];
  assert.ok(m.hacer(a.id, 'jugar', { respuestas: [[{ blanca: '   ' }]] }).error); assert.ok(m.hacer(a.id, 'jugar', { respuestas: [[{ blanca: 'x'.repeat(81) }]] }).error);
  assert.deepEqual(m.hacer(a.id, 'jugar', { respuestas: [[{ blanca: ' un  chiste \n propio ' }]] }), {});
  assert.equal(m.de(a.id).cartas[0].t, 'un chiste propio'); assert.equal(a.blancas, 0); assert.equal(a.mano.length, 10);
});
test('{jugador} se rellena con alguien de la sala', () => {
  const mazos = [{ id: 'oficial', negras: [{ id: 'n1', t: '{jugador} odia _.', n: 'suave' }], blancas: Array.from({ length: 100 }, (_, i) => ({ id: `b${i}`, t: `el pie ${i} de {jugador}`, n: 'suave' })) }];
  const m = mesa({ mazos }); assert.match(m.e.negra.t, /^J\d odia _/); assert.ok(m.e.jugadores[0].mano.every((c) => /de J\d$/.test(c.t)));
  assert.ok(mesa({ mazos, config: { nombres: false }, empezar: false }).hacer('j1', 'iniciar').error);
});
test('ronda de descarte: cada tres rondas, sin negra a la vista, una vez y también el zar', () => {
  const m = mesa({ config: { puntos: 30, descarte: 3 } }); const { e } = m; const tirar = (j, n) => m.hacer(j.id, 'descartar', { cartas: j.mano.slice(0, n).map((c) => c.id) });
  for (let r = 1; r < 3; r++) { assert.equal(e.fase, 'jugar'); assert.equal(vistaPrivada(e, 'j1').descarte, 0); assert.ok(tirar(e.jugadores[0], 1).error); m.ganaRonda(); m.siguiente(); }
  assert.equal(e.ronda, 3); assert.equal(e.fase, 'descarte'); assert.equal(e.negra, null); assert.equal(vistaPublica(e, 0).negra, null); const negras = e.mazoN.length;
  const [a, b, c] = m.noZar(); const zar = e.jugadores.find((j) => j.id === e.zarId); assert.equal(vistaPrivada(e, zar.id).descarte, 5);
  assert.ok(tirar(a, 6).error); assert.ok(m.hacer(a.id, 'descartar', { cartas: [b.mano[0].id] }).error); assert.ok(m.hacer(a.id, 'descartar').error);
  for (const j of [a, zar]) { const antes = j.mano.map((x) => x.id); const p = j.puntos; assert.deepEqual(tirar(j, 5), {}); assert.equal(j.mano.length, 10); assert.equal(j.puntos, p); assert.ok(antes.slice(0, 5).every((id) => !j.mano.some((x) => x.id === id) && e.descB.includes(id))); assert.ok(tirar(j, 1).error); }
  const mano = b.mano.map((x) => x.id); assert.deepEqual(tirar(b, 0), {}); assert.deepEqual(b.mano.map((x) => x.id), mano); assert.equal(e.fase, 'descarte'); assert.equal(e.mazoN.length, negras);
  tirar(c, 2); assert.equal(e.fase, 'jugar'); assert.ok(e.negra); assert.equal(e.ronda, 3); m.ganaRonda(); m.siguiente(); assert.equal(e.fase, 'jugar'); assert.equal(e.ronda, 4);
});
test('el descarte no se queda colgado: se acaba el tiempo, alguien se va o hay bots', () => {
  const m = mesa({ config: { descarte: 1 } }); assert.equal(m.e.fase, 'descarte'); m.pasar(46_000); assert.equal(m.e.fase, 'jugar'); assert.ok(m.e.jugadores.every((j) => j.mano.length === 10));
  const k = mesa({ config: { descarte: 1 } }); ['j1', 'j2', 'j3'].forEach((id) => k.hacer(id, 'descartar', { cartas: [] })); assert.equal(k.e.fase, 'descarte'); k.hacer('j1', 'expulsar', { id: 'j4' }); assert.equal(k.e.fase, 'jugar');
  const b = mesa({ n: 1, empezar: false, config: { descarte: 1 } }); for (let i = 0; i < 3; i++) b.hacer('j1', 'ponerBot'); b.hacer('j1', 'iniciar'); b.hacer('j1', 'descartar', { cartas: [] }); for (let i = 0; i < 10 && b.e.fase === 'descarte'; i++) b.pasar(1000); assert.equal(b.e.fase, 'jugar');
});
test('descarte apagado, con votación y antes de la traca', () => {
  const m = mesa({ config: { descarte: 0 } }); m.ganaRonda(); m.siguiente(); m.ganaRonda(); m.siguiente(); assert.equal(m.e.fase, 'jugar');
  const d = mesa({ config: { descarte: 1, democracia: true } }); assert.equal(d.e.fase, 'descarte'); assert.equal(d.e.zarId, null); d.e.jugadores.forEach((j) => d.hacer(j.id, 'descartar', { cartas: [] })); assert.equal(d.e.fase, 'jugar');
  const t = mesa({ config: { descarte: 2, traca: true, fin: 'rondas', rondas: 2 } }); t.ganaRonda(); t.siguiente(); assert.ok(t.e.traca); assert.equal(t.e.fase, 'descarte'); t.e.jugadores.forEach((j) => t.hacer(j.id, 'descartar', { cartas: [] })); assert.equal(t.e.fase, 'negra');
});
