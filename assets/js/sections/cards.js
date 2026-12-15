// Sección de tarjetas genéricas (series, películas, viajes, proyectos, juegos…)
import { esc, safeUrl, ext } from '../utils.js';
import { head } from './common.js';

export function render(s) {
  const items = s.items || [];
  return `
  <section class="section cards" id="${esc(s.id)}">
    ${head(s)}
    ${items.length ? `
    <ul class="cards__grid" role="list">
      ${items.map((it, i) => {
        const url = safeUrl(it.url);
        const img = safeUrl(it.image);
        const tag = url ? 'a' : 'div';
        const attrs = url ? `href="${esc(url)}" ${ext}` : '';
        return `
        <li class="reveal" style="--i:${i % 6}">
          <${tag} class="card glass ${url ? 'glass--interactive' : ''}" ${attrs}>
            ${img ? `<span class="card__media"><img src="${esc(img)}" alt="" loading="lazy" decoding="async"></span>` : ''}
            <span class="card__body">
              ${it.tag ? `<span class="card__tag">${esc(it.tag)}</span>` : ''}
              <span class="card__title">${esc(it.title || '')}</span>
              ${it.text ? `<span class="card__text">${esc(it.text)}</span>` : ''}
            </span>
          </${tag}>
        </li>`;
      }).join('')}
    </ul>` : `<p class="empty">Aún no hay tarjetas. Añádelas desde el modo edición ✦</p>`}
  </section>`;
}
