// Niveles, categorías, filtrado del mazo e importación de mazos propios.
import { contarHuecos, limpiar } from './texto.js';
import { filtrar, MAX_BLANCA, MAX_NEGRA } from './filtro.js';

// Claves estables: no renombrar (van en localStorage y en mazos exportados).
export const NIVELES = {
  suave: { nombre: 'Suave', desc: 'Absurdo, escatológico y situaciones incómodas.' },
  picante: { nombre: 'Picante', desc: 'Sexo implícito, drogas, muerte y sátira religiosa.' },
  sinpiedad: { nombre: 'Sin piedad', desc: 'Humor negro fuerte. Avisados estáis.' },
};
export const CATEGORIAS = {
  muerte: 'Muerte', sexo: 'Sexo', drogas: 'Drogas', religion: 'Religión', politica: 'Política', cuerpo: 'Cuerpo',
  familia: 'Familia', trabajo: 'Trabajo', tecnologia: 'Tecnología', animales: 'Animales', dinero: 'Dinero', absurdo: 'Absurdo',
};
export const MAZO_OFICIAL = 'oficial';

/** Cartas que entran en la partida según la configuración. */
export function filtrarCartas(mazos, config, vetadas = []) {
  const veto = new Set(vetadas);
  const fuera = new Set(config.sinCategorias);
  const vale = (c) => !veto.has(c.id) &&
    (!c.n || config.niveles.includes(c.n)) &&
    !(c.c || []).some((x) => fuera.has(x)) &&
    (config.nombres || !c.t.includes('{jugador}'));
  const activos = mazos.filter((m) => config.mazos.includes(m.id));
  return {
    negras: activos.flatMap((m) => m.negras).filter(vale),
    blancas: activos.flatMap((m) => m.blancas).filter(vale),
  };
}

// Hash corto y estable (FNV-1a) para dar id a las cartas propias según su texto.
function hash(t) {
  let h = 0x811c9dc5;
  for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return (h >>> 0).toString(36);
}

export function idMazo(nombre, azar = Math.random) {
  const base = limpiar(nombre, 40).toLocaleLowerCase('es').normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mazo';
  return `p-${base}-${Math.floor(azar() * 36 ** 5).toString(36).padStart(5, '0')}`;
}

/** Arma un mazo propio validando cada carta. Devuelve {mazo, errores}. */
function armar({ id, nombre, negras, blancas }) {
  const errores = [];
  const vistos = new Set();
  const pasar = (lista, negra) => lista.flatMap((c, i) => {
    const bruto = typeof c === 'string' ? c : c?.t;
    const r = filtrar(bruto, negra ? MAX_NEGRA : MAX_BLANCA);
    const donde = `${negra ? 'Negra' : 'Blanca'} ${i + 1}`;
    if (!r.ok) { errores.push(`${donde}: ${r.motivo}`); return []; }
    const texto = negra ? r.texto.replace(/_+/g, '_') : r.texto;
    if (negra && (contarHuecos(texto) < 1 || contarHuecos(texto) > 3)) {
      errores.push(`${donde}: debe tener de 1 a 3 huecos.`); return [];
    }
    const cid = typeof c?.id === 'string' && /^[\w-]{1,60}$/.test(c.id) && c.id.startsWith('p-') ? c.id : `${id}-${negra ? 'n' : 'b'}${hash(texto)}`;
    if (vistos.has(cid)) return [];
    vistos.add(cid);
    const carta = { id: cid, t: texto };
    if (Object.hasOwn(NIVELES, c?.n ?? '')) carta.n = c.n;
    if (Array.isArray(c?.c)) carta.c = c.c.filter((x) => typeof x === 'string' && Object.hasOwn(CATEGORIAS, x));
    return [carta];
  });
  const mazo = { id, nombre: limpiar(nombre, 40) || 'Mazo sin nombre', negras: pasar(negras, true), blancas: pasar(blancas, false) };
  return { mazo, errores };
}

/** Texto pegado: una carta por línea; con `_` es negra, sin él es blanca. `#` al empezar es un comentario. */
export function importarTexto(texto, nombre, id = idMazo(nombre)) {
  const lineas = String(texto).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).slice(0, 5000);
  return armar({ id, nombre, negras: lineas.filter((l) => l.includes('_')), blancas: lineas.filter((l) => !l.includes('_')) });
}

export function importarJSON(json) {
  let d;
  try { d = typeof json === 'string' ? JSON.parse(json) : json; } catch { return { mazo: null, errores: ['El archivo no es un JSON válido.'] }; }
  if (!d || typeof d !== 'object' || !Array.isArray(d.negras) || !Array.isArray(d.blancas)) {
    return { mazo: null, errores: ['Al JSON le faltan las listas «negras» y «blancas».'] };
  }
  const nombre = typeof d.nombre === 'string' ? d.nombre : 'Mazo importado';
  const id = typeof d.id === 'string' && /^p-[\w-]{1,60}$/.test(d.id) ? d.id : idMazo(nombre);
  return armar({ id, nombre, negras: d.negras.slice(0, 5000), blancas: d.blancas.slice(0, 5000) });
}

export function exportarJSON(mazo) {
  return JSON.stringify({ formato: 'pesame-mucho/mazo', version: 1, ...mazo }, null, 2);
}

export function mazoATexto(mazo) {
  return [...mazo.negras, ...mazo.blancas].map((c) => c.t).join('\n');
}
