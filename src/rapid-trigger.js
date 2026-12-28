import { FULL } from './dom.js';

// One recorded-looking movement: down, three partial lifts, up. Time runs 0–1, depth in mm.
const KEYS = [[0, 0], [0.05, 0], [0.24, 3.05], [0.37, 2.1], [0.51, 3.15], [0.64, 2.0], [0.78, 3.1], [0.95, 0], [1, 0]];
const depth = (t) => {
  const i = Math.max(1, KEYS.findIndex(([x]) => x >= t));
  const [t0, d0] = KEYS[i - 1], [t1, d1] = KEYS[i];
  return d0 + ((d1 - d0) * (1 - Math.cos((Math.PI * (t - t0)) / (t1 - t0)))) / 2;
};

/** Reads the movement as the firmware does: release `sens` above the lowest point, press again `sens` below the highest. */
export function readMovement(point, sens) {
  const N = 1400, rapid = [], fixed = [], events = [];
  let r = false, f = false, low = 0, high = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N, d = depth(t);
    if (d >= point !== f) { f = !f; if (f) fixed.push([t, 1]); else fixed.at(-1)[1] = t; }
    if (r) {
      low = Math.max(low, d);
      if (d <= low - sens) { r = false; high = d; rapid.at(-1)[1] = t; events.push([t, d, false]); }
    } else {
      high = Math.min(high, d);
      if (d >= point && (!rapid.length || d >= high + sens)) { r = true; low = d; rapid.push([t, 1]); events.push([t, d, true]); }
    }
  }
  return { rapid, fixed, events };
}

export function rapidTriggerPlot(W, point, sens) {
  const { rapid, fixed, events } = readMovement(point, sens);
  const L = 108, R = W - 6, TOP = 14, BOTTOM = 176, LANES = [204, 250];
  const X = (t) => (L + t * (R - L)).toFixed(1), Y = (d) => (TOP + (d / FULL) * (BOTTOM - TOP)).toFixed(1);
  const curve = (a, b) => Array.from({ length: 81 }, (_, i) => a + ((b - a) * i) / 80).map((t, i) => `${i ? 'L' : 'M'}${X(t)} ${Y(depth(t))}`).join('');
  const text = (x, y, s, more = '') => `<text x="${x}" y="${y}" ${more}>${s}</text>`;
  // The actuation label steps aside when its line nears the top or bottom label
  const labelY = Math.min(BOTTOM - 12, Math.max(TOP + 21, +Y(point) + 4));
  const lane = (y, name, spans, on) => text(0, y + 11, name, on ? 'fill="var(--fg)" font-weight="600"' : '')
    + text(0, y + 27, `${spans.length} ${spans.length === 1 ? 'press' : 'presses'}`, on ? 'fill="var(--success)"' : '')
    + `<rect x="${L}" y="${y}" width="${R - L}" height="28" rx="6" fill="var(--bg-muted)"/>`
    + spans.map(([a, b]) => `<rect x="${X(a)}" y="${y}" width="${Math.max(2, X(b) - X(a))}" height="28" rx="6" fill="${on ? 'var(--success-emphasis)' : 'var(--track)'}" stroke="${on ? 'var(--success-edge)' : 'var(--border-strong)'}"/>`).join('');
  return `<svg viewBox="0 0 ${W} 306" fill="none" stroke-linejoin="round" stroke-linecap="round" font-size="12"><g fill="var(--fg-muted)">
    <path d="M${L} ${TOP}H${R}M${L} ${BOTTOM}H${R}" stroke="var(--border)"/><path d="M${L} ${Y(point)}H${R}" stroke="var(--border-strong)" stroke-dasharray="5 5"/>
    ${text(0, TOP + 5, 'Released')}${text(0, labelY, 'Actuation point')}${text(0, BOTTOM + 4, 'Pressed')}
    ${rapid.map(([a, b]) => `<rect x="${X(a)}" y="${TOP}" width="${X(b) - X(a)}" height="${LANES[0] - TOP}" fill="var(--success-fill)" fill-opacity=".12"/>`).join('')}
    <path d="${curve(0, 1)}" fill="none" stroke="var(--fg-muted)" stroke-width="2"/>
    ${rapid.map(([a, b]) => `<path d="${curve(a, b)}" fill="none" stroke="var(--success)" stroke-width="3"/>`).join('')}
    ${events.map(([t, d, on]) => `<circle cx="${X(t)}" cy="${Y(d)}" r="5" fill="${on ? 'var(--success-edge)' : 'var(--bg)'}" stroke="${on ? 'var(--bg)' : 'var(--fg)'}" stroke-width="2"/>`).join('')}
    ${lane(LANES[0], 'Rapid Trigger', rapid, true)}${lane(LANES[1], 'Fixed point', fixed, false)}
    <path d="M${L} 296H${R}M${R - 5} 291L${R} 296L${R - 5} 301" fill="none" stroke="var(--border-strong)"/>${text(0, 300, 'Time')}</g></svg>`;
}
