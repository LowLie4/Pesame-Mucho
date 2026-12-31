import { Modal, html, useState, useEffect, useLayoutEffect, useRef, clases, Negra, TextoBlanca, Flor, Ficha, Seguro, useCuenta, movimientoReducido } from './base.js';
import { rellenar, mayuscula } from '../motor/texto.js';
import { EMOJIS } from '../motor/partida.js';
import { filtrar, MAX_BLANCA } from '../motor/filtro.js';
import { QR, enlaceSala } from './sala.js';
import { sonar } from '../sonido.js';
import { leer, hayVoz } from '../voz.js';
import { confeti } from './efectos.js';

function Reloj({ plazo }) {
  const s = useCuenta(plazo); const n = s == null ? null : Math.ceil(s); const antes = useRef();
  useEffect(() => { if (n != null && n <= 5 && n > 0 && antes.current !== n) sonar('reloj'); antes.current = n; }, [n]);
  return n == null ? null : html`<span class=${clases('reloj', n <= 10 && 'prisa')} role="timer">${n >= 60 ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : n}</span>`;
}

function Jugada({ x, n, foco, elegida, ganadora, propia, tocar, abierta, tapada }) {
  const total = Object.entries(x.reacciones);
  return html`<li data-jugada=${x.id} class=${clases('jugada', x.cartas && 'vista', foco && 'foco', elegida && 'elegida', ganadora && 'ganadora', x.eliminada && 'enterrada', abierta && !ganadora && 'perdedora')}>
    <button type="button" class="giro" disabled=${!x.cartas} onClick=${tocar} aria-pressed=${elegida ? 'true' : 'false'} aria-label=${x.cartas ? `Respuesta ${n}: ${x.cartas.map((c) => c.t).join(', ')}` : `Respuesta ${n}, tapada`}>
      <span class="dorso" aria-hidden="true"><${Flor} de=${`d${n}`} n=${6} /></span>
      <span class="cara-carta">${x.cartas && x.cartas.map((c, i) => html`<span class="carta blanca" key=${i}>${x.cartas.length > 1 && html`<b class="orden">${i + 1}</b>`}<${TextoBlanca} t=${c.t} /><${Flor} de=${c.t} /></span>`)}</span>
    </button>
    ${total.length > 0 && html`<span class="conteo">${total.map(([e, k]) => html`<span key=${e}>${e}${k}</span>`)}</span>`}
    ${x.autor && html`<span class="autor" style=${`--c:${x.autor.color}`}>${x.autor.avatar} ${x.autor.nombre}${x.votos ? ` · ${x.votos} ${x.votos === 1 ? 'voto' : 'votos'}` : ''}${x.apuesta ? ' · doble o nada' : ''}</span>`}
    ${propia && !x.autor && html`<span class="autor">La tuya</span>`}
  </li>`;
}

/** Respuestas elegidas: se tocan para quitarlas y se arrastran para ordenarlas. */
function Bandeja({ elegidas, poner, pide }) {
  const ref = useRef(); const arr = useRef(null); const [mov, ponerMov] = useState(null);
  const bajar = (e, i) => { arr.current = { i, x: e.clientX, y: e.clientY, movido: false }; e.currentTarget.setPointerCapture(e.pointerId); };
  const mover = (e) => {
    const a = arr.current; if (!a) return; const dx = e.clientX - a.x; const dy = e.clientY - a.y; if (!a.movido && Math.hypot(dx, dy) < 6) return; a.movido = true;
    const cajas = [...ref.current.children].map((n) => { const r = n.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    let j = a.i; let mejor = Infinity; cajas.forEach((c, k) => { const d = Math.hypot(e.clientX - c.x, e.clientY - c.y); if (d < mejor) { mejor = d; j = k; } });
    if (j !== a.i) { const l = [...elegidas]; const [m] = l.splice(a.i, 1); l.splice(j, 0, m); a.i = j; a.x = e.clientX; a.y = e.clientY; poner(l); sonar('toque'); ponerMov({ i: j, dx: 0, dy: 0 }); } else ponerMov({ i: a.i, dx, dy });
  };
  const soltar = () => { const a = arr.current; arr.current = null; ponerMov(null); if (a && !a.movido) { poner(elegidas.filter((_, k) => k !== a.i)); } };
  const tecla = (e, i) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && elegidas[i + d]) { e.preventDefault(); const l = [...elegidas]; [l[i], l[i + d]] = [l[i + d], l[i]]; poner(l); } else if (['Delete', 'Backspace', ' '].includes(e.key)) { e.preventDefault(); poner(elegidas.filter((_, k) => k !== i)); } };
  return html`<ol class="bandeja" ref=${ref} aria-label="Respuestas elegidas, en orden">${elegidas.map((c, i) => html`<li key=${c.id || c.k} tabindex="0" class=${clases(mov?.i === i && 'arrastrada', i >= pide && 'segunda')} style=${mov?.i === i ? `transform:translate(${mov.dx}px,${mov.dy}px)` : null}
    onPointerDown=${(e) => bajar(e, i)} onPointerMove=${mover} onPointerUp=${soltar} onPointerCancel=${() => { arr.current = null; ponerMov(null); }} onKeyDown=${(e) => tecla(e, i)}><b>${(i % pide) + 1}</b>${mayuscula(c.t)}</li>`)}</ol>`;
}

function Mano({ s, enviar, avisar, vetar }) {
  const { vista: v, privada: p } = s; const c = v.config; const pide = v.negra.pide; const yo = v.jugadores.find((j) => j.id === p.yo);
  const [elegidas, poner] = useState([]); const [apuesta, ponerApuesta] = useState(false); const [escribe, ponerEscribe] = useState(null); const [enviado, ponerEnviado] = useState(false);
  const ref = useRef(); const clave = `${v.ronda}-${v.negra.id}`;
  useEffect(() => { poner([]); ponerApuesta(false); ponerEscribe(null); ponerEnviado(false); }, [clave]);
  useLayoutEffect(() => {
    sonar('repartir'); if (movimientoReducido()) return;
    [...ref.current.querySelectorAll('.en-mano')].forEach((n, i) => n.animate([{ transform: 'translateY(60vh) rotate(14deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: i * 45, easing: 'cubic-bezier(.2,.9,.3,1.1)', fill: 'backwards' }));
  }, [clave]);
  // Una carta que ya no está en la mano (veto, mano nueva) deja de estar elegida
  useEffect(() => { poner((l) => (l.every((x) => !x.id || p.mano.some((m) => m.id === x.id)) ? l : l.filter((x) => !x.id || p.mano.some((m) => m.id === x.id)))); }, [p.mano]);
  const tope = pide * (apuesta ? 2 : 1); const listo = elegidas.length === tope && !enviado;
  const tocar = (m) => { sonar('toque'); poner((l) => (l.some((x) => x.id === m.id) ? l.filter((x) => x.id !== m.id) : l.length < tope ? [...l, m] : [...l.slice(0, -1), m])); };
  const confirmar = () => {
    if (!listo) return; const r = elegidas.map((x) => x.id || { blanca: x.t }); sonar('jugar'); ponerEnviado(true); setTimeout(() => ponerEnviado(false), 2500);
    enviar('jugar', { respuestas: apuesta ? [r.slice(0, pide), r.slice(pide)] : [r] });
  };
  // useLayoutEffect: con useEffect, una pulsación rápida de Intro veía la selección anterior
  useLayoutEffect(() => {
    const f = (e) => {
      if (e.target.closest?.('input,textarea,dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) { const m = p.mano[(+e.key + 9) % 10]; if (m) tocar(m); } else if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); confirmar(); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  const escritas = elegidas.filter((x) => !x.id).length;
  const ponerBlanca = (e) => { e.preventDefault(); const f = filtrar(escribe); if (!f.ok) return avisar(f.motivo); poner((l) => [...(l.length < tope ? l : l.slice(0, -1)), { k: `w${Date.now()}`, t: f.texto }]); ponerEscribe(null); };
  return html`<section class="zona-mano" ref=${ref}>
    <div class="barra-jugar"><${Bandeja} elegidas=${elegidas} poner=${poner} pide=${pide} />
      <div class="fila">
        ${c.apuesta && yo.puntos > 0 && html`<button class="boton chico" aria-pressed=${apuesta ? 'true' : 'false'} onClick=${() => { ponerApuesta(!apuesta); poner(elegidas.slice(0, pide)); }}>Doble o nada (1 punto)</button>`}
        ${c.reinicio && yo.puntos > 0 && html`<${Seguro} class="boton chico" seguro="¿Gastar 1 punto?" hacer=${() => { enviar('reiniciarMano'); }}>Mano nueva (1 punto)<//>`}
        <button id="confirmar" class="boton principal" disabled=${!listo} onClick=${confirmar}>${listo ? (tope > 1 ? 'Jugar estas cartas' : 'Jugar esta carta') : enviado ? 'Enviando…' : `Elige ${tope - elegidas.length} ${tope - elegidas.length === 1 ? 'carta' : 'cartas'}`}</button></div></div>
    <ol class="mano">${p.mano.map((m, i) => { const o = elegidas.findIndex((x) => x.id === m.id); return html`<li key=${m.id} class=${clases('en-mano', o >= 0 && 'cogida')}>
      <button type="button" class="carta blanca" aria-pressed=${o >= 0 ? 'true' : 'false'} onClick=${() => tocar(m)}><${TextoBlanca} t=${m.t} /><${Flor} de=${m.t} /><kbd>${i < 10 ? (i + 1) % 10 : ''}</kbd>${o >= 0 && tope > 1 && html`<b class=${clases('orden', o >= pide && 'segunda')}>${(o % pide) + 1}</b>`}</button>
      <${Seguro} class="veto" aria-label="Vetar carta" title="Que no vuelva a salir" seguro="¿Vetar?" hacer=${() => vetar(m)}>⊘<//></li>`; })}
      ${p.blancas - escritas > 0 && html`<li key="nueva" class="en-mano">${escribe == null
        ? html`<button type="button" class="carta blanca en-blanco" onClick=${() => ponerEscribe('')}><p class="texto">Carta en blanco</p><small>Escribe la tuya. Te quedan ${p.blancas - escritas}.</small></button>`
        : html`<form class="carta blanca en-blanco" onSubmit=${ponerBlanca}><textarea autofocus ref=${(n) => n && !n.dataset.f && (n.dataset.f = 1, n.focus())} maxlength=${MAX_BLANCA} value=${escribe} placeholder="un muerto muy pesado" onInput=${(e) => ponerEscribe(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Enter') ponerBlanca(e); if (e.key === 'Escape') ponerEscribe(null); }}></textarea><small>${escribe.length}/${MAX_BLANCA}</small><button class="boton chico">Usar</button></form>`}</li>`}
    </ol>
    <${Previa} elegidas=${elegidas} pide=${pide} negra=${v.negra} /></section>`;
}
// La vista previa viaja hasta la carta negra con un evento: así la mano no redibuja la mesa entera.
function Previa({ elegidas, pide }) { useEffect(() => { dispatchEvent(new CustomEvent('pm-previa', { detail: elegidas.slice(0, pide).map((x) => x.t) })); }, [elegidas]); useEffect(() => () => dispatchEvent(new CustomEvent('pm-previa', { detail: [] })), []); return null; }

/** Ronda de descarte: la mano en el centro y sin carta negra a la vista. */
function Descarte({ s, enviar, hecho }) {
  const { privada: p } = s; const ref = useRef(); const antes = useRef(null);
  const [marcadas, ponerMarcadas] = useState([]); const [pregunta, ponerPregunta] = useState(false); const [enviado, ponerEnviado] = useState(false);
  const fueras = p.mano.filter((m) => marcadas.includes(m.id)); const quieto = hecho || enviado; const n = fueras.length;
  useLayoutEffect(() => {
    if (movimientoReducido()) return;
    [...ref.current.querySelectorAll('.en-mano')].forEach((x, i) => x.animate([{ transform: 'translateY(40vh) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: i * 45, easing: 'cubic-bezier(.2,.9,.3,1.1)', fill: 'backwards' }));
  }, []);
  const tocar = (m) => { if (quieto) return; sonar('toque'); ponerMarcadas((l) => (l.includes(m.id) ? l.filter((x) => x !== m.id) : n < p.descarte ? [...l, m.id] : l)); };
  const acabar = (cartas) => { ponerPregunta(false); if (quieto) return; antes.current = p.mano.map((m) => m.id); sonar(cartas.length ? 'repartir' : 'toque'); ponerEnviado(true); setTimeout(() => ponerEnviado(false), 2500); ponerMarcadas([]); enviar('descartar', { cartas }); };
  useLayoutEffect(() => {
    const f = (e) => {
      if (quieto || e.target.closest?.('input,textarea,dialog') || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^\d$/.test(e.key)) { const m = p.mano[(+e.key + 9) % 10]; if (m) tocar(m); } else if (e.key === 'Enter' && n && !e.target.closest?.('button')) { e.preventDefault(); ponerPregunta(true); }
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  });
  return html`<section class="zona-mano zona-descarte" ref=${ref}>
    <ol class="mano">${p.mano.map((m, i) => { const fuera = marcadas.includes(m.id); const nueva = hecho && antes.current && !antes.current.includes(m.id); return html`<li key=${m.id} class=${clases('en-mano', fuera && 'fuera', nueva && 'nueva')}>
      <button type="button" class="carta blanca" disabled=${quieto} aria-pressed=${fuera ? 'true' : 'false'} onClick=${() => tocar(m)}><${TextoBlanca} t=${m.t} /><${Flor} de=${m.t} />${!quieto && html`<kbd>${i < 10 ? (i + 1) % 10 : ''}</kbd>`}${nueva && html`<b class="sello">Nueva</b>`}</button></li>`; })}</ol>
    ${!hecho && html`<div class="barra-jugar"><div class="fila"><button id="conservar" class="boton" disabled=${quieto} onClick=${() => acabar([])}>Me las quedo todas</button>
      <button id="descartar" class="boton principal" disabled=${quieto || !n} onClick=${() => ponerPregunta(true)}>${n ? `Tirar ${n} ${n === 1 ? 'carta' : 'cartas'}` : 'Marca las que sobran'}</button></div></div>`}
    ${pregunta && n > 0 && html`<${Modal} titulo=${n === 1 ? '¿Tirar esta carta?' : `¿Tirar estas ${n} cartas?`} cerrar=${() => ponerPregunta(false)}>
      <ul class="lista-tirar">${fueras.map((m) => html`<li key=${m.id}><${TextoBlanca} t=${m.t} /></li>`)}</ul>
      <p>No las recuperas y solo puedes descartar una vez en esta ronda.</p>
      <div class="fila"><button id="no-tirar" class="boton" onClick=${() => ponerPregunta(false)}>Me las quedo</button><button id="si-tirar" class="boton principal" onClick=${() => acabar(fueras.map((m) => m.id))}>Sí, tirar</button></div><//>`}
  </section>`;
}

function Marcador({ v, yo }) {
  const l = [...v.jugadores.filter((j) => j.rol === 'jugador')];
  return html`<ul class="marcador">${l.map((j) => html`<li key=${j.id} class=${clases(j.listo && 'listo')}><${Ficha} j=${j} zar=${j.id === v.zarId} yo=${j.id === yo}><b class="puntos">${j.puntos}</b><//></li>`)}
    ${(v.config.fantasma) && html`<li key="f"><span class="ficha" style="--c:#cfd8d3"><span class="cara">⚱️</span><span class="nombre">Don Nadie</span><b class="puntos">${v.fantasma}</b></span></li>`}</ul>`;
}

export function Mesa({ s, enviar, avisar, vetar, ajustes }) {
  const { vista: v, privada: p, esHost } = s; const yo = v.jugadores.find((j) => j.id === p?.yo); const c = v.config; const f = v.fase;
  const tele = yo?.rol === 'pantalla'; const soyZar = v.zarId && v.zarId === p?.yo; const zar = v.jugadores.find((j) => j.id === v.zarId);
  const reveladas = v.jugadas.filter((x) => x.cartas).length;
  const [foco, ponerFoco] = useState(null); const [previa, ponerPrevia] = useState([]); const [sel, ponerSel] = useState(null);
  useEffect(() => { const g = (e) => ponerPrevia(e.detail); addEventListener('pm-previa', g); return () => removeEventListener('pm-previa', g); }, []);
  // Cambios de fase: sonidos, foco y voz
  const ultima = useRef({});
  useEffect(() => {
    const u = ultima.current; const id = `${v.ronda}${f}`;
    if (reveladas > (u.r || 0) && u.ronda === v.ronda) { ponerFoco(v.jugadas[reveladas - 1]?.id); sonar('voltear'); }
    if (u.id !== id) {
      ponerSel(null);
      if (f === 'descarte') { ponerFoco(null); sonar('campana'); }
      if (f === 'jugar') { ponerFoco(null); if (ajustes.voz) leer(v.negra.t); if (soyZar || yo?.rol !== 'jugador') sonar('campana'); }
      if (f === 'resultado' && !v.nula) {
        ponerFoco(v.ganadoras[0]);
        const g = v.jugadas.find((x) => x.id === v.ganadoras[0]);
        if (v.burla) sonar('burla'); else { sonar('ganar'); confeti(v.traca ? 160 : 90); }
        if (ajustes.voz && g) leer(rellenar(v.negra.t, g.cartas.map((x) => x.t)));
      }
    }
    const e = v.jugadas.filter((x) => x.eliminada).length; if (e > (u.e || 0)) { sonar('enterrar'); ponerSel(null); }
    ultima.current = { id, r: reveladas, ronda: v.ronda, e };
  }, [v]);
  const enFoco = v.jugadas.find((x) => x.id === foco && x.cartas);
  const decide = (soyZar && (f === 'elegir' || f === 'eliminar')) || (f === 'votar' && yo?.rol === 'jugador');
  const vale = (x) => x?.cartas && !x.eliminada && !(f === 'votar' && p.misJugadas.includes(x.id));
  const verbo = { elegir: ['Esta gana', 'elegir'], eliminar: ['Enterrar esta', 'eliminar'], votar: ['Votar esta', 'votar'] }[f];
  const confirmar = () => { if (decide && sel) { sonar('jugar'); enviar(verbo[1], { jugada: sel }); if (f === 'votar') ponerSel(null); } };
  const revelar = () => { if (f === 'revelar' && soyZar) enviar('revelar'); };
  const tocar = (x) => { ponerFoco(x.id); if (decide && vale(x)) { sonar('toque'); ponerSel(x.id); } };
  useLayoutEffect(() => {
    const g = (e) => {
      if (e.target.closest?.('input,textarea,dialog,.mano') || e.ctrlKey || e.metaKey) return;
      if (f !== 'jugar' && /^\d$/.test(e.key)) { const x = v.jugadas[(+e.key + 9) % 10]; if (x?.cartas) tocar(x); } else if (e.key === 'Enter' && !(e.target.closest?.('button') && !e.target.closest('.giro'))) { if (f === 'revelar') { e.preventDefault(); revelar(); } else if (decide && sel) { e.preventDefault(); confirmar(); } }
    };
    addEventListener('keydown', g); return () => removeEventListener('keydown', g);
  });
  const juega = yo?.rol === 'jugador' && !soyZar; const pendiente = juega && f === 'jugar' && !yo.listo;
  const faltan = v.jugadores.filter((j) => j.rol === 'jugador' && (f === 'descarte' || j.id !== v.zarId) && !j.listo && j.conectado);
  const nombreZar = zar?.nombre;
  const texto = {
    espera: 'Faltan dolientes. La partida sigue en cuanto haya tres conectados.',
    descarte: yo?.rol === 'jugador' && !yo.listo ? 'Marca hasta cinco cartas para cambiarlas gratis, o quédate con todas.' : `Faltan por decidir: ${faltan.map((j) => j.nombre).join(', ') || 'nadie'}`,
    negra: v.eligeNegra === p?.yo ? 'Traca final: vas en último lugar, así que eliges la carta negra.' : `Traca final: ${v.jugadores.find((j) => j.id === v.eligeNegra)?.nombre} elige la carta negra.`,
    jugar: soyZar ? 'Eres el zar. Lee la carta en voz alta mientras eligen.' : pendiente ? (v.negra?.pide > 1 ? `Elige ${v.negra.pide} cartas. El orden importa.` : 'Elige tu respuesta.') : `Faltan por jugar: ${faltan.map((j) => j.nombre).join(', ') || 'nadie'}`,
    revelar: soyZar ? 'Destapa las respuestas y léelas en voz alta.' : zar ? `${nombreZar} destapa las respuestas.` : 'Se destapan las respuestas.',
    elegir: soyZar ? 'Elige la que más gracia te haga.' : `${nombreZar} está decidiendo.`,
    eliminar: soyZar ? 'Entierra una. La última en pie gana.' : `${nombreZar} va enterrando respuestas.`,
    votar: p?.miVoto ? `Has votado. Faltan: ${faltan.map((j) => j.nombre).join(', ') || 'nadie'}` : yo?.rol === 'jugador' ? 'Vota la mejor. La tuya no vale.' : 'La mesa está votando.',
    resultado: v.nula ? v.aviso : v.burla || (() => { const g = v.jugadas.filter((x) => v.ganadoras.includes(x.id)).map((x) => x.autor.nombre); const u = [...new Set(g)]; return u.length > 1 ? `Empate: puntúan ${u.join(' y ')}.` : `${u[0]} se lleva ${v.traca ? 'dos puntos' : 'el punto'}.`; })(),
  }[f];
  return html`<main class=${clases('mesa', `fase-${f}`, tele && 'tele')}>
    <${Marcador} v=${v} yo=${p?.yo} />
    ${f === 'descarte' && html`<div class="titulo-descarte"><h1>Ronda de descarte</h1><p>La carta negra sale cuando todos hayan decidido.</p></div>`}
    <div class="estado" role="status"><p>${texto}</p><${Reloj} plazo=${s.plazo} /></div>
    ${v.aviso && !v.nula && html`<p class="aviso-ronda">${v.aviso}</p>`}
    <div class="tablero">
      ${f === 'negra' && v.opciones && html`<div class="opciones-negra">${v.opciones.map((o) => html`<button key=${o.id} type="button" disabled=${v.eligeNegra !== p?.yo} onClick=${() => enviar('elegirNegra', { carta: o.id })}><${Negra} carta=${o} traca=${true} /></button>`)}</div>`}
      ${v.negra && html`<div class="columna-negra"><${Negra} key=${v.ronda} carta=${v.negra} traca=${v.traca} clase="principal" respuestas=${enFoco ? enFoco.cartas.map((x) => x.t) : previa}>
        ${hayVoz() && html`<button class="icono" title="Leer en voz alta" aria-label="Leer la carta en voz alta" onClick=${() => leer(enFoco ? rellenar(v.negra.t, enFoco.cartas.map((x) => x.t)) : v.negra.t)}>🔊</button>`}
        ${yo && yo.rol !== 'pantalla' && html`<${Seguro} class="icono" aria-label="Vetar la carta negra" title="Que no vuelva a salir" seguro="¿Vetar?" hacer=${() => vetar(v.negra)}>⊘<//>`}<//>
        ${enFoco && ['revelar', 'elegir', 'eliminar', 'votar', 'resultado'].includes(f) && yo?.rol !== 'pantalla' && html`<div class="reacciones" aria-label="Reacciones">${EMOJIS.map((e) => html`<button key=${e} disabled=${p.misJugadas.includes(enFoco.id)} onClick=${() => enviar('reaccionar', { jugada: enFoco.id, emoji: e })}>${e}</button>`)}</div>`}
        ${f === 'revelar' && soyZar && html`<button id="destapar" class="boton principal" onClick=${revelar}>Destapar la siguiente</button>`}
        ${decide && !(f === 'votar' && p.miVoto && !sel) && html`<button id="decidir" class="boton principal" disabled=${!sel} onClick=${confirmar}>${sel ? verbo[0] : 'Toca una respuesta'}</button>`}
        ${tele && html`<div class="qr-mesa"><${QR} texto=${enlaceSala(v.codigo)} /><span>Entra con <b>${v.codigo}</b></span></div>`}
        ${f === 'resultado' && esHost && html`<button id="siguiente" class="boton principal" onClick=${() => enviar('siguiente')}>${v.traca ? 'Ver el final' : 'Siguiente ronda'}</button>`}
      </div>`}
      ${v.jugadas.length > 0 && html`<ol class="jugadas" key=${v.ronda}>${v.jugadas.map((x, i) => html`<${Jugada} key=${x.id} x=${x} n=${i + 1} foco=${x.id === foco} elegida=${x.id === sel || x.id === p?.miVoto} ganadora=${v.ganadoras.includes(x.id)} abierta=${f === 'resultado'} propia=${p?.misJugadas.includes(x.id)} tocar=${() => tocar(x)} />`)}</ol>`}
      ${((f === 'jugar' && !pendiente) || (f === 'descarte' && yo?.rol !== 'jugador')) && html`<div class="montones" aria-hidden="true">${v.jugadores.filter((j) => j.rol === 'jugador' && (f === 'descarte' || j.id !== v.zarId)).map((j) => html`<span key=${j.id} class=${clases('monton', j.listo && 'puesto')}><${Flor} de=${j.id} n=${6} /></span>`)}</div>`}
    </div>
    ${f === 'descarte' && yo?.rol === 'jugador' && html`<${Descarte} key=${`d${v.ronda}`} s=${s} enviar=${enviar} hecho=${yo.listo} />`}
    ${pendiente && html`<${Mano} key="mano" s=${s} enviar=${enviar} avisar=${avisar} vetar=${vetar} />`}
  </main>`;
}
