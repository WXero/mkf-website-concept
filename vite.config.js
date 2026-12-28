import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The generated drawings use the dark palette as plain hex, which Paper needs. Here each colour becomes its theme variable.
const COLORS = {
  '0b0f15': 'plate-right', '10161d': 'plate-left', '151b23': 'plate-top', '59626d': 'plate-edge',
  '1a2029': 'cap-right', '232a34': 'cap-left', 303844: 'cap-top', '7d8590': 'cap-edge',
  '181e26': 'housing-right', 212830: 'housing-left', '2a313c': 'housing-top', '3d444d': 'border', '4d5763': 'cap-etch',
  '0f5323': 'on-right', '196c2e': 'on-left', 238636: 'on-top', '56d364': 'on-edge', '2ea043': 'on-etch',
  '656c76': 'border-strong', '3fb950': 'success', '4493f8': 'accent', '9198a1': 'fg-muted', f0f6fc: 'fg',
};
const themed = (svg, name) =>
  svg.replace(/#([0-9a-f]{6})\b/gi, (hex, id) => {
    const role = COLORS[id.toLowerCase()];
    if (!role) throw new Error(`${name}.svg: ${hex} has no theme colour`);
    // Numbers that sit on a green face stay white in both themes
    return `var(--${role === 'fg' && !/^(polling|key)/.test(name) ? 'on-emphasis' : role})`;
  });

/** Inlines drawings into index.html: <!-- icon:book --> or <!-- art:polling -->. */
const inlineSvg = {
  name: 'inline-svg',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace(/<!-- (icon|art):([\w-]+) -->/g, (_, kind, name) =>
        themed(readFileSync(new URL(`./src/${kind === 'icon' ? 'icons' : 'art'}/${name}.svg`, import.meta.url), 'utf8').trim(), name)
          .replace(/<svg /, kind === 'art' ? `<svg class="art ${name}" aria-hidden="true" ` : '<svg ')),
  },
};

/** The Legacy photo is not ours to redistribute, so the repository leaves it out. Without the file, a drawing takes its place. */
const photoFallback = {
  name: 'photo-fallback',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      existsSync(new URL('./public/legacy-latto.jpg', import.meta.url)) ? html
        : html.replace(/(<figure class="box photo">).*?(<\/figure>)/s,
          '$1<div class="photo-empty"><!-- art:key-iso-up --></div><figcaption>The Legacy photo is not included in this repository.</figcaption>$2'),
  },
};

export default defineConfig({ plugins: [photoFallback, inlineSvg] });
