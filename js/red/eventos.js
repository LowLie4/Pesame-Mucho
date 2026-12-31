// Eventos de red. IMPORTANTE: solo se añaden al final. No reordenar ni renombrar:
// por la red viaja el índice.
export const EVENTOS = [
  'HOLA', // anfitrión → cliente: {version, epoca}
  'ENTRAR', // cliente → anfitrión: {clave, nombre, color, avatar, rol}
  'ESTADO', // anfitrión → cliente: {pub, priv}
  'ACCION', // cliente → anfitrión: {tipo, ...}
  'ERROR', // anfitrión → cliente: texto
  'COPIA', // anfitrión → suplente: {estado, cartas?, ahora}
  'LATIDO', // en los dos sentidos
  'EMOTE', // anfitrión → todos: {jugada, emoji}
  'FUERA', // anfitrión → cliente: motivo
  'RELEVO', // anfitrión → todos: me voy a propósito, que el suplente entre ya
];
export const EV = Object.freeze(Object.fromEntries(EVENTOS.map((n, i) => [n, i])));
