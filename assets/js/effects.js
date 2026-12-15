// Microinteracciones: aparición al hacer scroll, reflejo que sigue al cursor,
// onda al pulsar y estrellas del fondo. Todo respeta "reducir movimiento".
import { prefersReducedMotion } from './utils.js';

let revealObserver;

export function observeReveals(root = document) {
  const els = root.querySelectorAll('.reveal:not(.is-visible)');
  if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  revealObserver ??= new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); revealObserver.unobserve(e.target); }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  els.forEach((el) => revealObserver.observe(el));
}

/** Reflejo del cristal siguiendo el puntero (delegado, un solo listener). */
export function initGlassPointer() {
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.glass--interactive');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });

  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest?.('.glass--interactive');
    if (!el || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:${size}px;height:${size}px`;
    el.append(dot);
    dot.addEventListener('animationend', () => dot.remove(), { once: true });
  });
}

/** Destellos del fondo: pocos, ligeros y solo CSS. */
export function initStars(enabled = true) {
  const box = document.getElementById('stars');
  if (!box) return;
  box.innerHTML = '';
  if (!enabled || prefersReducedMotion()) return;
  const n = innerWidth < 720 ? 10 : 18;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span');
    s.className = 'star';
    s.style.cssText = `left:${Math.random() * 100}%;top:${Math.random() * 100}%;--s:${6 + Math.random() * 10}px;--d:${5 + Math.random() * 7}s;--delay:${-Math.random() * 10}s`;
    frag.append(s);
  }
  box.append(frag);
}
