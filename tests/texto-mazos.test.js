import test from 'node:test';
import assert from 'node:assert/strict';
import { rellenar, contarHuecos, limpiar } from '../js/motor/texto.js';
import { filtrar } from '../js/motor/filtro.js';
import { filtrarCartas, importarTexto, importarJSON, exportarJSON, NIVELES, CATEGORIAS } from '../js/motor/mazos.js';
import { sanear, CONFIG_INICIAL } from '../js/motor/config.js';
import { NEGRAS, BLANCAS } from '../js/mazos/oficial.js';

test('rellenar huecos: contracciones, mayúsculas y puntos', () => {
  const c = [
    ['La culpa es de _.', ['el camello'], 'La culpa es del camello.'], ['Dedicada a _.', ['El infierno'], 'Dedicada al infierno.'],
    ['Causa: _.', ['Una seta.'], 'Causa: una seta.'], ['_ y _.', ['un pedo', 'una boda'], 'Un pedo y una boda.'],
    ['Se acabó. _ manda.', ['mi ex'], 'Se acabó. Mi ex manda.'], ['Odio _.', ['Murcia'], 'Odio Murcia.'], ['Odio _.', ['Llorar solo'], 'Odio llorar solo.'],
    ['De _ a _.', ['el suelo', 'el techo'], 'Del suelo al techo.'], ['Para _.', ['elefantes'], 'Para elefantes.'], ['Odio a _.', ['Pilar'], 'Odio a Pilar.'],
    ['Es «_».', ['Un tango'], 'Es «un tango».'], ['Uno _ y _.', ['a'], 'Uno a y ____.'],
  ];
  for (const [n, r, x] of c) assert.equal(rellenar(n, r), x);
  assert.equal(contarHuecos('a ___ b _'), 2);
});
test('limpiar quita controles y corta sin romper emojis', () => { assert.equal(limpiar(' a\u0000\u202e b '), 'a b'); assert.equal(limpiar('💀💀💀', 2), '💀💀'); });
test('filtro: bloquea insultos y menores, deja pasar lo normal', () => {
  for (const t of ['un MARICÓN', 'los sud4cas', 'una niña', 'alguien de 15 años', 'dos bebés', '']) assert.equal(filtrar(t).ok, false, t);
  for (const t of ['una mariquita en el vino', 'quien bebe solo', 'un polvo de siete minutos', 'mi cuñado de 45 años', 'la baraja del judío errante', 'un whisky de 12 euros']) assert.equal(filtrar(t).ok, true, t);
});
test('filtro por nivel, categoría, veto, nombres y mazo', () => {
  const m = [{ id: 'oficial', negras: [], blancas: [{ id: 'a', t: 'a', n: 'suave', c: ['cuerpo'] }, { id: 'b', t: 'b', n: 'picante', c: ['sexo', 'muerte'] }, { id: 'c', t: '{jugador}', n: 'suave', c: [] }] }, { id: 'p-x', negras: [], blancas: [{ id: 'd', t: 'd' }] }];
  const f = (c, v) => filtrarCartas(m, sanear(c), v).blancas.map((x) => x.id).join('');
  assert.equal(f({}), 'abc'); assert.equal(f({ niveles: ['suave'] }), 'ac'); assert.equal(f({ sinCategorias: ['muerte'] }), 'ac'); assert.equal(f({ nombres: false }), 'ab');
  assert.equal(f({}, ['a']), 'bc'); assert.equal(f({ mazos: ['p-x'] }), 'd'); assert.equal(f({ mazos: ['oficial', 'p-x'], niveles: [] }), 'd');
});
test('importar texto e ida y vuelta por JSON con ids estables', () => {
  const { mazo, errores } = importarTexto('# nota\nOdio _.\nun primo\nun primo\n\n_ _ _ _\nuna niña', 'Los de Cuenca');
  assert.equal(mazo.negras.length, 1); assert.equal(mazo.blancas.length, 1); assert.equal(errores.length, 2); assert.match(mazo.id, /^p-los-de-cuenca-/);
  const v = importarJSON(exportarJSON(mazo)); assert.deepEqual(v.mazo, mazo);
  for (const x of ['{', '[]', 'null', '{"negras":[]}']) assert.equal(importarJSON(x).mazo, null);
  assert.equal(importarJSON({ id: 'oficial', nombre: 'x', negras: [{ id: 'n001', t: 'a _' }, 5, null], blancas: [{}] }).mazo.id.startsWith('p-x-'), true);
});
test('sanear aguanta cualquier basura', () => {
  for (const x of [null, 5, [], { puntos: 'x', niveles: 'a', tJugar: -4, mazos: [1], rondas: Infinity }]) { const c = sanear(x); assert.ok(c.puntos >= 1 && c.tJugar >= 0); assert.deepEqual(Object.keys(c).sort(), Object.keys(CONFIG_INICIAL).sort()); }
});
test('mazo oficial bien formado', () => {
  const t = [...NEGRAS, ...BLANCAS]; assert.equal(new Set(t.map((c) => c.id)).size, t.length); assert.equal(new Set(t.map((c) => c.t.toLowerCase())).size, t.length);
  for (const c of t) { assert.ok(NIVELES[c.n], c.id); assert.ok(c.c.length && c.c.every((x) => CATEGORIAS[x]), c.id); const f = filtrar(c.t, 200); assert.ok(f.ok, `${c.id}: ${c.t} ${f.motivo}`); }
  for (const c of NEGRAS) assert.ok(contarHuecos(c.t) >= 1 && contarHuecos(c.t) <= 3, c.id); for (const c of BLANCAS) assert.equal(contarHuecos(c.t), 0);
});
test('el mazo cumple lo acordado: cantidades, mezcla y nombres', () => {
  assert.ok(NEGRAS.length >= 120 && BLANCAS.length >= 500);
  for (const n of Object.keys(NIVELES)) { assert.ok(NEGRAS.filter((c) => c.n === n).length >= 40, n); assert.ok(BLANCAS.filter((c) => c.n === n).length >= 12 * 13 + 3, `${n} da para 12 jugadores`); for (const h of [1, 2, 3]) assert.ok(NEGRAS.some((c) => c.n === n && contarHuecos(c.t) === h)); }
  assert.ok([...NEGRAS, ...BLANCAS].filter((c) => c.t.includes('{jugador}')).length >= 10);
});
