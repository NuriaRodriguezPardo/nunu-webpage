// Panel de administración: edita data/config.json y data/books.json con formularios,
// guarda un borrador en el navegador (vista previa en vivo) y publica en GitHub con un clic.
import { h, field, btn, toast, resizeImage } from './ui.js';
import { token, readFile, writeFile, whoami, toBase64 } from './github.js';
import { sectionEditor, newSection, TYPE_LABELS } from './editors.js';
import { booksEditor } from './books.js';
import { DRAFT_KEY } from '../data.js';
import { applyTheme, FONT_PRESETS } from '../theme.js';
import { debounce, safeUrl } from '../utils.js';

const FILES = { config: 'data/config.json', books: 'data/books.json' };
const DEFAULT_COLORS = { blush: '#F7B2B7', rose: '#F7717D', terracotta: '#BF655E', brown: '#86583E', ink: '#290E00', background: '#FFFBF8' };

const S = {
  data: null,            // { config, books } en edición
  base: { config: '', books: '' }, // texto tal y como se cargó (para detectar cambios)
  source: 'web',         // 'web' | 'github'
  tab: 'secciones',
  selected: 0,
};

const panel = document.getElementById('panel');
const statusEl = document.getElementById('status');
const frame = document.getElementById('preview-frame');
const json = (o) => JSON.stringify(o, null, 2) + '\n';
const repoCfg = () => ({ repo: S.data.config.admin?.repo || '', branch: S.data.config.admin?.branch || 'main' });
const dirtyFiles = () => Object.keys(FILES).filter((k) => json(S.data[k]) !== S.base[k]);

/* ---------- Carga ---------- */
async function load() {
  let config, books;
  const t = token.get();
  const local = await fetch('../data/config.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => null);
  const repo = local?.admin?.repo;

  if (t && repo && !repo.includes('TU-USUARIO')) {
    try {
      const branch = local.admin.branch || 'main';
      const [c, b] = await Promise.all([readFile(repo, branch, FILES.config), readFile(repo, branch, FILES.books)]);
      if (c) { config = JSON.parse(c.text); books = b ? JSON.parse(b.text) : { currentlyReading: [], read: [] }; S.source = 'github'; }
    } catch (e) { toast(`No se pudo leer de GitHub: ${e.message}. Uso la copia de la web.`, 'warn', 7000); }
  }
  if (!config) {
    config = local;
    books = await fetch('../data/books.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({ currentlyReading: [], read: [] }));
  }
  if (!config) { panel.innerHTML = '<p class="callout">No se pudo cargar data/config.json.</p>'; return; }

  S.base = { config: json(config), books: json(books) };
  S.data = { config, books };

  // ¿Borrador pendiente?
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (draft?.config && (json(draft.config) !== S.base.config || json(draft.books) !== S.base.books)) {
      const when = draft.savedAt ? new Date(draft.savedAt).toLocaleString('es-ES') : '';
      if (confirm(`Tienes cambios sin publicar${when ? ` (${when})` : ''}. ¿Quieres recuperarlos?`)) S.data = { config: draft.config, books: draft.books || books };
      else localStorage.removeItem(DRAFT_KEY);
    }
  } catch { /* nada */ }

  applyTheme(S.data.config.theme);
  render();
  updateStatus();
  saveDraft();
  reloadPreview();
}

/* ---------- Borrador y vista previa ---------- */
const reloadPreview = debounce(() => { try { frame?.contentWindow?.location.reload(); } catch { /* sin iframe */ } }, 500);

function saveDraft() {
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...S.data, savedAt: Date.now() }));
}

function changed(rerender = false) {
  saveDraft();
  updateStatus();
  reloadPreview();
  if (rerender) render();
}

function updateStatus() {
  const d = dirtyFiles();
  statusEl.textContent = d.length ? `● Cambios sin publicar (${d.length === 2 ? 'contenido y libros' : d[0] === 'books' ? 'libros' : 'contenido'})` : '✓ Todo publicado';
  statusEl.dataset.state = d.length ? 'dirty' : 'clean';
  document.getElementById('publish-btn').disabled = !d.length;
}

/* ---------- Campo de imagen con subida a GitHub ---------- */
function imageField(label, value, onInput, prefix = 'img') {
  const thumb = h('span', { class: 'thumb' });
  const setThumb = (v) => {
    const u = safeUrl(v);
    thumb.innerHTML = '';
    if (u) thumb.append(h('img', { src: /^https?:/.test(u) ? u : `../${u}`, alt: '' }));
  };
  const input = h('input', { type: 'text', value: value || '', placeholder: 'https://… o assets/uploads/…', 'aria-label': label });
  input.addEventListener('input', () => { onInput(input.value.trim()); setThumb(input.value); });
  const file = h('input', { type: 'file', accept: 'image/*', class: 'sr-only' });
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    if (!f) return;
    const { repo, branch } = repoCfg();
    if (!token.get() || !repo) { toast('Para subir imágenes conecta GitHub en la pestaña Publicación (o pega la URL de una imagen).', 'warn', 6000); return; }
    try {
      toast('Subiendo imagen…', 'info', 2000);
      const { b64, ext } = await resizeImage(f, prefix === 'avatar' ? 512 : 900);
      const name = `${prefix}-${Date.now().toString(36)}.${ext}`;
      const path = `assets/uploads/${name}`;
      await writeFile(repo, branch, path, b64, `🖼️ Subir imagen ${name}`);
      input.value = path; onInput(path); setThumb(path);
      toast('Imagen subida. Se verá en la web cuando publiques (1-2 min).');
    } catch (e) { toast(e.message, 'err', 7000); }
  });
  setThumb(value);
  const id = `up-${Math.random().toString(36).slice(2)}`;
  file.id = id;
  return h('div', { class: 'f f--wide f--image' },
    h('label', {}, label),
    h('div', { class: 'img-row' }, thumb, input, file, h('label', { class: 'b', for: id }, 'Subir…')));
}

const ctx = { changed, imageField };

/* ---------- Pestañas ---------- */
function render() {
  document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === S.tab)));
  panel.innerHTML = '';
  const views = { secciones: viewSections, libros: viewBooks, apariencia: viewLook, publicar: viewPublish };
  panel.append(views[S.tab]());
  panel.focus({ preventScroll: true });
}

function viewSections() {
  const secs = S.data.config.sections ??= [];
  if (S.selected >= secs.length) S.selected = Math.max(0, secs.length - 1);
  const typeSel = h('select', { 'aria-label': 'Tipo de sección nueva' }, Object.entries(TYPE_LABELS).map(([k, v]) => h('option', { value: k }, v)));
  typeSel.value = 'text';

  const list = h('ol', { class: 'sections' }, secs.map((s, i) => h('li', { class: `sections__item ${i === S.selected ? 'is-active' : ''} ${s.visible === false ? 'is-hidden' : ''}` },
    h('button', { type: 'button', class: 'sections__pick', onclick: () => { S.selected = i; render(); } },
      h('strong', {}, s.nav || s.title || s.name || s.id),
      h('small', {}, TYPE_LABELS[s.type] || s.type)),
    h('span', { class: 'sections__tools' },
      btn(s.visible === false ? '◌' : '◉', () => { s.visible = s.visible === false; changed(true); }, 'b--icon', s.visible === false ? 'Mostrar sección' : 'Ocultar sección'),
      btn('↑', () => { if (i > 0) { [secs[i - 1], secs[i]] = [secs[i], secs[i - 1]]; S.selected = i - 1; changed(true); } }, 'b--icon', 'Subir'),
      btn('↓', () => { if (i < secs.length - 1) { [secs[i + 1], secs[i]] = [secs[i], secs[i + 1]]; S.selected = i + 1; changed(true); } }, 'b--icon', 'Bajar'),
      btn('✕', () => {
        if (!confirm(`¿Eliminar la sección "${s.nav || s.title || s.id}"? (Si solo quieres esconderla, usa ◉)`)) return;
        secs.splice(i, 1); changed(true);
      }, 'b--icon b--danger', 'Eliminar sección')))));

  return h('div', { class: 'split' },
    h('div', { class: 'split__side' },
      h('h3', {}, 'Secciones'),
      h('p', { class: 'muted' }, 'El orden de esta lista es el de la web.'),
      list,
      h('div', { class: 'adder' }, typeSel, btn('Añadir', () => {
        secs.push(newSection(typeSel.value, secs.map((s) => s.id)));
        S.selected = secs.length - 1; changed(true);
      }, 'b--primary'))),
    h('div', { class: 'split__main' }, secs[S.selected] ? sectionEditor(secs[S.selected], ctx) : h('p', { class: 'muted' }, 'Añade una sección para empezar.')));
}

function viewBooks() {
  return h('div', {}, h('h3', {}, 'Libros'), booksEditor(S.data.books, ctx));
}

function viewLook() {
  const cfg = S.data.config;
  const theme = cfg.theme ??= {};
  theme.colors ??= { ...DEFAULT_COLORS };
  theme.glass ??= { blur: 18, opacity: 0.42 };
  cfg.site ??= {};
  const apply = () => { applyTheme(theme); changed(); };
  const names = { blush: 'Rosa claro', rose: 'Rosa intenso', terracotta: 'Terracota', brown: 'Marrón', ink: 'Marrón muy oscuro (texto)', background: 'Fondo (blanco roto)' };

  return h('div', {},
    h('h3', {}, 'Apariencia'),
    h('div', { class: 'swatches' }, Object.keys(DEFAULT_COLORS).map((k) => {
      const color = h('input', { type: 'color', value: theme.colors[k] || DEFAULT_COLORS[k], 'aria-label': names[k] });
      const hex = h('input', { type: 'text', value: theme.colors[k] || DEFAULT_COLORS[k], maxlength: 7, 'aria-label': `${names[k]} (hex)` });
      color.addEventListener('input', () => { hex.value = color.value.toUpperCase(); theme.colors[k] = hex.value; apply(); });
      hex.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(hex.value)) { color.value = hex.value; theme.colors[k] = hex.value.toUpperCase(); apply(); } });
      return h('div', { class: 'swatch' }, color, h('div', {}, h('strong', {}, names[k]), hex));
    })),
    btn('Restaurar paleta original', () => { theme.colors = { ...DEFAULT_COLORS }; apply(); render(); }),
    h('div', { class: 'grid2 mt' },
      field({ label: `Desenfoque del cristal (${theme.glass.blur}px)`, type: 'range', min: 0, max: 40, step: 1, value: theme.glass.blur, onInput: (v) => { theme.glass.blur = v; apply(); } }),
      field({ label: 'Transparencia del cristal', type: 'range', min: 0.1, max: 0.9, step: 0.02, value: theme.glass.opacity, onInput: (v) => { theme.glass.opacity = v; apply(); }, hint: 'Izquierda: más transparente' }),
      field({ label: 'Tipografías', type: 'select', value: theme.fonts || 'cormorant', options: Object.entries(FONT_PRESETS).map(([k, p]) => [k, p.label]), onInput: (v) => { theme.fonts = v; apply(); } }),
      h('div', {},
        field({ label: 'Destellos y estrellas', type: 'checkbox', value: theme.sparkles !== false, onInput: (v) => { theme.sparkles = v; apply(); } }),
        field({ label: 'Dragón en la sección de lectura', type: 'checkbox', value: theme.dragon !== false, onInput: (v) => { theme.dragon = v; apply(); } }))),
    h('h3', { class: 'mt' }, 'Datos para buscadores y previsualizaciones'),
    h('p', { class: 'muted' }, 'Lo que se ve al compartir tu enlace (Instagram, WhatsApp…).'),
    h('div', { class: 'grid2' },
      field({ label: 'Título de la web', value: cfg.site.title, onInput: (v) => { cfg.site.title = v; changed(); } }),
      field({ label: 'URL pública', type: 'url', value: cfg.site.url, onInput: (v) => { cfg.site.url = v.trim(); changed(); }, placeholder: 'https://tu-usuario.github.io/' }),
      field({ label: 'Descripción', type: 'textarea', rows: 2, value: cfg.site.description, onInput: (v) => { cfg.site.description = v; changed(); }, wide: true }),
      imageField('Imagen al compartir (1200×630 recomendado)', cfg.site.ogImage, (v) => { cfg.site.ogImage = v; changed(); }, 'og')));
}

function viewPublish() {
  const cfg = S.data.config;
  cfg.admin ??= { repo: '', branch: 'main' };
  const tok = h('input', { type: 'password', value: token.get(), placeholder: 'github_pat_…', autocomplete: 'off', 'aria-label': 'Token de GitHub' });
  const remember = h('input', { type: 'checkbox', checked: token.remembered(), id: 'remember' });
  const info = h('p', { class: 'muted' }, S.source === 'github' ? 'Datos cargados directamente desde GitHub.' : 'Datos cargados desde la web publicada.');
  const raw = h('textarea', { rows: 12, class: 'mono', 'aria-label': 'config.json' });
  raw.value = json(cfg);

  return h('div', {},
    h('h3', {}, 'Conexión con GitHub'),
    h('div', { class: 'callout' },
      h('p', {}, 'GitHub Pages es un alojamiento estático: no puede guardar nada por sí solo. Este panel guarda tus cambios haciendo un commit en tu repositorio con un ', h('strong', {}, 'token personal'), ' que solo vive en este navegador. Al recibir el commit, GitHub Actions vuelve a publicar la web (1-2 minutos).'),
      h('ol', {},
        h('li', {}, 'Abre ', h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener noreferrer' }, 'GitHub → Fine-grained token'), '.'),
        h('li', {}, 'Repository access: “Only select repositories” → tu repositorio de la web.'),
        h('li', {}, 'Permissions → Repository → Contents: “Read and write”. Nada más.'),
        h('li', {}, 'Pon una caducidad (p. ej. 90 días), genera y pégalo aquí.'))),
    h('div', { class: 'grid2' },
      field({ label: 'Repositorio (usuario/repositorio)', value: cfg.admin.repo, onInput: (v) => { cfg.admin.repo = v.trim(); changed(); }, placeholder: 'tu-usuario/tu-usuario.github.io' }),
      field({ label: 'Rama', value: cfg.admin.branch, onInput: (v) => { cfg.admin.branch = v.trim() || 'main'; changed(); } })),
    h('div', { class: 'f f--wide' }, h('label', {}, 'Token'), tok),
    h('label', { class: 'f f--check', for: 'remember' }, remember, h('span', {}, 'Recordar en este dispositivo'), h('small', {}, 'Si no, se olvida al cerrar la pestaña. Nunca lo actives en un ordenador compartido.')),
    h('div', { class: 'row' },
      btn('Guardar token y probar', async () => {
        token.set(tok.value.trim(), remember.checked);
        try {
          const r = await whoami(cfg.admin.repo);
          toast(r.canPush ? `Conectado a ${r.name} ✦` : `Conectado, pero el token no puede escribir en ${r.name}`, r.canPush ? 'ok' : 'warn', 6000);
        } catch (e) { toast(e.message, 'err', 7000); }
      }, 'b--primary'),
      btn('Olvidar token', () => { token.clear(); tok.value = ''; toast('Token eliminado de este navegador'); })),
    info,

    h('h3', { class: 'mt' }, 'Copias de seguridad'),
    h('div', { class: 'row' },
      btn('Descargar config.json', () => download('config.json', json(cfg))),
      btn('Descargar books.json', () => download('books.json', json(S.data.books))),
      btn('Descartar cambios sin publicar', () => {
        if (!confirm('¿Descartar todos los cambios sin publicar?')) return;
        localStorage.removeItem(DRAFT_KEY); location.reload();
      }, 'b--danger')),
    h('p', { class: 'muted' }, 'Sin token también puedes trabajar: descarga los JSON y súbelos a la carpeta data/ desde github.com (Add file → Upload files).'),

    h('details', { class: 'mt' },
      h('summary', {}, 'Edición avanzada de config.json'),
      raw,
      btn('Aplicar JSON', () => {
        try { S.data.config = JSON.parse(raw.value); applyTheme(S.data.config.theme); changed(true); toast('JSON aplicado'); }
        catch (e) { toast(`JSON no válido: ${e.message}`, 'err', 7000); }
      }, 'b--primary')));
}

function download(name, text) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: name });
  document.body.append(a); a.click(); a.remove();
}

/* ---------- Publicar ---------- */
async function publish() {
  const { repo, branch } = repoCfg();
  if (!token.get() || !repo || repo.includes('TU-USUARIO')) {
    S.tab = 'publicar'; render();
    toast('Primero conecta tu repositorio y tu token aquí.', 'warn', 6000);
    return;
  }
  const files = dirtyFiles();
  if (!files.length) return toast('No hay cambios que publicar.');
  const btnEl = document.getElementById('publish-btn');
  btnEl.disabled = true; btnEl.textContent = 'Publicando…';
  try {
    for (const k of files) {
      const remote = await readFile(repo, branch, FILES[k]);
      if (remote && remote.text !== S.base[k] && !confirm(`${FILES[k]} ha cambiado en GitHub desde que abriste el panel (por ejemplo, por la sincronización de Goodreads). ¿Sobrescribirlo con tu versión?`)) continue;
      const text = json(S.data[k]);
      await writeFile(repo, branch, FILES[k], toBase64(text), k === 'books' ? '📚 Actualizar libros' : '✦ Actualizar contenido', remote?.sha);
      S.base[k] = text;
    }
    saveDraft();
    updateStatus();
    toast('¡Publicado! La web se actualizará en 1-2 minutos ✦', 'ok', 6000);
  } catch (e) {
    toast(e.message, 'err', 8000);
  } finally {
    btnEl.textContent = 'Publicar';
    updateStatus();
  }
}

/* ---------- Arranque ---------- */
document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.addEventListener('click', () => { S.tab = b.dataset.tab; render(); }));
document.getElementById('publish-btn').addEventListener('click', publish);
document.getElementById('preview-toggle')?.addEventListener('click', () => document.body.classList.toggle('show-preview'));
addEventListener('beforeunload', (e) => { if (S.data && dirtyFiles().length) e.preventDefault(); });
load();
