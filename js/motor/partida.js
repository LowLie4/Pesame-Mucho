// Motor de la partida. Lógica pura: estado serializable, sin red, sin DOM y sin reloj propio.
// Todas las funciones modifican `e` (estado) y reciben ctx = {ahora, azar, mazos?}.
import { barajar, alguno } from './azar.js';
import { contarHuecos, ponerNombre, limpiar } from './texto.js';
import { filtrar } from './filtro.js';
import { filtrarCartas } from './mazos.js';
import { sanear, CONFIG_INICIAL, MIN_JUGADORES, MAX_JUGADORES, TAM_MANO, MAX_DESCARTE } from './config.js';
import { NOMBRES_BOT, elegirCartas, elegirJugada } from './bots.js';

export const GRACIA = 10_000; // ms antes de dar por ausente a quien se desconecta
export const T_REVELAR = 12_000;
export const T_REVELAR_SOLO = 6_000; // sin zar que vaya pasando cartas
export const T_ELIMINAR = 25_000;
export const T_NEGRA = 30_000;
export const T_DESCARTE = 45_000;
export const T_RESULTADO = 14_000;
export const EMOJIS = ['😂', '💀', '🤢', '🔥'];
export const COLORES = ['#ff5fa2', '#ffb23e', '#f7e14a', '#7dffb3', '#4fd8e8', '#8ea6ff', '#c48bff', '#ff7a5c', '#b6e34b', '#f4a3d8', '#d9c7a0', '#9fb4bd'];
export const AVATARES = ['💀', '👻', '🦴', '🕯️', '🪦', '🦇', '🥀', '⚰️', '🧟', '🧛', '🐈‍⬛', '🪰', '🦉', '🤡', '🧄', '🐀'];

export const BURLAS = [
  'Os ha ganado un muerto. Literalmente.',
  'Don Nadie no respira, no piensa y es más gracioso que vosotros.',
  'Eligió al azar. Vosotros, no. Pensadlo.',
  'Un minuto de silencio por vuestro sentido del humor.',
  'La familia de Don Nadie agradece vuestra mediocridad.',
];

export function crearEstado({ codigo, config = {} }) {
  return {
    v: 1, codigo, epoca: 1, fase: 'sala', config: sanear(config, CONFIG_INICIAL),
    cuenta: 0, jugadores: [], hostId: null,
    cartas: {}, mazoN: [], mazoB: [], descN: [], descB: [], vetadas: [],
    ronda: 0, inicio: 0, zarId: null, negra: null, opciones: null, eligeNegra: null,
    jugadas: [], reveladas: 0, limite: null, desdeFase: 0, botEn: {},
    traca: false, ganadoras: [], bote: 0, nula: false, burla: null, aviso: null,
    fantasma: 0, historial: [], masReida: null,
  };
}

// ---------- Jugadores ----------
export const jugador = (e, id) => e.jugadores.find((j) => j.id === id);
export const jugando = (e) => e.jugadores.filter((j) => j.rol === 'jugador');
export const activos = (e) => jugando(e).filter((j) => j.conectado);
const ausente = (j, ahora) => !j.conectado && ahora - j.desde > GRACIA;
const enPartida = (e) => e.fase !== 'sala' && e.fase !== 'fin';

function nombreLibre(e, nombre, propio) {
  const usados = new Set(e.jugadores.filter((j) => j.id !== propio).map((j) => j.nombre.toLocaleLowerCase('es')));
  const base = limpiar(nombre, 16) || 'Anónimo';
  let n = base;
  for (let i = 2; usados.has(n.toLocaleLowerCase('es')); i++) n = `${base} ${i}`;
  return n;
}
const colorLibre = (e, c) => (COLORES.includes(c) ? c : COLORES.find((x) => !e.jugadores.some((j) => j.color === x)) || COLORES[0]);

/** Entra alguien nuevo o vuelve alguien conocido (misma clave secreta). Devuelve el jugador. */
export function entrar(e, { clave, nombre, color, avatar, rol = 'jugador', bot = false }, ctx) {
  let j = clave && e.jugadores.find((x) => x.clave === clave);
  if (j) {
    j.conectado = true; j.desde = ctx.ahora;
    return j;
  }
  if (!['jugador', 'espectador', 'pantalla'].includes(rol)) rol = 'jugador';
  if (rol === 'jugador' && jugando(e).length >= MAX_JUGADORES) rol = 'espectador';
  j = {
    id: `j${++e.cuenta}`, clave: clave || null, rol, bot,
    nombre: rol === 'pantalla' ? 'Pantalla' : nombreLibre(e, nombre), color: colorLibre(e, color),
    avatar: AVATARES.includes(avatar) ? avatar : AVATARES[e.cuenta % AVATARES.length],
    puntos: 0, mano: [], blancas: e.config.blancas, conectado: true, desde: ctx.ahora,
  };
  e.jugadores.push(j);
  if (enPartida(e) && rol === 'jugador') {
    rellenarMano(e, j, ctx);
    if (['jugar', 'descarte'].includes(e.fase) && bot) e.botEn[j.id] = ctx.ahora + 3000;
  }
  return j;
}

export function desconectar(e, id, ctx) {
  const j = jugador(e, id);
  if (j) { j.conectado = false; j.desde = ctx.ahora; }
}

function quitar(e, id, ctx) {
  const j = jugador(e, id);
  if (!j) return;
  j.conectado = false; j.desde = -Infinity;
  if (enPartida(e)) {
    if (e.zarId === id) pasarZar(e, ctx);
    if (e.fase === 'jugar') retirarJugadas(e, id);
    j.mano.forEach((c) => descartar(e, c.id));
  }
  e.jugadores = e.jugadores.filter((x) => x.id !== id);
  if (e.fase === 'descarte') comprobarDescartes(e, ctx);
  if (e.fase === 'jugar') comprobarListos(e, ctx);
  if (e.fase === 'votar') comprobarVotos(e, ctx);
}

// ---------- Mazo ----------
function descartar(e, id) {
  if (e.cartas[id] && !e.vetadas.includes(id)) e.descB.push(id);
}

function robar(e, cual, ctx) {
  const [m, d] = cual === 'N' ? ['mazoN', 'descN'] : ['mazoB', 'descB'];
  if (!e[m].length) { e[m] = barajar(e[d], ctx.azar); e[d] = []; }
  return e[m].pop() ?? null;
}

function conNombre(e, t, ctx) {
  if (!t.includes('{jugador}')) return t;
  return ponerNombre(t, alguno(jugando(e), ctx.azar)?.nombre ?? 'alguien de la sala');
}

function darCartas(e, j, n, ctx) {
  for (let i = 0; i < n; i++) {
    const id = robar(e, 'B', ctx);
    if (!id) break;
    j.mano.push({ id, t: conNombre(e, e.cartas[id].t, ctx) });
  }
}
const rellenarMano = (e, j, ctx) => darCartas(e, j, TAM_MANO - j.mano.length, ctx);

function verNegra(e, id, ctx) {
  const t = conNombre(e, e.cartas[id].t, ctx);
  return { id, t, pide: contarHuecos(t) };
}

// ---------- Fases ----------
function fase(e, nombre, ms, ctx) {
  e.fase = nombre; e.desdeFase = ctx.ahora; e.limite = ms ? ctx.ahora + ms : null; e.botEn = {};
}
const pausaBot = (ctx, min = 1500, extra = 4500) => ctx.ahora + min + ctx.azar() * extra;

function iniciar(e, ctx) {
  if (activos(e).length < MIN_JUGADORES) return { error: `Hacen falta al menos ${MIN_JUGADORES} jugadores. Los bots cuentan.` };
  const { negras, blancas } = filtrarCartas(ctx.mazos || [], e.config, e.vetadas);
  const minimo = jugando(e).length * (TAM_MANO + 3) + 3;
  if (!negras.length) return { error: 'No queda ninguna carta negra con esos niveles, categorías y mazos.' };
  if (blancas.length < minimo) return { error: `Hacen falta ${minimo} cartas blancas y solo hay ${blancas.length}. Activa más niveles o mazos.` };
  e.cartas = {};
  for (const c of [...negras, ...blancas]) e.cartas[c.id] = { t: c.t, c: c.c || [] };
  Object.assign(e, {
    mazoN: barajar([...new Set(negras.map((c) => c.id))], ctx.azar), mazoB: barajar([...new Set(blancas.map((c) => c.id))], ctx.azar),
    descN: [], descB: [], ronda: 0, inicio: ctx.ahora, zarId: null, negra: null, jugadas: [], traca: false, ganadoras: [],
    fantasma: 0, historial: [], masReida: null, aviso: null, burla: null,
  });
  for (const j of e.jugadores) { j.puntos = 0; j.mano = []; j.blancas = e.config.blancas; j.descarteEn = 0; }
  // El primer zar sale a suertes
  const a = activos(e);
  e.zarId = alguno(a, ctx.azar).id;
  nuevaRonda(e, ctx, true);
  return {};
}

function siguienteZar(e) {
  const l = jugando(e);
  const i = l.findIndex((j) => j.id === e.zarId);
  for (let k = 1; k <= l.length; k++) {
    const j = l[(i + k + l.length) % l.length];
    if (j.conectado && j.id !== e.zarId) return j.id;
  }
  return null;
}

function nuevaRonda(e, ctx, primera = false) {
  if (activos(e).length < MIN_JUGADORES) return fase(e, 'espera', 0, ctx);
  if (!primera && !e.config.democracia) e.zarId = siguienteZar(e);
  e.ronda++;
  Object.assign(e, { jugadas: [], reveladas: 0, ganadoras: [], bote: 0, nula: false, burla: null, aviso: null, negra: null });
  if (e.config.democracia) e.zarId = null;
  for (const j of jugando(e)) rellenarMano(e, j, ctx);
  if (e.config.descarte && e.ronda % e.config.descarte === 0) {
    // La negra no se roba hasta que acaba el descarte: así nadie puede verla antes
    fase(e, 'descarte', e.config.tJugar ? T_DESCARTE : 0, ctx);
    for (const j of jugando(e)) if (j.bot) e.botEn[j.id] = pausaBot(ctx);
    return;
  }
  abrirRonda(e, ctx);
}

/** Saca la carta negra (o las opciones de la traca) y empieza la ronda. */
function abrirRonda(e, ctx) {
  if (e.traca) {
    const min = Math.min(...activos(e).map((j) => j.puntos));
    e.eligeNegra = alguno(activos(e).filter((j) => j.puntos === min), ctx.azar).id;
    e.opciones = [];
    for (let i = 0; i < 3; i++) { const id = robar(e, 'N', ctx); if (id && !e.opciones.some((o) => o.id === id)) e.opciones.push(verNegra(e, id, ctx)); }
    fase(e, 'negra', T_NEGRA, ctx);
    if (jugador(e, e.eligeNegra).bot) e.botEn[e.eligeNegra] = pausaBot(ctx);
    return;
  }
  empezarJugar(e, verNegra(e, robar(e, 'N', ctx), ctx), ctx);
}

function empezarJugar(e, negra, ctx) {
  e.negra = negra;
  if (!e.vetadas.includes(negra.id)) e.descN.push(negra.id);
  const zar = e.config.democracia ? null : e.zarId;
  if (e.config.democracia) e.zarId = null;
  if (negra.pide > 1 && e.config.refuerzos) {
    for (const j of jugando(e)) if (j.id !== zar) darCartas(e, j, e.config.refuerzos, ctx);
  }
  const t = e.config.tJugar;
  fase(e, 'jugar', t ? (t + 15 * (negra.pide - 1)) * 1000 : 0, ctx);
  for (const j of jugando(e)) if (j.bot && j.id !== zar) e.botEn[j.id] = pausaBot(ctx);
}

const haJugado = (e, id) => e.jugadas.some((x) => x.jugadorId === id);

function comprobarListos(e, ctx) {
  const faltan = jugando(e).some((j) => j.id !== e.zarId && !haJugado(e, j.id) && !ausente(j, ctx.ahora));
  if (!faltan) cerrarJugar(e, ctx);
}

function nuevaJugada(e, jugadorId, cartas, apuesta = false) {
  e.jugadas.push({ id: `r${e.ronda}-${++e.cuenta}`, jugadorId, cartas, apuesta, eliminada: false, votos: [], reacciones: {} });
}

function sacarDeMano(j, ids) {
  return ids.map((id) => { const i = j.mano.findIndex((c) => c.id === id); return j.mano.splice(i, 1)[0]; });
}

/** respuestas: [[idCarta | {blanca: texto}, ...], ...]; la segunda es la apuesta. */
function jugar(e, j, respuestas, ctx) {
  if (e.fase !== 'jugar') return { error: 'Ahora no se puede jugar.' };
  if (j.rol !== 'jugador') return { error: 'Estás de espectador.' };
  if (j.id === e.zarId) return { error: 'El zar no juega.' };
  if (haJugado(e, j.id)) return { error: 'Ya has jugado esta ronda.' };
  if (!Array.isArray(respuestas) || respuestas.length < 1 || respuestas.length > 2 || !respuestas.every((r) => Array.isArray(r) && r.length === e.negra.pide)) {
    return { error: `Hay que jugar ${e.negra.pide} ${e.negra.pide === 1 ? 'carta' : 'cartas'}.` };
  }
  const apuesta = respuestas.length === 2;
  if (apuesta && !e.config.apuesta) return { error: 'La regla «Doble o nada» no está activa.' };
  if (apuesta && j.puntos < 1) return { error: 'No tienes puntos que apostar.' };
  const usadas = new Set(); let blancas = 0; const listas = [];
  for (const r of respuestas) {
    const l = [];
    for (const c of r) {
      if (typeof c === 'string') {
        const m = j.mano.find((x) => x.id === c);
        if (!m || usadas.has(c)) return { error: 'Esa carta no está en tu mano.' };
        usadas.add(c); l.push({ ...m });
      } else {
        if (++blancas > j.blancas) return { error: 'No te quedan cartas en blanco.' };
        const f = filtrar(c?.blanca);
        if (!f.ok) return { error: f.motivo };
        l.push({ id: null, t: f.texto });
      }
    }
    listas.push(l);
  }
  sacarDeMano(j, [...usadas]);
  j.blancas -= blancas;
  if (apuesta) { j.puntos--; e.bote++; }
  for (const l of listas) nuevaJugada(e, j.id, l, apuesta);
  comprobarListos(e, ctx);
  return {};
}

// ---------- Ronda de descarte ----------
const haDescartado = (e, j) => j.descarteEn === e.ronda;

/** Cuántas cartas puede cambiar gratis ahora mismo (0 si no toca o ya ha decidido). */
export function descarteDisponible(e, j) {
  if (e.fase !== 'descarte' || j.rol !== 'jugador' || haDescartado(e, j)) return 0;
  return Math.min(MAX_DESCARTE, j.mano.length);
}

/** Cierra el turno de descarte de alguien; sin cartas, se queda con su mano. */
function decidirDescarte(e, j, ids, ctx) {
  if (ids.length) cambiarCartas(e, j, ids, ctx);
  j.descarteEn = e.ronda;
  comprobarDescartes(e, ctx);
}

function comprobarDescartes(e, ctx) {
  if (e.fase === 'descarte' && !jugando(e).some((j) => !haDescartado(e, j) && !ausente(j, ctx.ahora))) abrirRonda(e, ctx);
}

/** Cambia cartas por otras. Roba antes de tirar, para que no vuelvan las mismas si queda mazo. */
function cambiarCartas(e, j, ids, ctx) {
  const viejas = sacarDeMano(j, ids); const total = j.mano.length + viejas.length;
  darCartas(e, j, viejas.length, ctx);
  viejas.forEach((c) => descartar(e, c.id));
  if (j.mano.length < total) darCartas(e, j, total - j.mano.length, ctx);
}

function jugarAlAzar(e, j, ctx) {
  const ids = barajar(j.mano, ctx.azar).slice(0, e.negra.pide).map((c) => c.id);
  if (ids.length === e.negra.pide) nuevaJugada(e, j.id, sacarDeMano(j, ids));
}

function retirarJugadas(e, id) {
  const j = jugador(e, id);
  const suyas = e.jugadas.filter((x) => x.jugadorId === id);
  for (const x of suyas) for (const c of x.cartas) if (c.id) j.mano.push(c); else j.blancas++;
  if (suyas.some((x) => x.apuesta)) { j.puntos++; e.bote--; }
  e.jugadas = e.jugadas.filter((x) => x.jugadorId !== id);
}

function cerrarJugar(e, ctx) {
  if (e.config.fantasma && e.jugadas.length) {
    const cartas = [];
    for (let i = 0; i < e.negra.pide; i++) { const id = robar(e, 'B', ctx); if (id) cartas.push({ id, t: conNombre(e, e.cartas[id].t, ctx) }); }
    if (cartas.length === e.negra.pide) nuevaJugada(e, 'fantasma', cartas);
  }
  if (!e.jugadas.length) return anular(e, 'Nadie ha jugado nada. Qué velada.', ctx);
  e.jugadas = barajar(e.jugadas, ctx.azar);
  e.reveladas = 0;
  fase(e, 'revelar', e.config.democracia ? T_REVELAR_SOLO / 2 : T_REVELAR, ctx);
  botZar(e, ctx, 1200, 800);
}

function botZar(e, ctx, min, extra) {
  if (jugador(e, e.zarId)?.bot) e.botEn[e.zarId] = pausaBot(ctx, min, extra);
}

function revelar(e, ctx) {
  if (e.reveladas < e.jugadas.length) e.reveladas++;
  if (e.reveladas < e.jugadas.length) {
    fase(e, 'revelar', e.config.democracia ? T_REVELAR_SOLO : T_REVELAR, ctx);
    botZar(e, ctx, 4500, 1500);
    return;
  }
  const t = e.config.tElegir * 1000;
  if (e.config.democracia) {
    fase(e, 'votar', t, ctx);
    for (const j of jugando(e)) if (j.bot) e.botEn[j.id] = pausaBot(ctx, 4000);
    comprobarVotos(e, ctx);
  } else if (e.config.supervivencia && e.jugadas.length > 1) {
    fase(e, 'eliminar', T_ELIMINAR, ctx);
    botZar(e, ctx, 4500, 1500);
  } else {
    fase(e, 'elegir', t, ctx);
    botZar(e, ctx, 5000, 2500);
  }
}

const vivas = (e) => e.jugadas.filter((x) => !x.eliminada);

function eliminar(e, id, ctx) {
  const x = vivas(e).find((y) => y.id === id);
  if (!x) return { error: 'Esa respuesta ya no está.' };
  x.eliminada = true;
  const q = vivas(e);
  if (q.length === 1) resolver(e, [q[0].id], ctx);
  else { fase(e, 'eliminar', T_ELIMINAR, ctx); botZar(e, ctx, 3500, 1500); }
  return {};
}

const puedeVotar = (e, j) => e.jugadas.some((x) => x.jugadorId !== j.id);
const haVotado = (e, id) => e.jugadas.some((x) => x.votos.includes(id));
function comprobarVotos(e, ctx) {
  if (e.fase !== 'votar') return;
  if (!jugando(e).some((j) => puedeVotar(e, j) && !haVotado(e, j.id) && !ausente(j, ctx.ahora))) contarVotos(e, ctx);
}
function contarVotos(e, ctx) {
  const max = Math.max(...e.jugadas.map((x) => x.votos.length));
  resolver(e, max ? e.jugadas.filter((x) => x.votos.length === max).map((x) => x.id) : [alguno(e.jugadas, ctx.azar).id], ctx);
}

function resolver(e, ids, ctx) {
  e.ganadoras = ids;
  const valor = e.traca ? 2 : 1;
  const autores = [...new Set(ids.map((id) => e.jugadas.find((x) => x.id === id).jugadorId))];
  const apostadores = [...new Set(e.jugadas.filter((x) => x.apuesta).map((x) => x.jugadorId))];
  for (const a of autores) {
    if (a === 'fantasma') { e.fantasma += valor; e.burla = alguno(BURLAS, ctx.azar); } else if (jugador(e, a)) jugador(e, a).puntos += valor;
  }
  // Quien apostó y ganó recupera su punto; el resto del bote va al ganador (o a la tumba, si es Don Nadie).
  let bote = e.bote;
  for (const a of apostadores) if (autores.includes(a)) { bote--; if (jugador(e, a)) jugador(e, a).puntos++; }
  const cobra = autores.map((a) => jugador(e, a)).find(Boolean);
  if (cobra) cobra.puntos += bote;
  e.bote = bote;
  fase(e, 'resultado', T_RESULTADO, ctx);
}

function anular(e, aviso, ctx) {
  for (const id of new Set(e.jugadas.filter((x) => x.apuesta).map((x) => x.jugadorId))) if (jugador(e, id)) jugador(e, id).puntos++;
  Object.assign(e, { ganadoras: [], bote: 0, nula: true, aviso });
  fase(e, 'resultado', T_RESULTADO / 2, ctx);
}

/** El zar se ha ido: el papel pasa al siguiente sin perder la ronda. */
function pasarZar(e, ctx) {
  const anterior = jugador(e, e.zarId)?.nombre ?? 'El zar';
  const nuevo = siguienteZar(e);
  if (!nuevo) { anular(e, 'No queda nadie para juzgar.', ctx); return; }
  e.zarId = nuevo;
  e.aviso = `${anterior} se ha ido. Ahora juzga ${jugador(e, nuevo).nombre}.`;
  if (e.fase === 'jugar') {
    retirarJugadas(e, nuevo);
    delete e.botEn[nuevo];
    comprobarListos(e, ctx);
  } else if (['revelar', 'elegir', 'eliminar'].includes(e.fase)) {
    // La respuesta del nuevo zar sale de la mesa: no puede elegirse a sí mismo.
    const antes = e.jugadas.slice(0, e.reveladas).filter((x) => x.jugadorId === nuevo).length;
    for (const x of e.jugadas) if (x.jugadorId === nuevo) x.cartas.forEach((c) => c.id && descartar(e, c.id));
    if (e.jugadas.some((x) => x.jugadorId === nuevo && x.apuesta)) { jugador(e, nuevo).puntos++; e.bote--; }
    e.jugadas = e.jugadas.filter((x) => x.jugadorId !== nuevo);
    e.reveladas -= antes;
    const q = vivas(e);
    if (!q.length) return anular(e, 'La única respuesta era de quien ahora juzga. Ronda nula.', ctx);
    if (e.fase === 'eliminar' && q.length === 1) return resolver(e, [q[0].id], ctx);
    if (e.fase === 'revelar' && e.reveladas >= e.jugadas.length) return revelar(e, ctx);
    fase(e, e.fase, e.limite ? Math.max(20_000, e.limite - ctx.ahora) : 0, ctx);
    botZar(e, ctx, 3000, 2000);
  }
}

// ---------- Cierre de ronda y final ----------
const risasDe = (x) => x.reacciones['😂']?.length || 0;
const totalReacciones = (x) => Object.values(x.reacciones).reduce((s, l) => s + l.length, 0);

function autorDe(e, id) {
  if (id === 'fantasma') return { id, nombre: 'Don Nadie', avatar: '⚱️', color: '#cfd8d3' };
  const j = jugador(e, id);
  return j ? { id, nombre: j.nombre, avatar: j.avatar, color: j.color } : { id, nombre: 'Alguien que ya no está', avatar: '🕯️', color: '#cfd8d3' };
}

function archivar(e) {
  if (!e.negra || e.fase === 'jugar' || e.fase === 'negra') return;
  for (const x of e.jugadas.slice(0, e.reveladas)) {
    const pieza = { ronda: e.ronda, negra: e.negra.t, respuestas: x.cartas.map((c) => c.t), autor: autorDe(e, x.jugadorId), risas: risasDe(x), total: totalReacciones(x) };
    if (e.ganadoras.includes(x.id)) e.historial.push(pieza);
    if (pieza.risas && pieza.risas > (e.masReida?.risas || 0)) e.masReida = pieza;
  }
  for (const x of e.jugadas) x.cartas.forEach((c) => c.id && descartar(e, c.id));
}

function siguiente(e, ctx) {
  archivar(e);
  e.jugadas = []; e.reveladas = 0;
  if (e.traca) return terminar(e, ctx);
  const c = e.config;
  const mejor = Math.max(e.fantasma, ...jugando(e).map((j) => j.puntos));
  const meta = c.fin === 'puntos' ? mejor >= c.puntos
    : c.fin === 'rondas' ? e.ronda >= c.rondas - (c.traca ? 1 : 0)
      : ctx.ahora >= e.inicio + c.minutos * 60_000;
  if (meta) {
    if (!c.traca) return terminar(e, ctx);
    e.traca = true;
  }
  nuevaRonda(e, ctx);
}

function terminar(e, ctx) {
  if (e.jugadas.length) { archivar(e); e.jugadas = []; }
  fase(e, 'fin', 0, ctx);
  Object.assign(e, { zarId: null, negra: null, opciones: null, eligeNegra: null });
}

// ---------- Acciones de los clientes ----------
const SOLO_HOST = new Set(['configurar', 'iniciar', 'ponerBot', 'expulsar', 'siguiente', 'terminar', 'volverSala']);

/** Aplica la acción de un jugador. Devuelve {} o {error}. Nunca confía en el cliente. */
export function aplicar(e, quien, a, ctx) {
  const j = jugador(e, quien);
  if (!j || !a || typeof a.tipo !== 'string') return { error: 'Acción no válida.' };
  const host = e.hostId === quien;
  if (SOLO_HOST.has(a.tipo) && !host) return { error: 'Eso solo lo puede hacer el anfitrión.' };
  const zar = e.zarId === quien;
  const fueraDeFase = { error: 'Ya no se puede: la ronda ha avanzado.' };

  switch (a.tipo) {
    case 'configurar':
      if (e.fase !== 'sala') return { error: 'La configuración se cambia en la sala.' };
      e.config = sanear(a.config, e.config);
      return {};
    case 'iniciar': return e.fase === 'sala' ? iniciar(e, ctx) : fueraDeFase;
    case 'ponerBot': {
      if (jugando(e).length >= MAX_JUGADORES) return { error: 'La mesa está llena.' };
      const libre = NOMBRES_BOT.filter((n) => !e.jugadores.some((x) => x.nombre === n));
      entrar(e, { nombre: alguno(libre.length ? libre : NOMBRES_BOT, ctx.azar), bot: true }, ctx);
      return {};
    }
    case 'expulsar':
      if (a.id === quien) return { error: 'No te puedes echar a ti.' };
      quitar(e, a.id, ctx); return {};
    case 'siguiente':
      if (e.fase === 'resultado') siguiente(e, ctx);
      else if (e.fase === 'revelar') revelar(e, ctx);
      else return fueraDeFase;
      return {};
    case 'terminar': if (!enPartida(e)) return fueraDeFase; terminar(e, ctx); return {};
    case 'volverSala':
      if (e.fase !== 'fin') return fueraDeFase;
      fase(e, 'sala', 0, ctx);
      Object.assign(e, { jugadas: [], historial: [], masReida: null, ganadoras: [], fantasma: 0, traca: false, ronda: 0 });
      for (const x of e.jugadores) { x.puntos = 0; x.mano = []; }
      return {};
    case 'perfil':
      if (a.nombre) j.nombre = nombreLibre(e, a.nombre, j.id);
      if (COLORES.includes(a.color)) j.color = a.color;
      if (AVATARES.includes(a.avatar)) j.avatar = a.avatar;
      return {};
    case 'rol':
      if (e.fase !== 'sala' || j.rol === 'pantalla') return { error: 'Eso se cambia en la sala, antes de empezar.' };
      if (a.rol === 'jugador' && j.rol !== 'jugador' && jugando(e).length >= MAX_JUGADORES) return { error: 'La mesa está llena.' };
      j.rol = a.rol === 'espectador' ? 'espectador' : 'jugador';
      return {};
    case 'jugar': return jugar(e, j, a.respuestas, ctx);
    case 'reiniciarMano':
      if (!e.config.reinicio) return { error: 'La regla «Borrón y mano nueva» no está activa.' };
      if (e.fase !== 'jugar' || zar || j.rol !== 'jugador' || haJugado(e, j.id)) return { error: 'Solo se puede antes de jugar tu carta.' };
      if (j.puntos < 1) return { error: 'No tienes ningún punto que gastar.' };
      j.puntos--;
      cambiarCartas(e, j, j.mano.map((c) => c.id), ctx);
      return {};
    case 'descartar': {
      const max = descarteDisponible(e, j);
      if (!max) return { error: 'Ahora no toca descarte.' };
      if (!Array.isArray(a.cartas)) return { error: 'Acción no válida.' };
      const ids = [...new Set(a.cartas)];
      if (ids.length > max || !ids.every((id) => j.mano.some((c) => c.id === id))) return { error: `Elige como mucho ${max} cartas de tu mano.` };
      decidirDescarte(e, j, ids, ctx);
      return {};
    }
    case 'elegirNegra': {
      if (e.fase !== 'negra' || e.eligeNegra !== quien) return fueraDeFase;
      const o = e.opciones.find((x) => x.id === a.carta);
      if (!o) return { error: 'Esa carta no está entre las opciones.' };
      ponerNegra(e, o, ctx); return {};
    }
    case 'revelar': if (e.fase !== 'revelar' || !zar) return fueraDeFase; revelar(e, ctx); return {};
    case 'elegir':
      if (e.fase !== 'elegir' || !zar || !e.jugadas.some((x) => x.id === a.jugada)) return fueraDeFase;
      resolver(e, [a.jugada], ctx); return {};
    case 'eliminar': if (e.fase !== 'eliminar' || !zar) return fueraDeFase; return eliminar(e, a.jugada, ctx);
    case 'votar': {
      const x = e.jugadas.find((y) => y.id === a.jugada);
      if (e.fase !== 'votar' || !x) return fueraDeFase;
      if (j.rol !== 'jugador') return { error: 'Los espectadores no votan.' };
      if (x.jugadorId === quien) return { error: 'No vale votarse. Un poco de dignidad.' };
      for (const y of e.jugadas) y.votos = y.votos.filter((v) => v !== quien);
      x.votos.push(quien);
      comprobarVotos(e, ctx); return {};
    }
    case 'reaccionar': {
      const i = e.jugadas.findIndex((y) => y.id === a.jugada);
      if (i < 0 || i >= e.reveladas || !EMOJIS.includes(a.emoji) || j.rol === 'pantalla') return {};
      if (e.jugadas[i].jugadorId === quien) return {}; // reírse de lo propio no cuenta
      const l = (e.jugadas[i].reacciones[a.emoji] ||= []);
      if (!l.includes(quien)) l.push(quien);
      return {};
    }
    case 'vetar': {
      if (!Object.hasOwn(e.cartas, a.carta) || j.rol === 'pantalla') return {};
      if (!e.vetadas.includes(a.carta)) e.vetadas.push(a.carta);
      for (const m of ['mazoN', 'mazoB', 'descN', 'descB']) e[m] = e[m].filter((x) => x !== a.carta);
      const i = j.mano.findIndex((c) => c.id === a.carta);
      if (i >= 0) { j.mano.splice(i, 1); darCartas(e, j, 1, ctx); }
      return {};
    }
    default: return { error: 'Acción desconocida.' };
  }
}

function ponerNegra(e, o, ctx) {
  for (const x of e.opciones) if (x.id !== o.id && !e.vetadas.includes(x.id)) e.descN.push(x.id);
  Object.assign(e, { opciones: null, eligeNegra: null });
  empezarJugar(e, o, ctx);
}

// ---------- Reloj ----------
/** Avanza lo que toque por tiempo, bots y ausencias. Devuelve true si algo ha cambiado. */
export function tic(e, ctx) {
  const { ahora } = ctx;
  if (e.fase === 'sala') {
    const n = e.jugadores.length;
    e.jugadores = e.jugadores.filter((j) => !ausente(j, ahora) || j.id === e.hostId);
    return n !== e.jugadores.length;
  }
  if (e.fase === 'fin') return false;
  if (e.fase === 'espera') {
    if (activos(e).length < MIN_JUGADORES) return false;
    nuevaRonda(e, ctx); return true;
  }
  const z = jugador(e, e.zarId);
  if (z && ausente(z, ahora) && ['jugar', 'revelar', 'elegir', 'eliminar'].includes(e.fase)) { pasarZar(e, ctx); return true; }

  for (const [id, t] of Object.entries(e.botEn)) {
    if (ahora < t) continue;
    delete e.botEn[id];
    const b = jugador(e, id);
    if (!b) continue;
    if (e.fase === 'jugar' && !haJugado(e, id)) jugar(e, b, [elegirCartas(b.mano, e.negra, e.cartas, ctx.azar)], ctx);
    else if (e.fase === 'descarte') { if (!haDescartado(e, b)) decidirDescarte(e, b, barajar(b.mano, ctx.azar).slice(0, Math.floor(ctx.azar() * 4)).map((c) => c.id), ctx); }
    else if (e.fase === 'negra') ponerNegra(e, alguno(e.opciones, ctx.azar), ctx);
    else if (e.fase === 'revelar') revelar(e, ctx);
    else if (e.fase === 'elegir') resolver(e, [elegirJugada(e.jugadas, ctx.azar).id], ctx);
    else if (e.fase === 'eliminar') eliminar(e, alguno(vivas(e), ctx.azar).id, ctx);
    else if (e.fase === 'votar') {
      const op = e.jugadas.filter((x) => x.jugadorId !== id);
      if (op.length) elegirJugada(op, ctx.azar).votos.push(id);
      comprobarVotos(e, ctx);
    }
    return true;
  }

  if (e.limite && ahora >= e.limite) {
    switch (e.fase) {
      case 'descarte': abrirRonda(e, ctx); break;
      case 'negra': ponerNegra(e, alguno(e.opciones, ctx.azar), ctx); break;
      case 'jugar':
        if (e.config.alAgotar === 'azar') for (const j of activos(e)) if (j.id !== e.zarId && !haJugado(e, j.id)) jugarAlAzar(e, j, ctx);
        cerrarJugar(e, ctx); break;
      case 'revelar': revelar(e, ctx); break;
      case 'elegir': resolver(e, [alguno(e.jugadas, ctx.azar).id], ctx); e.aviso = 'El zar se ha dormido. Ha decidido el azar.'; break;
      case 'eliminar': eliminar(e, alguno(vivas(e), ctx.azar).id, ctx); break;
      case 'votar': contarVotos(e, ctx); break;
      case 'resultado': siguiente(e, ctx); break;
    }
    return true;
  }
  // Ausentes que dejan de bloquear la mesa
  const antes = e.fase;
  if (e.fase === 'descarte') comprobarDescartes(e, ctx);
  else if (e.fase === 'jugar') comprobarListos(e, ctx);
  else if (e.fase === 'votar') comprobarVotos(e, ctx);
  return e.fase !== antes;
}

// ---------- Vistas ----------
export function clasificacion(e) {
  return [...jugando(e)].sort((a, b) => b.puntos - a.puntos);
}

/** Humano conectado que guarda la copia por si se va el anfitrión. */
export const suplente = (e) => e.jugadores.find((j) => !j.bot && j.conectado && j.id !== e.hostId)?.id ?? null;

/** Lo que ve todo el mundo. Aquí no pueden salir manos, claves ni autores antes de tiempo. */
export function vistaPublica(e, ahora) {
  const abierto = e.fase === 'resultado' && !e.nula;
  return {
    v: e.v, codigo: e.codigo, epoca: e.epoca, fase: e.fase, config: e.config, hostId: e.hostId, suplente: suplente(e),
    ronda: e.ronda, zarId: e.zarId, negra: e.negra, eligeNegra: e.eligeNegra, opciones: e.opciones,
    restante: e.limite ? Math.max(0, e.limite - ahora) : null,
    traca: e.traca, nula: e.nula, aviso: e.aviso, burla: abierto ? e.burla : null, bote: e.bote, fantasma: e.fantasma,
    finTiempo: e.config.fin === 'tiempo' && enPartida(e) ? Math.max(0, e.inicio + e.config.minutos * 60_000 - ahora) : null,
    jugadores: e.jugadores.map((j) => ({
      id: j.id, nombre: j.nombre, color: j.color, avatar: j.avatar, rol: j.rol, bot: j.bot, puntos: j.puntos, conectado: j.conectado,
      listo: e.fase === 'descarte' ? haDescartado(e, j) : e.fase === 'jugar' ? haJugado(e, j.id) : e.fase === 'votar' ? haVotado(e, j.id) : false,
    })),
    // Mientras se juega no se dice cuántas hay: una apuesta se notaría.
    jugadas: e.fase === 'jugar' ? [] : e.jugadas.map((x, i) => ({
      id: x.id, cartas: i < e.reveladas ? x.cartas : null, eliminada: x.eliminada,
      reacciones: Object.fromEntries(Object.entries(x.reacciones).map(([k, l]) => [k, l.length])),
      autor: abierto ? autorDe(e, x.jugadorId) : null, votos: abierto ? x.votos.length : null, apuesta: abierto ? x.apuesta : null,
    })),
    ganadoras: abierto ? e.ganadoras : [],
    historial: e.fase === 'fin' ? e.historial : null, masReida: e.fase === 'fin' ? e.masReida : null,
  };
}

/** Lo que ve solo un jugador. */
export function vistaPrivada(e, id) {
  const j = jugador(e, id);
  if (!j) return null;
  return {
    yo: id, mano: j.mano, blancas: j.blancas, descarte: descarteDisponible(e, j),
    misJugadas: e.jugadas.filter((x) => x.jugadorId === id).map((x) => x.id),
    miVoto: e.jugadas.find((x) => x.votos.includes(id))?.id ?? null,
  };
}

/** Ajusta las marcas de tiempo al retomar un estado guardado o de otro ordenador. */
export function retomar(e, ahoraViejo, ahora) {
  const d = ahora - ahoraViejo;
  if (e.limite) e.limite = Math.max(e.limite + d, ahora + 20_000);
  e.inicio += d; e.desdeFase += d;
  for (const k of Object.keys(e.botEn)) e.botEn[k] += d;
  // Margen extra: reconectar por internet tarda unos segundos
  for (const j of e.jugadores) if (!j.bot) { j.conectado = false; j.desde = ahora + 15_000; }
}
