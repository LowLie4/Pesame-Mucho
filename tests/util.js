import { crearEstado, entrar, aplicar, tic } from '../js/motor/partida.js';
import { conSemilla } from '../js/motor/azar.js';

export const mazoPrueba = (pide = 1, blancas = 300) => ({
  id: 'oficial',
  negras: Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, t: `Negra ${i}: ${Array(pide).fill('_').join(' y ')}.`, n: 'suave', c: ['absurdo'] })),
  blancas: Array.from({ length: blancas }, (_, i) => ({ id: `b${i}`, t: `cosa ${i}`, n: 'suave', c: ['absurdo'] })),
});

/** Mesa con n humanos; el primero es el anfitrión. */
export function mesa({ n = 4, config = {}, pide = 1, semilla = 1, mazos, empezar = true } = {}) {
  const ctx = { ahora: 1000, azar: conSemilla(semilla), mazos: mazos || [mazoPrueba(pide)] };
  const e = crearEstado({ codigo: 'TEST', config: { descarte: 0, ...config } });
  for (let i = 0; i < n; i++) entrar(e, { clave: `k${i}`, nombre: `J${i}` }, ctx);
  e.hostId = 'j1';
  const m = {
    e, ctx,
    hacer: (id, tipo, datos = {}) => aplicar(e, id, { tipo, ...datos }, ctx),
    pasar: (ms) => { ctx.ahora += ms; return tic(e, ctx); },
    noZar: () => e.jugadores.filter((j) => j.rol === 'jugador' && j.id !== e.zarId),
    jugar: (j, k = 0) => m.hacer(j.id, 'jugar', { respuestas: [j.mano.slice(k, k + e.negra.pide).map((c) => c.id)] }),
    todosJuegan: () => m.noZar().forEach((j) => m.jugar(j)),
    revelarTodo: () => { while (e.fase === 'revelar') m.hacer(e.zarId || e.hostId, e.zarId ? 'revelar' : 'siguiente'); },
    de: (id) => e.jugadas.find((x) => x.jugadorId === id),
    ganaRonda(id) { m.todosJuegan(); m.revelarTodo(); const g = id && id !== e.zarId ? id : m.noZar()[0].id; m.hacer(e.zarId, 'elegir', { jugada: m.de(g).id }); return g; },
    siguiente: () => m.hacer('j1', 'siguiente'),
    puntos: (id) => e.jugadores.find((j) => j.id === id).puntos,
  };
  if (empezar) { const r = m.hacer('j1', 'iniciar'); if (r.error) throw new Error(r.error); }
  return m;
}
