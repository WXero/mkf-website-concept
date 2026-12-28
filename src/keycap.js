import { createIso, fit, rrect } from './isometric.js';

// World units: the cap is 92 wide (18 mm). Travel is drawn deeper than life so it reads at a glance.
const DROP = 30;
const PLATE = { x: -78, y: -78, z: -14, w: 156, d: 156, h: 14, r: 14 };
const LOWER = { x: -36, y: -36, z: 0, w: 72, d: 72, h: 15, r: 4 };
const UPPER = { x: -30, y: -30, z: 15, w: 60, d: 60, h: 13, r: 5 };
const CAP = { x: -46, y: -46, z: 50, w: 92, d: 92, h: 48, r: 9, inset: 13, topR: 11 };
const RULER = { x: -66, y: 66 };
const NS = 'http://www.w3.org/2000/svg';

/**
 * An isometric key as an SVG. `set({ travel, level, on, label })` moves it: travel and level (the
 * actuation plane) run from 0, released, to 1, fully pressed. `instruments` adds the ruler and plane.
 */
export function drawKey({ width = 540, instruments = false, label = '' } = {}) {
  const frame = fit([PLATE, CAP], { width, pad: 8 });
  const k = createIso(frame);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${frame.width} ${frame.height}`);
  svg.setAttribute('class', 'iso');
  svg.setAttribute('aria-hidden', 'true');

  const group = (name) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', name);
    return svg.appendChild(g);
  };
  const path = (parent, d, role) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('class', role);
    parent.appendChild(p);
  };
  const solid = (parent, faces) => {
    path(parent, faces.left, 'left');
    path(parent, faces.right, 'right');
    path(parent, faces.edges, 'edge');
    path(parent, faces.top, 'top');
  };

  // Plate, with the light ring around the switch and three visible screws
  const plate = group('plate');
  solid(plate, k.slab(PLATE));
  path(plate, k.outline(-54, -54, 108, 108, 10, 0) + k.outline(-50, -50, 100, 100, 8, 0), 'light');
  path(plate, [[-66, -66], [66, -66], [66, 66]].map(([x, y]) => k.ring('z', [x, y, 0], 4)).join(''), 'etch');

  const top = CAP.z;
  if (instruments) {
    // one tick every 0.5 mm, from released (top) to fully pressed
    let ticks = k.seg(k.iso(RULER.x, RULER.y, 0), k.iso(RULER.x, RULER.y, top));
    for (let i = 0; i <= 7; i++) {
      const z = top - (DROP * i) / 7;
      ticks += k.seg(k.iso(RULER.x, RULER.y, z), k.iso(RULER.x + (i % 7 ? 4 : 8), RULER.y, z));
    }
    path(group('ruler'), ticks, 'edge');
  }

  const housing = group('housing');
  solid(housing, k.slab(LOWER));
  solid(housing, k.slab(UPPER));

  // The actuation plane is a dashed square the cap passes through: far half behind it, near half in front
  const loop = rrect(-52, -52, 104, 104, 12);
  const at = loop.points.map(([x, y]) => k.iso(x, y, top));
  const planes = [];
  const plane = (points) => {
    if (!instruments) return;
    const g = group('actuation');
    path(g, k.pathOf(points, false), 'dash');
    planes.push(g);
  };
  plane([...at.slice(loop.split), at[0]]);

  const cap = group('cap');
  const base = rrect(CAP.x, CAP.y, CAP.w, CAP.d, CAP.r);
  const lid = rrect(CAP.x + CAP.inset, CAP.y + CAP.inset, CAP.w - 2 * CAP.inset, CAP.d - 2 * CAP.inset, CAP.topR);
  const low = base.points.map(([x, y]) => k.iso(x, y, top));
  const high = lid.points.map(([x, y]) => k.iso(x, y, top + CAP.h));
  const { mid, split } = base;
  solid(cap, {
    left: k.pathOf([...low.slice(0, mid + 1), ...high.slice(0, mid + 1).reverse()]),
    right: k.pathOf([...low.slice(mid, split + 1), ...high.slice(mid, split + 1).reverse()]),
    edges: k.pathOf(low.slice(0, split + 1), false) + [0, mid, split].map((i) => k.seg(low[i], high[i])).join(''),
    top: k.pathOf(high),
  });
  path(cap, k.outline(-27, -27, 54, 54, 14, top + CAP.h), 'etch');
  const text = document.createElementNS(NS, 'text');
  text.setAttribute('transform', k.onPlane('top', [0, 0, top + CAP.h]));
  text.setAttribute('text-anchor', 'middle');
  cap.appendChild(text);

  plane(at.slice(0, loop.split + 1));
  let marker;
  if (instruments) path((marker = group('marker')), k.seg(k.iso(RULER.x - 5, RULER.y, top), k.iso(RULER.x + 12, RULER.y, top)), 'edge');

  const slide = (el, depth) => el?.setAttribute('transform', `translate(0 ${k.shift(0, 0, -depth * DROP).y})`);
  function set({ travel, level, on, label: value }) {
    if (travel !== undefined) { slide(cap, travel); slide(marker, travel); }
    if (level !== undefined) planes.forEach((p) => slide(p, level));
    if (on !== undefined) svg.classList.toggle('on', on);
    if (value !== undefined && value !== text.textContent) {
      const size = value.length === 1 ? 34 : Math.min(20, 74 / value.length);
      text.textContent = value;
      text.setAttribute('font-size', size);
      text.setAttribute('y', size * 0.36);
    }
  }
  set({ label });
  return { el: svg, set };
}
