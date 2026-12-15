// El dragón tras el cristal.
// Tres capas: (1) la silueta del dragón DETRÁS del cristal, que el desenfoque convierte en sombra;
// (2) el panel de cristal; (3) las puntas de las garras que lo ATRAVIESAN, con grietas y esquirlas.

// Generador pseudoaleatorio con semilla: grietas idénticas en cada visita
function rng(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

/** Grietas radiales irregulares alrededor de un punto. */
function cracks(cx, cy, seed, rays = 7, reach = 46) {
  const r = rng(seed);
  let main = '';
  let fine = '';
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + r() * 0.6;
    const len = reach * (0.45 + r() * 0.75);
    let x = cx, y = cy, ang = a;
    let d = `M${cx.toFixed(1)} ${(cy).toFixed(1)}`;
    const steps = 3 + Math.floor(r() * 3);
    for (let k = 0; k < steps; k++) {
      ang += (r() - 0.5) * 0.7;
      const seg = len / steps;
      x += Math.cos(ang) * seg; y += Math.sin(ang) * seg * 0.82;
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      if (r() > 0.6) { // ramita
        const b = ang + (r() > 0.5 ? 0.9 : -0.9);
        const bl = seg * (0.5 + r() * 0.6);
        fine += `M${x.toFixed(1)} ${y.toFixed(1)} L${(x + Math.cos(b) * bl).toFixed(1)} ${(y + Math.sin(b) * bl).toFixed(1)} `;
      }
    }
    main += d + ' ';
  }
  // anillo de fractura concéntrico, roto
  const ring = [];
  const rr = reach * 0.32;
  for (let i = 0; i < 9; i++) {
    if (r() > 0.7) continue;
    const a0 = (i / 9) * Math.PI * 2, a1 = a0 + 0.5 + r() * 0.2;
    const k = rr * (0.85 + r() * 0.3);
    ring.push(`M${(cx + Math.cos(a0) * k).toFixed(1)} ${(cy + Math.sin(a0) * k * 0.82).toFixed(1)} L${(cx + Math.cos(a1) * k).toFixed(1)} ${(cy + Math.sin(a1) * k * 0.82).toFixed(1)}`);
  }
  return { main, fine: fine + ring.join(' ') };
}

// Puntos de perforación (coordenadas del viewBox 0 0 320 280)
const HOLES = [
  { x: 132, y: 104, rot: 16, s: 0.9, seed: 11 },
  { x: 186, y: 90, rot: 6, s: 1.05, seed: 29 },
  { x: 238, y: 104, rot: -4, s: 0.95, seed: 47 },
];

// Garra: base gruesa que sale del agujero y se curva como una cimitarra hasta una punta afilada
const TALON = 'M-11 0 C-10 22 -12 46 -19 68 C-22 77 -24 83 -23 88 C-12 76 3 50 11 0 C5 -4 -5 -4 -11 0 Z';

/** Agujero irregular (borde mellado). */
function hole(seed) {
  const r = rng(seed + 3);
  const pts = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const k = 0.75 + r() * 0.45;
    pts.push(`${(Math.cos(a) * 15 * k).toFixed(1)} ${(Math.sin(a) * 6.5 * k).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/** Arañazo: cuña fina que se estrecha (la garra bajó raspando en diagonal). */
function gouge(x0, y0, x1, y1, w) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  const mx = (x0 + x1) / 2 + nx * 4, my = (y0 + y1) / 2 + ny * 4;
  return `M${x0} ${y0} Q${(mx + nx * w).toFixed(1)} ${(my + ny * w).toFixed(1)} ${x1} ${y1} Q${(mx - nx * w * 0.2).toFixed(1)} ${(my - ny * w * 0.2).toFixed(1)} ${x0} ${y0} Z`;
}

function front() {
  const crackPaths = HOLES.map((h) => cracks(h.x, h.y, h.seed, 8, 54));
  return `
  <svg class="dragon__front" viewBox="0 0 320 280" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="dg-talon" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color:var(--c-ink)"/>
        <stop offset=".5" style="stop-color:color-mix(in srgb, var(--c-ink) 78%, var(--c-brown))"/>
        <stop offset=".85" style="stop-color:color-mix(in srgb, var(--c-brown) 70%, var(--c-blush))"/>
        <stop offset="1" style="stop-color:color-mix(in srgb, var(--c-blush) 60%, #fff)"/>
      </linearGradient>
      <linearGradient id="dg-sheen" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/>
        <stop offset=".7" style="stop-color:var(--c-blush)" stop-opacity=".55"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
      <filter id="dg-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>
    </defs>

    <!-- Arañazos en el cristal -->
    <g class="dragon__scratches">
      ${HOLES.map((h, i) => {
        const x0 = h.x + 46 - i * 4, y0 = h.y - 74 + i * 6;
        return `<path class="scratch scratch--shadow" d="${gouge(x0, y0, h.x + 4, h.y - 10, 3.2)}"/>
                <path class="scratch" d="${gouge(x0, y0, h.x + 4, h.y - 10, 2.4)}"/>
                <path class="scratch scratch--fine" d="M${x0 + 9} ${y0 + 6} L${h.x + 14} ${h.y - 24}"/>`;
      }).join('')}
    </g>

    <!-- Grietas -->
    <g class="dragon__cracks">
      ${crackPaths.map((c) => `<path class="crack crack--shadow" d="${c.main}"/><path class="crack" d="${c.main}"/><path class="crack crack--fine" d="${c.fine}"/>`).join('')}
    </g>

    <!-- Garras atravesando el cristal -->
    ${HOLES.map((h, i) => `
    <g class="talon" style="--d:${i * 70}ms" transform="translate(${h.x} ${h.y}) rotate(${h.rot}) scale(${h.s})">
      <path class="talon__shadow" d="${TALON}" transform="translate(9 7)" filter="url(#dg-soft)"/>
      <path class="talon__hole" d="${hole(h.seed)}"/>
      <g class="talon__tip">
        <path d="${TALON}" fill="url(#dg-talon)"/>
        <path d="M2 4 C1 26 -6 52 -18 78" fill="none" stroke="url(#dg-sheen)" stroke-width="3"/>
        <path class="talon__shine" d="M7 4 C5 28 -4 54 -17 80"/>
        <path class="talon__ridge" d="M-9 14 C-3 12 3 12 8 15 M-10 28 C-4 26 1 26 6 29"/>
      </g>
      <path class="talon__rim" d="M-15 -1 C-9 -7 9 -7 15 -1"/>
      <path class="talon__rim talon__rim--low" d="M-13 2 C-6 7 6 7 13 2"/>
    </g>`).join('')}

    <!-- Esquirlas -->
    <g class="dragon__shards">
      <path d="M96 126 l10 -4 l-3 11 z"/><path d="M160 132 l8 2 l-7 7 z"/>
      <path d="M214 70 l9 -6 l1 10 z"/><path d="M266 130 l-8 -3 l3 10 z"/>
      <path d="M174 60 l5 -8 l4 9 z"/><path d="M118 82 l6 -2 l-1 6 z"/>
    </g>
    <g class="dragon__glints">
      <path d="M152 66 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 z"/>
      <path d="M262 84 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 l4 -1.5 z"/>
    </g>
  </svg>`;
}

function behind() {
  // Silueta difusa: dedos que bajan hacia los agujeros, cabeza en sombra y un ojo encendido
  const fingers = HOLES.map((h, i) => {
    const sx = 250 + i * 34, sy = -30;
    return `<path d="M${sx - 18} ${sy} C${sx - 30} ${h.y - 60} ${h.x - 24} ${h.y - 36} ${h.x - 14} ${h.y + 4} L${h.x + 14} ${h.y + 4} C${h.x + 22} ${h.y - 36} ${sx + 12} ${h.y - 70} ${sx + 20} ${sy} Z"/>
            <ellipse cx="${(h.x + sx) / 2 + 6}" cy="${h.y / 2 - 4}" rx="17" ry="14"/>`;
  }).join('');
  return `
  <svg class="dragon__behind" viewBox="0 0 320 280" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="dg-eye" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#FFE3B0"/>
        <stop offset=".45" style="stop-color:var(--c-rose)"/>
        <stop offset="1" style="stop-color:var(--c-terracotta)" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <g class="dragon__body">
      <path d="M340 168 C300 160 262 178 246 206 C228 214 206 234 204 262 C236 252 270 258 292 286 L340 286 Z"/>
      <path d="M300 170 C308 140 322 120 342 108 C326 140 322 156 318 172 Z"/>
      <path d="M262 186 C262 168 268 156 278 146 C274 164 274 176 276 188 Z"/>
      ${fingers}
      <path d="M290 -40 L360 -40 L360 70 C336 46 296 30 262 18 Z"/>
    </g>
    <g class="dragon__eye">
      <ellipse cx="256" cy="226" rx="28" ry="15" fill="url(#dg-eye)"/>
      <ellipse cx="256" cy="226" rx="11" ry="6.5" fill="#FFE9C7"/>
      <ellipse class="dragon__pupil" cx="256" cy="226" rx="2" ry="6" style="fill:var(--c-ink)"/>
    </g>
  </svg>`;
}

/** Botón de Goodreads con el dragón. */
export function dragonPortal({ href, title, text, attrs }) {
  return `
  <div class="dragon reveal">
    ${behind()}
    <a class="dragon__glass glass" href="${href}" ${attrs}>
      <span class="dragon__kicker">Goodreads</span>
      <span class="dragon__title">${title}</span>
      <span class="dragon__text">${text}</span>
      <span class="dragon__cta">Entrar en la biblioteca
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></span>
    </a>
    ${front()}
  </div>`;
}
