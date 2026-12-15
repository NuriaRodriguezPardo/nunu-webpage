// Editores de cada tipo de sección
import { h, field, btn, listEditor, toast } from './ui.js';
import { BRANDS } from '../brands.js';
import { ICON_NAMES } from '../icons.js';
import { parseSpotify } from '../spotify.js';
import { slug } from '../utils.js';

export const TYPE_LABELS = {
  hero: 'Portada / presentación',
  links: 'Redes y enlaces',
  reading: 'Lectura (Goodreads)',
  music: 'Música (Spotify)',
  text: 'Texto libre',
  cards: 'Tarjetas (series, viajes, proyectos…)',
};

export function newSection(type, existingIds) {
  const base = { hero: 'inicio', links: 'enlaces', reading: 'lectura', music: 'musica', text: 'sobre-mi', cards: 'favoritos' }[type];
  let id = base; let n = 2;
  while (existingIds.includes(id)) id = `${base}-${n++}`;
  const common = { id, type, visible: true, nav: TYPE_LABELS[type].split(' ')[0], icon: 'sparkle', title: 'Nuevo título', subtitle: '' };
  switch (type) {
    case 'hero': return { ...common, icon: 'home', nav: 'Inicio', name: 'Tu nombre', handle: '', description: '', quote: '', quoteAuthor: '', avatar: '' };
    case 'links': return { ...common, items: [] };
    case 'reading': return { ...common, icon: 'book', goodreadsUrl: '', goodreadsUserId: '', autoSync: false, ctaTitle: 'Mi estantería en Goodreads', ctaText: 'Algo se mueve detrás del cristal…' };
    case 'music': return { ...common, icon: 'music', categories: [] };
    case 'text': return { ...common, icon: 'pen', nav: 'Sobre mí', body: '', image: '' };
    case 'cards': return { ...common, icon: 'heart', nav: 'Favoritos', items: [] };
    default: return common;
  }
}

const ICON_OPTIONS = ICON_NAMES.map((n) => [n, n]);

/** Campos comunes a todas las secciones */
function commonFields(s, ctx) {
  const ch = () => ctx.changed();
  return h('div', { class: 'grid2' },
    field({ label: 'Texto en el menú', value: s.nav, onInput: (v) => { s.nav = v; ch(); }, hint: 'Vacío = no aparece en el menú' }),
    field({ label: 'Icono', type: 'select', value: s.icon, options: ICON_OPTIONS, onInput: (v) => { s.icon = v; ch(); } }),
    s.type !== 'hero' && field({ label: 'Título', value: s.title, onInput: (v) => { s.title = v; ch(); }, hint: 'Escribe *palabra* para destacarla en cursiva rosa' }),
    s.type !== 'hero' && field({ label: 'Subtítulo', value: s.subtitle, onInput: (v) => { s.subtitle = v; ch(); } }),
    field({ label: 'Identificador (ancla #)', value: s.id, onInput: (v) => { s.id = slug(v); ch(); }, hint: 'Aparece en la URL: tuweb/#' + (s.id || '') }),
  );
}

function hero(s, ctx) {
  const ch = () => ctx.changed();
  return h('div', {},
    h('div', { class: 'grid2' },
      field({ label: 'Nombre o usuario', value: s.name, onInput: (v) => { s.name = v; ch(); } }),
      field({ label: 'Arroba / subtítulo pequeño', value: s.handle, onInput: (v) => { s.handle = v; ch(); }, placeholder: '@tu_usuario' })),
    field({ label: 'Descripción', type: 'textarea', value: s.description, onInput: (v) => { s.description = v; ch(); } }),
    h('div', { class: 'grid2' },
      field({ label: 'Frase o cita', type: 'textarea', rows: 2, value: s.quote, onInput: (v) => { s.quote = v; ch(); } }),
      field({ label: 'Autor/a de la cita', value: s.quoteAuthor, onInput: (v) => { s.quoteAuthor = v; ch(); } })),
    ctx.imageField('Foto de perfil (opcional)', s.avatar, (v) => { s.avatar = v; ch(); }, 'avatar'),
  );
}

function links(s, ctx) {
  const ch = () => ctx.changed();
  s.items ??= [];
  const platforms = [...Object.entries(BRANDS).map(([k, b]) => [k, b.name]), ['mail', 'Correo'], ['web', 'Web / otro enlace']];
  return h('div', {},
    h('h4', {}, 'Enlaces'),
    listEditor({
      items: s.items,
      addLabel: 'Añadir red o enlace',
      create: () => ({ platform: 'instagram', label: '', description: '', url: '' }),
      summary: (it) => `${it.label || BRANDS[it.platform]?.name || 'Enlace'} — ${it.url || 'sin URL'}`,
      onChange: ch,
      renderItem: (it, i, refresh) => h('div', { class: 'grid2' },
        field({ label: 'Plataforma (icono)', type: 'select', value: it.platform, options: platforms, onInput: (v) => { it.platform = v; refresh(); } }),
        field({ label: 'Nombre visible', value: it.label, placeholder: BRANDS[it.platform]?.name, onInput: (v) => { it.label = v; ch(); } }),
        field({ label: 'URL', type: 'url', value: it.url, placeholder: 'https://… o mailto:…', onInput: (v) => { it.url = v.trim(); ch(); }, wide: true }),
        field({ label: 'Descripción corta (opcional)', value: it.description, onInput: (v) => { it.description = v; ch(); }, wide: true })),
    }));
}

function reading(s, ctx) {
  const ch = () => ctx.changed();
  return h('div', {},
    h('div', { class: 'grid2' },
      field({ label: 'Enlace a tu perfil de Goodreads', type: 'url', value: s.goodreadsUrl, onInput: (v) => { s.goodreadsUrl = v.trim(); ch(); }, wide: true, placeholder: 'https://www.goodreads.com/user/show/12345678-tu-nombre' }),
      field({ label: 'Título del botón del dragón', value: s.ctaTitle, onInput: (v) => { s.ctaTitle = v; ch(); } }),
      field({ label: 'Texto del botón del dragón', value: s.ctaText, onInput: (v) => { s.ctaText = v; ch(); } })),
    h('div', { class: 'callout' },
      h('strong', {}, 'Sincronización automática (experimental)'),
      h('p', {}, 'Goodreads retiró su API en 2020 y sus feeds RSS en octubre de 2026. Si la activas, cada día GitHub Actions lee el widget público de tus estanterías y añade a "Libros" los que terminaste (con la fecha en que los detecta). Si Goodreads lo cambia, simplemente deja de añadir libros: tu web sigue funcionando con lo que ya tienes.'),
      h('div', { class: 'grid2' },
        field({ label: 'ID numérico de Goodreads', value: s.goodreadsUserId, placeholder: '12345678', onInput: (v) => { s.goodreadsUserId = v.replace(/\D/g, ''); ch(); }, hint: 'Es el número de la URL de tu perfil' }),
        field({ label: 'Activar sincronización diaria', type: 'checkbox', value: s.autoSync, onInput: (v) => { s.autoSync = v; ch(); } }))),
    h('p', { class: 'muted' }, 'Los libros se gestionan en la pestaña “Libros”.'));
}

async function oembed(url) {
  try {
    const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

function music(s, ctx) {
  const ch = () => ctx.changed();
  s.categories ??= [];
  return h('div', {},
    h('h4', {}, 'Categorías'),
    listEditor({
      items: s.categories,
      addLabel: 'Añadir categoría',
      create: () => ({ id: `cat-${Date.now().toString(36)}`, title: 'Nueva categoría', artist: '', description: '', tracks: [] }),
      summary: (c) => `${c.title || 'Sin título'} · ${(c.tracks || []).length} canciones`,
      onChange: ch,
      open: s.categories.length === 1 ? 0 : -1,
      renderItem: (c, ci, refresh) => {
        c.tracks ??= [];
        const input = h('input', { type: 'text', placeholder: 'Pega aquí el enlace de Spotify (Compartir → Copiar enlace)', 'aria-label': 'Enlace de Spotify' });
        const add = async () => {
          const urls = input.value.split(/\s+/).filter(Boolean);
          let added = 0;
          for (const u of urls) {
            const sp = parseSpotify(u);
            if (!sp) { toast(`No parece un enlace de Spotify: ${u}`, 'err'); continue; }
            if (c.tracks.some((t) => parseSpotify(t.url)?.id === sp.id)) { toast('Esa canción ya está en esta categoría', 'warn'); continue; }
            const track = { url: sp.url };
            const meta = await oembed(sp.url);
            if (meta?.title) track.title = meta.title;
            c.tracks.push(track); added++;
          }
          if (added) { input.value = ''; toast(`Añadida${added > 1 ? 's' : ''} ${added} canción${added > 1 ? 'es' : ''} ✦`); refresh(); }
        };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        const others = s.categories.filter((o) => o !== c);
        return h('div', {},
          h('div', { class: 'grid2' },
            field({ label: 'Nombre de la categoría', value: c.title, onInput: (v) => { c.title = v; ch(); } }),
            field({ label: 'Artista por defecto', value: c.artist, onInput: (v) => { c.artist = v; ch(); }, hint: 'Se muestra si la canción no indica artista' }),
            field({ label: 'Descripción (opcional)', value: c.description, onInput: (v) => { c.description = v; ch(); }, wide: true })),
          h('div', { class: 'adder' }, input, btn('Añadir canción', add, 'b--primary')),
          h('small', { class: 'muted' }, 'Puedes pegar varios enlaces separados por espacios. También vale spotify:track:…'),
          listEditor({
            items: c.tracks,
            empty: 'Sin canciones todavía',
            summary: (t) => `${t.title || 'Canción'}${t.artist ? ' · ' + t.artist : ''}`,
            onChange: ch,
            renderItem: (t, ti, refreshT) => h('div', { class: 'grid2' },
              field({ label: 'Enlace de Spotify', value: t.url, onInput: (v) => { t.url = v.trim(); ch(); }, wide: true, hint: parseSpotify(t.url) ? '✓ Enlace válido' : '⚠ Enlace no reconocido' }),
              field({ label: 'Título (opcional, se obtiene solo)', value: t.title, onInput: (v) => { t.title = v; ch(); } }),
              field({ label: 'Artista (opcional)', value: t.artist, placeholder: c.artist, onInput: (v) => { t.artist = v; ch(); } }),
              ctx.imageField('Portada (opcional, se obtiene sola al publicar)', t.cover, (v) => { t.cover = v; ch(); }, 'cover'),
              others.length ? field({
                label: 'Mover a otra categoría', type: 'select', value: '',
                options: [['', '—'], ...others.map((o) => [o.id, o.title])],
                onInput: (v) => {
                  const dest = s.categories.find((o) => o.id === v);
                  if (!dest) return;
                  dest.tracks ??= [];
                  dest.tracks.push(...c.tracks.splice(ti, 1));
                  toast(`Movida a ${dest.title}`); refresh();
                },
              }) : null),
          }));
      },
    }));
}

function text(s, ctx) {
  const ch = () => ctx.changed();
  return h('div', {},
    field({ label: 'Texto', type: 'textarea', rows: 8, value: s.body, onInput: (v) => { s.body = v; ch(); }, hint: 'Línea en blanco = nuevo párrafo · **negrita** · *cursiva* · [enlace](https://…)' }),
    ctx.imageField('Imagen (opcional)', s.image, (v) => { s.image = v; ch(); }, 'img'),
    field({ label: 'Descripción de la imagen (accesibilidad)', value: s.imageAlt, onInput: (v) => { s.imageAlt = v; ch(); } }));
}

function cards(s, ctx) {
  const ch = () => ctx.changed();
  s.items ??= [];
  return h('div', {},
    h('h4', {}, 'Tarjetas'),
    listEditor({
      items: s.items,
      addLabel: 'Añadir tarjeta',
      create: () => ({ title: 'Nueva tarjeta', text: '', tag: '', image: '', url: '' }),
      summary: (it) => it.title || 'Tarjeta',
      onChange: ch,
      renderItem: (it) => h('div', { class: 'grid2' },
        field({ label: 'Título', value: it.title, onInput: (v) => { it.title = v; ch(); } }),
        field({ label: 'Etiqueta pequeña', value: it.tag, onInput: (v) => { it.tag = v; ch(); }, placeholder: 'Serie, viaje, juego…' }),
        field({ label: 'Texto', type: 'textarea', rows: 2, value: it.text, onInput: (v) => { it.text = v; ch(); }, wide: true }),
        field({ label: 'Enlace (opcional)', type: 'url', value: it.url, onInput: (v) => { it.url = v.trim(); ch(); } }),
        ctx.imageField('Imagen (opcional)', it.image, (v) => { it.image = v; ch(); }, 'card')),
    }));
}

const EDITORS = { hero, links, reading, music, text, cards };

export function sectionEditor(s, ctx) {
  return h('div', { class: 'editor' },
    h('div', { class: 'editor__head' },
      h('span', { class: 'chip' }, TYPE_LABELS[s.type] || s.type),
      field({ label: 'Visible en la web', type: 'checkbox', value: s.visible !== false, onInput: (v) => { s.visible = v; ctx.changed(true); } })),
    commonFields(s, ctx),
    (EDITORS[s.type] || (() => h('p', {}, 'Tipo de sección sin editor visual. Edítala en data/config.json.')))(s, ctx));
}
