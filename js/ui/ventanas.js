// Ventanas: reglas, ajustes y novedades.
import { html, Modal, Interruptor } from './base.js';
import { CHANGELOG } from '../version.js';
import { hayVoz } from '../voz.js';

export const Reglas = ({ cerrar }) => html`<${Modal} titulo="Cómo se juega" cerrar=${cerrar}>
  <ol class="pasos-reglas"><li><b>Una carta negra, un hueco.</b> Cada ronda sale una frase con uno, dos o tres huecos.</li>
  <li><b>Rellénala con tus cartas.</b> Tienes diez. En Pide 2 y Pide 3 el orden importa.</li>
  <li><b>El zar destapa y elige.</b> Nadie sabe de quién es cada respuesta hasta que hay ganadora.</li>
  <li><b>Quien gana se lleva el punto.</b> El papel de zar pasa a la siguiente persona.</li>
  <li><b>Cada tres rondas, descarte.</b> Antes de ver la carta negra, todo el mundo puede cambiar gratis hasta cinco cartas, zar incluido. Se ajusta en la sala.</li></ol>
  <h3>En el salón de casa</h3><p>Abre la sala como «Pantalla grande» en la tele o en un ordenador. Enseña la carta, las respuestas y el marcador; cada móvil hace de mano.</p>
  <h3>Con teclado</h3><p><kbd>1</kbd> a <kbd>0</kbd> eligen carta, <kbd>Intro</kbd> confirma o destapa. En las respuestas elegidas, las flechas cambian el orden.</p>
  <h3>Si una carta no te gusta</h3><p>Toca ⊘ dos veces: no vuelve a salir en la sala y se guarda en tus vetadas.</p><//>`;

export const Ajustes = ({ cerrar, ajustes, cambiar, vetadas, desvetar }) => html`<${Modal} titulo="Ajustes" cerrar=${cerrar}>
  <${Interruptor} nombre="Sonido" activo=${!ajustes.silencio} cambiar=${(x) => cambiar({ silencio: !x })} />
  ${hayVoz() && html`<${Interruptor} nombre="Leer las cartas en voz alta" desc="Con la voz del navegador, al salir la negra y al ganar una respuesta." activo=${ajustes.voz} cambiar=${(x) => cambiar({ voz: x })} />`}
  <h3>Cartas vetadas</h3>${vetadas.length ? html`<p class="nota">No salen en las salas que abras tú.</p><ul class="lista-vetadas">${vetadas.map((c) => html`<li key=${c.id}><span>${c.t}</span><button class="boton chico" onClick=${() => desvetar(c.id)}>Perdonar</button></li>`)}</ul>` : html`<p class="nota">Ninguna. Toca ⊘ en una carta durante la partida para vetarla.</p>`}<//>`;

export const Novedades = ({ cerrar }) => html`<${Modal} titulo="Novedades" cerrar=${cerrar}>${CHANGELOG.map((v) => html`<section key=${v.version}><h3>${v.version} <small>${v.fecha}</small></h3><ul>${v.cambios.map((c) => html`<li key=${c}>${c}</li>`)}</ul></section>`)}<//>`;
