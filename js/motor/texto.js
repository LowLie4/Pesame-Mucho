// Utilidades de texto: huecos, contracciones y mayúsculas.

export const HUECO = '_';

/** Cuántas respuestas pide una carta negra. Varios guiones seguidos cuentan como un hueco. */
export function contarHuecos(texto) {
  return (texto.match(/_+/g) || []).length;
}

export function mayuscula(t) {
  // Salta signos de apertura: «hola» → «Hola»
  return t.replace(/^([«"'“¿¡(\s]*)(\p{L})/u, (_, a, b) => a + b.toLocaleUpperCase('es'));
}

const INICIOS = new Set(('un una unos unas el la los las lo mi mis tu tus su sus nuestro nuestra al del este esta ese esa ' +
  'media medio dos tres cuatro cinco seis siete ocho nueve diez otro otra ningún ninguna algo alguien que no ser estar').split(' '));

const NOMBRES = new Set('pilar omar óscar oscar mar ester esther javier oliver walter héctor víctor gibraltar qatar madagascar zanzíbar'.split(' '));

/** Pasa a minúscula la inicial solo si la primera palabra no parece un nombre propio. */
export function minuscula(t) {
  const m = t.match(/^\p{L}+/u);
  if (!m) return t;
  const p = m[0];
  if (p.length > 1 && p === p.toLocaleUpperCase('es')) return t; // siglas
  const b = p.toLocaleLowerCase('es');
  if (NOMBRES.has(b)) return t;
  if (INICIOS.has(b) || /(ar|er|ir|ír)(se|te|me|le|les|lo|la|los|las|nos)?$/.test(b)) {
    return b + t.slice(p.length);
  }
  return t;
}

/**
 * Divide una carta negra en trozos: {texto} o {hueco: índice, texto|null}.
 * Aplica «de el» → «del», «a el» → «al», mayúscula al empezar frase y evita puntos dobles.
 */
export function segmentos(negra, respuestas = []) {
  const partes = negra.split(/_+/);
  const salida = [];
  partes.forEach((parte, i) => {
    let texto = parte;
    if (i < partes.length - 1) {
      const r = respuestas[i];
      let relleno = null;
      if (r != null) {
        const antes = partes.slice(0, i + 1).join('x');
        const despues = partes[i + 1];
        relleno = r.trim();
        if (/^\s*[.,;:!?»]/.test(despues)) relleno = relleno.replace(/\.$/, '');
        const empiezaFrase = /^[\s«"“¿¡]*$/.test(antes) || /[.!?…]\s+[«"“¿¡]*$/.test(antes);
        relleno = empiezaFrase ? mayuscula(relleno) : minuscula(relleno);
        const c = texto.match(/(^|\s)(de|a)\s$/i);
        if (c && /^el\s/.test(relleno)) {
          texto = texto.slice(0, -1) + 'l ';
          relleno = relleno.slice(3);
        }
      }
      if (texto) salida.push({ texto });
      salida.push({ hueco: i, texto: relleno });
    } else if (texto) salida.push({ texto });
  });
  return salida;
}

/** Frase completa con los huecos rellenos (o con ____ los que falten). */
export function rellenar(negra, respuestas = []) {
  return segmentos(negra, respuestas).map((s) => s.texto ?? '____').join('');
}

export function ponerNombre(texto, nombre) {
  return texto.replaceAll('{jugador}', nombre);
}

/** Limpia texto escrito por personas: sin caracteres de control, espacios normales y con tope. */
export function limpiar(texto, max = 80) {
  return Array.from(String(texto ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('').trim();
}
