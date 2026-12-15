// Carga de datos. Todo el contenido vive en /data:
//   config.json  → textos, secciones, redes, canciones, tema
//   books.json   → libros (manuales, importados del CSV o sincronizados de Goodreads)
//   generated/spotify.json → títulos y portadas obtenidos automáticamente al publicar

export const DRAFT_KEY = 'web-personal:draft';

async function getJSON(path, fallback) {
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.json();
  } catch {
    return fallback;
  }
}

/** Devuelve { config, books, spotifyMeta, preview } */
export async function loadData(base = '') {
  const params = new URLSearchParams(location.search);
  const wantsPreview = params.has('preview');

  const [config, books, spotifyMeta] = await Promise.all([
    getJSON(`${base}data/config.json`, null),
    getJSON(`${base}data/books.json`, { currentlyReading: [], read: [] }),
    getJSON(`${base}data/generated/spotify.json`, {}),
  ]);

  // Vista previa del panel de edición: usa el borrador guardado en este navegador
  if (wantsPreview) {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (draft?.config) return { config: draft.config, books: draft.books || books, spotifyMeta, preview: true };
    } catch { /* borrador corrupto: se ignora */ }
  }
  return { config, books, spotifyMeta, preview: false };
}
