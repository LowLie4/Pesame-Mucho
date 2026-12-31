// Sesión de juego: hace de anfitrión o de cliente y expone lo mismo a la interfaz en los dos casos.
import { EV } from './eventos.js';
import { crearTransporte } from './transporte.js';
import { crearEstado, entrar, desconectar, aplicar, tic, vistaPublica, vistaPrivada, suplente, jugador, retomar } from '../motor/partida.js';
import { VERSION } from '../version.js';

const T_SUPLENTE = 12_000; // sin anfitrión durante este tiempo, el suplente toma el mando
const T_SILENCIO = 16_000;
const T_BUSCAR = 30_000;
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ';

export const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), (n) => LETRAS[n % LETRAS.length]).join('');
export const limpiarCodigo = (t) => String(t || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);

export class Sesion {
  /**
   * @param o {codigo, clave, perfil, rol, mazos(): lista, guardar(datos), alCambiar(), alEmote(), alAviso(texto)}
   */
  constructor(o) {
    Object.assign(this, { mazos: () => [], guardar() {}, alCambiar() {}, alEmote() {}, alAviso() {} }, o);
    this.esHost = false; this.estado = null; this.vista = null; this.privada = null;
    this.red = 'conectando'; this.motivo = null; this.plazo = null; this.recibido = 0;
    this.peers = new Map(); // anfitrión: peer → {id, visto}; cliente: peer → {epoca, visto}
    this.expulsadas = new Set(); this.cerrada = false; this.gen = 0;
    // La copia periódica puede ir un segundo por detrás: al recargar se guarda lo último
    addEventListener('pagehide', () => { if (this.esHost && !this.cerrada && this.estado) this.copiarYa(); });
  }

  ctx() { return { ahora: Date.now(), azar: Math.random, mazos: this.mazos() }; }
  poner(red, motivo = null) { this.red = red; this.motivo = motivo; this.alCambiar(); }

  async abrir(activo) {
    const gen = ++this.gen;
    this.peers.clear();
    const vivo = (f) => (...a) => { if (gen === this.gen && !this.cerrada) f(...a); };
    const t = await crearTransporte({
      codigo: this.codigo, activo,
      alEntrar: vivo((p) => this.entraPeer(p)), alSalir: vivo((p) => this.salePeer(p)),
      alMensaje: vivo((p, ev, d) => this.mensaje(p, ev, d)),
      alError: vivo((err) => this.errorRed(err)),
    });
    if (gen !== this.gen || this.cerrada) { t.cerrar(); return; }
    this.transporte = t;
    // Peers que entraron mientras se creaba el transporte
    for (const p of this.peers.keys()) if (this.esHost) this.saludar(p);
  }
  mandar(p, ev, d) { this.transporte?.enviar(p, ev, d); }

  errorRed(err) {
    if (err?.code === 'peer-connect-failed') this.alAviso('No se ha podido conectar con alguien: su red bloquea las conexiones directas. Suele arreglarse usando wifi.');
  }

  // ---------- Anfitrión ----------
  async crear(config) {
    this.estado = crearEstado({ codigo: this.codigo, config });
    const j = entrar(this.estado, { clave: this.clave, ...this.perfil, rol: this.rol }, this.ctx());
    this.estado.hostId = j.id;
    this.estado.vetadas = [...(this.vetadas || [])];
    await this.mandarYo();
  }

  /** Vuelve a ser anfitrión tras recargar la página. */
  async reanudar({ estado, ahora }) {
    this.estado = estado;
    retomar(estado, ahora, Date.now());
    await this.mandarYo();
  }

  async mandarYo() {
    this.esHost = true; this.red = 'ok';
    const e = this.estado;
    entrar(e, { clave: this.clave }, this.ctx());
    this.difundirYa();
    clearInterval(this.reloj);
    this.reloj = setInterval(() => this.pulso(), 250);
    await this.abrir(true);
  }

  pulso() {
    if (!this.esHost) return this.vigilar();
    const ahora = Date.now();
    if (tic(this.estado, this.ctx())) this.difundir();
    if (ahora - (this.ultLatido || 0) > 4000) {
      this.ultLatido = ahora;
      for (const [p, x] of this.peers) {
        this.mandar(p, EV.LATIDO);
        if (x.id && ahora - x.visto > T_SILENCIO + 4000 && jugador(this.estado, x.id)?.conectado) { desconectar(this.estado, x.id, this.ctx()); this.difundir(); }
      }
    }
  }

  difundir() {
    if (this.pendiente) return;
    this.pendiente = setTimeout(() => { this.pendiente = null; if (this.esHost && !this.cerrada) this.difundirYa(); }, 25);
  }
  difundirYa() {
    const e = this.estado; const ahora = Date.now();
    const pub = vistaPublica(e, ahora);
    for (const [p, x] of this.peers) if (x.id) this.mandar(p, EV.ESTADO, { pub, priv: vistaPrivada(e, x.id) });
    this.recibir({ pub, priv: vistaPrivada(e, jugador(e, e.hostId)?.id) });
    this.copiar();
  }

  /** Copia para el suplente y para uno mismo: enseguida si el suplente es nuevo; si no, una por segundo. */
  copiar() {
    const p = this.peerSuplente();
    if (p && p !== this.copiaDe) this.copiarYa();
    this.copiaEn ||= setTimeout(() => { this.copiaEn = null; if (this.esHost && !this.cerrada) this.copiarYa(); }, 1000);
  }
  peerSuplente() { const s = suplente(this.estado); return s && [...this.peers].find(([, x]) => x.id === s)?.[0]; }
  copiarYa() {
    const { cartas, ...estado } = this.estado; const ahora = Date.now();
    this.guardar({ estado: this.estado, ahora });
    const p = this.peerSuplente();
    if (!p) return;
    const nuevas = this.copiaDe !== p || this.copiaCartas !== cartas;
    this.copiaDe = p; this.copiaCartas = cartas;
    this.mandar(p, EV.COPIA, { estado, ahora, ...(nuevas ? { cartas } : {}) });
  }

  saludar(p) { this.mandar(p, EV.HOLA, { version: VERSION, epoca: this.estado.epoca }); }

  // ---------- Cliente ----------
  async unirse() {
    this.esHost = false;
    this.poner(this.vista ? 'reconectando' : 'conectando');
    this.sinHost = Date.now();
    clearInterval(this.reloj);
    this.reloj = setInterval(() => this.pulso(), 500);
    await this.abrir(false);
  }

  /** De todos los que dicen ser anfitrión, vale el de la época más alta. */
  mejorHost() {
    let m = null;
    for (const [p, x] of this.peers) if (x.epoca && (!m || x.epoca > m[1].epoca)) m = [p, x];
    return m;
  }

  vigilar() {
    const ahora = Date.now(); const h = this.mejorHost();
    if (h && ahora - h[1].visto > T_SILENCIO) this.peers.delete(h[0]);
    if (this.mejorHost()) return;
    // Si se fue sin avisar, el silencio ya cuenta como espera
    if (this.red === 'ok') { this.sinHost = h ? h[1].visto : ahora; this.poner('reconectando'); }
    const t = ahora - this.sinHost;
    if (this.red === 'reconectando' && t > T_SUPLENTE && this.copia?.estado && this.copia.cartas && this.vista?.suplente === this.privada?.yo) return void this.tomarMando();
    if (this.red === 'conectando' && t > T_BUSCAR) this.poner('perdida', 'No aparece nadie en esa sala. Revisa el código o pide que la abran otra vez.');
    if (this.red === 'reconectando' && t > 90_000) this.poner('perdida', 'El anfitrión se ha ido y nadie ha podido relevarlo.');
  }

  async tomarMando() {
    const { estado, cartas, ahora } = this.copia; this.copia = null;
    const e = { ...estado, cartas };
    retomar(e, ahora, Date.now());
    const antes = jugador(e, e.hostId);
    e.epoca++; e.hostId = this.privada.yo;
    e.aviso = `${antes?.nombre ?? 'El anfitrión'} ha perdido la conexión. Ahora la sala la lleva ${jugador(e, e.hostId)?.nombre}.`;
    if (antes?.rol === 'pantalla') e.jugadores = e.jugadores.filter((j) => j !== antes);
    this.estado = e;
    const viejo = this.transporte; this.transporte = null; this.gen++;
    await viejo?.cerrar();
    this.alAviso('El anfitrión se ha ido. Ahora la sala la llevas tú.');
    await this.mandarYo();
  }

  /** Había otro anfitrión más reciente: se cede el mando y se entra como cliente. */
  async ceder() {
    this.estado = null; this.guardar(null);
    const viejo = this.transporte; this.transporte = null; this.gen++;
    await viejo?.cerrar();
    this.alAviso('Mientras no estabas, otra persona se ha quedado con la sala. Vuelves como jugador.');
    await this.unirse();
  }

  recibir({ pub, priv }) {
    this.vista = pub; this.privada = priv;
    this.plazo = pub.restante == null ? null : performance.now() + pub.restante;
    this.finPlazo = pub.finTiempo == null ? null : performance.now() + pub.finTiempo;
    this.recibido++;
    this.red = 'ok'; this.alCambiar();
  }

  // ---------- Mensajes ----------
  entraPeer(p) {
    if (!this.peers.has(p)) this.peers.set(p, { visto: Date.now() });
    if (this.esHost) this.saludar(p);
  }
  salePeer(p) {
    const x = this.peers.get(p); this.peers.delete(p);
    if (this.esHost) {
      if (x?.id && ![...this.peers.values()].some((y) => y.id === x.id)) { desconectar(this.estado, x.id, this.ctx()); this.difundir(); }
    } else this.vigilar();
  }

  mensaje(p, ev, d) {
    if (!this.peers.has(p)) this.peers.set(p, {});
    const x = this.peers.get(p); x.visto = Date.now();
    if (ev === EV.HOLA) {
      if (this.esHost) { if (d?.epoca > this.estado.epoca) this.ceder(); return; }
      if (d?.version !== VERSION) return this.poner('perdida', `La sala usa la versión ${String(d?.version).slice(0, 12)} y tú la ${VERSION}. Recargad la página los dos.`);
      x.epoca = d.epoca;
      if (this.mejorHost()?.[0] === p) this.mandar(p, EV.ENTRAR, { clave: this.clave, ...this.perfil, rol: this.rol });
      return;
    }
    if (this.esHost) {
      const j = x.id && jugador(this.estado, x.id);
      if (j && !j.conectado) { entrar(this.estado, { clave: j.clave }, this.ctx()); this.difundir(); }
      if (ev === EV.ENTRAR) {
        if (typeof d?.clave !== 'string' || d.clave.length < 8 || d.clave.length > 64) return;
        if (this.expulsadas.has(d.clave)) return this.mandar(p, EV.FUERA, 'Te han echado de la sala.');
        if (this.estado.jugadores.length >= 40) return this.mandar(p, EV.FUERA, 'La sala está a reventar.');
        x.id = entrar(this.estado, { clave: d.clave, nombre: d.nombre, color: d.color, avatar: d.avatar, rol: d.rol }, this.ctx()).id;
        this.difundir();
      } else if (ev === EV.ACCION && x.id) this.accion(x.id, d, (m) => this.mandar(p, EV.ERROR, m));
      return;
    }
    if (p !== this.mejorHost()?.[0]) return; // solo se escucha al anfitrión vigente
    if (ev === EV.ESTADO) this.recibir(d);
    else if (ev === EV.LATIDO) this.mandar(p, EV.LATIDO);
    else if (ev === EV.ERROR) this.alAviso(String(d));
    else if (ev === EV.EMOTE) this.alEmote(d);
    else if (ev === EV.COPIA) this.copia = { ...d, cartas: d.cartas || this.copia?.cartas };
    else if (ev === EV.RELEVO) { this.peers.delete(p); this.vigilar(); this.sinHost = Date.now() - T_SUPLENTE; }
    else if (ev === EV.FUERA) { this.cerrar(); this.poner('perdida', String(d)); }
  }

  accion(id, a, alFallar) {
    const objetivo = a?.tipo === 'expulsar' ? jugador(this.estado, a.id) : null;
    const r = aplicar(this.estado, id, a, this.ctx());
    if (r.error) alFallar(r.error);
    else if (objetivo?.clave) {
      this.expulsadas.add(objetivo.clave);
      for (const [p, x] of this.peers) if (x.id === objetivo.id) { this.mandar(p, EV.FUERA, 'Te han echado de la sala.'); x.id = null; }
    }
    if (a?.tipo === 'reaccionar' && !r.error) {
      const m = { jugada: String(a.jugada), emoji: String(a.emoji).slice(0, 4) };
      for (const [p, x] of this.peers) if (x.id) this.mandar(p, EV.EMOTE, m);
      this.alEmote(m);
    }
    this.difundir();
  }

  enviar(tipo, datos = {}) {
    const a = { tipo, ...datos };
    if (this.esHost) this.accion(this.estado.hostId, a, (m) => this.alAviso(m));
    else if (this.mejorHost()) this.mandar(this.mejorHost()[0], EV.ACCION, a);
    else this.alAviso('Sin conexión con la sala. Se está reintentando.');
  }

  async cerrar() {
    if (this.cerrada) return;
    if (this.esHost && this.estado) { // despedida limpia: el suplente entra sin esperar
      this.copiarYa();
      for (const p of this.peers.keys()) this.mandar(p, EV.RELEVO);
      this.esHost = false;
      this.cerrada = true; clearInterval(this.reloj);
      await new Promise((ok) => setTimeout(ok, 300));
    }
    this.cerrada = true; clearInterval(this.reloj); clearTimeout(this.copiaEn); clearTimeout(this.pendiente);
    this.guardar(null);
    await this.transporte?.cerrar();
  }
}
