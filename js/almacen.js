// Datos guardados en el navegador. Claves estables: NO renombrar.
const leer = (k, def, s = localStorage) => { try { const v = s.getItem(k); return v == null ? def : JSON.parse(v); } catch { return def; } };
const escribir = (k, v, s = localStorage) => { try { if (v == null) s.removeItem(k); else s.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export const almacen = {
  mayor: () => leer('pm.mayor', false), ponerMayor: () => escribir('pm.mayor', true),
  perfil: () => leer('pm.perfil', {}), ponerPerfil: (p) => escribir('pm.perfil', p),
  ajustes: () => ({ silencio: false, voz: false, ...leer('pm.ajustes', {}) }), ponerAjustes: (a) => escribir('pm.ajustes', a),
  config: () => leer('pm.config', {}), ponerConfig: (c) => escribir('pm.config', c),
  vetadas: () => leer('pm.vetadas', []), ponerVetadas: (v) => escribir('pm.vetadas', v), // [{id, t}]
  mazos: () => leer('pm.mazos', []), ponerMazos: (m) => escribir('pm.mazos', m),
  partida: () => leer('pm.partida', null), ponerPartida: (p) => escribir('pm.partida', p),
  sesion: () => leer('pm.sesion', null, sessionStorage), ponerSesion: (s) => escribir('pm.sesion', s, sessionStorage),
};

/**
 * Clave secreta que identifica a este navegador ante el anfitrión. Si hay varias pestañas abiertas,
 * cada una usa la suya; así se puede probar con varias en el mismo ordenador.
 */
export async function claveSecreta() {
  const propia = leer('pm.clave', null, sessionStorage);
  if (propia) return propia;
  const guardar = (c) => { escribir('pm.clave', c, sessionStorage); return c; };
  let comun = leer('pm.clave', null);
  if (!comun) { comun = crypto.randomUUID(); escribir('pm.clave', comun); }
  if (!navigator.locks) return guardar(comun);
  return new Promise((ok) => {
    navigator.locks.request('pm.clave', { ifAvailable: true }, (l) => {
      if (!l) { ok(guardar(crypto.randomUUID())); return undefined; }
      ok(guardar(comun));
      return new Promise(() => {}); // se retiene mientras viva la pestaña
    });
  });
}
