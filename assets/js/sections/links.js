// Redes sociales / enlaces
import { esc, safeUrl, ext } from '../utils.js';
import { BRANDS } from '../brands.js';
import { icon } from '../icons.js';
import { head } from './common.js';

export function render(s) {
  const items = (s.items || []).filter((it) => safeUrl(it.url));
  return `
  <section class="section links" id="${esc(s.id)}">
    ${head(s)}
    ${items.length ? `
    <ul class="links__grid" role="list">
      ${items.map((it, i) => {
        const b = BRANDS[it.platform];
        const ico = b
          ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${b.path}"/></svg>`
          : icon(it.platform === 'mail' ? 'mail' : 'link');
        const name = it.label || b?.name || 'Enlace';
        return `
        <li class="reveal" style="--i:${i}">
          <a class="link-card glass glass--interactive" href="${esc(safeUrl(it.url))}" ${ext}
             style="--brand:${b ? b.color : 'var(--c-rose)'}" aria-label="${esc(name)} (se abre en una pestaña nueva)">
            <span class="link-card__orb">${ico}</span>
            <span class="link-card__text">
              <span class="link-card__name">${esc(name)}</span>
              ${it.description ? `<span class="link-card__desc">${esc(it.description)}</span>` : ''}
            </span>
            ${icon('arrow', 'link-card__arrow')}
          </a>
        </li>`;
      }).join('')}
    </ul>` : `<p class="empty">Aún no hay enlaces. Añádelos desde el modo edición ✦</p>`}
  </section>`;
}
