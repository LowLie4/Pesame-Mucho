// Configuración de la partida. Claves estables: no renombrar (van en localStorage).
import { NIVELES, CATEGORIAS, MAZO_OFICIAL } from './mazos.js';

export const MIN_JUGADORES = 3;
export const MAX_JUGADORES = 12;
export const TAM_MANO = 10;
export const MAX_DESCARTE = 5;

export const RITMOS = {
  rapido: { nombre: 'Rápido', puntos: 5, tJugar: 45, tElegir: 30 },
  normal: { nombre: 'Normal', puntos: 7, tJugar: 75, tElegir: 60 },
  calma: { nombre: 'Sin prisa', puntos: 10, tJugar: 120, tElegir: 90 },
};

export const REGLAS = {
  fantasma: { nombre: 'Don Nadie', desc: 'Un difunto juega una carta al azar cada ronda. Si gana, vergüenza general.' },
  apuesta: { nombre: 'Doble o nada', desc: 'Gasta un punto para jugar dos respuestas. Si gana alguna, lo recuperas; si no, se lo lleva el ganador.' },
  reinicio: { nombre: 'Borrón y mano nueva', desc: 'Gasta un punto para tirar toda la mano y robar otra.' },
  democracia: { nombre: 'Velatorio asambleario', desc: 'No hay zar: vota todo el mundo. Nadie puede votarse.' },
  supervivencia: { nombre: 'Que pase el siguiente', desc: 'El zar entierra respuestas una a una hasta que queda la ganadora.' },
  traca: { nombre: 'Traca final', desc: 'Una última ronda que vale doble. La carta negra la elige quien va en último lugar.' },
};

export const CONFIG_INICIAL = Object.freeze({
  fin: 'puntos', puntos: 7, rondas: 12, minutos: 30,
  tJugar: 75, tElegir: 60, alAgotar: 'azar',
  niveles: ['suave', 'picante'], sinCategorias: [], mazos: [MAZO_OFICIAL], nombres: true,
  fantasma: false, apuesta: false, reinicio: false, democracia: false, supervivencia: false, traca: false,
  refuerzos: 0, blancas: 0,
  descarte: 3, // ronda de descarte cada tantas rondas; 0 = nunca
});

const entero = (v, min, max, def) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(max, Math.max(min, Math.round(+v))) : def);
const lista = (v, claves, def) => (Array.isArray(v) ? [...new Set(v)].filter((x) => claves(x)) : def);

/** Devuelve una configuración completa y válida a partir de cualquier cosa. */
export function sanear(cambios, base = CONFIG_INICIAL) {
  const c = { ...base };
  const n = { ...base, ...(cambios && typeof cambios === 'object' ? cambios : {}) };
  c.fin = ['puntos', 'rondas', 'tiempo'].includes(n.fin) ? n.fin : base.fin;
  c.puntos = entero(n.puntos, 1, 30, base.puntos);
  c.rondas = entero(n.rondas, 2, 60, base.rondas);
  c.minutos = entero(n.minutos, 5, 180, base.minutos);
  // 0 = sin límite
  c.tJugar = +n.tJugar === 0 ? 0 : entero(n.tJugar, 15, 300, base.tJugar);
  c.tElegir = +n.tElegir === 0 ? 0 : entero(n.tElegir, 15, 300, base.tElegir);
  c.alAgotar = n.alAgotar === 'fuera' ? 'fuera' : 'azar';
  c.niveles = lista(n.niveles, (x) => Object.hasOwn(NIVELES, x), base.niveles);
  c.sinCategorias = lista(n.sinCategorias, (x) => Object.hasOwn(CATEGORIAS, x), base.sinCategorias);
  c.mazos = lista(n.mazos, (x) => typeof x === 'string', base.mazos);
  c.nombres = !!n.nombres;
  for (const r of Object.keys(REGLAS)) c[r] = !!n[r];
  // Democracia y supervivencia son incompatibles: manda la que se acaba de activar.
  if (c.democracia && c.supervivencia) {
    if (cambios?.supervivencia && !base.supervivencia) c.democracia = false; else c.supervivencia = false;
  }
  c.refuerzos = entero(n.refuerzos, 0, 2, base.refuerzos);
  c.descarte = entero(n.descarte, 0, 10, base.descarte);
  c.blancas = entero(n.blancas, 0, 5, base.blancas);
  return c;
}
