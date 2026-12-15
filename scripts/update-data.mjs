#!/usr/bin/env node
// Se ejecuta en GitHub Actions antes de publicar (y lo puedes lanzar en local con `node scripts/update-data.mjs`).
//
// 1) Spotify: obtiene título y portada de cada canción con el oEmbed oficial → data/generated/spotify.json
// 3) Portadas: busca las que falten (Goodreads, Google Books, Open Library) y las guarda en books.json
// 2) Goodreads (opcional, si la sección de lectura tiene autoSync y goodreadsUserId):
//    lee el widget público de tus estanterías y añade a data/books.json los libros nuevos.
//
// Sin dependencias. Nunca hace fallar la publicación: si algo externo falla, avisa y sigue.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('..', import.meta.url);
const path = (p) => new URL(p, ROOT);
const readJSON = async (p, fb) => { try { return JSON.parse(await readFile(path(p), 'utf8')); } catch { return fb; } };
const writeJSON = (p, d) => writeFile(path(p), JSON.stringify(d, null, 2) + '\n');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = 'Mozilla/5.0 (personal-website data sync; GitHub Actions)';

const slug = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const bookKey = (b) => slug(`${(b.title || '').replace(/\s*\(.*\)\s*$/, '')}-${b.author || ''}`);

function parseSpotify(input) {
  const s = String(input ?? '').trim();
  let m = s.match(/^spotify:(track|album|playlist|episode|show|artist):([A-Za-z0-9]{22})$/)
    || s.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{22})/i);
  return m ? { type: m[1], id: m[2], url: `https://open.spotify.com/${m[1]}/${m[2]}` } : null;
}

/* ---------------- Spotify ---------------- */
async function updateSpotify(config) {
  const tracks = (config.sections || []).filter((s) => s.type === 'music')
    .flatMap((s) => (s.categories || []).flatMap((c) => c.tracks || []));
  const old = await readJSON('data/generated/spotify.json', {});
  const out = {};
  for (const t of tracks) {
    const sp = parseSpotify(t.url || t.uri);
    if (!sp || out[sp.id]) continue;
    try {
      const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(sp.url)}`, { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error(res.status);
      const d = await res.json();
      out[sp.id] = { title: d.title || old[sp.id]?.title || '', thumbnail: d.thumbnail_url || old[sp.id]?.thumbnail || '' };
    } catch (e) {
      if (old[sp.id]) out[sp.id] = old[sp.id];
      console.warn(`  · Spotify: sin datos para ${sp.url} (${e.message})`);
    }
    await sleep(150);
  }
  await mkdir(path('data/generated/'), { recursive: true });
  await writeJSON('data/generated/spotify.json', out);
  console.log(`✓ Spotify: ${Object.keys(out).length} canciones con metadatos`);
}

/* ---------------- Goodreads (widget público) ---------------- */
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: ' ' };
const decode = (s) => String(s ?? '')
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&([a-z#0-9]+);/gi, (m, k) => ENTITIES[k] ?? m)
  .replace(/\s+/g, ' ').trim();
const strip = (s) => decode(String(s ?? '').replace(/<[^>]*>/g, ' '));
const RATINGS = { 'did not like it': 1, 'it was ok': 2, 'liked it': 3, 'really liked it': 4, 'it was amazing': 5 };

/** El widget responde con JavaScript que contiene el HTML en una cadena: la extraemos sin ejecutar nada. */
function widgetHtml(js) {
  const m = js.match(/widget_code\s*=\s*(['"])([\s\S]*?)\1\s*;/);
  const raw = m ? m[2] : js;
  return raw
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\n/g, '\n').replace(/\\t/g, ' ')
    .replace(/\\(["'\/\\])/g, '$1');
}

function parseWidget(html) {
  const blocks = html.split(/<div[^>]+class="gr_custom_each_container[^"]*"/i).slice(1);
  return blocks.map((b) => {
    const img = b.match(/<img[^>]+src="([^"]+)"/i)?.[1] || '';
    const titleBlock = b.match(/class="gr_custom_title[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
    const authorBlock = b.match(/class="gr_custom_author[^"]*"[^>]*>([\s\S]*?)<\/div>/i)?.[1] || '';
    const title = strip(titleBlock) || decode(b.match(/<img[^>]+alt="([^"]+)"/i)?.[1] || b.match(/title="([^"]+)"/i)?.[1]);
    const author = strip(authorBlock).replace(/^by\s+/i, '');
    const ratingTitle = (b.match(/class="[^"]*staticStars[^"]*"[^>]*title="([^"]+)"/i)?.[1] || '').toLowerCase();
    const id = img.match(/\/(\d+)(?:\.[^/]*)?\._S[XY]\d+_/)?.[1] || img.match(/\/books\/\d+[a-z]?\/(\d+)/i)?.[1] || '';
    return {
      title,
      author,
      cover: /nophoto/.test(img) ? '' : img.replace(/\._S[XY]\d+_\./, '._SY475_.').replace(/^http:/, 'https:'),
      rating: RATINGS[ratingTitle] || 0,
      goodreadsId: id,
      url: id ? `https://www.goodreads.com/book/show/${id}` : '',
    };
  }).filter((x) => x.title);
}

async function fetchShelf(userId, shelf) {
  const params = new URLSearchParams({
    cover_position: 'left', cover_size: 'medium', num_books: '100', order: 'd', shelf,
    show_author: '1', show_cover: '1', show_rating: '1', show_review: '0', show_tags: '0', show_title: '1',
    sort: shelf === 'read' ? 'date_read' : 'date_added', widget_bg_transparent: 'true',
    widget_id: `w${Date.now()}${Math.floor(Math.random() * 1e6)}`, // id nuevo: Goodreads cachea por widget_id
  });
  const url = `https://www.goodreads.com/review/custom_widget/${userId}.shelf?${params}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} en la estantería "${shelf}"`);
  return parseWidget(widgetHtml(await res.text()));
}

async function syncGoodreads(config) {
  const sec = (config.sections || []).find((s) => s.type === 'reading' && s.autoSync && /^\d+$/.test(String(s.goodreadsUserId || '')));
  if (!sec) { console.log('· Goodreads: sincronización desactivada (actívala en el panel → Lectura)'); return; }

  const books = await readJSON('data/books.json', { currentlyReading: [], read: [] });
  books.read ??= []; books.currentlyReading ??= []; books.sync ??= {};
  const first = !books.sync.initialized;
  const today = new Date().toISOString().slice(0, 10);

  const [read, now] = await Promise.all([fetchShelf(sec.goodreadsUserId, 'read'), fetchShelf(sec.goodreadsUserId, 'currently-reading')]);
  if (!read.length && !now.length) throw new Error('el widget no devolvió libros (¿perfil privado o formato cambiado?)');

  const same = (a, b) => (a.goodreadsId && b.goodreadsId && a.goodreadsId === b.goodreadsId) || bookKey(a) === bookKey(b);
  let added = 0;

  for (const w of read) {
    const existing = books.read.find((b) => same(b, w));
    if (existing) { if (!existing.cover && w.cover) existing.cover = w.cover; continue; }
    // Primera sincronización: sin fecha (impórtalas con el CSV para tener fechas reales). Después: fecha de detección.
    books.read.push({ ...w, dateRead: first ? null : today, source: 'goodreads' });
    books.currentlyReading = books.currentlyReading.filter((b) => !same(b, w));
    added++;
  }
  // Leyendo ahora: añade los nuevos y retira los que vinieron de Goodreads y ya no están
  books.currentlyReading = books.currentlyReading.filter((b) => b.source !== 'goodreads' || now.some((w) => same(b, w)));
  for (const w of now) {
    if (!books.currentlyReading.some((b) => same(b, w))) books.currentlyReading.push({ title: w.title, author: w.author, cover: w.cover, goodreadsId: w.goodreadsId, url: w.url, progress: null, source: 'goodreads' });
  }
  books.sync = { initialized: true, lastRun: new Date().toISOString() };
  await writeJSON('data/books.json', books);
  console.log(`✓ Goodreads: ${read.length} leídos y ${now.length} en curso en el widget · ${added} nuevos añadidos`);
}

/* ---------------- Portadas de libros ---------------- */
// El CSV de Goodreads no trae portadas. Para cada libro sin portada se prueba, en orden:
//   1) la portada de su ficha de Goodreads (la misma que ves allí)
//   2) Google Books (por ISBN y, si no, por título + autor)
//   3) Open Library (por título + autor)
// Lo encontrado se guarda en data/books.json. Lo que no se encuentra se reintenta pasados 30 días.
const MAX_COVERS_PER_RUN = 80;

async function getText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es,en;q=0.8' }, redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function coverFromGoodreads(b) {
  if (!b.goodreadsId) return '';
  const html = await getText(`https://www.goodreads.com/book/show/${encodeURIComponent(b.goodreadsId)}`);
  const og = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1]
    || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)?.[1] || '';
  return /nophoto|no-cover|\/assets\//i.test(og) ? '' : decode(og);
}

async function coverFromGoogle(b) {
  const q = b.isbn ? `isbn:${b.isbn}` : `intitle:${b.title.replace(/\s*\(.*\)\s*$/, '')}${b.author ? ` inauthor:${b.author}` : ''}`;
  const d = JSON.parse(await getText(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=1`));
  const links = d.items?.[0]?.volumeInfo?.imageLinks || {};
  const u = links.thumbnail || links.smallThumbnail || '';
  return u.replace(/^http:/, 'https:').replace(/&edge=curl/, '');
}

async function coverFromOpenLibrary(b) {
  const params = new URLSearchParams({ title: b.title.replace(/\s*\(.*\)\s*$/, ''), limit: '1', fields: 'cover_i' });
  if (b.author) params.set('author', b.author);
  const d = JSON.parse(await getText(`https://openlibrary.org/search.json?${params}`));
  const id = d.docs?.[0]?.cover_i;
  return id ? `https://covers.openlibrary.org/b/id/${id}-L.jpg` : '';
}

async function fillCovers() {
  const books = await readJSON('data/books.json', null);
  if (!books) return;
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const pending = [...(books.currentlyReading || []), ...(books.read || [])]
    .filter((b) => b && b.title && !b.cover && !(b.coverChecked && b.coverChecked > monthAgo))
    .slice(0, MAX_COVERS_PER_RUN);
  if (!pending.length) { console.log('✓ Portadas: no falta ninguna'); return; }

  let found = 0;
  for (const b of pending) {
    let cover = '';
    for (const source of [coverFromGoodreads, coverFromGoogle, coverFromOpenLibrary]) {
      try { cover = await source(b); } catch { cover = ''; }
      if (cover) break;
      await sleep(250);
    }
    if (cover) { b.cover = cover; delete b.coverChecked; found++; }
    else b.coverChecked = today;
    await sleep(400);
  }
  await writeJSON('data/books.json', books);
  console.log(`✓ Portadas: ${found} encontradas de ${pending.length} revisadas`);
}

/* ---------------- Main ---------------- */
export { widgetHtml, parseWidget, parseSpotify, syncGoodreads, updateSpotify, fillCovers };

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const config = await readJSON('data/config.json', null);
  if (!config) { console.error('No se pudo leer data/config.json'); process.exit(1); }
  for (const [name, job] of [['Spotify', updateSpotify], ['Goodreads', syncGoodreads], ['Portadas', fillCovers]]) {
    try { await job(config); } catch (e) { console.warn(`⚠ ${name}: ${e.message}. Se mantiene lo que ya había.`); }
  }
}
