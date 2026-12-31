// Efectos sintetizados con Web Audio. Sin archivos.
let ctx; let salida; let mudo = false;
export function silenciar(v) { mudo = v; }
export function despertar() {
  try {
    ctx ||= new AudioContext();
    if (!salida) { salida = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.5; salida.connect(g).connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* sin audio */ }
}
function nota(f, en = 0, dur = 0.2, tipo = 'triangle', vol = 0.25, hasta) {
  const t = ctx.currentTime + en; const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(salida); o.start(t); o.stop(t + dur + 0.05);
}
function soplo(en, dur, f, vol = 0.25) {
  const n = Math.ceil(ctx.sampleRate * dur); const b = ctx.createBuffer(1, n, ctx.sampleRate); const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ctx.createBufferSource(); s.buffer = b; const q = ctx.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = f; const g = ctx.createGain(); g.gain.value = vol;
  s.connect(q).connect(g).connect(salida); s.start(ctx.currentTime + en);
}
const campana = (en) => [220, 440, 526, 663].forEach((f, i) => nota(f, en, 2.2 - i * 0.4, 'sine', 0.16 / (i + 1)));
const SONIDOS = {
  toque: () => soplo(0, 0.05, 2600, 0.3),
  jugar: () => { soplo(0, 0.14, 1400, 0.4); nota(180, 0.02, 0.1, 'sine', 0.2, 90); },
  repartir: () => { for (let i = 0; i < 5; i++) soplo(i * 0.08, 0.09, 1800 + i * 150, 0.3); },
  voltear: () => { soplo(0, 0.12, 900, 0.5); nota(330, 0.08, 0.14, 'triangle', 0.14, 440); },
  campana: () => campana(0),
  reloj: () => nota(1100, 0, 0.05, 'square', 0.06),
  // Marcha fúnebre de tres notas que acaba en fanfarria
  ganar: () => { [[196, 0], [196, 0.22], [196, 0.36], [262, 0.5]].forEach(([f, t]) => nota(f, t, 0.24, 'sawtooth', 0.12)); [523, 659, 784, 1047].forEach((f, i) => nota(f, 0.78 + i * 0.09, 0.5, 'triangle', 0.2)); },
  burla: () => [311, 294, 277, 233].forEach((f, i) => nota(f, i * 0.26, i === 3 ? 0.8 : 0.24, 'sawtooth', 0.13, i === 3 ? 175 : undefined)),
  enterrar: () => { soplo(0, 0.35, 300, 0.7); nota(110, 0, 0.35, 'sine', 0.3, 45); },
};
export function sonar(cual) {
  if (mudo || !ctx || ctx.state !== 'running') return;
  try { SONIDOS[cual](); } catch { /* nada */ }
}
