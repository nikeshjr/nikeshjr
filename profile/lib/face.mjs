import sharp from 'sharp';
import { existsSync } from 'node:fs';

const SIZE = 40;

// Used when no photo is found: a soft head-and-shoulders shape, so the header still looks right.
const SILHOUETTE = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
<defs>
<radialGradient id="h" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="#c8c8c8"/><stop offset="1" stop-color="#6a6a6a"/></radialGradient>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c7c7c"/><stop offset="1" stop-color="#3c3c3c"/></linearGradient>
</defs>
<rect width="200" height="200" fill="#ffffff"/>
<path d="M18 200c4-48 32-66 82-66s78 18 82 66z" fill="url(#s)"/>
<rect x="84" y="108" width="32" height="34" rx="10" fill="#8a8a8a"/>
<ellipse cx="100" cy="76" rx="38" ry="46" fill="url(#h)"/>
<path d="M60 70c0-34 22-48 42-48 24 0 42 16 38 50-10-22-26-28-42-28s-30 8-38 26z" fill="#3a3a3a"/>
</svg>`;

// Reads a photo and returns 1600 numbers (40x40): 0 is an empty square, 1 to 7 are the shades.
// mode "light": darker pixels get stronger shades. mode "dark": brighter pixels do,
// so the picture reads the same way round in both themes.
//
// opts.crop  {left,top,size} as fractions of the image, to frame the face yourself
// opts.gamma >1 pushes mid-tones down, so only the brightest part stays strong (default 1)
// opts.cut    0..1, how much of the quiet end becomes empty squares (default 0)
// opts.detail 0..1, how much of each cell's darkest pixel to keep, so thin lines survive
// opts.invertLight  true (default) suits a subject that is darker than its background:
//                    light mode then draws the dark parts. Set false for a bright subject on a
//                    dark ground, so the bright part is drawn in both modes.
// opts.keepBackground  true to skip the plain-background detection
export async function faceGrid(photoPath, mode, opts = {}) {
  const { crop, gamma = 1, cut = 0, detail = 0, keepBackground = false, invertLight = true } = opts || {};
  const hasPhoto = photoPath && existsSync(photoPath);
  let img = hasPhoto ? sharp(photoPath).rotate() : sharp(Buffer.from(SILHOUETTE));
  if (hasPhoto && crop) {
    const meta = await img.metadata();
    const side = Math.min(meta.width, meta.height);
    const w = Math.max(1, Math.round(crop.size * side));
    img = sharp(
      await img
        .extract({
          left: Math.min(meta.width - w, Math.max(0, Math.round(crop.left * meta.width))),
          top: Math.min(meta.height - w, Math.max(0, Math.round(crop.top * meta.height))),
          width: w,
          height: w,
        })
        .toBuffer(),
    );
  }
  // Sample at 4x and pool down, so thin dark strokes (eyes, mouth, outlines) survive the
  // shrink instead of being averaged away. `detail` mixes the darkest pixel of each cell
  // into its average: 0 is a plain average, 1 takes the darkest pixel.
  const F = 4;
  const { data: fine } = await img
    .resize(SIZE * F, SIZE * F, { fit: 'cover', position: hasPhoto && !crop ? sharp.strategy.attention : 'centre' })
    .flatten({ background: '#ffffff' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const n = SIZE * SIZE;
  const W = SIZE * F;
  const lum = (p) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
  // Pool each F x F block down to one cell: average colour, plus the block's darkest value.
  const data = new Uint8Array(n * 3);
  const dark = new Float64Array(n);
  for (let cy = 0; cy < SIZE; cy++)
    for (let cx = 0; cx < SIZE; cx++) {
      let r = 0, g = 0, b = 0, lo = 255;
      for (let dy = 0; dy < F; dy++)
        for (let dx = 0; dx < F; dx++) {
          const j = ((cy * F + dy) * W + cx * F + dx) * 3;
          const p = [fine[j], fine[j + 1], fine[j + 2]];
          r += p[0]; g += p[1]; b += p[2];
          const l = lum(p);
          if (l < lo) lo = l;
        }
      const i = cy * SIZE + cx;
      const c = F * F;
      data[i * 3] = Math.round(r / c);
      data[i * 3 + 1] = Math.round(g / c);
      data[i * 3 + 2] = Math.round(b / c);
      dark[i] = lo;
    }
  const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const tone0 = (i) => lum(px(i)) * (1 - detail) + dark[i] * detail;

  // Try to spot a plain background by colour, using the median of the border ring.
  // Only trust it when it covers a believable slice of the picture; a photo whose
  // background is the same colour as the hair would otherwise come out half eaten.
  let isBg = new Array(n).fill(false);
  if (!keepBackground) {
    const ring = [];
    for (let i = 0; i < SIZE; i++) ring.push(px(i), px((SIZE - 1) * SIZE + i), px(i * SIZE), px(i * SIZE + SIZE - 1));
    const bg = [0, 1, 2].map((c) => ring.map((p) => p[c]).sort((a, b) => a - b)[Math.floor(ring.length / 2)]);
    const near = new Array(n);
    for (let i = 0; i < n; i++) {
      const p = px(i);
      near[i] = Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]) < 36;
    }
    const share = near.filter(Boolean).length / n;
    if (share > 0.06 && share < 0.62) {
      // Remove lone specks so the background stays clean.
      const clean = near.slice();
      for (let y = 1; y < SIZE - 1; y++)
        for (let x = 1; x < SIZE - 1; x++) {
          const i = y * SIZE + x;
          const around = [-1, 1, -SIZE, SIZE].filter((d) => near[i + d]).length;
          if (!near[i] && around >= 4) clean[i] = true;
          if (near[i] && around === 0) clean[i] = false;
        }
      isBg = clean;
    }
  }

  const vals = [];
  for (let i = 0; i < n; i++) if (!isBg[i]) vals.push(tone0(i));
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.03)] ?? 0;
  const hi = vals[Math.floor(vals.length * 0.97)] ?? 255;

  const out = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    if (isBg[i]) continue;
    let tone = Math.min(1, Math.max(0, (tone0(i) - lo) / Math.max(1, hi - lo)));
    if (mode === 'light' && invertLight) tone = 1 - tone;
    if (gamma !== 1) tone = Math.pow(tone, gamma);
    if (tone <= cut) continue; // stays an empty square
    out[i] = 1 + Math.round(((tone - cut) / Math.max(1e-6, 1 - cut)) * 6);
  }
  return { grid: out, placeholder: !hasPhoto };
}
