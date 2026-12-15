// Guardado en GitHub mediante la API oficial (contents API).
// El token NUNCA se guarda en el repositorio: vive solo en el navegador de quien edita
// (sessionStorage por defecto, localStorage si marcas "recordar en este dispositivo").

const TOKEN_KEY = 'web-personal:gh-token';
const API = 'https://api.github.com';

export const token = {
  get: () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '',
  set(value, remember) {
    this.clear();
    if (!value) return;
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, value);
  },
  clear() { sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); },
  remembered: () => !!localStorage.getItem(TOKEN_KEY),
};

function headers(extra = {}) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.get()}`,
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra,
  };
}

const validRepo = (repo) => /^[\w.-]+\/[\w.-]+$/.test(repo || '');

async function check(res) {
  if (res.ok) return res;
  let msg = `${res.status}`;
  try { msg = (await res.json()).message || msg; } catch { /* sin cuerpo */ }
  const hints = {
    401: 'El token no es válido o ha caducado.',
    403: 'El token no tiene permiso de escritura en este repositorio (Contents: Read and write).',
    404: 'No se encuentra el repositorio o el archivo. Revisa "usuario/repositorio" y la rama.',
    409: 'El archivo cambió en GitHub mientras editabas. Recarga el panel y vuelve a aplicar el cambio.',
    422: 'GitHub rechazó el contenido.',
  };
  const err = new Error(hints[res.status] ? `${hints[res.status]} (${msg})` : msg);
  err.status = res.status;
  throw err;
}

// Base64 seguro para UTF-8 (tildes, eñes, emojis…)
export function toBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const fromBase64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), (c) => c.charCodeAt(0)));

/** Lee un archivo del repo. Devuelve { text, sha } o null si no existe. */
export async function readFile(repo, branch, path) {
  if (!validRepo(repo)) throw new Error('Repositorio no válido. Formato: usuario/repositorio');
  const res = await fetch(`${API}/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`, { headers: headers(), cache: 'no-store' });
  if (res.status === 404) return null;
  await check(res);
  const d = await res.json();
  return { text: fromBase64(d.content), sha: d.sha };
}

/** Crea o actualiza un archivo (un commit). contentB64 ya en base64. */
export async function writeFile(repo, branch, path, contentB64, message, sha) {
  if (!validRepo(repo)) throw new Error('Repositorio no válido. Formato: usuario/repositorio');
  const body = { message, content: contentB64, branch };
  if (sha) body.sha = sha;
  const res = await fetch(`${API}/repos/${repo}/contents/${path}`, {
    method: 'PUT', headers: headers({ 'Content-Type': 'application/json' }), body: JSON.stringify(body),
  });
  await check(res);
  const d = await res.json();
  return d.content?.sha;
}

/** Comprueba token + repo y devuelve info básica. */
export async function whoami(repo) {
  const res = await fetch(`${API}/repos/${repo}`, { headers: headers() });
  await check(res);
  const d = await res.json();
  return { name: d.full_name, canPush: !!d.permissions?.push, pages: d.has_pages, defaultBranch: d.default_branch };
}
