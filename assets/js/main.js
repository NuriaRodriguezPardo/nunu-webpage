// Punto de entrada: carga datos → aplica tema → pinta secciones → activa efectos.
import { loadData } from './data.js';
import { applyTheme } from './theme.js';
import { html, slug } from './utils.js';
import { SECTION_TYPES } from './sections/index.js';
import { buildNav } from './nav.js';
import { observeReveals, initGlassPointer, initStars } from './effects.js';
import { initPlayerChrome } from './spotify.js';

async function boot() {
  const main = document.getElementById('contenido');
  const { config, books, spotifyMeta, preview } = await loadData();

  if (!config) {
    main.innerHTML = '<p class="empty" style="margin:30vh auto;max-width:30rem">No se ha podido cargar <code>data/config.json</code>. Si estás abriendo el archivo directamente, usa un servidor local (ver README).</p>';
    return;
  }

  applyTheme(config.theme);
  initStars(config.theme?.sparkles !== false);

  // Secciones visibles, con id único y tipo conocido
  const used = new Set();
  const sections = (config.sections || [])
    .filter((s) => s && s.visible !== false && SECTION_TYPES[s.type])
    .map((s) => {
      let id = slug(s.id || s.nav || s.title || s.type);
      while (used.has(id)) id += '-2';
      used.add(id);
      return { ...s, id };
    });

  const ctx = { config, books, spotifyMeta, sections };
  main.innerHTML = '';
  for (const s of sections) {
    const mod = SECTION_TYPES[s.type];
    try {
      const el = html(mod.render(s, ctx));
      main.append(el);
      mod.mount?.(el, s, ctx);
    } catch (err) {
      console.warn(`No se pudo mostrar la sección "${s.id}"`, err);
    }
  }

  buildNav(sections);
  observeReveals(main);
  initGlassPointer();
  initPlayerChrome();

  const hero = sections.find((s) => s.type === 'hero');
  const footerName = document.getElementById('footer-name');
  if (footerName) footerName.textContent = hero?.name || config.site?.title || '';
  if (config.site?.title && !preview) document.title = config.site.title;

  if (preview) {
    document.body.append(html('<div class="preview-badge" role="status">Vista previa del borrador · no publicado</div>'));
    // El panel de edición avisa cuando hay cambios para refrescar
    addEventListener('message', (e) => { if (e.origin === location.origin && e.data === 'reload-preview') location.reload(); });
  }

  // Si se llega con #seccion en la URL, ir a ella tras pintar
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

boot();
