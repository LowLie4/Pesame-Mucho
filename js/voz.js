// Lectura en voz alta con la síntesis del navegador.
export const hayVoz = () => 'speechSynthesis' in globalThis;
export function leer(texto) {
  if (!hayVoz()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texto.replace(/_+/g, ' … hueco … '));
  u.lang = 'es-ES'; u.rate = 0.98;
  const v = speechSynthesis.getVoices(); u.voice = v.find((x) => x.lang === 'es-ES') || v.find((x) => x.lang?.startsWith('es')) || null;
  speechSynthesis.speak(u);
}
export const callar = () => hayVoz() && speechSynthesis.cancel();
