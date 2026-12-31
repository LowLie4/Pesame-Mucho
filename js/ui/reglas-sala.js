import { html, Interruptor } from './base.js';
import { REGLAS } from '../motor/config.js';

/** Reglas de la casa que el anfitrión activa en la sala. */
export const PanelReglas = ({ c, no, configurar, Numero }) => html`<fieldset id="reglas-casa"><legend>Reglas de la casa</legend>
  ${Object.entries(REGLAS).map(([k, r]) => html`<${Interruptor} key=${k} nombre=${r.nombre} desc=${r.desc} activo=${c[k]} bloqueado=${no} cambiar=${(x) => configurar({ [k]: x })} />`)}
  <${Numero} nombre="Cartas de refuerzo en Pide 2 y Pide 3" valor=${c.refuerzos} min=${0} max=${2} texto=${c.refuerzos || 'Ninguna'} bloqueado=${no} cambiar=${(x) => configurar({ refuerzos: x })} />
  <${Numero} nombre="Ronda de descarte, hasta 5 cartas" valor=${c.descarte} min=${0} max=${10} texto=${['Nunca', 'Cada ronda'][c.descarte] || `Cada ${c.descarte} rondas`} bloqueado=${no} cambiar=${(x) => configurar({ descarte: x })} /></fieldset>`;
