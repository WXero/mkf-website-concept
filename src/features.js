import { drawKey } from './keycap.js';
import { FULL, figure, h, half, hold, mm, plot, slider } from './dom.js';
import { rapidTriggerPlot } from './rapid-trigger.js';

const ACT = 1.7; // mm, MKF default actuation point
const SENS = 0.35; // mm, MKF default Rapid Trigger sensitivity
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/** Eases a value towards its target and reports every step. */
function glide(onchange, speed = 18) {
  let value = 0, target = 0, frame = 0, last = 0;
  const tick = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    value += (target - value) * (1 - Math.exp(-speed * dt));
    if (Math.abs(target - value) < 0.002) value = target;
    frame = value === target ? 0 : requestAnimationFrame(tick);
    onchange(value);
  };
  return {
    to(next) {
      target = next;
      if (reduced.matches) { value = next; onchange(value); }
      else if (!frame && value !== target) { last = performance.now(); frame = requestAnimationFrame(tick); }
    },
    jump(next) { cancelAnimationFrame(frame); frame = 0; value = target = next; onchange(value); },
  };
}

/** A key that can be held with a pointer, Space or Enter. */
function keyButton(key, name, down, up, width = 380) {
  const el = h('button', { type: 'button', class: 'key-button', 'aria-label': name, style: `max-width:${width}px` }, key.el);
  hold(el, down, up);
  return el;
}

const FIGURES = {
  actuation(root) {
    let point = ACT, travel = 0, sens = SENS;
    const key = drawKey({ instruments: true, label: 'W' });
    const state = h('p', { class: 'muted', role: 'status' }, 'Hold the key');
    const show = () => {
      const on = travel >= point;
      key.set({ travel: travel / FULL, level: point / FULL, on });
      const text = on ? 'Registered' : travel > 0 ? 'Not registered yet' : 'Hold the key';
      if (state.textContent !== text) state.textContent = text;
    };
    const move = glide((v) => { travel = v; show(); });
    const rapid = plot((w) => rapidTriggerPlot(w, point, sens));
    const actuation = slider({ label: 'Actuation point', min: 0.2, max: 3, step: 0.05, value: ACT, format: mm, oninput: (v) => { point = v; show(); rapid.redraw(); } });
    const sensitivity = slider({ label: 'Rapid Trigger sensitivity', min: 0.1, max: 1, step: 0.05, value: SENS, format: mm, oninput: (v) => { sens = v; rapid.redraw(); } });
    show();
    figure(root, [
      half('Choose the actuation point', 'Set when a press registers', keyButton(key, 'Hold to press the W key', () => move.to(FULL), () => move.to(0)), state, actuation.el),
      half('Rapid Trigger', 'Trigger and reset follow key movement', rapid.el,
        h('div', { class: 'legend muted' }, h('span', {}, h('i'), 'Press'), h('span', {}, h('i', { class: 'hollow' }), 'Release'), h('span', {}, 'Movement, not a fixed reset point')), sensitivity.el),
    ], 'Concept illustration · Starts from the MKF defaults: 1.70 mm actuation, 0.35 mm Rapid Trigger sensitivity');
  },

  commands(root) {
    const SHALLOW = 0.3, DEEP = 0.85; // share of travel, for illustration
    const stages = [['Starting Trigger', 'Command A'], ['Bottom In', 'Command B'], ['Bottom Out', 'Command C'], ['BounceBack', 'Command D']];
    const rows = stages.map(([name, command]) => h('li', {}, h('span', {}, name), h('span', { class: 'muted' }, command)));
    const key = drawKey({ label: 'F' });
    let before = 0, clear = 0;
    const fire = (i) => {
      rows.forEach((r, j) => r.classList.toggle('on', i === j));
      clearTimeout(clear);
      if (i === 3) clear = setTimeout(() => rows[3].classList.remove('on'), 700);
    };
    const update = (v) => {
      if (before < SHALLOW && v >= SHALLOW) fire(0);
      if (before < DEEP && v >= DEEP) fire(1);
      if (before > DEEP && v <= DEEP) fire(2);
      if (before > SHALLOW && v <= SHALLOW) fire(3);
      before = v;
      key.set({ travel: v, on: v >= SHALLOW });
      travel.set(v * FULL);
    };
    const travel = slider({ label: 'Key travel', min: 0, max: FULL, step: 0.05, value: 0, format: mm, oninput: (v) => move.jump(v / FULL) });
    const move = glide(update, 5);
    figure(root, [
      half('One key. Four command stages.', 'Hold and release, or drag the travel', keyButton(key, 'Hold to press the F key', () => move.to(1), () => move.to(0)), travel.el),
      half('Press and release', 'Assign commands across the press and release', h('ol', { class: 'stages' }, ...rows)),
    ], 'Concept illustration · Trigger points and commands are examples');
  },

  'long-press'(root) {
    const key = drawKey({ label: 'E' });
    const chips = Array.from({ length: 5 }, () => h('span', { class: 'chip' }, 'E'));
    const move = glide((v) => key.set({ travel: v, on: v > 0.45 }));
    let timers = [];
    const start = () => {
      timers.forEach(clearTimeout);
      chips.forEach((c) => c.classList.remove('on'));
      move.to(1);
      timers = chips.map((c, i) => setTimeout(() => c.classList.add('on'), 140 + i * 110));
      timers.push(setTimeout(() => chips.forEach((c) => c.classList.remove('on')), 1700));
    };
    figure(root, [
      half('One press', 'A single action. Press the key.', keyButton(key, 'Press the E key', start, () => move.to(0))),
      half('Quick successive triggers', 'Leads to successive inputs of the same key', h('div', { class: 'chips' }, ...chips)),
    ], 'Concept illustration · The number and pace of the triggers are examples');
  },

  socd(root) {
    const MODES = [
      ['Rappy Snappy', 'The deeper key triggers while the other resets.'],
      ['Last Key Priority', 'The key pressed last triggers while the other resets.'],
      ['Absolute Priority', 'The key you choose always wins. Here it is A.'],
      ['Neutral', 'While both keys are pressed, neither triggers.'],
    ];
    let mode = 0, last = 0, winner = 0;
    const sides = ['A', 'D'].map((label, i) => {
      const key = drawKey({ label, width: 260 });
      const side = { key, travel: 0, down: false };
      side.move = glide((v) => { side.input.set(v * FULL); change(i, v * FULL); });
      side.input = slider({ label: `${label} travel`, min: 0, max: FULL, step: 0.05, value: 0, format: mm, oninput: (v) => side.move.jump(v / FULL) });
      side.el = keyButton(key, `Hold to press the ${label} key`, () => side.move.to(1), () => side.move.to(0));
      return side;
    });
    const status = h('p', { class: 'big', role: 'status' });
    const explain = h('p', { class: 'muted explain' });
    function change(i, travel) {
      const side = sides[i];
      side.travel = travel;
      const down = travel >= ACT;
      if (down && !side.down) last = i;
      side.down = down;
      resolve();
    }
    function resolve() {
      const [a, d] = sides;
      let on = [a.down, d.down];
      if (a.down && d.down) {
        if (mode === 0 && a.travel !== d.travel) winner = a.travel > d.travel ? 0 : 1;
        if (mode === 1) winner = last;
        if (mode === 2) winner = 0;
        on = mode === 3 ? [false, false] : [winner === 0, winner === 1];
      } else if (a.down || d.down) winner = a.down ? 0 : 1;
      sides.forEach((s, i) => s.key.set({ travel: s.travel / FULL, on: on[i] }));
      const text = on[0] ? 'A is active' : on[1] ? 'D is active' : a.down && d.down ? 'Neither key is active' : 'No key pressed';
      if (status.textContent !== text) status.textContent = text;
    }
    const options = h('fieldset', { class: 'segmented', 'aria-label': 'SOCD mode' }, ...MODES.map(([name, text], i) =>
      h('label', {}, h('input', { type: 'radio', name: 'socd', checked: i === 0, onchange: () => { mode = i; explain.textContent = text; resolve(); } }), name)));
    explain.textContent = MODES[0][1];
    // Start with both keys down, D deeper, as in the original illustration
    sides[0].move.jump(2 / FULL);
    sides[1].move.jump(3.1 / FULL);
    figure(root, [
      half('When both keys are pressed', 'Drag each travel, or hold a key', h('div', { class: 'key-row' }, ...sides.map((s) => s.el)), h('div', { class: 'key-row' }, ...sides.map((s) => s.input.el))),
      half('SOCD modes', 'Select a mode for paired keys', h('div', { class: 'controls', style: 'width:100%' }, status, options, explain)),
    ]);
  },

  gamepad(root) {
    const MAP = { Q: 'trigger', W: [0, -1], E: 'button', A: [-1, 0], S: [0, 1], D: [1, 0] };
    const NAMES = { Q: 'trigger', W: 'stick up', E: 'button', A: 'stick left', S: 'stick down', D: 'stick right' };
    const held = new Set();
    const knob = h('i'), stick = h('div', { class: 'stick' }, knob), level = h('i'), button = h('span', { class: 'chip pad-button' }, 'A');
    const show = () => {
      let x = 0, y = 0;
      for (const k of held) if (Array.isArray(MAP[k])) { x += MAP[k][0]; y += MAP[k][1]; }
      const size = Math.hypot(x, y) || 1;
      knob.style.transform = `translate(${(x / size) * 92}%, ${(y / size) * 92}%)`;
      stick.classList.toggle('on', !!(x || y));
      level.style.transform = `scaleY(${held.has('Q') ? 1 : 0})`;
      button.classList.toggle('on', held.has('E'));
    };
    const keys = Object.keys(MAP).map((k) => {
      const el = h('button', { type: 'button', class: 'chip', 'aria-label': `Hold ${k}: ${NAMES[k]}` }, k);
      hold(el, () => { held.add(k); el.classList.add('on'); show(); }, () => { held.delete(k); el.classList.remove('on'); show(); });
      return el;
    });
    figure(root, [
      half('Keyboard', 'Hold a key, or several on a touch screen', h('div', { class: 'cluster' }, ...keys)),
      half('Keys become controller inputs', 'Standard Controller or Xbox Controller', h('div', { class: 'pad' },
        h('div', {}, h('div', { class: 'trigger' }, level), 'Trigger'), h('div', {}, stick, 'Stick'), h('div', {}, button, 'Buttons'))),
    ], 'Concept illustration · Example mapping. Typing and controller recognition can be enabled separately.');
  },

  curve(root) {
    const PROFILES = { Linear: (t) => t, Smooth: (t) => t * t * (3 - 2 * t) };
    let name = 'Smooth', t = 0.3;
    const pct = (v) => `${Math.round(v * 100)}%`;
    const out = h('p', { class: 'big', role: 'status' });
    const graph = plot((w) => {
      const H = 306, L = 24, B = 28, X = (v) => L + v * (w - L - 6), Y = (v) => H - B - v * (H - B - 8);
      const trace = (f) => Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${X(i / 60).toFixed(1)} ${Y(f(i / 60)).toFixed(1)}`).join('');
      const other = name === 'Linear' ? 'Smooth' : 'Linear', y = PROFILES[name](t);
      const grid = [0.25, 0.5, 0.75, 1].map((v) => `M${X(0)} ${Y(v)}H${X(1)}M${X(v)} ${Y(0)}V${Y(1)}`).join('');
      return `<svg viewBox="0 0 ${w} ${H}" fill="none" font-size="12"><path d="${grid}" stroke="var(--border)" stroke-opacity=".6"/><path d="M${X(0)} ${Y(1)}V${Y(0)}H${X(1)}" stroke="var(--border-strong)"/>
        <path d="${trace(PROFILES[other])}" stroke="var(--border-strong)" stroke-width="2"/><path d="${trace(PROFILES[name])}" stroke="var(--success)" stroke-width="3"/>
        <path d="M${X(t)} ${Y(0)}V${Y(y)}H${X(0)}" stroke="var(--fg-muted)" stroke-dasharray="5 5"/><circle cx="${X(t)}" cy="${Y(y)}" r="6" fill="var(--success-edge)" stroke="var(--bg)" stroke-width="2"/>
        <text x="${X(1)}" y="${H - 6}" text-anchor="end" fill="var(--fg-muted)">Key travel</text><text transform="translate(12 ${Y(1)}) rotate(-90)" text-anchor="end" fill="var(--fg-muted)">Analog output</text></svg>`;
    });
    const show = () => { out.textContent = `${pct(PROFILES[name](t))} output`; graph.redraw(); };
    const travel = slider({ label: 'Key travel', min: 0, max: 1, step: 0.01, value: t, format: pct, oninput: (v) => { t = v; show(); } });
    const options = h('fieldset', { class: 'segmented', 'aria-label': 'Response profile' }, ...Object.keys(PROFILES).map((p) =>
      h('label', {}, h('input', { type: 'radio', name: 'curve', checked: p === name, onchange: () => { name = p; show(); } }), p)));
    show();
    figure(root, [
      half('Shape the analog response', 'Two response profiles', graph.el),
      half('Travel to output', 'Choose how travel becomes output', h('div', { class: 'controls', style: 'width:100%' }, out, options, travel.el)),
    ], 'Concept illustration · Curve shapes are not calibrated values');
  },

  pdo(root) {
    let max = 4, travel = 0;
    const key = drawKey({ label: 'R', instruments: true });
    const dots = h('div', { class: 'dots' }), count = h('p', { class: 'big', role: 'status' });
    const show = () => {
      const n = Math.min(max, Math.floor((travel / FULL) * max + 1e-6));
      key.set({ travel: travel / FULL, level: Math.min(1, (n + 1) / max), on: n > 0 });
      while (dots.childElementCount < max) dots.append(h('i'));
      while (dots.childElementCount > max) dots.lastChild.remove();
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i < n));
      const text = `${n} ${n === 1 ? 'trigger' : 'triggers'}`;
      if (count.textContent !== text) count.textContent = text;
    };
    const move = glide((v) => { travel = v * FULL; depth.set(travel); show(); }, 5);
    const depth = slider({ label: 'Key travel', min: 0, max: FULL, step: 0.05, value: 0, format: mm, oninput: (v) => move.jump(v / FULL) });
    const limit = slider({ label: 'Maximum trigger count', min: 2, max: 6, step: 1, value: max, format: String, oninput: (v) => { max = v; show(); } });
    move.jump(0.55);
    figure(root, [
      half('Deeper travel. More triggers.', 'Hold the key, or drag the travel', keyButton(key, 'Hold to press the R key', () => move.to(1), () => move.to(0)), depth.el),
      half('Trigger count', 'Key depth changes the trigger count', h('div', { class: 'controls', style: 'justify-items:center' }, count, dots), limit.el),
    ], 'Concept illustration · Counts and depths are examples');
  },

  turbo(root) {
    const CELLS = 24, STEP = 50; // each cell of the lane is one 50 ms step
    let rate = 5, timer = 0, held = false, steps = 0, total = 0;
    const key = drawKey({ label: 'X' });
    const move = glide((v) => key.set({ travel: v, on: v > 0.45 }));
    const cells = Array.from({ length: CELLS }, () => h('i')), history = Array(CELLS).fill(false);
    const count = h('p', { class: 'big' }, '0 inputs');
    const tick = () => {
      const every = Math.round(1000 / STEP / rate);
      const fire = held && steps++ % every === 0;
      if (fire) count.textContent = `${++total} ${total === 1 ? 'input' : 'inputs'}`;
      history.shift();
      history.push(fire);
      cells.forEach((c, i) => c.classList.toggle('on', history[i]));
      if (!held && !history.includes(true)) { clearInterval(timer); timer = 0; }
    };
    const down = () => { held = true; steps = total = 0; move.to(1); timer ||= setInterval(tick, STEP); };
    const up = () => { held = false; move.to(0); };
    const LEVELS = [2, 4, 5, 10];
    const speed = slider({ label: 'Key Press Speed', min: 0, max: 3, step: 1, value: 2, format: (i) => `${LEVELS[i]} per second`, oninput: (i) => { rate = LEVELS[i]; } });
    figure(root, [
      half('Press the key', 'Hold it to repeat', keyButton(key, 'Hold to repeat the X key', down, up)),
      half('Continuous repeat', 'Adjust the repeat setting to shape the sequence', h('div', { class: 'controls', style: 'width:100%' }, count, h('div', { class: 'lane', 'aria-hidden': 'true' }, ...cells)), speed.el),
    ], 'Concept illustration · Repeat rates are examples');
  },
};

/**
 * Tabs follow the ARIA pattern: arrows, Home and End move between them. Every figure is built up front, because
 * the hidden ones also size the section: it is always as tall as the tallest, so switching never moves the page.
 */
export function mountFeatures() {
  const tabs = [...document.querySelectorAll('#features [role=tab]')];
  const list = tabs[0].parentElement;
  for (const root of document.querySelectorAll('[data-figure]')) FIGURES[root.dataset.figure](root);
  const select = (tab, focus = false) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    }
    if (focus) tab.focus({ preventScroll: true });
    if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: tab.offsetLeft - list.offsetLeft - 24 });
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
  select(tabs[0]);
}
