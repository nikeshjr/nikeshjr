// Checks that every SVG is valid XML and follows GitHub's image rules, and that README.md has alt text on every image.
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { XMLValidator } from 'fast-xml-parser';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'profile/cards');
const files = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();
let bad = 0;
const fail = (f, msg) => {
  bad++;
  console.log(`FAIL ${f}: ${msg}`);
};

for (const f of files) {
  const s = await readFile(path.join(dir, f), 'utf8');
  const v = XMLValidator.validate(s);
  if (v !== true) fail(f, `invalid XML (${v.err.msg} at line ${v.err.line})`);
  if (/<script/i.test(s)) fail(f, 'contains <script>');
  if (/\son[a-z]+\s*=/i.test(s)) fail(f, 'contains an event handler attribute');
  if (/<(image|foreignObject|iframe|use)\b/i.test(s)) fail(f, 'contains an element that can load something else');
  if (/@import|url\(\s*['"]?https?:|href\s*=\s*['"]https?:/i.test(s)) fail(f, 'loads an outside file');
  if (/:hover|:active|:focus/.test(s)) fail(f, 'uses hover or focus styles');
  if (!/@font-face\{font-family:JB;font-weight:400;src:url\(data:font\/woff2;base64,/.test(s)) fail(f, 'font is not embedded as base64');
  if (!/prefers-reduced-motion:reduce/.test(s)) fail(f, 'no reduced-motion rule');
  if (!/<title>[^<]+<\/title>/.test(s)) fail(f, 'no title');
  if (!/viewBox="0 0 \d+ \d+"/.test(s)) fail(f, 'no viewBox');
  if (s.length > 400000) fail(f, `too large (${Math.round(s.length / 1000)} KB)`);
}

const readme = await readFile(path.join(root, 'README.md'), 'utf8');
const imgs = [...readme.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
imgs.forEach((i) => {
  const alt = i.match(/alt="([^"]*)"/);
  if (!alt || !alt[1].trim()) fail('README.md', `image without alt text: ${i.slice(0, 80)}`);
  const src = i.match(/src="([^"]+)"/)?.[1];
  if (src && !files.includes(path.basename(src))) fail('README.md', `image points to a missing file: ${src}`);
});
if (/<picture\b|prefers-color-scheme/.test(readme)) fail('README.md', 'still has light/dark switching markup');

console.log(`checked ${files.length} SVGs and ${imgs.length} README images: ${bad ? `${bad} problem(s)` : 'all good'}.`);
process.exit(bad ? 1 : 0);
