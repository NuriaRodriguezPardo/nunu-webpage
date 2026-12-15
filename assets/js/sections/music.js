// Música: categorías (artistas) con tarjetas de canciones de Spotify
import { esc, safeUrl, ext } from '../utils.js';
import { icon } from '../icons.js';
import { BRANDS } from '../brands.js';
import { parseSpotify, play } from '../spotify.js';
import { head } from './common.js';

const spotifyIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${BRANDS.spotify.path}"/></svg>`;

function trackCard(t, cat, meta, i) {
  const sp = parseSpotify(t.url || t.uri);
  if (!sp) return '';
  const m = meta[sp.id] || {};
  const title = t.title || m.title || 'Canción de Spotify';
  const artist = t.artist || m.artist || cat.artist || '';
  const cover = safeUrl(t.cover || m.thumbnail);
  return `
  <li class="reveal" style="--i:${i % 8}">
    <article class="track glass glass--interactive" data-uri="${esc(sp.uri)}" data-id="${esc(sp.id)}" ${t.title ? 'data-has-title' : ''}>
      <button class="track__hit" type="button" aria-label="Reproducir ${esc(title)}${artist ? ` de ${esc(artist)}` : ''}"></button>
      <div class="track__art">
        <span class="track__vinyl" aria-hidden="true"></span>
        ${cover
          ? `<img src="${esc(cover)}" alt="" loading="lazy" decoding="async" width="300" height="300">`
          : `<span class="track__placeholder" aria-hidden="true">${icon('music')}</span>`}
        <span class="track__play" aria-hidden="true">${icon('play')}</span>
      </div>
      <div class="track__info">
        <h3 class="track__title">${esc(title)}</h3>
        ${artist ? `<p class="track__artist">${esc(artist)}</p>` : ''}
      </div>
      <a class="track__spotify" href="${esc(sp.url)}" ${ext} aria-label="Abrir ${esc(title)} en Spotify">${spotifyIcon}</a>
    </article>
  </li>`;
}

export function render(s, ctx) {
  const cats = (s.categories || []).filter((c) => c && c.title);
  const meta = ctx.spotifyMeta || {};
  return `
  <section class="section music" id="${esc(s.id)}">
    ${head(s)}
    ${cats.length ? `
    <div class="music__tabs glass reveal" role="tablist" aria-label="Categorías de música">
      ${cats.map((c, i) => `
        <button class="music__tab" role="tab" type="button" id="tab-${esc(s.id)}-${i}"
          aria-controls="panel-${esc(s.id)}-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(c.title)}
          <span class="music__count">${(c.tracks || []).length}</span></button>`).join('')}
    </div>
    ${cats.map((c, i) => `
      <div class="music__panel" role="tabpanel" id="panel-${esc(s.id)}-${i}" aria-labelledby="tab-${esc(s.id)}-${i}" ${i === 0 ? '' : 'hidden'}>
        ${c.description ? `<p class="music__desc">${esc(c.description)}</p>` : ''}
        ${(c.tracks || []).length
          ? `<ul class="music__grid" role="list">${c.tracks.map((t, j) => trackCard(t, c, meta, j)).join('')}</ul>`
          : `<p class="empty">Todavía no hay canciones aquí. Pega un enlace de Spotify desde el modo edición ✦</p>`}
      </div>`).join('')}
    <p class="music__note">Reproducción mediante el reproductor oficial de Spotify. Si no has iniciado sesión en Spotify en este navegador, se escucha un fragmento de 30 segundos.</p>
    ` : `<p class="empty">Añade una categoría desde el modo edición ✦</p>`}
  </section>`;
}

export function mount(el) {
  // Pestañas accesibles (clic + flechas)
  const tabs = [...el.querySelectorAll('.music__tab')];
  const select = (tab, focus = false) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      const panel = el.querySelector(`#${t.getAttribute('aria-controls')}`);
      if (panel) {
        panel.hidden = !on;
        if (on) panel.querySelectorAll('.reveal').forEach((r) => r.classList.add('is-visible'));
      }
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

  // Reproducir al pulsar una tarjeta
  el.addEventListener('click', (e) => {
    if (e.target.closest('.track__spotify')) return; // ese enlace abre Spotify
    const card = e.target.closest('.track');
    if (!card) return;
    document.querySelectorAll('.track.is-playing').forEach((c) => c.classList.remove('is-playing'));
    card.classList.add('is-playing');
    play(parseSpotify(card.dataset.uri), (state) => {
      document.querySelectorAll('.track.is-playing').forEach((c) => c.classList.toggle('is-paused', !!state?.isPaused));
    });
  });

  // Títulos/portadas que falten: intento directo con oEmbed de Spotify (si el navegador lo permite)
  el.querySelectorAll('.track:not([data-has-title])').forEach(async (card) => {
    if (!card.querySelector('.track__placeholder') && card.querySelector('.track__title').textContent !== 'Canción de Spotify') return;
    try {
      const url = `https://open.spotify.com/oembed?url=${encodeURIComponent(parseSpotify(card.dataset.uri).url)}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const d = await res.json();
      if (d.title) card.querySelector('.track__title').textContent = d.title;
      const ph = card.querySelector('.track__placeholder');
      if (d.thumbnail_url && ph) ph.outerHTML = `<img src="${esc(d.thumbnail_url)}" alt="" loading="lazy">`;
    } catch { /* sin conexión o bloqueado: se queda el marcador */ }
  });
}
