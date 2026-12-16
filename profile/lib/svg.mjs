import { fontCss } from './font.mjs';
import { esc, mix } from './util.mjs';

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export function collectChars(body) {
  let out = '';
  for (const m of body.matchAll(/>([^<]+)</g)) out += decode(m[1]);
  return out;
}

// 7 face shades going from the lightest to the strongest accent level.
export function faceShades(t) {
  const stops = t.levels.slice(1);
  return Array.from({ length: 7 }, (_, i) => {
    const pos = (i / 6) * (stops.length - 1);
    const seg = Math.min(Math.floor(pos), stops.length - 2);
    return mix(stops[seg], stops[seg + 1], pos - seg);
  });
}

function baseCss(t, T, H) {
  const L = t.levels;
  const E = H + 5;
  const end = `${H}%{opacity:1;transform:none}${E}%{opacity:0}100%{opacity:0}`;
  let css = `
text{font-family:JB,'JetBrains Mono',monospace;fill:${t.text}}
.m{fill:${t.muted}}.a{fill:${L[3]}}.a4{fill:${L[4]}}.b{font-weight:700}
.l0{fill:${L[0]}}.l1{fill:${L[1]}}.l2{fill:${L[2]}}.l3{fill:${L[3]}}.l4{fill:${L[4]}}
.lo{fill:${t.muted};fill-opacity:.45}
.ln{stroke:${t.border};fill:none}
`;
  faceShades(t).forEach((c, i) => (css += `.f${i + 1}{fill:${c}}`));
  css += `
.p,.fd,.dr,.gr,.fl{animation-duration:${T}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-delay:var(--d,0s);transform-box:fill-box}
.p{animation-name:pop;transform-origin:center}
.fd{animation-name:fade}
.dr{animation-name:drop;animation-timing-function:ease-in}
.gr{animation-name:grow;transform-origin:50% 0;animation-timing-function:linear}
.fl{animation-name:flip;transform-origin:center}
@keyframes pop{0%{opacity:0;transform:scale(0)}3%{opacity:1;transform:scale(1.2)}5%{opacity:1;transform:scale(1)}${end}}
@keyframes fade{0%{opacity:0;transform:translateY(8px)}4%{opacity:1;transform:none}${end}}
@keyframes drop{0%{opacity:0;transform:translateY(-80px)}4%{opacity:1;transform:translateY(0)}${end}}
@keyframes grow{0%{opacity:1;transform:scaleY(0)}4%{opacity:1;transform:scaleY(1)}${H}%{opacity:1;transform:scaleY(1)}${E}%{opacity:0;transform:scaleY(1)}100%{opacity:0;transform:scaleY(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}4%{opacity:1;transform:scaleX(1)}${end}}
@keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}
.cur{animation:blink 1.1s steps(1) infinite}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`;
  return css.trim();
}

// Builds a complete card: background, border, embedded font subset and the shared animation CSS.
export async function buildSvg({ w, h, t, T = 12, H = 92, body, css = '', defs = '', title, desc = '', sample = false }) {
  const bodyAll = sample ? `${body}${sampleTag(w)}` : body;
  const font = await fontCss(collectChars(bodyAll));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<desc>${esc(desc || title)}</desc>
<defs>${defs}<style>${font}${baseCss(t, T, H)}${css}</style></defs>
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="16" fill="${t.card}" stroke="${t.border}"/>
${bodyAll}
</svg>
`;
}

function sampleTag(w) {
  return `<rect x="${w - 134}" y="16" width="112" height="24" rx="6" class="ln"/><text x="${w - 78}" y="33" font-size="13" text-anchor="middle" class="m">Sample data</text>`;
}

export const rect = (x, y, s, cls, d, rx = 2, extra = '') =>
  `<rect class="p ${cls}" x="${x}" y="${y}" width="${s}" height="${s}" rx="${rx}" style="--d:${d.toFixed(2)}s"${extra}/>`;
