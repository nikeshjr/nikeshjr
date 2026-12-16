// Local preview: shows the README cards in light and dark at GitHub's README width, and serves it.
// Usage: node profile/preview.mjs [port]      (add --build to only write the files)
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { layout } from './lib/layout.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(root, 'profile/config.json'), 'utf8'));
const rows = layout(config);

const panel = (src) => `
<section class="panel dark">
  <h2>GitHub dark</h2>
  <div class="readme">
    ${rows.map((r) => `<p>${r.items.map((it) => `<a href="${it.href || '#'}" target="_blank" rel="noreferrer"><img src="${src(it.id)}" width="${it.width}%" alt="${it.id}"></a>`).join(' ')}</p>`).join('\n    ')}
  </div>
</section>`;

const page = (src) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Profile README preview</title>
<style>
body{margin:0;font:14px system-ui,sans-serif;background:#888;display:flex;flex-wrap:wrap;gap:24px;padding:24px;justify-content:center}
.panel{width:878px;box-sizing:border-box;padding:24px 24px 32px;border-radius:12px}
.panel.light{background:#fff;color:#1f2328;border:1px solid #d1d9e0}
.panel.dark{background:#0d1117;color:#f0f6fc;border:1px solid #3d444d}
h2{margin:0 0 16px;font-size:13px;font-weight:600;opacity:.6;text-transform:uppercase;letter-spacing:.08em}
.readme{width:830px;max-width:100%}
.readme p{margin:0 0 16px;text-align:center}
.readme img{vertical-align:top;max-width:100%;height:auto}
a{text-decoration:none}
</style></head><body>
${panel(src)}
</body></html>`;

await mkdir(path.join(root, 'profile/preview'), { recursive: true });
await writeFile(path.join(root, 'profile/preview/index.html'), page((id) => `../cards/${id}.svg`));

// A single file with every card inlined, handy to open anywhere.
const cache = {};
for (const r of rows)
  for (const it of r.items)
    cache[it.id] ??= `data:image/svg+xml;base64,${(await readFile(path.join(root, `profile/cards/${it.id}.svg`))).toString('base64')}`;
await writeFile(path.join(root, 'profile/preview/standalone.html'), page((id) => cache[id]));

if (process.argv.includes('--build')) {
  console.log('preview: wrote profile/preview/index.html and standalone.html');
} else {
  const port = Number(process.argv[2]) || 4173;
  const types = { '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json' };
  http
    .createServer(async (req, res) => {
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === '/') return res.writeHead(302, { Location: '/profile/preview/index.html' }).end();
      const file = path.join(root, p);
      if (!file.startsWith(root)) return res.writeHead(403).end();
      try {
        res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'text/plain' }).end(await readFile(file));
      } catch {
        res.writeHead(404).end('not found');
      }
    })
    .listen(port, () => console.log(`preview: http://localhost:${port}/`));
}
