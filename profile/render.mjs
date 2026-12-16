// Draws every card twice (light and dark) into profile/cards/ and writes README.md.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildSvg } from './lib/svg.mjs';
import { faceGrid } from './lib/face.mjs';
import { loadData } from './lib/data.mjs';
import { layout } from './lib/layout.mjs';
import * as C from './lib/cards.mjs';
import { esc } from './lib/util.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(root, 'profile/config.json'), 'utf8'));
const data = await loadData(root);

const username = config.username || 'YOUR_USERNAME';
if (username === 'YOUR_USERNAME') console.log('render: set "username" in profile/config.json so the GitHub links point to you.');
const fixUrl = (u) => u.replaceAll('YOUR_USERNAME', username);
(config.projects || []).forEach((p) => (p.url = fixUrl(p.url)));
config.links.forEach((l) => (l.url = fixUrl(l.url)));

// Where the project cards come from. "recent" (default) is the repos pushed to most
// recently; "pinned" follows whatever you pin on your GitHub profile. The list in
// config.json is only a stand-in for before anything has been fetched.
const source = config.projectsFrom === 'pinned' ? data.pinned : data.projects;
const projects = (source?.length ? source : config.projects || []).slice(0, 4);
if (config.projectsFrom === 'pinned' && data.projects?.length && !data.pinned?.length)
  console.log('render: projectsFrom is "pinned" but no repos are pinned on the profile, so the most recent ones are used.');

const defs = [
  ['header', C.header],
  ['about', C.about],
  ['stack', C.stack],
  ['stats', C.stats],
  ['languages', C.languages],
  ['streak', C.streak],
  ['projects-heading', C.projectsHeading],
  ...projects.map((p, i) => [`project-${i + 1}`, C.project(p, i, p.stars ?? data.repoStars?.[p.name])]),
  ...config.links.slice(0, 4).map((l, i) => [`link-${i + 1}`, C.link(l, i)]),
  ['footer', C.footer],
];

await mkdir(path.join(root, 'profile/cards'), { recursive: true });
const alts = {};
const photo = path.join(root, config.photo || '');
const t = config.theme;
const { grid, placeholder } = await faceGrid(photo, 'dark', config.face);
if (placeholder) console.log(`render: no photo found at ${config.photo}, using a placeholder silhouette.`);
const ctx = { config, data, t, mode: 'dark', face: grid };
for (const [id, fn] of defs) {
  const def = fn(ctx);
  alts[id] = def.title;
  const svg = await buildSvg({ ...def, t });
  await writeFile(path.join(root, `profile/cards/${id}.svg`), svg);
}

// README.md
const rows = layout(config, projects);
const pic = (it) => {
  const img = `<img src="profile/cards/${it.id}.svg" alt="${esc(alts[it.id])}" width="${it.width}%">`;
  return it.href ? `<a href="${esc(it.href)}">${img}</a>` : img;
};
const readme = `<div align="center">

${rows.map((r) => `<p align="center">\n  ${r.items.map(pic).join('\n  ')}\n</p>`).join('\n\n')}

</div>
`;
await writeFile(path.join(root, 'README.md'), readme);
console.log(`render: wrote ${defs.length} cards and README.md (${data.real ? 'real GitHub data' : 'sample data'}).`);
