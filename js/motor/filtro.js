// Filtro de los textos que escriben los jugadores (cartas en blanco y mazos propios).
// No es infalible: para lo que se cuele están el veto y los amigos con criterio.
import { limpiar } from './texto.js';

export const MAX_BLANCA = 80;
export const MAX_NEGRA = 180;

// Insultos que se bloquean siempre, comparados por palabra completa y sin tildes.
const INSULTOS = new Set(('maricon maricones mariconazo marica maricas sudaca sudacas negrata negratas moraco moracos ' +
  'panchito panchitos machupichu machupichus gitanaco gitanacos travelo travelos travolo sarasa sarasas ' +
  'subnormal subnormales mongolo mongolos mongolico mongolicos retrasado retrasados judiada bujarra bujarras ' +
  'bujarron invertido invertidos amarillento chinorri chinorris').split(' '));

// Las cartas se combinan solas: una inocente sobre niños puede caer junto a otra sexual.
// Por eso, en cartas escritas por jugadores, los menores quedan fuera del todo.
const MENORES = /\b(nin[oa]s?|ninit[oa]s?|(un|el|los|mi|tu|su) bebes?|menor(es)? de edad|menores|infantil(es)?|infancia|colegial(as|es)?|adolescentes?|guarderia|lolitas?|quinceaner[oa]s?|pederast\w*|pedofil\w*)\b/;
const EDAD = /\b(de|con) ([1-9]|1[0-7]) anos\b/;

export function normalizar(t) {
  return t.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[013457@$]/g, (c) => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' })[c]);
}

/** Devuelve {ok, texto} o {ok:false, motivo}. */
export function filtrar(texto, max = MAX_BLANCA) {
  const largo = Array.from(String(texto ?? '').trim()).length;
  const t = limpiar(texto, max);
  if (!t) return { ok: false, motivo: 'La carta está vacía.' };
  if (largo > max) return { ok: false, motivo: `La carta pasa de ${max} caracteres.` };
  const n = normalizar(t);
  if (n.split(/[^a-z]+/).some((p) => INSULTOS.has(p))) {
    return { ok: false, motivo: 'Ese insulto no entra. Seguro que se te ocurre algo con más gracia.' };
  }
  const sinDisfraz = t.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (MENORES.test(n) || /bebé/i.test(t) || EDAD.test(sinDisfraz)) {
    return { ok: false, motivo: 'Sin niños: al combinarse con otras cartas podría salir algo que no queremos.' };
  }
  return { ok: true, texto: t };
}
