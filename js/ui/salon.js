import { html, Negra } from './base.js';
import { dibujar } from '../imagen.js';
import { descargar } from '../descargar.js';

export function Salon({ v, avisar }) {
  const l = [...(v.historial || [])].sort((a, b) => b.total - a.total || a.ronda - b.ronda);
  if (!l.length) return null;
  const tactil = matchMedia('(pointer: coarse)').matches;
  const imagen = async (x) => {
    try {
      const b = await dibujar(x); const nombre = `pesame-mucho-ronda-${x.ronda}.png`; const f = new File([b], nombre, { type: 'image/png' });
      if (tactil && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }); else descargar(b, nombre);
    } catch (e) { if (e.name !== 'AbortError') avisar('No se ha podido crear la imagen.'); }
  };
  return html`<section class="salon"><h2>Salón de la vergüenza</h2><ul>${l.map((x, i) => html`<li key=${i}><${Negra} carta=${{ t: x.negra }} respuestas=${x.respuestas} />
    <div class="fila"><span class="autor" style=${`--c:${x.autor.color}`}>${x.autor.avatar} ${x.autor.nombre}${x.total ? ` · ${x.total} ${x.total === 1 ? 'reacción' : 'reacciones'}` : ''}</span><button class="boton chico" onClick=${() => imagen(x)}>${tactil ? 'Compartir imagen' : 'Descargar imagen'}</button></div></li>`)}</ul></section>`;
}
