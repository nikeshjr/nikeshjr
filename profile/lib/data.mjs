import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { rng } from './util.mjs';

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

function sampleData() {
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const sunday = today - new Date(today).getUTCDay() * DAY;
  const start = sunday - 52 * 7 * DAY;
  const rand = rng(2024);
  const days = [];
  for (let t = start, i = 0; t <= today; t += DAY, i++) {
    const wd = i % 7;
    const busy = Math.sin(i / 23) > -0.3;
    let count = 0;
    if (rand() < (wd === 0 || wd === 6 ? 0.35 : 0.72) * (busy ? 1 : 0.5)) count = 1 + Math.floor(rand() * rand() * 12);
    days.push({ date: iso(t), count, weekday: wd });
  }
  return {
    real: false,
    commits: 612,
    pullRequests: 48,
    issues: 17,
    stars: 35,
    repos: 24,
    totalContributions: days.reduce((s, d) => s + d.count, 0),
    days,
    languages: [
      { name: 'JavaScript', size: 46 },
      { name: 'TypeScript', size: 20 },
      { name: 'HTML', size: 14 },
      { name: 'CSS', size: 12 },
      { name: 'Shell', size: 5 },
      { name: 'Other', size: 3 },
    ],
  };
}

export async function loadData(root) {
  try {
    const raw = JSON.parse(await readFile(path.join(root, 'profile/data/github.json'), 'utf8'));
    if (!raw.days?.length) throw new Error('no days');
    return { real: true, ...raw };
  } catch {
    return sampleData();
  }
}

// Contribution level 0 to 4 for every day, using quartiles of the non-zero days.
export function levels(days) {
  const nz = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p) => nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] ?? 0;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  return days.map((d) => (d.count === 0 ? 0 : 1 + (d.count > q1) + (d.count > q2) + (d.count > q3)));
}

export function streaks(days) {
  let longest = { len: 0, start: -1, end: -1 };
  let cur = 0;
  let s = 0;
  days.forEach((d, i) => {
    if (d.count > 0) {
      if (cur === 0) s = i;
      cur++;
      if (cur > longest.len) longest = { len: cur, start: s, end: i };
    } else cur = 0;
  });
  // Current streak: today may still be empty, so start from yesterday in that case.
  let i = days.length - 1;
  if (days[i] && days[i].count === 0) i--;
  let end = i;
  while (i >= 0 && days[i].count > 0) i--;
  const current = end >= 0 && end > i ? { len: end - i, start: i + 1, end } : { len: 0, start: -1, end: -1 };
  return { longest, current };
}

// Top 4 languages plus "Other", shared out over 100 squares (largest remainder).
export function languageSquares(languages) {
  const total = languages.reduce((s, l) => s + l.size, 0) || 1;
  const top = languages.slice(0, 4);
  const restSize = languages.slice(4).reduce((s, l) => s + l.size, 0);
  const groups = top.map((l) => ({ name: l.name, size: l.size }));
  if (restSize > 0) groups.push({ name: 'Other', size: restSize, other: true });
  groups.forEach((g) => {
    g.exact = (g.size / total) * 100;
    g.squares = Math.floor(g.exact);
  });
  let left = 100 - groups.reduce((s, g) => s + g.squares, 0);
  [...groups].sort((a, b) => b.exact - b.squares - (a.exact - a.squares)).forEach((g) => {
    if (left > 0) {
      g.squares++;
      left--;
    }
  });
  return groups.filter((g) => g.squares > 0);
}
