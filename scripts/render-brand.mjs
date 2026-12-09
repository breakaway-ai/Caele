/**
 * Builds Cáele icons from the palm sketch.
 * Run from the repo root: node scripts/render-brand.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";

const SOURCE = "/cursor/stores/bot/caele/hand-palm-concept.jpg";
const CREAM = { r: 252, g: 248, b: 236 };
const PAPEL = "#FCF8EC";
const TINTA = "#0d2d25";
const MANGO = "#ED9E2F";
const EMERALD = "#007247";

function isBg(r, g, b) {
  return r > 228 && g > 218 && b > 198 && Math.abs(r - g) < 28 && Math.abs(g - b) < 40;
}
function isCoral(r, g, b) {
  return r > 150 && g < 170 && b < 150 && r > g + 28 && r > b + 24;
}
function isGold(r, g, b) {
  return r > 165 && g > 85 && b < 150 && r > b + 35 && g > b - 10 && r >= g - 10;
}
function isGreen(r, g, b) {
  return g > 45 && g + 8 >= r && g > b && r < 180;
}

function components(mask, w, h) {
  const labels = new Int32Array(w * h);
  const sizes = [0];
  let current = 0;
  const stack = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || labels[i]) continue;
    current += 1;
    let size = 0;
    stack.push(i);
    labels[i] = current;
    while (stack.length) {
      const p = stack.pop();
      size += 1;
      const x = p % w;
      const neighbors = [p - 1, p + 1, p - w, p + w];
      if (x === 0) neighbors[0] = -1;
      if (x === w - 1) neighbors[1] = -1;
      for (const n of neighbors) {
        if (n < 0 || n >= mask.length) continue;
        if (!mask[n] || labels[n]) continue;
        labels[n] = current;
        stack.push(n);
      }
    }
    sizes[current] = size;
  }
  let best = 1;
  for (let id = 2; id < sizes.length; id++) if (sizes[id] > sizes[best]) best = id;
  return { labels, best, sizes };
}

function dilate(mask, w, h, radius) {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!mask[i]) continue;
      for (let dy = -radius; dy <= radius; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          out[yy * w + xx] = 1;
        }
      }
    }
  }
  return out;
}

function cropSquare(rgba, w, h, box, padRatio) {
  const bw = box.maxX - box.minX + 1;
  const bh = box.maxY - box.minY + 1;
  const side = Math.ceil(Math.max(bw, bh) / (1 - padRatio * 2));
  const cx = (box.minX + box.maxX) / 2;
  const cy = (box.minY + box.maxY) / 2;
  let left = Math.round(cx - side / 2);
  let top = Math.round(cy - side / 2);
  left = Math.max(0, Math.min(left, w - side));
  top = Math.max(0, Math.min(top, h - side));
  const out = Buffer.alloc(side * side * 4);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const sx = left + x;
      const sy = top + y;
      const si = (sy * w + sx) * 4;
      const di = (y * side + x) * 4;
      const r = rgba[si];
      const g = rgba[si + 1];
      const b = rgba[si + 2];
      const a = rgba[si + 3];
      if (a < 16 || isBg(r, g, b)) {
        out[di] = CREAM.r;
        out[di + 1] = CREAM.g;
        out[di + 2] = CREAM.b;
        out[di + 3] = 255;
      } else {
        out[di] = r;
        out[di + 1] = g;
        out[di + 2] = b;
        out[di + 3] = 255;
      }
    }
  }
  return { data: out, side, left, top };
}

async function png(data, width, height, size, file) {
  mkdirSync(dirname(file), { recursive: true });
  await sharp(data, { raw: { width, height, channels: 4 } })
    .resize(size, size, { fit: "fill", kernel: "lanczos3" })
    .png({ compressionLevel: 9, palette: true, quality: 92, effort: 10 })
    .toFile(file);
  console.log(file);
}

function writeIco(images, file) {
  // PNG-compressed ICO. Width byte 0 means 256, so stay at 16/32/48.
  const count = images.length;
  const header = 6 + count * 16;
  let offset = header;
  const entries = [];
  for (const image of images) {
    entries.push({ image, offset });
    offset += image.png.length;
  }
  const buf = Buffer.alloc(offset);
  buf.writeUInt16LE(0, 0);
  buf.writeUInt16LE(1, 2);
  buf.writeUInt16LE(count, 4);
  entries.forEach((entry, i) => {
    const at = 6 + i * 16;
    buf.writeUInt8(entry.image.size >= 256 ? 0 : entry.image.size, at);
    buf.writeUInt8(entry.image.size >= 256 ? 0 : entry.image.size, at + 1);
    buf.writeUInt16LE(1, at + 4);
    buf.writeUInt16LE(32, at + 6);
    buf.writeUInt32LE(entry.image.png.length, at + 8);
    buf.writeUInt32LE(entry.offset, at + 12);
    entry.image.png.copy(buf, entry.offset);
  });
  writeFileSync(file, buf);
}

const root = process.cwd();
const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const rgba = Buffer.from(data);

const gold = new Uint8Array(w * h);
const green = new Uint8Array(w * h);
const coral = new Uint8Array(w * h);
const other = new Uint8Array(w * h);
let minX = w;
let minY = h;
let maxX = 0;
let maxY = 0;
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const o = i * 4;
    const r = rgba[o];
    const g = rgba[o + 1];
    const b = rgba[o + 2];
    if (isBg(r, g, b)) continue;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (isCoral(r, g, b)) coral[i] = 1;
    else if (isGold(r, g, b)) gold[i] = 1;
    else if (isGreen(r, g, b)) green[i] = 1;
    else other[i] = 1;
  }
}

const full = cropSquare(rgba, w, h, { minX, minY, maxX, maxY }, 0.13);
console.log("full crop", full.side, "from", full.left, full.top, "content", minX, minY, maxX, maxY);

const { labels, best } = components(gold, w, h);
const coin = new Uint8Array(w * h);
const spark = new Uint8Array(w * h);
for (let i = 0; i < gold.length; i++) {
  if (!gold[i]) continue;
  if (labels[i] === best) coin[i] = 1;
  else spark[i] = 1;
}
const keepCore = new Uint8Array(w * h);
for (let i = 0; i < keepCore.length; i++) keepCore[i] = green[i] || coin[i] ? 1 : 0;
const near = dilate(keepCore, w, h, 2);
const drop = dilate(coral, w, h, 2);
const dropSpark = dilate(spark, w, h, 2);
const small = Buffer.from(rgba);
let sMinX = w;
let sMinY = h;
let sMaxX = 0;
let sMaxY = 0;
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const o = i * 4;
    const keep = keepCore[i] || (other[i] && near[i] && !drop[i] && !dropSpark[i]);
    if (!keep) {
      small[o + 3] = 0;
      continue;
    }
    small[o + 3] = 255;
    if (x < sMinX) sMinX = x;
    if (y < sMinY) sMinY = y;
    if (x > sMaxX) sMaxX = x;
    if (y > sMaxY) sMaxY = y;
  }
}
const sw = sMaxX - sMinX + 1;
const sh = sMaxY - sMinY + 1;
const pad = Math.round(Math.max(sw, sh) * 0.06);
const smallSide = Math.max(sw, sh) + pad * 2;
const smallBuf = Buffer.alloc(smallSide * smallSide * 4);
const ox = Math.round((smallSide - sw) / 2) - sMinX;
const oy = Math.round((smallSide - sh) / 2) - sMinY;
for (let y = sMinY; y <= sMaxY; y++) {
  for (let x = sMinX; x <= sMaxX; x++) {
    const si = (y * w + x) * 4;
    if (small[si + 3] === 0) continue;
    const dx = x + ox;
    const dy = y + oy;
    const di = (dy * smallSide + dx) * 4;
    smallBuf[di] = small[si];
    smallBuf[di + 1] = small[si + 1];
    smallBuf[di + 2] = small[si + 2];
    smallBuf[di + 3] = 255;
  }
}
console.log("small crop", smallSide, "content", sMinX, sMinY, sMaxX, sMaxY);

await png(full.data, full.side, full.side, 512, join(root, "public/icons/icon-512.png"));
await png(full.data, full.side, full.side, 192, join(root, "public/icons/icon-192.png"));
await png(full.data, full.side, full.side, 180, join(root, "src/app/apple-icon.png"));

const maskCanvas = Buffer.alloc(512 * 512 * 4, 0);
for (let i = 0; i < maskCanvas.length; i += 4) {
  maskCanvas[i] = CREAM.r;
  maskCanvas[i + 1] = CREAM.g;
  maskCanvas[i + 2] = CREAM.b;
  maskCanvas[i + 3] = 255;
}
const maskArt = await sharp(full.data, { raw: { width: full.side, height: full.side, channels: 4 } })
  .resize(360, 360, { kernel: "lanczos3" })
  .png()
  .toBuffer();
const maskable = await sharp(maskCanvas, { raw: { width: 512, height: 512, channels: 4 } })
  .composite([{ input: maskArt, left: 76, top: 76 }])
  .png({ compressionLevel: 9, palette: true, quality: 92, effort: 10 })
  .toBuffer();
writeFileSync(join(root, "public/icons/icon-maskable-512.png"), maskable);
console.log("public/icons/icon-maskable-512.png");

const mark96 = await sharp(smallBuf, { raw: { width: smallSide, height: smallSide, channels: 4 } })
  .resize(96, 96, { kernel: "lanczos3" })
  .png({ compressionLevel: 9, palette: true, quality: 95, effort: 10 })
  .toBuffer();
mkdirSync(join(root, "public/brand"), { recursive: true });
writeFileSync(join(root, "public/brand/mark.png"), mark96);
console.log("public/brand/mark.png", mark96.length);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><image width="96" height="96" href="data:image/png;base64,${mark96.toString("base64")}"/></svg>\n`;
writeFileSync(join(root, "src/app/icon.svg"), svg);

const icoImages = [];
for (const size of [16, 32, 48]) {
  const pngBuf = await sharp(smallBuf, { raw: { width: smallSide, height: smallSide, channels: 4 } })
    .resize(size, size, { kernel: "lanczos3" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  icoImages.push({ size, png: pngBuf });
}
writeIco(icoImages, join(root, "src/app/favicon.ico"));
console.log("src/app/favicon.ico");

const iconPng = await sharp(full.data, { raw: { width: full.side, height: full.side, channels: 4 } })
  .resize(400, 400, { kernel: "lanczos3" })
  .png()
  .toBuffer();
const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="${PAPEL}"/>
  <rect width="1200" height="18" fill="${EMERALD}"/>
  <text x="590" y="250" font-family="Inter" font-weight="600" font-size="96" fill="${TINTA}">C<tspan fill="${MANGO}">á</tspan>ele</text>
  <text x="594" y="340" font-family="Inter" font-weight="600" font-size="48" fill="${TINTA}">Pon tu parte.</text>
  <text x="594" y="404" font-family="Inter" font-weight="600" font-size="48" fill="${EMERALD}">Cobra la tuya.</text>
  <rect x="594" y="452" width="292" height="56" rx="28" fill="${MANGO}"/>
  <text x="626" y="488" font-family="Inter" font-weight="600" font-size="24" fill="${TINTA}">Se salda con CoDi</text>
</svg>`;
await sharp(Buffer.from(ogSvg))
  .composite([{ input: iconPng, left: 90, top: 115 }])
  .png({ compressionLevel: 9, palette: true, quality: 90, effort: 10 })
  .toFile(join(root, "public/og.png"));
console.log("public/og.png");
