import { html, render, useState, useEffect, useRef, Modal } from './ui/base.js';
import { Mayores, Portada, Rotulo } from './ui/portada.js';
import { Sala } from './ui/sala.js';
import { PanelReglas } from './ui/reglas-sala.js';
import { PanelMazos, VentanaMazos } from './ui/mazos.js';
import { Salon } from './ui/salon.js';
import { Mesa } from './ui/mesa.js';
import { Fin } from './ui/fin.js';
import { Reglas, Ajustes, Novedades } from './ui/ventanas.js';
import { flotar } from './ui/efectos.js';
import { Sesion, nuevoCodigo, limpiarCodigo } from './red/sesion.js';
import { almacen, claveSecreta } from './almacen.js';
import { silenciar, despertar } from './sonido.js';
import { MAZO_OFICIAL } from './motor/mazos.js';
import { AVATARES, COLORES } from './motor/partida.js';
import { NEGRAS, BLANCAS } from './mazos/oficial.js';

const alguno = (l) => l[Math.floor(Math.random() * l.length)];
const OFICIAL = { id: MAZO_OFICIAL, nombre: 'Mazo de la casa', negras: NEGRAS, blancas: BLANCAS };

function App() {
  const [, repintar] = useState(0); const tic = () => repintar((x) => x + 1);
  const [mayor, ponerMayor] = useState(almacen.mayor());
  const [perfil, ponerPerfil] = useState(() => ({ nombre: '', avatar: alguno(AVATARES), color: alguno(COLORES), ...almacen.perfil() }));
  const [ajustes, ponerAjustes] = useState(almacen.ajustes); const [vetadas, ponerVetadas] = useState(almacen.vetadas);
  const [mazos, ponerMazos] = useState(almacen.mazos);
  const [ventana, abrir] = useState(null); const [avisos, ponerAvisos] = useState([]);
  const [s, ponerSesion] = useState(null); const ref = useRef(null);
  const url = new URLSearchParams(location.search); const codigo = limpiarCodigo(url.get('sala')); const [listo, ponerListo] = useState(false);

  const avisar = (t) => { const id = Math.random(); ponerAvisos((l) => [...l.slice(-2), { id, t }]); setTimeout(() => ponerAvisos((l) => l.filter((x) => x.id !== id)), 4500); };
  const cambiarPerfil = (c) => ponerPerfil((p) => { const n = { ...p, ...c }; almacen.ponerPerfil(n); return n; });
  const cambiarAjustes = (c) => { const n = { ...ajustes, ...c }; almacen.ponerAjustes(n); ponerAjustes(n); };
  useEffect(() => silenciar(ajustes.silencio), [ajustes.silencio]);

  const sesion = async (cod, rol) => {
    ref.current?.cerrar();
    const x = new Sesion({
      codigo: cod, rol, perfil: { nombre: perfil.nombre || 'Anónimo', avatar: perfil.avatar, color: perfil.color }, clave: await claveSecreta(),
      vetadas: vetadas.map((c) => c.id), mazos: () => [OFICIAL, ...almacen.mazos()],
      guardar: (d) => almacen.ponerPartida(d && { codigo: cod, ...d }),
      alCambiar: () => { if (ref.current === x) { almacen.ponerSesion({ codigo: cod, rol, host: x.esHost }); tic(); } },
      alEmote: (m) => flotar(m.emoji, document.querySelector(`[data-jugada="${CSS.escape(m.jugada)}"]`)),
      alAviso: avisar,
    });
    ref.current = x; ponerSesion(x);
    const u = new URL(location.href); u.searchParams.set('sala', cod); history.replaceState(null, '', u);
    globalThis.pesame = x; // para depurar desde la consola
    return x;
  };
  const fallo = (e) => { console.error(e); avisar('No se ha podido abrir la conexión. Recarga la página.'); };
  const crear = (rol) => sesion(nuevoCodigo(), rol).then((x) => x.crear(almacen.config())).catch(fallo);
  const unir = (cod, rol) => sesion(cod, rol).then((x) => x.unirse()).catch(fallo);
  const guardada = almacen.partida();
  const reanudar = (rol) => sesion(guardada.codigo, rol).then((x) => x.reanudar(guardada)).catch(fallo);
  const salir = () => {
    ref.current?.cerrar(); ref.current = null; ponerSesion(null); almacen.ponerSesion(null);
    const u = new URL(location.href); u.searchParams.delete('sala'); history.replaceState(null, '', u);
  };

  useEffect(() => { // al recargar se vuelve solo a la sala
    const a = almacen.sesion();
    if (a && mayor && (!codigo || codigo === a.codigo)) { if (a.host && guardada?.codigo === a.codigo) reanudar(a.rol); else unir(a.codigo, a.rol); }
    ponerListo(true);
    const d = () => despertar(); addEventListener('pointerdown', d); addEventListener('keydown', d);
    return () => { removeEventListener('pointerdown', d); removeEventListener('keydown', d); };
  }, []);

  const enviar = (tipo, datos) => ref.current?.enviar(tipo, datos);
  const configurar = (config) => { enviar('configurar', { config }); almacen.ponerConfig(ref.current.vista.config); setTimeout(() => ref.current?.estado && almacen.ponerConfig(ref.current.estado.config), 60); };
  /** Guarda los mazos propios; `activar` es el id recién añadido. */
  const guardarMazos = (l, activar) => {
    if (!almacen.ponerMazos(l)) return false;
    ponerMazos(l); const c = ref.current?.vista?.config;
    if (c && ref.current.esHost) configurar({ mazos: [...new Set([...c.mazos.filter((x) => x === MAZO_OFICIAL || l.some((m) => m.id === x)), ...(activar ? [activar] : [])])] });
    return true;
  };
  const vetar = (c) => { enviar('vetar', { carta: c.id }); const n = [...vetadas.filter((x) => x.id !== c.id), { id: c.id, t: c.t }]; almacen.ponerVetadas(n); ponerVetadas(n); avisar('Vetada. No vuelve a salir en esta sala.'); };
  const desvetar = (id) => { const n = vetadas.filter((x) => x.id !== id); almacen.ponerVetadas(n); ponerVetadas(n); };

  if (!listo) return null;
  if (!mayor) return html`<${Mayores} entrar=${() => { almacen.ponerMayor(); ponerMayor(true); }} />`;
  const v = s?.vista; let pantalla;
  if (!s) pantalla = html`<${Portada} ...${{ perfil, cambiarPerfil, codigo, crear, unir, abrir, modo: url.get('modo') }} reanudable=${guardada && Date.now() - guardada.ahora < 6 * 3600_000 ? guardada.codigo : null} reanudar=${() => reanudar('jugador')} />`;
  else if (!v || s.red === 'perdida') {
    pantalla = html`<main class="portada"><${Rotulo} /><section class="esquela"><h2>${s.red === 'perdida' ? 'Sin conexión' : `Entrando en ${s.codigo}`}</h2><p>${s.motivo || 'Buscando a tus amigos. Puede tardar unos segundos.'}</p>
      ${s.red === 'perdida' && html`<button class="boton principal" onClick=${() => unir(s.codigo, s.rol)}>Volver a intentarlo</button>`}<button class="boton" onClick=${salir}>Volver al inicio</button></section></main>`;
  } else {
    const comun = { s, enviar, avisar };
    pantalla = html`<div class="juego"><header class="cabecera"><span class="logo">Pésame Mucho</span><span class="sala-ronda">Sala <b>${v.codigo}</b>${v.ronda ? ` · Ronda ${v.ronda}` : ''}</span>
      <nav><button class="icono" aria-label="Cómo se juega" title="Cómo se juega" onClick=${() => abrir('reglas')}>?</button><button class="icono" aria-label=${ajustes.silencio ? 'Activar sonido' : 'Silenciar'} title="Sonido" onClick=${() => cambiarAjustes({ silencio: !ajustes.silencio })}>${ajustes.silencio ? '🔇' : '🔔'}</button><button class="icono" aria-label="Ajustes" title="Ajustes" onClick=${() => abrir('ajustes')}>⚙</button><button class="icono" aria-label="Salir" title="Salir" onClick=${() => abrir('salir')}>⏻</button></nav></header>
      ${s.red === 'reconectando' && html`<p class="cinta" role="alert">Se ha perdido al anfitrión. Buscando relevo…</p>`}
      ${v.fase === 'sala' ? html`<${Sala} ...${comun} configurar=${configurar} extras=${(x) => html`<${PanelMazos} ...${{ ...x, mazos, abrir }} /><${PanelReglas} ...${x} />`} />` : v.fase === 'fin' ? html`<${Fin} ...${comun} extras=${(x) => html`<${Salon} v=${x} avisar=${avisar} />`} />` : html`<${Mesa} ...${comun} vetar=${vetar} ajustes=${ajustes} />`}</div>`;
  }
  const cerrar = () => abrir(null);
  return html`${pantalla}
    ${ventana === 'reglas' && html`<${Reglas} cerrar=${cerrar} />`}${ventana === 'novedades' && html`<${Novedades} cerrar=${cerrar} />`}
    ${ventana === 'ajustes' && html`<${Ajustes} ...${{ cerrar, ajustes, vetadas, desvetar }} cambiar=${cambiarAjustes} />`}
    ${ventana === 'mazos' && html`<${VentanaMazos} ...${{ cerrar, mazos, avisar }} guardar=${guardarMazos} />`}
    ${ventana === 'salir' && html`<${Salir} ...${{ cerrar, salir, s, enviar }} />`}
    <div class="avisos" role="status" aria-live="polite">${avisos.map((a) => html`<p key=${a.id}>${a.t}</p>`)}</div>`;
}


const Salir = ({ cerrar, salir, s, enviar }) => html`<${Modal} titulo="¿Te vas ya?" cerrar=${cerrar}><p>${s?.esHost ? 'Llevas la sala. Si te vas, pasará a otra persona en unos segundos.' : 'Si vuelves con el mismo enlace, recuperas tu mano y tus puntos.'}</p>
  <div class="fila">${s?.esHost && !['sala', 'fin'].includes(s.vista?.fase) && html`<button class="boton" onClick=${() => { enviar('terminar'); cerrar(); }}>Terminar la partida para todos</button>`}<button class="boton principal" onClick=${() => { cerrar(); salir(); }}>Salir de la sala</button></div><//>`;

render(html`<${App} />`, document.getElementById('app'));
