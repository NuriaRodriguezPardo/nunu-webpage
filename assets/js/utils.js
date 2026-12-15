// Utilidades compartidas (web pública y panel de administración)

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapa texto para insertarlo en HTML de forma segura. */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** Solo deja pasar enlaces http(s), mailto y rutas relativas. Evita javascript: y similares. */
export function safeUrl(url) {
  const u = String(url ?? '').trim();
  if (!u) return '';
  if (/^(https?:|mailto:)/i.test(u)) return u;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ''; // cualquier otro esquema: fuera
  return u; // ruta relativa (assets/img/…)
}

/** Crea un elemento a partir de una cadena HTML. */
export function html(str) {
  const t = document.createElement('template');
  t.innerHTML = str.trim();
  return t.content.firstElementChild;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function debounce(fn, ms = 200) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Atributos para enlaces externos seguros. */
export const ext = 'target="_blank" rel="noopener noreferrer"';

/**
 * Markdown mínimo para textos editables:
 * párrafos (línea en blanco), **negrita**, *cursiva*, [texto](url) y saltos de línea.
 */
export function miniMarkdown(src) {
  return String(src ?? '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      let s = esc(p);
      s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => {
        const href = safeUrl(u.replace(/&amp;/g, '&'));
        return href ? `<a href="${esc(href)}" ${ext}>${t}</a>` : t;
      });
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
      return `<p>${s.replace(/\n/g, '<br>')}</p>`;
    })
    .join('');
}

/** Fecha legible en español: "12 mar 2026". */
export function fmtDate(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-ES', opts).replace('.', '');
}

/** Identificador seguro a partir de un texto. */
export const slug = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'seccion';

/** Clave para detectar libros repetidos (título + autor normalizados). */
export const bookKey = (b) => slug(`${(b.title || '').replace(/\s*\(.*\)\s*$/, '')}-${b.author || ''}`);
