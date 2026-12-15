// Lectura: leyendo ahora + terminados por año + dragón de Goodreads
import { esc, safeUrl, ext, fmtDate, bookKey } from '../utils.js';
import { head } from './common.js';
import { dragonPortal } from './dragon.js';

function cover(b, size = 'M') {
  const c = safeUrl(b.cover) || (b.isbn ? `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(b.isbn)}-${size}.jpg?default=false` : '');
  const fallback = `<span class="book__spine" aria-hidden="true"><span>${esc(b.title)}</span></span>`;
  return c
    ? `<img src="${esc(c)}" alt="" loading="lazy" decoding="async" data-t="${esc(b.title)}">`
    : fallback;
}

const stars = (n) => (n > 0 ? `<span class="book__stars" aria-label="${n} de 5 estrellas">${'★'.repeat(n)}<span aria-hidden="true">${'★'.repeat(5 - n)}</span></span>` : '');

function bookLink(b) {
  return safeUrl(b.url) || (b.title ? `https://www.goodreads.com/search?q=${encodeURIComponent(`${b.title} ${b.author || ''}`)}` : '');
}

function readingNow(list) {
  if (!list.length) return `<p class="empty empty--soft">Ahora mismo no hay ningún libro abierto… o el dragón se lo ha llevado.</p>`;
  return `<ul class="now__list" role="list">${list.map((b) => {
    const p = Number.isFinite(+b.progress) && b.progress !== '' && b.progress !== null ? Math.max(0, Math.min(100, Math.round(+b.progress))) : null;
    const href = bookLink(b);
    return `
    <li class="now__item">
      <a class="now__cover book-cover" ${href ? `href="${esc(href)}" ${ext}` : ''} aria-label="${esc(b.title)}">${cover(b, 'M')}</a>
      <div class="now__info">
        <p class="now__title">${esc(b.title)}</p>
        ${b.author ? `<p class="now__author">${esc(b.author)}</p>` : ''}
        ${p !== null
          ? `<div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Progreso de lectura">
               <span class="progress__bar" style="--p:${p}%"></span></div>
             <p class="progress__label">${p}% leído</p>`
          : `<p class="progress__label progress__label--open">En curso</p>`}
      </div>
    </li>`;
  }).join('')}</ul>`;
}

function grid(list) {
  if (!list.length) return `<p class="empty">No hay libros terminados en este periodo… todavía.</p>`;
  return `<ul class="shelf" role="list">${list.map((b, i) => {
    const href = bookLink(b);
    const tag = href ? 'a' : 'div';
    return `
    <li class="reveal" style="--i:${i % 8}">
      <${tag} class="book" ${href ? `href="${esc(href)}" ${ext}` : ''}>
        <span class="book-cover">${cover(b)}</span>
        <span class="book__title">${esc(b.title)}</span>
        ${b.author ? `<span class="book__author">${esc(b.author)}</span>` : ''}
        <span class="book__meta">${b.dateRead ? `<time datetime="${esc(b.dateRead)}">${esc(fmtDate(b.dateRead))}</time>` : ''}${stars(+b.rating || 0)}</span>
      </${tag}>
    </li>`;
  }).join('')}</ul>`;
}

export function render(s, ctx) {
  const books = ctx.books || {};
  const now = books.currentlyReading || [];
  const seen = new Set();
  const read = (books.read || [])
    .filter((b) => b && b.title && !b.hidden)
    .filter((b) => { const k = bookKey(b); if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => String(b.dateRead || '').localeCompare(String(a.dateRead || '')));

  const thisYear = new Date().getFullYear();
  const byYear = new Map();
  for (const b of read) {
    const y = b.dateRead ? String(b.dateRead).slice(0, 4) : 'sin-fecha';
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(b);
  }
  const main = [String(thisYear), String(thisYear - 1)];
  const older = [...byYear.keys()].filter((y) => !main.includes(y)).sort((a, b) => (a === 'sin-fecha' ? 1 : b === 'sin-fecha' ? -1 : b.localeCompare(a)));
  const tabs = [...main, ...older];
  const label = (y) => (y === 'sin-fecha' ? 'Sin fecha' : y);

  const gr = safeUrl(s.goodreadsUrl);
  const portal = dragonPortal({
    href: esc(gr || 'https://www.goodreads.com/'),
    attrs: `${ext} aria-label="${esc(s.ctaTitle || 'Mi perfil en Goodreads')} (se abre en una pestaña nueva)"`,
    title: esc(s.ctaTitle || 'Mi estantería en Goodreads'),
    text: esc(s.ctaText || 'Algo se mueve detrás del cristal…'),
  });

  return `
  <section class="section reading" id="${esc(s.id)}">
    ${head(s)}
    <div class="reading__top">
      <div class="now glass reveal">
        <p class="now__label"><span class="now__flame" aria-hidden="true"></span>Leyendo ahora</p>
        ${readingNow(now)}
      </div>
      ${portal}
    </div>

    <div class="years reveal">
      <div class="years__bar" role="tablist" aria-label="Libros terminados por año">
        ${tabs.map((y, i) => `
          <button class="years__tab" role="tab" type="button" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"
            id="yt-${esc(y)}" aria-controls="yp-${esc(y)}">${label(y)} <span>${(byYear.get(y) || []).length}</span></button>`).join('')}
      </div>
    </div>
    ${tabs.map((y, i) => `
      <div class="years__panel" role="tabpanel" id="yp-${esc(y)}" aria-labelledby="yt-${esc(y)}" ${i === 0 ? '' : 'hidden'}>
        <p class="years__count">${(byYear.get(y) || []).length} ${(byYear.get(y) || []).length === 1 ? 'libro terminado' : 'libros terminados'}${y === 'sin-fecha' ? '' : ` en ${y}`}</p>
        ${grid(byYear.get(y) || [])}
      </div>`).join('')}
  </section>`;
}

export function mount(el) {
  // Portada que no carga → lomo dibujado con el título
  el.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName !== 'IMG' || !img.closest('.book-cover')) return;
    const spine = document.createElement('span');
    spine.className = 'book__spine';
    const t = document.createElement('span');
    t.textContent = img.dataset.t || '';
    spine.append(t);
    img.replaceWith(spine);
  }, true);

  const tabs = [...el.querySelectorAll('.years__tab')];
  const select = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
      const p = el.querySelector(`#${CSS.escape(t.getAttribute('aria-controls'))}`);
      if (p) { p.hidden = !on; if (on) p.querySelectorAll('.reveal').forEach((r) => r.classList.add('is-visible')); }
    });
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) { e.preventDefault(); select(tabs[(i + d + tabs.length) % tabs.length], true); }
    });
  });

  // El ojo del dragón sigue al cursor (sutil)
  const dragon = el.querySelector('.dragon');
  const pupil = el.querySelector('.dragon__pupil');
  if (dragon && pupil && matchMedia('(hover: hover)').matches) {
    dragon.addEventListener('pointermove', (e) => {
      const r = dragon.getBoundingClientRect();
      const dx = ((e.clientX - r.left) / r.width - 0.8) * 7;
      pupil.setAttribute('cx', String(256 + Math.max(-6, Math.min(6, dx))));
    });
  }
}
