import { esc } from '../utils.js';

/** Cabecera estándar de sección. Un *texto entre asteriscos* del título se resalta en cursiva. */
export function head(s, eyebrow = s.nav) {
  const title = esc(s.title || '').replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return `
  <header class="section__head reveal">
    ${eyebrow ? `<p class="section__eyebrow">${esc(eyebrow)}</p>` : ''}
    ${title ? `<h2 class="section__title">${title}</h2>` : ''}
    ${s.subtitle ? `<p class="section__subtitle">${esc(s.subtitle)}</p>` : ''}
  </header>`;
}
