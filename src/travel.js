/**
 * The behaviour both keys share: which key is held, a spring for its travel, the actuation point and
 * the panel under the drawing. The drawing itself is passed in as `draw`.
 */
const FULL_TRAVEL = 3.5; // mm. MKF default actuation is 1.7 mm (set in the markup).
const MIN_HOLD = 90; // ms, so very quick taps still reach the bottom

const NAMES = {
  ' ': 'Space', Escape: 'Esc', Control: 'Ctrl', Backspace: 'Back', Delete: 'Del', CapsLock: 'Caps', AltGraph: 'Alt Gr',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins', Meta: 'Win',
};
const keyName = (e) => {
  if (NAMES[e.key]) return NAMES[e.key];
  if (e.key === 'Dead' || e.key === 'Unidentified' || e.key === 'Process') return e.code.replace(/^(Key|Digit)/, '') || 'Key';
  return e.key.length === 1 ? e.key.toUpperCase() : e.key;
};

/** @param {{ setLabel: (text: string) => void, draw: (state: object) => void, tilts?: boolean }} options */
export function mountTravel({ setLabel, draw, tilts = false }) {
  const $ = (id) => document.getElementById(id);
  const demo = $('demo'), stage = $('stage'), fill = $('fill'), slider = $('actuation');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // state
  const held = new Set();
  let travel = 0, velocity = 0, lit = 0, pressedAt = -Infinity, releaseTimer = 0, down = false;
  let actuation = +slider.value, registered = false;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  let frame = 0, last = 0, visible = true;

  const wake = () => { if (!frame && visible) { last = performance.now(); frame = requestAnimationFrame(tick); } };

  function press(id, text) {
    if (held.has(id)) return;
    held.add(id);
    clearTimeout(releaseTimer);
    setLabel(text);
    if (down) { travel = Math.min(travel, 0.45); velocity = 0; } // another key while one is held: strike again
    down = true;
    pressedAt = performance.now();
    wake();
  }
  function release(id) {
    if (!held.delete(id) || held.size) return;
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => { down = false; wake(); }, Math.max(0, MIN_HOLD - (performance.now() - pressedAt)));
  }
  const releaseAll = () => [...held].forEach(release);

  function tick(now) {
    let dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    const target = down ? 1 : 0;
    const stiffness = down ? 2600 : 900;
    const damping = 2 * Math.sqrt(stiffness) * (down || reduced.matches ? 1 : 0.62);
    for (const step = 1 / 480; dt > 0; dt -= step) {
      const h = Math.min(step, dt);
      velocity += (stiffness * (target - travel) - damping * velocity) * h;
      travel += velocity * h;
      if (travel > 1) { travel = 1; velocity = Math.min(0, velocity); } // hard stop
      tilt.x += (tilt.tx - tilt.x) * h * 7;
      tilt.y += (tilt.ty - tilt.y) * h * 7;
      lit += ((registered ? 1 : 0) - lit) * h * 26;
      registered = Math.max(0, travel) * FULL_TRAVEL >= actuation;
    }
    const settled = Math.abs(target - travel) < 5e-4 && Math.abs(velocity) < 5e-3 && Math.abs((registered ? 1 : 0) - lit) < 2e-3
      && Math.hypot(tilt.tx - tilt.x, tilt.ty - tilt.y) < 1e-3;
    if (settled) { travel = target; velocity = 0; }
    render();
    frame = settled ? 0 : requestAnimationFrame(tick);
  }

  function render() {
    const mm = Math.max(0, travel) * FULL_TRAVEL;
    draw({ travel, mm, actuation, fullTravel: FULL_TRAVEL, lit, registered, tilt });
    fill.style.clipPath = `inset(0 ${100 - (mm / FULL_TRAVEL) * 100}% 0 0 round 99px)`;
    $('travel').textContent = `${mm.toFixed(2)} mm`;
    demo.classList.toggle('registered', registered);
    const state = registered ? 'Registered' : mm > 0.02 ? 'Moving' : 'Key up';
    if ($('state').textContent !== state) $('state').textContent = state;
  }

  // Keys are only observed, so shortcuts and Tab keep working. The one exception is Space, which would
  // scroll the key away while someone is trying it: it is held back only when nothing else has focus.
  addEventListener('keydown', (e) => {
    if (e.key === ' ' && e.target === document.body && visible) e.preventDefault();
    if (!e.repeat && visible) { endIntro(); press(e.code || e.key, keyName(e)); }
  });
  addEventListener('keyup', (e) => { release(e.code || e.key); if (e.key === 'Meta') releaseAll(); });
  addEventListener('blur', releaseAll);
  stage.addEventListener('pointerdown', (e) => { if (e.button) return; endIntro(); press('pointer', 'MKF'); });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, () => release('pointer'));
  slider.addEventListener('input', () => { actuation = +slider.value; $('point').textContent = `${actuation.toFixed(2)} mm`; wake(); });
  if (tilts) demo.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduced.matches) return;
    const r = stage.getBoundingClientRect();
    tilt.ty = ((e.clientX - r.left) / r.width - 0.5) * 0.35;
    tilt.tx = ((e.clientY - r.top) / r.height - 0.5) * 0.12;
    wake();
  });
  if (tilts) demo.addEventListener('pointerleave', () => { tilt.tx = tilt.ty = 0; wake(); });

  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio > 0.4;
    if (visible) wake();
    else { releaseAll(); cancelAnimationFrame(frame); frame = 0; }
  }, { threshold: [0, 0.4, 0.41] }).observe(stage);

  // Types M-K-F once, to show what the key does. Any input takes over.
  const timers = [];
  function endIntro() { if (timers.length) { timers.splice(0).forEach(clearTimeout); release('intro'); } }
  if (!reduced.matches) ['M', 'K', 'F'].forEach((c, i) => {
    timers.push(setTimeout(() => press('intro', c), 900 + i * 420), setTimeout(() => release('intro'), 1110 + i * 420));
  });

  setLabel('M');
  render();
  return { redraw: render };
}
