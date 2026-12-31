// Piezas comunes de la interfaz.
import { html, render, useState, useEffect, useLayoutEffect, useRef, useMemo } from '../../vendor/preact-htm.js';
import { segmentos, mayuscula, contarHuecos } from '../motor/texto.js';
export { html, render, useState, useEffect, useLayoutEffect, useRef, useMemo };

export const clases = (...c) => c.filter(Boolean).join(' ');
export const movimientoReducido = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const PETALOS = ['#ff5fa2', '#ffb23e', '#c48bff', '#ff7a5c', '#4fbfd0', '#e9cf3a'];
const semilla = (t) => [...String(t)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Flor de plástico: la forma y el color dependen de la carta. */
export function Flor({ de = '', n }) {
  const s = semilla(de); const p = n || 5 + (s % 3); const color = PETALOS[(s >>> 3) % PETALOS.length];
  return html`<svg class="flor" viewBox="-12 -12 24 24" aria-hidden="true">
    ${Array.from({ length: p }, (_, i) => html`<ellipse key=${i} cx="0" cy="-6" rx="3.6" ry="5" fill=${color} transform=${`rotate(${(360 / p) * i})`} />`)}
    <circle r="3" fill="#f7e9b0" /></svg>`;
}

export const Lazo = () => html`<svg class="lazo" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 2c-5 0-7 4-4.5 8L19 28h-4.5L5 13C0 6 5-1 12-1s12 7 7 14L9.5 28H5L16.5 10C19 6 17 2 12 2z" /></svg>`;

const talla = (t) => (t.length > 120 ? 'xl' : t.length > 80 ? 'l' : t.length > 45 ? 'm' : 's');

export function Negra({ carta, respuestas = [], children, clase, traca }) {
  const segs = segmentos(carta.t, respuestas);
  return html`<article class=${clases('carta negra', clase, `t-${talla(carta.t)}`)}>
    <${Lazo} />
    <p class="texto">${segs.map((s, i) => ('hueco' in s
      ? (s.texto ? html`<mark key=${i} class="relleno">${s.texto}</mark>` : html`<span key=${i} class="hueco" role="img" aria-label="hueco"></span>`)
      : s.texto))}</p>
    <footer>${traca && html`<span class="pide traca">Vale doble</span>`}<span class="pide">Pide ${contarHuecos(carta.t)}</span>${children}</footer>
  </article>`;
}

export const TextoBlanca = ({ t }) => html`<p class="texto">${mayuscula(t)}</p>`;

export function Modal({ titulo, cerrar, children, ancho }) {
  const ref = useRef();
  useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return html`<dialog ref=${ref} class=${clases('modal', ancho && 'ancho')} onCancel=${(e) => { e.preventDefault(); cerrar(); }} onClick=${(e) => e.target === ref.current && cerrar()}>
    <div class="modal-caja"><header><h2>${titulo}</h2><button class="icono" onClick=${cerrar} aria-label="Cerrar">✕</button></header>
    <div class="modal-cuerpo">${children}</div></div></dialog>`;
}

export function Interruptor({ activo, cambiar, nombre, desc, bloqueado }) {
  return html`<button type="button" role="switch" aria-checked=${activo ? 'true' : 'false'} class="interruptor" disabled=${bloqueado} onClick=${() => cambiar(!activo)}>
    <span class="palanca"></span><span><b>${nombre}</b>${desc && html`<small>${desc}</small>`}</span></button>`;
}

/** Botón que pide un segundo toque antes de actuar. */
export function Seguro({ hacer, children, seguro = '¿Seguro?', ...r }) {
  const [a, poner] = useState(false);
  useEffect(() => { if (!a) return; const t = setTimeout(() => poner(false), 2500); return () => clearTimeout(t); }, [a]);
  return html`<button type="button" ...${r} data-armado=${a ? '' : null} onClick=${(e) => { e.stopPropagation(); if (a) { poner(false); hacer(); } else poner(true); }}>${a ? seguro : children}</button>`;
}

export function Ficha({ j, zar, yo, children }) {
  return html`<span class=${clases('ficha', !j.conectado && 'ausente', zar && 'es-zar')} style=${`--c:${j.color}`}>
    <span class="cara">${j.avatar}${zar && html`<span class="chistera" title="Zar" aria-label="Zar">🎩</span>`}</span>
    <span class="nombre">${j.nombre}${yo ? ' (tú)' : ''}</span>${children}</span>`;
}

/** Cuenta atrás a partir de un instante de performance.now(). */
export function useCuenta(plazo) {
  const [, t] = useState(0);
  useEffect(() => { if (plazo == null) return; const i = setInterval(() => t((x) => x + 1), 250); return () => clearInterval(i); }, [plazo]);
  return plazo == null ? null : Math.max(0, (plazo - performance.now()) / 1000);
}
