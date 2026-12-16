import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const dir = require.resolve('@fontsource/jetbrains-mono/package.json').replace(/package\.json$/, 'files/');
const cache = {};

async function source(weight) {
  cache[weight] ??= await readFile(`${dir}jetbrains-mono-latin-${weight}-normal.woff2`);
  return cache[weight];
}

// Returns @font-face CSS with JetBrains Mono (400 and 700) cut down to the given characters, as base64.
export async function fontCss(chars) {
  const set = [...new Set(String(chars) + ' ?')].join('');
  let css = '';
  for (const weight of [400, 700]) {
    const buf = await subsetFont(await source(weight), set, { targetFormat: 'woff2' });
    css += `@font-face{font-family:JB;font-weight:${weight};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`;
  }
  return css;
}
