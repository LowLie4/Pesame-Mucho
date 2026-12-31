import { html, clases, Ficha, Interruptor, Seguro, useMemo, useState } from './base.js';
import qrcode from '../../vendor/qrcode.js';
import { NIVELES, CATEGORIAS } from '../motor/mazos.js';
import { RITMOS, MIN_JUGADORES } from '../motor/config.js';

export const enlaceSala = (codigo) => { const u = new URL(location.href); u.hash = ''; u.searchParams.set('sala', codigo); u.searchParams.delete('modo'); return u.href; };

export function QR({ texto }) {
  const d = useMemo(() => { const q = qrcode(0, 'M'); q.addData(texto); q.make(); const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`; return { p, n }; }, [texto]);
  return html`<svg class="qr" viewBox=${`-2 -2 ${d.n + 4} ${d.n + 4}`} role="img" aria-label="Código QR para entrar"><rect x="-2" y="-2" width=${d.n + 4} height=${d.n + 4} fill="#f3ead6" /><path d=${d.p} fill="#15120f" shape-rendering="crispEdges" /></svg>`;
}

const Opciones = ({ valor, lista, cambiar, bloqueado, nombre }) => html`<div class="opciones" role="radiogroup" aria-label=${nombre}>${lista.map(([v, t]) => html`<button key=${v} type="button" role="radio" aria-checked=${v === valor ? 'true' : 'false'} disabled=${bloqueado} onClick=${() => cambiar(v)}>${t}</button>`)}</div>`;

const Numero = ({ nombre, valor, min, max, paso = 1, cambiar, bloqueado, texto }) => html`<div class="numero"><span>${nombre}</span><span class="pasos">
  <button type="button" disabled=${bloqueado || valor <= min} aria-label=${`Menos: ${nombre}`} onClick=${() => cambiar(Math.max(min, valor - paso))}>−</button><output>${texto || valor}</output>
  <button type="button" disabled=${bloqueado || valor >= max} aria-label=${`Más: ${nombre}`} onClick=${() => cambiar(Math.min(max, valor + paso))}>+</button></span></div>`;

export function Sala({ s, enviar, configurar, avisar, extras }) {
  const { vista: v, privada: p, esHost } = s; const c = v.config; const no = !esHost;
  const yo = v.jugadores.find((j) => j.id === p?.yo);
  const mesa = v.jugadores.filter((j) => j.rol === 'jugador'); const resto = v.jugadores.filter((j) => j.rol !== 'jugador');
  const enlace = enlaceSala(v.codigo); const [qr, ponerQr] = useState(false);
  const compartir = async () => {
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: 'Pésame Mucho', text: `Te esperamos en el velatorio. Sala ${v.codigo}`, url: enlace }); await navigator.clipboard.writeText(enlace); avisar('Enlace copiado.'); } catch (e) { if (e.name !== 'AbortError') avisar(`Copia el enlace a mano: ${enlace}`); }
  };
  const alternar = (k, x) => configurar({ [k]: c[k].includes(x) ? c[k].filter((y) => y !== x) : [...c[k], x] });
  const ritmo = Object.keys(RITMOS).find((k) => ['puntos', 'tJugar', 'tElegir'].every((x) => RITMOS[k][x] === c[x]));
  return html`<main class="sala">
    <section class="esquela invitar"><h2>Sala</h2><p class="codigo-grande">${v.codigo}</p>
      ${yo?.rol === 'pantalla' && html`<p class="nota">Esta pantalla es la mesa. Entrad con el móvil para jugar.</p>`}
      <div class="fila"><button class="boton" onClick=${compartir}>Compartir enlace</button><button class="boton" aria-expanded=${qr ? 'true' : 'false'} onClick=${() => ponerQr(!qr)}>QR</button></div>
      ${(qr || yo?.rol === 'pantalla') && html`<${QR} texto=${enlace} />`}
      <h3>En la mesa <small>${mesa.length} de 12</small></h3>
      <ul class="asistentes">${mesa.map((j) => html`<li key=${j.id}><${Ficha} j=${j} yo=${j.id === p?.yo}>${j.id === v.hostId && html`<small class="etq">anfitrión</small>`}${j.bot && html`<small class="etq">bot</small>`}<//>
        ${esHost && j.id !== p.yo && html`<${Seguro} class="icono" aria-label=${`Echar a ${j.nombre}`} seguro="¿Echar?" hacer=${() => enviar('expulsar', { id: j.id })}>✕<//>`}</li>`)}</ul>
      ${resto.length > 0 && html`<p class="nota">Mirando: ${resto.map((j) => j.nombre).join(', ')}</p>`}
      <div class="fila">${esHost && html`<button class="boton" disabled=${mesa.length >= 12} onClick=${() => enviar('ponerBot')}>Añadir bot</button>`}
      ${yo && yo.rol !== 'pantalla' && html`<button class="boton" onClick=${() => enviar('rol', { rol: yo.rol === 'jugador' ? 'espectador' : 'jugador' })}>${yo.rol === 'jugador' ? 'Solo mirar' : 'Quiero jugar'}</button>`}</div>
      ${esHost ? html`<button id="empezar" class="boton principal" disabled=${mesa.length < MIN_JUGADORES} onClick=${() => enviar('iniciar')}>${mesa.length < MIN_JUGADORES ? `Faltan ${MIN_JUGADORES - mesa.length} para empezar` : 'Empezar el velatorio'}</button>` : html`<p class="esperando">Empieza quien abrió la sala: ${v.jugadores.find((j) => j.id === v.hostId)?.nombre}.</p>`}
    </section>
    <section class=${clases('ajustes-sala', no && 'solo-ver')}>
      ${no && html`<p class="nota">Solo el anfitrión puede cambiar esto.</p>`}
      <fieldset><legend>Nivel de humor</legend>${Object.entries(NIVELES).map(([k, n]) => html`<${Interruptor} key=${k} nombre=${n.nombre} desc=${n.desc} activo=${c.niveles.includes(k)} bloqueado=${no} cambiar=${() => alternar('niveles', k)} />`)}</fieldset>
      <fieldset><legend>Temas permitidos</legend><div class="chips">${Object.entries(CATEGORIAS).map(([k, n]) => html`<button key=${k} type="button" class="chip" aria-pressed=${c.sinCategorias.includes(k) ? 'false' : 'true'} disabled=${no} onClick=${() => alternar('sinCategorias', k)}>${n}</button>`)}</div>
        <${Interruptor} nombre="Cartas con vuestros nombres" desc="Algunas cartas mencionan a alguien de la sala al azar." activo=${c.nombres} bloqueado=${no} cambiar=${(x) => configurar({ nombres: x })} /></fieldset>
      <fieldset><legend>Ritmo</legend>
        <${Opciones} nombre="Ritmo" valor=${ritmo} bloqueado=${no} lista=${Object.entries(RITMOS).map(([k, r]) => [k, r.nombre])} cambiar=${(k) => { const { nombre, ...r } = RITMOS[k]; configurar(r); }} />
        <${Opciones} nombre="Final" valor=${c.fin} bloqueado=${no} lista=${[['puntos', 'A puntos'], ['rondas', 'Por rondas'], ['tiempo', 'Por tiempo']]} cambiar=${(x) => configurar({ fin: x })} />
        ${c.fin === 'puntos' && html`<${Numero} nombre="Puntos para ganar" valor=${c.puntos} min=${1} max=${30} bloqueado=${no} cambiar=${(x) => configurar({ puntos: x })} />`}
        ${c.fin === 'rondas' && html`<${Numero} nombre="Rondas" valor=${c.rondas} min=${2} max=${60} bloqueado=${no} cambiar=${(x) => configurar({ rondas: x })} />`}
        ${c.fin === 'tiempo' && html`<${Numero} nombre="Minutos" valor=${c.minutos} min=${5} max=${180} paso=${5} bloqueado=${no} cambiar=${(x) => configurar({ minutos: x })} />`}
        <${Numero} nombre="Para elegir cartas" valor=${c.tJugar} min=${0} max=${300} paso=${15} texto=${c.tJugar ? `${c.tJugar} s` : 'Sin límite'} bloqueado=${no} cambiar=${(x) => configurar({ tJugar: x })} />
        <${Numero} nombre="Para decidir ganadora" valor=${c.tElegir} min=${0} max=${300} paso=${15} texto=${c.tElegir ? `${c.tElegir} s` : 'Sin límite'} bloqueado=${no} cambiar=${(x) => configurar({ tElegir: x })} />
        <${Interruptor} nombre="Jugar al azar por los lentos" desc="Si se apaga, quien no llegue a tiempo se queda fuera de la ronda." activo=${c.alAgotar === 'azar'} bloqueado=${no} cambiar=${(x) => configurar({ alAgotar: x ? 'azar' : 'fuera' })} />
      </fieldset>
      ${extras?.({ v, c, no, configurar, Numero })}
    </section></main>`;
}
