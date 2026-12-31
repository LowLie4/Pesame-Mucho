// Efectos sueltos sobre la página: confeti de pétalos y emojis que flotan.
import { movimientoReducido } from './base.js';
const capa = () => document.getElementById('efectos');
const COL = ['#ff5fa2', '#ffb23e', '#c48bff', '#7dffb3', '#f3ead6', '#15120f'];
export function confeti(n = 90) {
  if (movimientoReducido()) return;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i'); p.className = 'petalo'; p.style.background = COL[i % COL.length];
    p.style.left = `${50 + (Math.random() - 0.5) * 30}%`; capa().append(p);
    const x = (Math.random() - 0.5) * innerWidth * 1.1; const alto = -innerHeight * (0.3 + Math.random() * 0.5);
    p.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${x * 0.6}px,${alto}px) rotate(${Math.random() * 400}deg)`, offset: 0.35, easing: 'ease-in' },
      { transform: `translate(${x}px,${innerHeight * 0.6}px) rotate(${Math.random() * 1200}deg)`, opacity: 0.9 }], { duration: 2200 + Math.random() * 1400, easing: 'cubic-bezier(.1,.8,.4,1)' }).onfinish = () => p.remove();
  }
}
export function flotar(emoji, el) {
  const r = el?.getBoundingClientRect(); const s = document.createElement('span'); s.className = 'emote'; s.textContent = emoji;
  s.style.left = `${r ? r.left + r.width * (0.2 + Math.random() * 0.6) : innerWidth * Math.random()}px`; s.style.top = `${r ? r.top + r.height * 0.5 : innerHeight * 0.7}px`;
  capa().append(s);
  s.animate([{ transform: 'translateY(0) scale(.4)', opacity: 0 }, { transform: 'translateY(-40px) scale(1.2)', opacity: 1, offset: 0.2 }, { transform: `translate(${(Math.random() - 0.5) * 60}px,-170px) scale(1)`, opacity: 0 }], { duration: movimientoReducido() ? 600 : 1500, easing: 'ease-out' }).onfinish = () => s.remove();
}
