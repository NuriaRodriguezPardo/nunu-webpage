// Portada / presentación
import { esc, safeUrl } from '../utils.js';
import { icon } from '../icons.js';

export function render(s, ctx) {
  const portals = ctx.sections.filter((o) => o.id !== s.id);
  const initials = (s.name || '✦').split(/\s+/).map((w) => w[0]).join('').slice(0, 2);
  const avatar = safeUrl(s.avatar);

  return `
  <section class="section hero" id="${esc(s.id)}" aria-label="${esc(s.nav || 'Inicio')}">
    <div class="hero__card glass reveal">
      <div class="hero__avatar" aria-hidden="${avatar ? 'false' : 'true'}">
        <span class="hero__halo"></span>
        ${avatar
          ? `<img src="${esc(avatar)}" alt="${esc(s.name)}" width="112" height="112" decoding="async">`
          : `<span class="hero__initials">${esc(initials)}</span>`}
      </div>
      ${s.handle ? `<p class="hero__handle">${esc(s.handle)}</p>` : ''}
      <h1 class="hero__name">${esc(s.name || 'Tu nombre')}</h1>
      ${s.description ? `<p class="hero__desc">${esc(s.description)}</p>` : ''}
      ${s.quote ? `
      <figure class="hero__quote">
        <svg class="hero__ornament" viewBox="0 0 120 12" aria-hidden="true"><path d="M0 6h48M72 6h48"/><path d="M60 0l4 6-4 6-4-6z"/></svg>
        <blockquote>${esc(s.quote)}</blockquote>
        ${s.quoteAuthor ? `<figcaption>— ${esc(s.quoteAuthor)}</figcaption>` : ''}
      </figure>` : ''}
    </div>

    ${portals.length ? `
    <nav class="portals" aria-label="Accesos rápidos">
      ${portals.map((p, i) => `
        <a class="portal glass glass--interactive reveal" style="--i:${i + 1}" href="#${esc(p.id)}">
          <span class="portal__icon">${icon(p.icon)}</span>
          <span class="portal__text">
            <span class="portal__title">${esc(p.nav || p.title)}</span>
            ${p.subtitle ? `<span class="portal__sub">${esc(p.subtitle)}</span>` : ''}
          </span>
          ${icon('arrow', 'portal__arrow')}
        </a>`).join('')}
    </nav>` : ''}
  </section>`;
}
