// Mini librería de formularios del panel (sin dependencias)

/** h('div', {class:'x', onclick: fn}, hijo1, 'texto', ...) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

let uid = 0;

/**
 * Campo de formulario.
 * opts: { label, value, onInput(v), type, options:[[valor,etiqueta]], hint, placeholder, min, max, step, rows }
 */
export function field(opts) {
  const id = `f${++uid}`;
  const { label, value, onInput, type = 'text', options, hint, placeholder, min, max, step, rows = 3, wide } = opts;
  let input;
  if (type === 'textarea') {
    input = h('textarea', { id, rows, placeholder });
    input.value = value ?? '';
  } else if (type === 'select') {
    input = h('select', { id }, options.map(([v, t]) => h('option', { value: v }, t)));
    input.value = value ?? '';
  } else if (type === 'checkbox') {
    input = h('input', { id, type: 'checkbox' });
    input.checked = !!value;
  } else {
    input = h('input', { id, type, placeholder, min, max, step, autocomplete: 'off', spellcheck: type === 'text' ? 'true' : 'false' });
    input.value = value ?? '';
  }
  const read = () => (type === 'checkbox' ? input.checked : type === 'number' || type === 'range' ? (input.value === '' ? '' : +input.value) : input.value);
  input.addEventListener(type === 'checkbox' || type === 'select' ? 'change' : 'input', () => onInput?.(read()));

  if (type === 'checkbox') {
    return h('label', { class: 'f f--check', for: id }, input, h('span', {}, label), hint && h('small', {}, hint));
  }
  return h('div', { class: `f ${wide ? 'f--wide' : ''}` },
    h('label', { for: id }, label),
    input,
    hint && h('small', {}, hint));
}

/** Botón pequeño */
export const btn = (text, onclick, cls = '', title) => h('button', { type: 'button', class: `b ${cls}`, onclick, title, 'aria-label': title }, text);

/**
 * Editor de listas con reordenar / eliminar.
 * opts: { items, renderItem(item, index, refresh) → Node, create() → nuevo, addLabel, summary(item) → texto, onChange, empty }
 */
export function listEditor(opts) {
  const { items, renderItem, create, addLabel = 'Añadir', summary, onChange, empty = 'Lista vacía', open = -1 } = opts;
  const wrap = h('div', { class: 'list' });
  let openIdx = open;

  const draw = () => {
    wrap.innerHTML = '';
    if (!items.length) wrap.append(h('p', { class: 'list__empty' }, empty));
    items.forEach((item, i) => {
      const isOpen = openIdx === i;
      const row = h('div', { class: `list__item ${isOpen ? 'is-open' : ''}` },
        h('div', { class: 'list__bar' },
          h('button', { type: 'button', class: 'list__toggle', 'aria-expanded': String(isOpen), onclick: () => { openIdx = isOpen ? -1 : i; draw(); } },
            h('span', { class: 'list__caret', 'aria-hidden': 'true' }, '▸'),
            h('span', { class: 'list__summary' }, summary ? summary(item, i) : `Elemento ${i + 1}`)),
          h('span', { class: 'list__tools' },
            btn('↑', () => move(i, -1), 'b--icon', 'Subir'),
            btn('↓', () => move(i, 1), 'b--icon', 'Bajar'),
            btn('✕', () => remove(i), 'b--icon b--danger', 'Eliminar'))),
        isOpen ? h('div', { class: 'list__body' }, renderItem(item, i, () => { onChange?.(); draw(); })) : null);
      wrap.append(row);
    });
    if (create) {
      wrap.append(btn(`＋ ${addLabel}`, () => {
        items.push(create());
        openIdx = items.length - 1;
        onChange?.(); draw();
      }, 'b--add'));
    }
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    if (openIdx === i) openIdx = j; else if (openIdx === j) openIdx = i;
    onChange?.(); draw();
  };
  const remove = (i) => {
    if (!confirm('¿Eliminar este elemento?')) return;
    items.splice(i, 1);
    openIdx = -1;
    onChange?.(); draw();
  };
  draw();
  return wrap;
}

/** Aviso temporal */
export function toast(msg, kind = 'ok', ms = 3800) {
  let box = document.getElementById('toasts');
  if (!box) { box = h('div', { id: 'toasts', class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: `toast toast--${kind}` }, msg);
  box.append(t);
  setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 400); }, ms);
}

/** Redimensiona una imagen en el navegador antes de subirla (máx. lado en px). Devuelve base64 sin cabecera. */
export function resizeImage(file, maxSide = 900, quality = 0.86) {
  return new Promise((resolve, reject) => {
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
      const r = new FileReader();
      r.onload = () => resolve({ b64: String(r.result).split(',')[1], ext: file.type === 'image/gif' ? 'gif' : 'svg' });
      r.onerror = reject; r.readAsDataURL(file); return;
    }
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const webp = c.toDataURL('image/webp', quality);
      const ok = webp.startsWith('data:image/webp');
      resolve({ b64: (ok ? webp : c.toDataURL('image/jpeg', quality)).split(',')[1], ext: ok ? 'webp' : 'jpg' });
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error('No se pudo leer la imagen'));
    img.src = URL.createObjectURL(file);
  });
}
