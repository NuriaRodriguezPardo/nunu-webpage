// Integración oficial con Spotify: Embeds + iFrame API (sin reproductor no autorizado).
// - Sin sesión en Spotify, el embed reproduce un fragmento de 30 s.
// - Con sesión iniciada en el navegador, reproduce la canción completa.
// El script de Spotify solo se carga cuando alguien pulsa una canción (más rápido y sin cookies antes).

/** Acepta enlaces (con o sin /intl-xx/ y ?si=…), URIs spotify:track:… o un ID suelto. */
export function parseSpotify(input) {
  const s = String(input ?? '').trim();
  if (!s) return null;
  let m = s.match(/^spotify:(track|album|playlist|episode|show|artist):([A-Za-z0-9]{22})$/);
  if (!m) m = s.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{22})/i);
  if (!m && /^[A-Za-z0-9]{22}$/.test(s)) m = [s, 'track', s];
  if (!m) return null;
  const [, type, id] = m;
  return {
    type,
    id,
    uri: `spotify:${type}:${id}`,
    url: `https://open.spotify.com/${type}/${id}`,
    embed: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
  };
}

let controller = null;
let apiPromise = null;

function loadApi() {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 6000);
    window.onSpotifyIframeApiReady = (IFrameAPI) => { clearTimeout(timer); resolve(IFrameAPI); };
    const sc = document.createElement('script');
    sc.src = 'https://open.spotify.com/embed/iframe-api/v1';
    sc.async = true;
    sc.onerror = () => { clearTimeout(timer); reject(new Error('blocked')); };
    document.body.append(sc);
  });
  return apiPromise;
}

function plainIframe(host, sp) {
  host.innerHTML = `<iframe title="Reproductor de Spotify" src="${sp.embed}" height="152" loading="lazy"
    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`;
}

/** Abre el reproductor flotante con la canción indicada. */
export async function play(sp, onState) {
  const player = document.getElementById('player');
  const host = document.getElementById('spotify-embed');
  if (!player || !host || !sp) return;
  player.hidden = false;

  try {
    if (controller) {
      controller.loadUri(sp.uri);
      controller.play?.();
      return;
    }
    const IFrameAPI = await loadApi();
    await new Promise((resolve) => {
      IFrameAPI.createController(host, { uri: sp.uri, width: '100%', height: 152 }, (c) => {
        controller = c;
        c.addListener?.('ready', () => c.play?.());
        c.addListener?.('playback_update', (e) => onState?.(e.data));
        resolve();
      });
    });
  } catch {
    // Si la API no carga (bloqueadores, red…), usamos el embed normal
    const fresh = document.getElementById('spotify-embed') || host;
    plainIframe(fresh, sp);
  }
}

export function initPlayerChrome() {
  const player = document.getElementById('player');
  player?.querySelector('.player__close')?.addEventListener('click', () => {
    try { controller?.pause?.(); } catch { /* sin controlador */ }
    player.hidden = true;
  });
}
