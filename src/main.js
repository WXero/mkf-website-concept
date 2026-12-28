import '@fontsource-variable/mona-sans';
import { mountFeatures } from './features.js';
import { mountTheme } from './theme.js';

mountTheme();

// The hero key is the isometric drawing. The 3D draft is kept at /?key=3d and only loads there.
const draft3d = new URLSearchParams(location.search).get('key') === '3d';
if (draft3d) document.getElementById('stage').innerHTML = '<canvas id="key"></canvas>';
const start = () => (draft3d ? import('./key.js') : import('./key-iso.js')).then((m) => m.mountKey());
document.fonts.load('600 100px "Mona Sans Variable"').then(start, start);

mountFeatures();

// Mark the section being read in the navigation
const links = [...document.querySelectorAll('.nav a')];
const targets = links.map((a) => document.querySelector(a.hash));
let current = links[0];
function spy() {
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  const index = atEnd ? targets.length - 1 : targets.findLastIndex((t) => t.getBoundingClientRect().top < innerHeight * 0.4);
  const next = links[Math.max(0, index)];
  if (next === current) return;
  current.removeAttribute('aria-current');
  next.setAttribute('aria-current', 'true');
  current = next;
  const bar = next.parentElement;
  bar.scrollTo({ left: next.offsetLeft - bar.offsetLeft - 16 });
}
let queued = false;
addEventListener('scroll', () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; spy(); });
}, { passive: true });
spy();
