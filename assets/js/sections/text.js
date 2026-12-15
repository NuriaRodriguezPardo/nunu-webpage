// Sección libre de texto (sobre mí, intereses, lo que quieras)
import { esc, safeUrl, miniMarkdown } from '../utils.js';
import { head } from './common.js';

export function render(s) {
  const img = safeUrl(s.image);
  return `
  <section class="section text-section" id="${esc(s.id)}">
    ${head(s)}
    <div class="text-section__body glass reveal ${img ? 'has-image' : ''}">
      ${img ? `<img src="${esc(img)}" alt="${esc(s.imageAlt || '')}" loading="lazy" decoding="async">` : ''}
      <div class="prose">${miniMarkdown(s.body) || '<p class="empty">Escribe algo aquí desde el modo edición ✦</p>'}</div>
    </div>
  </section>`;
}
