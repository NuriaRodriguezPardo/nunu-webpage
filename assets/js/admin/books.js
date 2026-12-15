// Gestión de libros: leyendo ahora, terminados y la importación del CSV de Goodreads
import { h, field, btn, listEditor, toast } from './ui.js';
import { bookKey } from '../utils.js';

const today = () => new Date().toISOString().slice(0, 10);

/** Parser CSV (comillas, comas y saltos de línea dentro de campos). */
export function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim()));
  return body.map((r) => Object.fromEntries(head.map((k, i) => [k.trim(), (r[i] ?? '').trim()])));
}

const cleanIsbn = (v) => String(v || '').replace(/[^0-9Xx]/g, '');
const grDate = (v) => (v && /^\d{4}\/\d{2}\/\d{2}$/.test(v) ? v.replace(/\//g, '-') : '');

/** Convierte el CSV de "My Books → Import and export" de Goodreads y lo fusiona con los libros actuales. */
export function importGoodreadsCSV(text, books) {
  const rows = parseCSV(text);
  if (!rows.length || !('Title' in rows[0]) || !('Exclusive Shelf' in rows[0])) {
    throw new Error('Este archivo no parece la exportación de Goodreads (faltan columnas Title / Exclusive Shelf).');
  }
  const index = new Map();
  [...books.read, ...books.currentlyReading].forEach((b) => {
    index.set(bookKey(b), b);
    if (b.goodreadsId) index.set(`gr:${b.goodreadsId}`, b);
  });
  let addedRead = 0, addedNow = 0, updated = 0;

  for (const r of rows) {
    const shelf = r['Exclusive Shelf'];
    if (shelf !== 'read' && shelf !== 'currently-reading') continue;
    const data = {
      title: r.Title,
      author: r.Author,
      isbn: cleanIsbn(r.ISBN13) || cleanIsbn(r.ISBN),
      rating: +r['My Rating'] || 0,
      goodreadsId: r['Book Id'],
      url: r['Book Id'] ? `https://www.goodreads.com/book/show/${r['Book Id']}` : '',
    };
    const existing = index.get(`gr:${data.goodreadsId}`) || index.get(bookKey(data));
    if (shelf === 'read') {
      const dateRead = grDate(r['Date Read']);
      // Si estaba en "Leyendo ahora", ya lo has terminado: sale de esa lista
      const wasReading = existing && books.currentlyReading.includes(existing);
      if (wasReading) books.currentlyReading.splice(books.currentlyReading.indexOf(existing), 1);

      if (existing && books.read.includes(existing)) {
        // Goodreads manda en fecha y valoración; lo que pusiste a mano (portada, enlace…) se conserva
        let changed = false;
        if (dateRead && existing.dateRead !== dateRead) { existing.dateRead = dateRead; changed = true; }
        if (data.rating && existing.rating !== data.rating) { existing.rating = data.rating; changed = true; }
        for (const [k, v] of Object.entries(data)) if (v && !existing[k]) { existing[k] = v; changed = true; }
        if (changed) updated++;
      } else {
        const { progress, ...rest } = wasReading ? existing : {};
        books.read.push({ ...rest, ...data, dateRead: dateRead || null });
        index.set(`gr:${data.goodreadsId}`, books.read[books.read.length - 1]);
        index.set(bookKey(data), books.read[books.read.length - 1]);
        addedRead++;
      }
    } else if (!existing) {
      books.currentlyReading.push({ ...data, progress: null });
      addedNow++;
    }
  }
  return { addedRead, addedNow, updated, total: rows.length };
}

function bookFields(b, ctx, { reading = false } = {}) {
  const ch = () => ctx.changed();
  return h('div', { class: 'grid2' },
    field({ label: 'Título', value: b.title, onInput: (v) => { b.title = v; ch(); } }),
    field({ label: 'Autor/a', value: b.author, onInput: (v) => { b.author = v; ch(); } }),
    reading
      ? field({ label: `Progreso (%)`, type: 'number', min: 0, max: 100, value: b.progress ?? '', onInput: (v) => { b.progress = v === '' ? null : Math.max(0, Math.min(100, v)); ch(); }, hint: 'Déjalo vacío para mostrar solo “En curso”' })
      : field({ label: 'Fecha en que lo terminaste', type: 'date', value: b.dateRead || '', onInput: (v) => { b.dateRead = v || null; ch(); } }),
    !reading && field({ label: 'Valoración', type: 'select', value: String(b.rating || 0), options: [['0', 'Sin valorar'], ['1', '★'], ['2', '★★'], ['3', '★★★'], ['4', '★★★★'], ['5', '★★★★★']], onInput: (v) => { b.rating = +v; ch(); } }),
    field({ label: 'ISBN (para la portada automática)', value: b.isbn, onInput: (v) => { b.isbn = v.replace(/[^0-9Xx]/g, ''); ch(); } }),
    field({ label: 'Enlace al libro (Goodreads u otro)', type: 'url', value: b.url, onInput: (v) => { b.url = v.trim(); ch(); } }),
    ctx.imageField('Portada (opcional; si no, se usa la del ISBN)', b.cover, (v) => { b.cover = v; ch(); }, 'book'),
    !reading && field({ label: 'Ocultar en la web', type: 'checkbox', value: b.hidden, onInput: (v) => { b.hidden = v; ch(); } }));
}

export function booksEditor(books, ctx) {
  books.read ??= []; books.currentlyReading ??= [];
  const root = h('div', {});
  const draw = () => {
    books.read.sort((a, b) => String(b.dateRead || '').localeCompare(String(a.dateRead || '')));
    root.innerHTML = '';

    const fileInput = h('input', { type: 'file', accept: '.csv,text/csv', class: 'sr-only', id: 'csv-input' });
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files?.[0];
      if (!f) return;
      try {
        const res = importGoodreadsCSV(await f.text(), books);
        toast(`Importados: ${res.addedRead} terminados, ${res.addedNow} en curso, ${res.updated} actualizados ✦`);
        ctx.changed(); draw();
      } catch (e) { toast(e.message, 'err', 7000); }
    });

    root.append(
      h('div', { class: 'callout' },
        h('strong', {}, 'Importar desde Goodreads'),
        h('p', {}, 'En Goodreads: My Books → Import and export → Export Library. Descarga el CSV y súbelo aquí: se añaden tus libros con su fecha de lectura y valoración. Puedes repetirlo cuando quieras; no se duplican.'),
        fileInput,
        h('label', { for: 'csv-input', class: 'b b--primary' }, 'Elegir CSV de Goodreads')),

      h('h4', {}, `Leyendo ahora (${books.currentlyReading.length})`),
      listEditor({
        items: books.currentlyReading,
        addLabel: 'Añadir libro en curso',
        create: () => ({ title: '', author: '', progress: null }),
        summary: (b) => `${b.title || 'Sin título'}${b.progress != null && b.progress !== '' ? ` · ${b.progress}%` : ''}`,
        onChange: () => ctx.changed(),
        renderItem: (b, i) => h('div', {},
          bookFields(b, ctx, { reading: true }),
          btn('✓ Marcar como terminado hoy', () => {
            books.currentlyReading.splice(i, 1);
            const { progress, ...rest } = b;
            books.read.unshift({ ...rest, dateRead: today() });
            toast('¡Un libro más para la biblioteca! ✦');
            ctx.changed(); draw();
          }, 'b--primary')),
      }),

      h('h4', {}, `Terminados (${books.read.length})`),
      listEditor({
        items: books.read,
        addLabel: 'Añadir libro terminado',
        create: () => ({ title: '', author: '', dateRead: today(), rating: 0 }),
        summary: (b) => `${b.dateRead || 'sin fecha'} · ${b.title || 'Sin título'}${b.author ? ' — ' + b.author : ''}${b.hidden ? ' (oculto)' : ''}`,
        onChange: () => ctx.changed(),
        renderItem: (b) => bookFields(b, ctx),
      }),
    );
  };
  draw();
  return root;
}
