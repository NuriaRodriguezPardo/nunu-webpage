// Navegación flotante de cristal con indicador animado y resaltado de la sección visible.
import { esc } from './utils.js';
import { icon } from './icons.js';

export function buildNav(sections) {
  const dock = document.getElementById('dock');
  if (!dock) return;
  const items = sections.filter((s) => s.nav);
  if (items.length < 2) { dock.innerHTML = ''; return; }

  dock.innerHTML = `<span class="dock__pill" aria-hidden="true"></span>` + items
    .map((s) => `<a class="dock__link" href="#${esc(s.id)}" data-target="${esc(s.id)}">${icon(s.icon)}<span>${esc(s.nav)}</span></a>`)
    .join('');

  const pill = dock.querySelector('.dock__pill');
  const links = [...dock.querySelectorAll('.dock__link')];

  const setActive = (id) => {
    links.forEach((a) => {
      const on = a.dataset.target === id;
      a.setAttribute('aria-current', on ? 'true' : 'false');
      if (on) {
        pill.style.left = `${a.offsetLeft}px`;
        pill.style.width = `${a.offsetWidth}px`;
        if (dock.scrollWidth > dock.clientWidth) a.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      }
    });
  };

  // Sección visible → enlace activo
  const targets = items.map((s) => document.getElementById(s.id)).filter(Boolean);
  const visible = new Map();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => visible.set(e.target.id, e.intersectionRatio));
    const best = [...visible.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] > 0) setActive(best[0]);
  }, { threshold: [0, 0.15, 0.3, 0.5, 0.75], rootMargin: '-10% 0px -35% 0px' });
  targets.forEach((t) => io.observe(t));

  links.forEach((a) => a.addEventListener('click', () => setActive(a.dataset.target)));
  setActive(items[0].id);
  addEventListener('resize', () => {
    const cur = links.find((a) => a.getAttribute('aria-current') === 'true');
    if (cur) setActive(cur.dataset.target);
  });

  // En móvil, el dock se esconde al bajar y reaparece al subir
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    dock.classList.toggle('is-hidden', y > lastY && y > 200);
    lastY = y;
  }, { passive: true });
}
