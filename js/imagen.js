// Dibuja una combinación ganadora como imagen para compartir.
import { segmentos } from './motor/texto.js';

const L = 1080;
export async function dibujar({ negra, respuestas, autor }) {
  await Promise.all(['700 60px Alegreya', '400 60px "Tilt Neon"', '700 40px "Alegreya Sans"'].map((f) => document.fonts.load(f)));
  const c = document.createElement('canvas'); c.width = L; c.height = L; const x = c.getContext('2d');
  const g = x.createRadialGradient(L / 2, 0, 50, L / 2, 0, L * 1.2); g.addColorStop(0, '#1e4c3f'); g.addColorStop(1, '#0d211c'); x.fillStyle = g; x.fillRect(0, 0, L, L);
  // Carta
  x.save(); x.translate(L / 2, 480); x.rotate(-0.018); x.shadowColor = '#000b'; x.shadowBlur = 50; x.shadowOffsetY = 24; x.fillStyle = '#15120f'; x.beginPath(); x.roundRect(-440, -390, 880, 780, 26); x.fill(); x.shadowColor = 'transparent';
  x.strokeStyle = '#b9a98a'; x.lineWidth = 3; x.beginPath(); x.roundRect(-422, -372, 844, 744, 18); x.stroke();
  // Texto en palabras, cada una con su estilo; se busca el cuerpo que quepa
  const trozos = segmentos(negra, respuestas).flatMap((s) => (s.texto ?? '____').split(/(\s+)/).filter(Boolean).map((t) => ({ t, r: 'hueco' in s })));
  let lineas; let px = 80;
  for (; px > 26; px -= 2) {
    x.font = `700 ${px}px Alegreya`; lineas = [[]]; let ancho = 0;
    for (let i = 0; i < trozos.length; i++) {
      const p = trozos[i]; p.w = x.measureText(p.t).width;
      let bloque = p.w; for (let k = i + 1; k < trozos.length && !/^\s/.test(trozos[k].t) && !/^\s/.test(p.t); k++) bloque += x.measureText(trozos[k].t).width; // la puntuación no se separa
      if (ancho + bloque > 740 && ancho && !/^\s/.test(p.t) && !(i && !/^\s/.test(trozos[i - 1].t))) { lineas.push([]); ancho = 0; }
      if (!ancho && /^\s/.test(p.t)) continue;
      lineas.at(-1).push(p); ancho += p.w;
    }
    for (const l of lineas) while (l.length && /^\s/.test(l.at(-1).t)) l.pop();
    if (lineas.length * px * 1.2 < 640) break;
  }
  x.textBaseline = 'alphabetic'; let y = -(lineas.length * px * 1.2) / 2 + px * 0.9;
  for (const l of lineas) {
    let h = -370;
    for (const p of l) { x.fillStyle = p.r ? '#ffc2dc' : '#f3ead6'; x.fillText(p.t, h, y); if (p.r) { x.fillStyle = '#ff5fa2'; x.fillRect(h, y + px * 0.13, p.w, Math.max(3, px * 0.06)); } h += p.w; }
    y += px * 1.2;
  }
  x.restore();
  x.textAlign = 'left'; x.font = '700 42px "Alegreya Sans"'; x.fillStyle = '#eaf3ee'; x.fillText(`${autor.avatar} ${autor.nombre}`, 100, 1000);
  x.textAlign = 'right'; x.font = '400 54px "Tilt Neon"'; x.shadowColor = '#ff5fa2'; x.shadowBlur = 28; x.fillStyle = '#ffe3ef'; x.fillText('Pésame Mucho', L - 100, 1002); x.fillText('Pésame Mucho', L - 100, 1002);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
