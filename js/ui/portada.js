import { html, useState, clases, Flor } from './base.js';
import { COLORES, AVATARES } from '../motor/partida.js';
import { limpiarCodigo } from '../red/sesion.js';
import { VERSION } from '../version.js';

export const Rotulo = () => html`<div class="rotulo"><h1>Pésame<br />Mucho</h1><p class="neon-verde">abierto 24 h</p></div>`;

export function Mayores({ entrar }) {
  return html`<main class="portada"><${Rotulo} /><section class="esquela aviso18">
    <h2>Solo mayores de 18</h2>
    <p>Aquí hay humor negro, sexo, drogas y muertos. Las cartas son ficción y nadie las dice en serio.</p>
    <p>Si algo te sienta mal, cada carta se puede vetar y cada tema se puede apagar en la sala.</p>
    <button class="boton principal" onClick=${entrar}>Tengo 18 o más. Adelante</button>
    <a class="enlace" href="https://es.wikipedia.org/wiki/Mus" rel="noreferrer">Soy menor, me voy a jugar al mus</a>
  </section></main>`;
}

export function Portada({ perfil, cambiarPerfil, codigo, crear, unir, abrir, reanudable, reanudar, modo }) {
  const [cod, ponerCod] = useState(codigo || '');
  const [rol, ponerRol] = useState(modo === 'tele' ? 'pantalla' : 'jugador');
  const listo = rol === 'pantalla' || perfil.nombre?.trim();
  return html`<main class="portada"><${Rotulo} />
    <section class="esquela">
      <h2>${codigo ? `Te esperan en la sala ${codigo}` : 'Libro de firmas'}</h2>
      <label class="campo">Tu apodo<input id="apodo" maxlength="16" autocomplete="nickname" value=${perfil.nombre || ''} placeholder="Como te recordaremos" onInput=${(e) => cambiarPerfil({ nombre: e.target.value })} /></label>
      <div class="avatares" role="radiogroup" aria-label="Avatar">${AVATARES.map((a) => html`<button key=${a} role="radio" aria-checked=${perfil.avatar === a ? 'true' : 'false'} onClick=${() => cambiarPerfil({ avatar: a })}>${a}</button>`)}</div>
      <div class="colores" role="radiogroup" aria-label="Color">${COLORES.map((c, i) => html`<button key=${c} role="radio" aria-label=${`Color ${i + 1}`} aria-checked=${perfil.color === c ? 'true' : 'false'} style=${`--c:${c}`} onClick=${() => cambiarPerfil({ color: c })}></button>`)}</div>
      <form class="entrar" onSubmit=${(e) => { e.preventDefault(); if (listo && cod.length === 5) unir(cod, rol); }}>
        <label class="campo">Código de sala<input id="codigo" class="codigo" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCDE" value=${cod} onInput=${(e) => { const c = limpiarCodigo(e.target.value); e.target.value = c; ponerCod(c); }} /></label>
        <button class=${clases('boton', codigo && 'principal')} disabled=${!listo || cod.length !== 5}>Entrar</button>
      </form>
      <div class="opciones papel" role="radiogroup" aria-label="Cómo entras">${[['jugador', 'Jugar'], ['espectador', 'Mirar'], ['pantalla', 'Pantalla grande']].map(([k, t]) => html`<button key=${k} type="button" role="radio" aria-checked=${rol === k ? 'true' : 'false'} onClick=${() => ponerRol(k)}>${t}</button>`)}</div>
      ${rol === 'pantalla' && html`<p class="nota">Para la tele o un ordenador: enseña la mesa y cada uno juega desde su móvil.</p>`}
      <button id="crear" class=${clases('boton', !codigo && 'principal')} disabled=${!listo} onClick=${() => crear(rol)}>${rol === 'pantalla' ? 'Abrir la mesa en esta pantalla' : 'Abrir una sala nueva'}</button>
      ${!listo && html`<p class="nota">Pon un apodo para empezar.</p>`}
      ${reanudable && html`<button class="boton" onClick=${reanudar}>Recuperar la sala ${reanudable}</button>`}
    </section>
    <nav class="pie"><button class="enlace" onClick=${() => abrir('reglas')}>Cómo se juega</button><button class="enlace" onClick=${() => abrir('ajustes')}>Ajustes</button><button class="enlace" onClick=${() => abrir('novedades')}>Versión ${VERSION}</button></nav>
    <div class="ramo" aria-hidden="true">${['a', 'fg', 'c3', 'q', 'zz', 'm2'].map((x) => html`<${Flor} de=${x} key=${x} />`)}</div>
  </main>`;
}
