// Lógica simple de los bots.
import { alguno } from './azar.js';

export const NOMBRES_BOT = ['Difunto Paco', 'Tía Angustias', 'Don Óbito', 'Sor Presa', 'Cuñado Eterno', 'Viuda Alegre',
  'Primo Lejano', 'El del Seguro', 'Doña Pena', 'Vecino del 5.º', 'Sepulturín'];

/** Prefiere cartas de la misma categoría que la negra, con bastante azar. */
export function elegirCartas(mano, negra, cartas, azar) {
  const temas = new Set(cartas[negra.id]?.c || []);
  return mano
    .map((m) => ({ m, v: azar() * 3 + ((cartas[m.id]?.c || []).some((x) => temas.has(x)) ? 1 : 0) }))
    .sort((a, b) => b.v - a.v).slice(0, negra.pide).map((x) => x.m.id);
}

/** Se deja llevar por las risas de la mesa; si no hay, decide al azar. */
export function elegirJugada(jugadas, azar) {
  const risas = (j) => (j.reacciones['😂']?.length || 0);
  const max = Math.max(...jugadas.map(risas));
  return alguno(jugadas.filter((j) => risas(j) === max), azar);
}
