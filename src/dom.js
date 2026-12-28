/** h('div', { class: 'x', onclick }, ...children) */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on')) el.addEventListener(name.slice(2), value);
    else if (value === true) el.setAttribute(name, '');
    else if (value !== false && value != null) el.setAttribute(name, value);
  }
  el.append(...children.filter((c) => c != null));
  return el;
}

/** One half of a figure: a heading, artwork that fills the space, and controls in a strip of fixed height. */
export const half = (title, sub, art, ...under) =>
  h('div', { class: 'half' }, h('div', { class: 'half-head' }, h('h3', {}, title), h('p', {}, sub)), h('div', { class: 'half-art' }, ...[art].flat()), h('div', { class: 'half-under' }, ...under));

export function figure(root, halves, foot = 'Concept illustration') {
  root.append(h('div', { class: 'halves' }, ...halves), h('p', { class: 'figure-foot' }, foot));
}

export function slider({ label, min, max, step, value, format, oninput }) {
  const out = h('output', {}, format(value));
  const input = h('input', { type: 'range', min, max, step, value });
  const show = () => { out.textContent = format(+input.value); input.setAttribute('aria-valuetext', out.textContent); };
  input.addEventListener('input', () => { show(); oninput(+input.value); });
  show();
  return { el: h('label', { class: 'slider' }, h('span', {}, label, out), input), input, get value() { return +input.value; }, set(v) { input.value = v; show(); } };
}

/** Calls down/up while a control is held with a pointer, Space or Enter. */
export function hold(el, down, up) {
  let held = false, since = 0, timer = 0;
  const start = () => { if (held) return; held = true; since = performance.now(); clearTimeout(timer); down(); };
  // A quick tap still holds the key for a moment, so it visibly moves
  const end = () => { if (!held) return; held = false; timer = setTimeout(up, Math.max(0, 140 - (performance.now() - since))); };
  el.addEventListener('pointerdown', (e) => { if (e.button) return; el.setPointerCapture?.(e.pointerId); start(); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) el.addEventListener(type, end);
  el.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } });
  el.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); end(); } });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

/** Redraws an SVG string at the true width of its box, so text keeps its size on phones. */
export function plot(draw) {
  const el = h('div', { class: 'plot', 'aria-hidden': 'true' });
  let width = 0;
  const redraw = () => { if (width) el.innerHTML = draw(width); };
  new ResizeObserver(([entry]) => { const w = Math.round(entry.contentRect.width); if (w && w !== width) { width = w; redraw(); } }).observe(el);
  return { el, redraw };
}

export const mm = (v) => `${v.toFixed(2)} mm`;
export const FULL = 3.5; // mm of travel
