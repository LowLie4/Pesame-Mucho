import { html, useEffect, Ficha } from './base.js';
import { rellenar } from '../motor/texto.js';
import { confeti } from './efectos.js';
import { sonar } from '../sonido.js';

export function Fin({ s, enviar, extras }) {
  const v = s.vista; const l = v.jugadores.filter((j) => j.rol === 'jugador').sort((a, b) => b.puntos - a.puntos);
  const max = Math.max(v.fantasma, l[0]?.puntos ?? 0); const g = l.filter((j) => j.puntos === max);
  useEffect(() => { sonar('ganar'); confeti(150); }, []);
  const m = v.masReida;
  return html`<main class="fin"><section class="esquela"><h2>${g.length ? `${g.map((j) => j.nombre).join(' y ')} ${g.length > 1 ? 'ganan' : 'gana'} el velatorio` : 'Ha ganado Don Nadie'}</h2>
    ${!g.length && html`<p>Un muerto os ha humillado jugando al azar. Descansad en paz.</p>`}
    <ol class="podio">${l.map((j) => html`<li key=${j.id}><${Ficha} j=${j} yo=${j.id === s.privada?.yo}><b class="puntos">${j.puntos}</b><//></li>`)}${v.config.fantasma && html`<li><span class="ficha" style="--c:#cfd8d3"><span class="cara">⚱️</span><span class="nombre">Don Nadie</span><b class="puntos">${v.fantasma}</b></span></li>`}</ol>
    ${m && html`<div class="premio"><h3>La más reída de la noche</h3><p>${rellenar(m.negra, m.respuestas)}</p><small>${m.autor.avatar} ${m.autor.nombre}, ${m.risas} 😂</small></div>`}
    ${s.esHost ? html`<button id="otra" class="boton principal" onClick=${() => enviar('volverSala')}>Volver a la sala</button>` : html`<p class="esperando">El anfitrión puede abrir otra partida.</p>`}</section>
    ${extras?.(v)}</main>`;
}
