// The nine cards. Each function returns { w, h, T, H, body, css, defs, title, sample }.
// Colours come from classes (l0..l4, f1..f7) so the same markup works in light and dark.
import { esc, hash7, rng, wrap, fmt, r2 } from './util.mjs';
import { pixelText } from './pixelfont.mjs';
import { icon } from './icons.mjs';
import { rect } from './svg.mjs';
import { levels, streaks, languageSquares } from './data.mjs';

const CW = 0.6; // JetBrains Mono advance width, in em

const fmtDate = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const fmtDateY = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const text = (x, y, size, str, cls = '', extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}"${cls ? ` class="${cls}"` : ''}${extra}>${esc(str)}</text>`;

// The label every section opens with: an accent square, the section name, and the command it stands for.
function sectionHead(x, y, label, command, d = 0) {
  const ds = ` style="--d:${d.toFixed(2)}s"`;
  let s = `<rect class="p a" x="${x}" y="${y - 13}" width="14" height="14" rx="3"${ds}/>`;
  s += text(x + 26, y, 21, label, 'b fd', ds);
  if (command) s += text(x + 26 + (label.length + 2) * 21 * CW, y, 15, command, 'm fd', ds);
  return s;
}

/* ------------------------------------------------------------------ 1. HEADER */
export function header({ config, t, face }) {
  const w = 1280;
  const h = 420;
  const T = 13;
  let b = '';

  // Left: the photo as a 40x40 grid of rounded squares.
  const P = 9;
  const S = 7;
  const fx = 40;
  const fy = 30;
  for (let y = 0; y < 40; y++)
    for (let x = 0; x < 40; x++) {
      const v = face[y * 40 + x];
      b += rect(fx + x * P, fy + y * P, S, v ? `f${v}` : 'l0', (x + y) * 0.028, 2);
    }

  // Right: the name in big squares, over a sparse scattering of quiet ones.
  const left = 450;
  const right = w - 40;
  const avail = right - left;
  const pt = pixelText(config.name);
  const pitch = Math.max(14, Math.min(34, Math.floor(avail / Math.max(pt.cols, 1))));
  const size = Math.round(pitch * 0.82);
  const nameW = pt.cols * pitch - (pitch - size);
  const nx = left;
  const ny = 56;
  const nameCells = new Set(pt.on.map(([c, r]) => `${c},${r}`));

  // Quiet background squares on the same grid, skipping the letters themselves.
  const cols = Math.floor(avail / pitch);
  const rows = 7;
  const rand = rng([...config.name].reduce((s, c) => s + c.charCodeAt(0), 7));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (nameCells.has(`${c},${r}`)) continue;
      const q = rand();
      if (q > 0.3) continue;
      b += rect(nx + c * pitch, ny + r * pitch, size, q < 0.18 ? 'l0' : 'l1', (c + r) * 0.02, 4);
    }
  // The letters: they light up from left to right, then a soft sweep crosses them.
  let clip = '';
  for (const [c, r] of pt.on) {
    const x = nx + c * pitch;
    const y = ny + r * pitch;
    b += `<rect class="p nm" x="${x}" y="${y}" width="${size}" height="${size}" rx="4" style="--d:${((c + r) * 0.02).toFixed(2)}s;--e:${(1.4 + c * 0.05 + r * 0.01).toFixed(2)}s"/>`;
    clip += `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="4"/>`;
  }
  const bandH = rows * pitch;
  b += `<g clip-path="url(#nc)"><rect class="sw" x="${nx - 170}" y="${ny}" width="170" height="${bandH}" fill="url(#sg)"/></g>`;

  // Role, location and tagline, lined up under the name.
  let y = ny + bandH + 46;
  b += text(nx, y, 26, config.role, 'fd b', ' style="--d:3s"');
  if (config.location) {
    y += 36;
    b += `<rect class="fd l2" x="${nx}" y="${y - 13}" width="12" height="12" rx="3" style="--d:3.3s"/>`;
    b += text(nx + 24, y, 19, config.location, 'fd m', ' style="--d:3.3s"');
  }
  if (config.tagline) {
    y += 36;
    b += text(nx, y, 18, config.tagline, 'fd m', ' style="--d:3.6s"');
    const cx = nx + config.tagline.length * 18 * CW + 8;
    b += `<g class="fd" style="--d:3.6s"><rect class="cur a" x="${r2(cx)}" y="${y - 15}" width="10" height="18" rx="2"/></g>`;
  }

  const dist = nameW + 170;
  const css = `
.nm{fill:${t.levels[4]};animation-name:pop,lit;animation-delay:var(--d),var(--e)}
@keyframes lit{0%{fill:${t.levels[1]}}3%{fill:${t.levels[4]}}92%{fill:${t.levels[4]}}97%{fill:${t.levels[1]}}100%{fill:${t.levels[1]}}}
.sw{opacity:0;animation:sweep ${T}s linear infinite}
@keyframes sweep{0%,34%{opacity:0;transform:translateX(0)}35%{opacity:1;transform:translateX(0)}52%{opacity:1;transform:translateX(${dist}px)}53%,100%{opacity:0;transform:translateX(${dist}px)}}
`;
  const defs = `<clipPath id="nc">${clip}</clipPath><linearGradient id="sg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".72"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  return { w, h, T, H: 92, body: b, css, defs, title: `${config.name}, ${config.role}` };
}

/* ------------------------------------------------------------------ 2. ABOUT */
export function about({ config }) {
  const w = 1280;
  const items = config.about;
  const pitch = 44;
  const top = 116;
  const h = top + (items.length - 1) * pitch + 46;
  let b = sectionHead(40, 46, 'about', 'git log --graph');

  const nx = 46;
  items.forEach((it, i) => {
    const y = top + i * pitch;
    const d = 0.5 + i * 0.45;
    if (i < items.length - 1)
      b += `<rect class="gr a" x="${nx + 4}" y="${y - 7}" width="3" height="${pitch}" style="--d:${(d + 0.15).toFixed(2)}s"/>`;
    b += rect(nx, y - 15, 12, i === 0 ? 'l4' : 'l3', d, 3);
    const hash = hash7(`${it.message}|${it.when}`);
    const dd = (d + 0.12).toFixed(2);
    let x = 78;
    b += text(x, y, 18, hash, 'm fd', ` style="--d:${dd}s"`);
    x += 9 * 18 * CW;
    if (i === 0) {
      b += text(x, y, 18, '(HEAD -> main)', 'a b fd', ` style="--d:${dd}s"`);
      x += 16 * 18 * CW;
    }
    // The first word of the message is bold, the rest is normal, like a real log line.
    const [first, ...rest] = it.message.split(' ');
    b += text(x, y, 18, first, 'b fd', ` style="--d:${dd}s"`);
    if (rest.length) b += text(x + (first.length + 1) * 18 * CW, y, 18, rest.join(' '), 'fd', ` style="--d:${dd}s"`);
    b += text(w - 40, y, 15, it.when, 'm fd', ` text-anchor="end" style="--d:${dd}s"`);
  });
  return { w, h, T: 12, H: 92, body: b, css: '', title: `Git log of ${config.name}: ${items.map((i) => i.message).join('; ')}` };
}

/* ------------------------------------------------------------------ 3. STACK */
export function stack({ config, t, mode }) {
  const w = 1280;
  const items = config.stack.slice(0, 16);
  const rows = Math.ceil(items.length / 8);
  const perRow = Math.ceil(items.length / rows);
  const tw = Math.floor((w - 80) / perRow);
  const th = 132;
  const h = 76 + rows * th + 16;
  let b = sectionHead(40, 46, 'stack', `ls ~/stack | wc -l  ${items.length}`);
  items.forEach((it, i) => {
    const r = Math.floor(i / perRow);
    const c = i % perRow;
    const x = 40 + c * tw;
    const y = 76 + r * th;
    const d = (0.3 + i * 0.12).toFixed(2);
    const fs = Math.min(17, Math.floor((tw - 16) / Math.max(it.name.length * CW, 1)));
    b += `<g class="fl" style="--d:${d}s">`;
    b += `<rect class="l0" x="${x + 8}" y="${y}" width="${tw - 16}" height="${th - 18}" rx="12"/>`;
    b += icon(it.icon, x + tw / 2 - 26, y + 24, 52, t.levels[3], { brand: config.brandLogos === true, mode });
    b += text(x + tw / 2, y + 100, fs, it.name, 'b', ' text-anchor="middle"');
    b += `</g>`;
  });
  return { w, h, T: 12, H: 92, body: b, css: '', title: `Tech stack: ${items.map((i) => i.name).join(', ')}` };
}

/* ------------------------------------------------------------------ 4. STATS */
export function stats({ data }) {
  const w = 630;
  const h = 400;
  const items = [
    ['commits', data.commits],
    ['PRs', data.pullRequests],
    ['issues', data.issues],
    ['stars', data.stars],
    ['repos', data.repos],
  ];
  const max = Math.max(...items.map((i) => i[1]), 1);
  const maxRows = 11;
  const blocks = (n) => (n <= 0 ? 0 : max <= 1 ? 1 : 1 + Math.round((Math.log(n) / Math.log(max)) * (maxRows - 1)));
  let b = sectionHead(32, 44, 'stats', '');
  const colW = (w - 64) / 5;
  const base = 330;
  const bw = Math.min(62, colW - 24);
  const bh = 16;
  const gap = 5;
  items.forEach(([label, n], c) => {
    const cx = 32 + colW * c + colW / 2;
    const rows = blocks(n);
    for (let r = 0; r < rows; r++) {
      const lvl = Math.min(4, 1 + Math.round((r / Math.max(maxRows - 1, 1)) * 3));
      const d = (0.3 + c * 0.2 + r * 0.06).toFixed(2);
      const y = base - (r + 1) * (bh + gap);
      b += `<rect class="dr l${lvl}" x="${r2(cx - bw / 2)}" y="${y}" width="${bw}" height="${bh}" rx="3" style="--d:${d}s"/>`;
    }
    const top = base - rows * (bh + gap);
    b += text(r2(cx), top - 10, 22, fmt(n), 'b fd', ` text-anchor="middle" style="--d:${(0.3 + c * 0.2 + rows * 0.06 + 0.2).toFixed(2)}s"`);
    b += text(r2(cx), base + 30, 16, label, 'm', ' text-anchor="middle"');
  });
  b += `<rect x="32" y="${base + 5}" width="${w - 64}" height="1" class="l1"/>`;
  b += text(32, h - 16, 13, 'tower height uses a log scale', 'm');
  return {
    w, h, T: 11, H: 92, body: b, css: '', sample: !data.real,
    title: `GitHub stats: ${items.map(([l, n]) => `${n} ${l}`).join(', ')}`,
  };
}

/* ------------------------------------------------------------------ 5. LANGUAGES */
export function languages({ data }) {
  const w = 630;
  const h = 400;
  const groups = languageSquares(data.languages);
  const lvlOf = (g, i) => (g.other ? 'lo' : `l${4 - i}`);
  let b = sectionHead(32, 44, 'languages', '');
  const gx = 32;
  const gy = 80;
  const sq = 24;
  const pitch = 28;
  let n = 0;
  groups.forEach((g, i) => {
    for (let k = 0; k < g.squares; k++, n++) {
      const x = gx + (n % 10) * pitch;
      const y = gy + Math.floor(n / 10) * pitch;
      b += rect(x, y, sq, lvlOf(g, i), 0.3 + n * 0.022, 4);
    }
  });
  const lx = gx + 10 * pitch + 26;
  groups.forEach((g, i) => {
    const y = 112 + i * 44;
    const d = (0.3 + groups.slice(0, i).reduce((s, q) => s + q.squares, 0) * 0.022).toFixed(2);
    b += `<g class="fd" style="--d:${d}s"><rect class="${lvlOf(g, i)}" x="${lx}" y="${y - 15}" width="18" height="18" rx="4"/>`;
    b += text(lx + 28, y, 18, g.name.slice(0, 11), '');
    b += text(w - 32, y, 17, `${g.exact.toFixed(1)}%`, 'b m', ' text-anchor="end"');
    b += `</g>`;
  });
  b += text(32, h - 16, 13, '1 square = 1% of the code in my public repos', 'm');
  return {
    w, h, T: 11, H: 92, body: b, css: '', sample: !data.real,
    title: `Languages: ${groups.map((g) => `${g.name} ${g.exact.toFixed(1)}%`).join(', ')}`,
  };
}

/* ------------------------------------------------------------------ 6. STREAK */
export function streak({ data, t }) {
  const w = 1280;
  const h = 340;
  const days = data.days;
  const lv = levels(days);
  const { longest, current } = streaks(days);
  const first = days[0].weekday;
  const pitch = 15;
  const sq = 12;
  const gx = 86;
  const gy = 108;
  const colOf = (i) => Math.floor((i + first) / 7);
  const cols = colOf(days.length - 1) + 1;

  let b = sectionHead(40, 46, 'streak', 'git log --since="1 year ago"');
  // Weekday labels down the left.
  ['Mon', 'Wed', 'Fri'].forEach((name, k) => {
    b += text(gx - 12, gy + (k * 2 + 1) * pitch + 10, 13, name, 'm', ' text-anchor="end"');
  });
  // Month labels, placed above the column that holds the 1st of each month.
  let lastLabelCol = -9;
  days.forEach((d, i) => {
    const c = colOf(i);
    if (d.date.slice(8, 10) === '01' && c - lastLabelCol >= 3 && c <= cols - 3) {
      const name = new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
      b += text(gx + c * pitch, gy - 10, 13, name, 'm');
      lastLabelCol = c;
    }
  });
  days.forEach((d, i) => {
    const c = colOf(i);
    b += rect(gx + c * pitch, gy + d.weekday * pitch, sq, `l${lv[i]}`, 0.3 + c * 0.024, 3);
  });
  // The longest streak lights up one day at a time.
  if (longest.len > 0) {
    const step = Math.min(0.07, 2.2 / longest.len);
    for (let i = longest.start; i <= longest.end; i++) {
      const d = days[i];
      const c = colOf(i);
      b += `<rect class="p hi" x="${gx + c * pitch}" y="${gy + d.weekday * pitch}" width="${sq}" height="${sq}" rx="3" style="--d:${(2 + (i - longest.start) * step).toFixed(2)}s"/>`;
    }
  }
  // Legend under the graph.
  const ly = gy + 7 * pitch + 20;
  b += text(gx, ly + 10, 13, 'Less', 'm');
  for (let k = 0; k < 5; k++) b += `<rect class="l${k}" x="${gx + 42 + k * 18}" y="${ly}" width="12" height="12" rx="3"/>`;
  b += text(gx + 42 + 5 * 18 + 6, ly + 10, 13, 'More', 'm');
  b += `<rect class="hi" x="${gx + 230}" y="${ly}" width="12" height="12" rx="3"/>`;
  b += text(gx + 250, ly + 10, 13, 'Longest streak', 'm');

  // Numbers beside the graph.
  const nx = gx + cols * pitch + 48;
  const block = (i, big, label, sub, d) => {
    const y = 104 + i * 76;
    return `<g class="fd" style="--d:${d}s">${text(nx, y, 32, big, 'b a')}${text(nx, y + 22, 14, label, 'm')}${text(nx, y + 42, 13, sub, 'm')}</g>`;
  };
  b += block(0, fmt(data.totalContributions), 'contributions this year', `${fmtDate(days[0].date)} - ${fmtDateY(days[days.length - 1].date)}`, 0.6);
  b += block(
    1, `${current.len} ${current.len === 1 ? 'day' : 'days'}`, 'current streak',
    current.len ? `${fmtDate(days[current.start].date)} - ${fmtDateY(days[current.end].date)}` : 'no streak right now', 0.9,
  );
  b += block(
    2, `${longest.len} ${longest.len === 1 ? 'day' : 'days'}`, 'longest streak',
    longest.len ? `${fmtDate(days[longest.start].date)} - ${fmtDateY(days[longest.end].date)}` : 'no streak yet', 1.2,
  );
  const css = `.hi{fill:${t.hi}}`;
  return {
    w, h, T: 14, H: 93, body: b, css, sample: !data.real,
    title: `Contributions in the last year: ${data.totalContributions} total, current streak ${current.len} days, longest streak ${longest.len} days`,
  };
}

/* ------------------------------------------------------------------ 7. PROJECTS */
export function projectsHeading() {
  const w = 1280;
  const h = 76;
  let b = sectionHead(40, 46, 'projects', 'gh repo list --pinned');
  const rand = rng(77);
  for (let c = 0; c < 24; c++)
    for (let r = 0; r < 3; r++) {
      const q = rand();
      if (q > 0.55) continue;
      b += rect(w - 40 - 24 * 15 + c * 15, 20 + r * 15, 12, q < 0.3 ? 'l1' : q < 0.46 ? 'l2' : 'l3', 0.2 + c * 0.04 + r * 0.02, 3);
    }
  return { w, h, T: 12, H: 92, body: b, css: '', title: 'Projects' };
}

const REPO_ICON =
  '<path d="M2 2.5A2.5 2.5 0 014.5 0h8.75a.75.75 0 01.75.75v12.5a.75.75 0 01-.75.75h-2.5a.75.75 0 110-1.5h1.75v-2h-8a1 1 0 00-.714 1.7.75.75 0 01-1.072 1.05A2.495 2.495 0 012 11.5zm10.5-1V9h-8c-.356 0-.694.074-1 .208V2.5a1 1 0 011-1zM5 12.25v3.25a.25.25 0 00.4.2l1.45-1.087a.25.25 0 01.3 0L8.6 15.7a.25.25 0 00.4-.2v-3.25a.25.25 0 00-.25-.25h-3.5a.25.25 0 00-.25.25z"/>';

export function project(p, i, stars) {
  return ({ t }) => {
    const w = 630;
    const h = 212;
    let b = '';
    const d0 = 0.3 + i * 0.15;
    b += `<g transform="translate(32 26) scale(1.25)" fill="${t.muted}"><g class="fd" style="--d:${d0.toFixed(2)}s">${REPO_ICON}</g></g>`;
    b += text(58, 44, 22, p.name.slice(0, 24), 'b a fd', ` style="--d:${(d0 + 0.12).toFixed(2)}s"`);
    const badgeX = 58 + (p.name.slice(0, 24).length + 1) * 22 * CW;
    b += `<g class="fd" style="--d:${(d0 + 0.2).toFixed(2)}s"><rect x="${r2(badgeX)}" y="28" width="58" height="22" rx="11" class="l0"/>${text(r2(badgeX + 29), 44, 13, 'Public', 'm', ' text-anchor="middle"')}</g>`;
    // Stars, when the fetched data knows this repo: one small square per star, up to five.
    if (typeof stars === 'number' && stars > 0) {
      const n = Math.min(5, stars);
      for (let k = 0; k < n; k++)
        b += rect(w - 34 - (n - k) * 15, 32, 12, k < Math.min(stars, 5) ? 'l3' : 'l1', d0 + 0.3 + k * 0.08, 3);
      b += text(w - 34 - n * 15 - 8, 44, 14, String(stars), 'm fd', ` text-anchor="end" style="--d:${(d0 + 0.3).toFixed(2)}s"`);
    }
    // A repo with no description on GitHub says so plainly rather than sitting blank;
    // adding one on GitHub makes it appear here on the next run.
    const lines = p.description ? wrap(p.description, 56, 3) : ['No description on GitHub yet.'];
    const cls = p.description ? 'm fd' : 'lo fd';
    lines.forEach((ln, k) => (b += text(32, 92 + k * 24, 16, ln, cls, ` style="--d:${(d0 + 0.4 + k * 0.12).toFixed(2)}s"`)));
    const by = 180;
    b += `<g class="fd" style="--d:${(d0 + 0.8).toFixed(2)}s">`;
    if (p.language) b += `<rect class="a" x="32" y="${by - 11}" width="11" height="11" rx="3"/>${text(50, by, 15, p.language, '')}`;
    let tx = p.language ? 50 + (p.language.length + 1.6) * 15 * CW : 32;
    for (const tag of (p.tags || []).slice(0, 3)) {
      const tw = tag.length * 13 * CW + 18;
      if (tx + tw > w - 30) break;
      b += `<rect x="${r2(tx)}" y="${by - 17}" width="${r2(tw)}" height="25" rx="6" class="l0"/>`;
      b += text(r2(tx + tw / 2), by, 13, tag, 'a', ' text-anchor="middle"');
      tx += tw + 9;
    }
    b += `</g>`;
    const bits = [p.description, p.language && `written in ${p.language}`, p.tags?.length && p.tags.join(', ')].filter(Boolean);
    return { w, h, T: 12, H: 92, body: b, css: '', title: bits.length ? `${p.name}: ${bits.join('. ')}` : `${p.name} repository` };
  };
}

/* ------------------------------------------------------------------ 8. LINKS */
export function link(l, i) {
  return ({ config, t, mode }) => {
    const w = 300;
    const h = 92;
    let b = `<g class="fd" style="--d:${(0.2 + i * 0.12).toFixed(2)}s">${icon(l.icon, 30, 29, 34, t.levels[3], { brand: config.brandLogos === true, mode })}</g>`;
    const fs = Math.min(23, Math.floor((w - 110) / Math.max(l.label.length * CW, 1)));
    b += text(78, 54, fs, l.label, 'b fd', ` style="--d:${(0.35 + i * 0.12).toFixed(2)}s"`);
    // A short dotted rule under the label, made of small squares.
    const n = Math.min(10, Math.floor((l.label.length * fs * CW) / 10));
    for (let k = 0; k < n; k++) b += rect(78 + k * 10, 64, 6, k < n - 3 ? 'l3' : 'l2', 0.6 + k * 0.05, 1);
    return { w, h, T: 12, H: 92, body: b, css: '', title: `${l.label} link` };
  };
}

/* ------------------------------------------------------------------ 9. FOOTER */
export function footer({ config, t }) {
  const w = 1280;
  const h = 210;
  const cmd = 'git push origin main';
  const size = 26;
  const cmdW = (cmd.length + 2) * size * CW;
  let b = text(40, 58, size, `$ ${cmd}`, 'b');
  b += `<rect class="cv" x="36" y="32" width="${r2(cmdW + 12)}" height="38" fill="${t.card}" style="--d:0.3s"/>`;
  b += text(40, 104, 16, 'Writing objects: 100%', 'm fd', ' style="--d:1.2s"');
  const n = 48;
  const step = (w - 80) / n;
  const bw = Math.floor(step) - 4;
  for (let i = 0; i < n; i++) b += `<rect class="l0" x="${r2(40 + i * step)}" y="124" width="${bw}" height="${bw}" rx="4"/>`;
  for (let i = 0; i < n; i++) {
    const lvl = Math.min(4, 1 + Math.floor((i / n) * 4));
    b += rect(r2(40 + i * step), 124, bw, `l${lvl}`, 1.5 + i * 0.045, 4);
  }
  b += `<g class="fd" style="--d:4s"><rect class="a" x="40" y="${124 + bw + 22}" width="15" height="15" rx="4"/>${text(66, 124 + bw + 37, 24, 'Everything up-to-date', 'b')}</g>`;
  b += text(w - 40, 124 + bw + 37, 15, `${config.name} | ${config.role.split('|')[0].trim()}`, 'm fd', ' text-anchor="end" style="--d:4.2s"');
  const steps = cmd.length + 2;
  const css = `
.cv{transform:scaleX(0);transform-box:fill-box;transform-origin:100% 50%;animation:cover 12s infinite both;animation-delay:var(--d)}
@keyframes cover{0%{transform:scaleX(1);animation-timing-function:steps(${steps},end)}9%{transform:scaleX(0)}92%{transform:scaleX(0)}93%{transform:scaleX(1)}100%{transform:scaleX(1)}}
`;
  return { w, h, T: 12, H: 92, body: b, css, title: 'git push origin main. Everything up-to-date.' };
}
