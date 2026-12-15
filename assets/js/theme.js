// Aplica el tema guardado en data/config.json → theme
// (si un valor no existe, se usan los de assets/css/tokens.css)

const COLOR_VARS = {
  blush: '--c-blush',
  rose: '--c-rose',
  terracotta: '--c-terracotta',
  brown: '--c-brown',
  ink: '--c-ink',
  background: '--c-bg',
};

export const FONT_PRESETS = {
  cormorant: {
    label: 'Cormorant + Manrope (elegante)',
    display: '"Cormorant Garamond", Georgia, serif',
    body: '"Manrope", system-ui, sans-serif',
    href: null, // ya se cargan en index.html
  },
  fraunces: {
    label: 'Fraunces + DM Sans (cálida)',
    display: '"Fraunces", Georgia, serif',
    body: '"DM Sans", system-ui, sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500&family=DM+Sans:wght@400;500;600;700&display=swap',
  },
  cinzel: {
    label: 'Cinzel + Nunito Sans (fantasía clásica)',
    display: '"Cinzel", Georgia, serif',
    body: '"Nunito Sans", system-ui, sans-serif',
    href: 'https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600&family=Nunito+Sans:wght@400;600;700&display=swap',
  },
};

const isHex = (v) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(v || ''));

export function applyTheme(theme = {}, root = document.documentElement) {
  const { colors = {}, glass = {}, fonts } = theme;
  for (const [key, cssVar] of Object.entries(COLOR_VARS)) {
    if (isHex(colors[key])) root.style.setProperty(cssVar, colors[key]);
    else root.style.removeProperty(cssVar);
  }
  if (Number.isFinite(+glass.blur)) root.style.setProperty('--glass-blur', `${Math.max(0, Math.min(40, +glass.blur))}px`);
  if (Number.isFinite(+glass.opacity)) root.style.setProperty('--glass-opacity', String(Math.max(0.05, Math.min(0.95, +glass.opacity))));

  const preset = FONT_PRESETS[fonts] || FONT_PRESETS.cormorant;
  root.style.setProperty('--font-display', preset.display);
  root.style.setProperty('--font-body', preset.body);
  if (preset.href && !document.querySelector(`link[data-font="${fonts}"]`)) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = preset.href; l.dataset.font = fonts;
    document.head.append(l);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && isHex(colors.background)) meta.content = colors.background;

  root.classList.toggle('no-sparkles', theme.sparkles === false);
  root.classList.toggle('no-dragon', theme.dragon === false);
}
