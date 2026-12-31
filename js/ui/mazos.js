import { html, Modal, Interruptor, Seguro, useState } from './base.js';
import { MAZO_OFICIAL, importarTexto, importarJSON, exportarJSON, mazoATexto } from '../motor/mazos.js';
import { descargar } from '../descargar.js';

const cuenta = (m) => `${m.negras.length} negras y ${m.blancas.length} blancas`;

/** Mazos que entran en la partida. Los propios viven en el navegador del anfitrión. */
export function PanelMazos({ c, no, configurar, Numero, mazos, abrir }) {
  const alternar = (id) => configurar({ mazos: c.mazos.includes(id) ? c.mazos.filter((x) => x !== id) : [...c.mazos, id] });
  const ajenos = c.mazos.filter((x) => x !== MAZO_OFICIAL).length;
  return html`<fieldset id="mazos"><legend>Mazos</legend>
    <${Interruptor} nombre="Mazo de la casa" desc="El que trae el juego, según los niveles y temas activos." activo=${c.mazos.includes(MAZO_OFICIAL)} bloqueado=${no} cambiar=${() => alternar(MAZO_OFICIAL)} />
    ${no ? ajenos > 0 && html`<p class="nota">Y ${ajenos === 1 ? 'un mazo propio' : `${ajenos} mazos propios`} del anfitrión.</p>` : html`
      ${mazos.map((m) => html`<${Interruptor} key=${m.id} nombre=${m.nombre} desc=${cuenta(m)} activo=${c.mazos.includes(m.id)} cambiar=${() => alternar(m.id)} />`)}
      <button type="button" class="boton" onClick=${() => abrir('mazos')}>Crear o importar mazos</button>`}
    <${Numero} nombre="Cartas en blanco por persona" valor=${c.blancas} min=${0} max=${5} texto=${c.blancas || 'Ninguna'} bloqueado=${no} cambiar=${(x) => configurar({ blancas: x })} />
  </fieldset>`;
}

export function VentanaMazos({ cerrar, mazos, guardar, avisar }) {
  const [ed, poner] = useState(null); const [errores, ponerErrores] = useState([]);
  const meter = ({ mazo, errores: e }) => {
    ponerErrores(e); if (!mazo) return false;
    if (!mazo.negras.length && !mazo.blancas.length) { ponerErrores([...e, 'No ha quedado ninguna carta válida.']); return false; }
    if (!guardar([...mazos.filter((m) => m.id !== mazo.id), mazo], mazo.id)) { ponerErrores(['El navegador no tiene sitio para guardar el mazo.']); return false; }
    avisar(`Guardado «${mazo.nombre}»: ${cuenta(mazo)}.`); return true;
  };
  const enviar = (e) => {
    e.preventDefault(); const r = importarTexto(ed.texto, ed.nombre || 'Mi mazo', ed.id);
    const viejo = mazos.find((m) => m.id === ed.id);
    if (viejo) for (const k of ['negras', 'blancas']) r.mazo[k] = r.mazo[k].map((c) => viejo[k].find((x) => x.t === c.t) || c); // conserva id, nivel y temas
    if (meter(r)) poner(null);
  };
  const archivo = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 2e6) return ponerErrores(['El archivo pasa de 2 MB.']); meter(importarJSON(await f.text())); };
  return html`<${Modal} titulo="Mazos propios" cerrar=${cerrar} ancho=${true}>
    ${ed ? html`<form class="editor-mazo" onSubmit=${enviar}><label class="campo">Nombre del mazo<input id="mazo-nombre" maxlength="40" value=${ed.nombre} onInput=${(e) => poner({ ...ed, nombre: e.target.value })} placeholder="Los del pueblo" /></label>
      <label class="campo">Una carta por línea. Con <code>_</code> es negra, sin él es blanca.<textarea id="mazo-texto" rows="10" value=${ed.texto} onInput=${(e) => poner({ ...ed, texto: e.target.value })} placeholder=${'Nadie le perdona a {jugador} lo de _.\nCambié _ por _ en Tenerife.\nun kebab a las siete de la mañana'}></textarea></label>
      <p class="nota">Con {jugador} sale el nombre de alguien de la sala. Las blancas funcionan mejor si empiezan por «un», «una» o un verbo como «llorar».</p>
      <div class="fila"><button class="boton principal">Guardar mazo</button><button type="button" class="boton" onClick=${() => { poner(null); ponerErrores([]); }}>Cancelar</button></div></form>`
    : html`${mazos.length ? html`<ul class="lista-mazos">${mazos.map((m) => html`<li key=${m.id}><span><b>${m.nombre}</b><small>${cuenta(m)}</small></span><span class="fila">
        <button class="boton chico" onClick=${() => { ponerErrores([]); poner({ id: m.id, nombre: m.nombre, texto: mazoATexto(m) }); }}>Editar</button><button class="boton chico" onClick=${() => descargar(exportarJSON(m), `${m.id}.json`)}>Exportar</button>
        <${Seguro} class="boton chico" seguro="¿Borrar?" hacer=${() => guardar(mazos.filter((x) => x.id !== m.id))}>Borrar<//></span></li>`)}</ul>` : html`<p>Aún no tienes ninguno. Escribe las bromas internas del grupo y juégalas junto al mazo de la casa.</p>`}
      <div class="fila"><button class="boton principal" onClick=${() => { ponerErrores([]); poner({ nombre: '', texto: '' }); }}>Escribir un mazo</button><label class="boton archivo">Importar archivo JSON<input type="file" accept=".json,application/json" onChange=${archivo} /></label></div>
      <p class="nota">Se guardan en este navegador. Exporta el archivo para pasarlo a tus amigos.</p>`}
    ${errores.length > 0 && html`<div class="errores" role="alert"><b>${errores.length === 1 ? 'Una línea no ha entrado' : `${errores.length} líneas no han entrado`}</b><ul>${errores.slice(0, 12).map((x) => html`<li key=${x}>${x}</li>`)}</ul></div>`}<//>`;
}
