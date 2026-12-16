import * as si from 'simple-icons';

// Simple line icons for logos that simple-icons does not have. 24x24 box, stroke only.
const LINE = {
  vscode: '<path d="M16 3l5 2.4v13.2L16 21 7 12.6 3.6 15.2 2 14.2V9.8l1.6-1L7 11.4 16 3z"/><path d="M16 3v18M7 11.4l9 4.3"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 10.5V17M8 7.2v.1M12 17v-6.5M12 13.2c0-1.7 1.1-2.9 2.6-2.9S17 11.4 17 13.2V17"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
  link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3A4 4 0 0011 18.7l1-1"/>',
};
// Brand colours for the line icons above.
const LINE_HEX = { vscode: '007ACC', linkedin: '0A66C2', mail: 'EA4335', link: '6E7781' };

const camel = (slug) => `si${slug.charAt(0).toUpperCase()}${slug.slice(1)}`;
const lum = (hex) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// Nudges a brand colour so it stays visible on the card: lightens very dark logos in dark mode
// and darkens very light ones in light mode. Everything else keeps its real brand colour.
function readable(hex, mode) {
  const l = lum(hex);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const blend = (target, amount) =>
    `#${[r, g, b].map((v) => Math.round(v + (target - v) * amount).toString(16).padStart(2, '0')).join('')}`;
  if (mode === 'dark' && l < 0.12) return blend(255, 0.82);
  if (mode === 'light' && l > 0.88) return blend(0, 0.38);
  return `#${hex.toLowerCase()}`;
}

// Returns SVG markup for an icon in a box of `size` pixels at (x, y).
// `color` is used when brand is false; otherwise the logo keeps its own brand colour.
export function icon(slug, x, y, size, color, { brand = false, mode = 'dark' } = {}) {
  const k = String(slug).toLowerCase();
  const found = si[camel(k)];
  const s = size / 24;
  if (found) {
    const fill = brand ? readable(found.hex, mode) : color;
    return `<path transform="translate(${x} ${y}) scale(${s})" fill="${fill}" d="${found.path}"/>`;
  }
  const body = LINE[k] || LINE.link;
  const stroke = brand && LINE_HEX[k] ? readable(LINE_HEX[k], mode) : color;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
}
