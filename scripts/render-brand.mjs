/**
 * Renders the Cáele mark: a cupped palm catching a mango coin.
 * Run from the repo root: node scripts/render-brand.mjs
 * Uses sharp, which Next already depends on.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";

const EMERALD = "#007247";
const DEEP = "#005C38";
const MANGO = "#ED9E2F";
const MANGO_DEEP = "#C17A14";
const MANGO_SHADOW = "#A66A10";
const CORAL = "#A93622";
const CREAM = "#F4EFE4";
const PAPEL = "#fbfaf4";
const TINTA = "#0d2d25";

function capsule(x1, y1, x2, y2, r) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const k = 0.5522847498 * r;
  const a = [x1 + px * r, y1 + py * r];
  const b = [x1 - px * r, y1 - py * r];
  const c = [x2 + px * r, y2 + py * r];
  const d = [x2 - px * r, y2 - py * r];
  const tip = [x2 + ux * r, y2 + uy * r];
  const back = [x1 - ux * r, y1 - uy * r];
  const n = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  const ctrl = (p, vx, vy) => n([p[0] + vx, p[1] + vy]);
  return [
    `M ${n(a)}`,
    `L ${n(c)}`,
    `C ${ctrl(c, ux * k, uy * k)} ${ctrl(tip, px * k, py * k)} ${n(tip)}`,
    `C ${ctrl(tip, -px * k, -py * k)} ${ctrl(d, ux * k, uy * k)} ${n(d)}`,
    `L ${n(b)}`,
    `C ${ctrl(b, -ux * k, -uy * k)} ${ctrl(back, -px * k, -py * k)} ${n(back)}`,
    `C ${ctrl(back, px * k, py * k)} ${ctrl(a, -ux * k, -uy * k)} ${n(a)}`,
    "Z",
  ].join(" ");
}

function streak(x1, y1, x2, y2, w) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const hx = px * (w / 2);
  const hy = py * (w / 2);
  return `M ${(x1 + hx).toFixed(1)} ${(y1 + hy).toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${(x1 - hx).toFixed(1)} ${(y1 - hy).toFixed(1)} A ${(w / 2).toFixed(1)} ${(w / 2).toFixed(1)} 0 0 1 ${(x1 + hx).toFixed(1)} ${(y1 + hy).toFixed(1)} Z`;
}

const tipward = [-0.985, -0.17];
const stack = [0.1, 0.995];
const indexBase = [236, 236];
const fingerSpec = [
  { len: 150, r: 28, fan: 0 },
  { len: 166, r: 29, fan: 0.2 },
  { len: 154, r: 27, fan: 0.4 },
  { len: 118, r: 23, fan: 0.55 },
];

const fingers = fingerSpec.map((spec, i) => {
  const bx = indexBase[0] + stack[0] * 46 * i;
  const by = indexBase[1] + stack[1] * 46 * i;
  const tx = bx + tipward[0] * spec.len + stack[0] * 40 * spec.fan;
  const ty = by + tipward[1] * spec.len + stack[1] * 40 * spec.fan;
  return capsule(bx, by, tx, ty, spec.r);
});

const palmLine = "M 230 312 C 286 386 368 424 430 378 C 490 334 500 246 466 176";
const knuckle = { cx: 246, cy: 328, rx: 78, ry: 102 };
const grooves = [
  "M 150 268 C 190 286 230 304 268 318",
  "M 168 328 C 206 342 244 356 280 366",
  "M 196 384 C 228 396 258 406 286 412",
];
const coin = { cx: 318, cy: 132, r: 54 };
const coinC = `M ${coin.cx + 26} ${coin.cy - 26} C ${coin.cx - 6} ${coin.cy - 34} ${coin.cx - 34} ${coin.cy - 8} ${coin.cx - 34} ${coin.cy + 8} C ${coin.cx - 34} ${coin.cy + 28} ${coin.cx - 2} ${coin.cy + 38} ${coin.cx + 28} ${coin.cy + 22}`;
const sparkles = [
  [250, 78, 264, 64],
  [308, 62, 316, 48],
  [376, 74, 392, 62],
  [388, 128, 406, 136],
  [360, 180, 374, 196],
  [252, 168, 238, 182],
];
const streaks = [
  streak(78, 64, 210, 108, 15),
  streak(58, 98, 198, 146, 17),
  streak(86, 136, 196, 182, 14),
];

function hand(detail) {
  const motion = detail
    ? `${streaks.map((d) => `<path d="${d}" fill="${CORAL}"/>`).join("")}${sparkles
        .map(
          ([x1, y1, x2, y2]) =>
            `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${MANGO}" stroke-width="9" stroke-linecap="round"/>`,
        )
        .join("")}`
    : "";
  return `${motion}
    <path d="${palmLine}" fill="none" stroke="${DEEP}" stroke-width="112" stroke-linecap="round" transform="translate(2 16)"/>
    <ellipse cx="${knuckle.cx + 2}" cy="${knuckle.cy + 16}" rx="${knuckle.rx - 6}" ry="${knuckle.ry - 4}" fill="${DEEP}"/>
    <path d="${palmLine}" fill="none" stroke="${EMERALD}" stroke-width="98" stroke-linecap="round"/>
    <ellipse cx="${knuckle.cx}" cy="${knuckle.cy}" rx="${knuckle.rx}" ry="${knuckle.ry}" fill="${EMERALD}"/>
    ${fingers.map((d) => `<path d="${d}" fill="${EMERALD}"/>`).join("")}
    <g stroke="${DEEP}" stroke-width="13" fill="none" stroke-linecap="round">${grooves.map((d) => `<path d="${d}"/>`).join("")}</g>
    <circle cx="${coin.cx}" cy="${coin.cy}" r="${coin.r}" fill="${MANGO}"/>
    <path d="${coinC}" fill="none" stroke="${MANGO_SHADOW}" stroke-width="16" stroke-linecap="round" transform="translate(1.4 2.6)"/>
    <path d="${coinC}" fill="none" stroke="${MANGO_DEEP}" stroke-width="15" stroke-linecap="round"/>`;
}

export function markSvg(detail, bg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}"/><g transform="translate(-22 6)">${hand(detail)}</g></svg>`;
}

function iconSvg({ rounded, scale, detail }) {
  const bg = rounded
    ? `<rect width="512" height="512" rx="112" fill="${PAPEL}"/>`
    : `<rect width="512" height="512" fill="${PAPEL}"/>`;
  const body = `<g transform="translate(-22 6)">${hand(detail)}</g>`;
  const group = scale === 1 ? body : `<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${body}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}${group}</svg>`;
}

async function png(svg, size, file) {
  mkdirSync(dirname(file), { recursive: true });
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(file);
  console.log(file);
}

const root = process.cwd();
const isDirect = process.argv[1]?.endsWith("render-brand.mjs");
if (isDirect) {
await renderFiles(root);
}

async function renderFiles(root) {
const favicon = iconSvg({ rounded: true, scale: 1, detail: false });
const rounded = iconSvg({ rounded: true, scale: 1, detail: true });
const square = iconSvg({ rounded: false, scale: 1, detail: true });
const maskable = iconSvg({ rounded: false, scale: 0.74, detail: true });

writeFileSync(join(root, "src/app/icon.svg"), `${favicon}\n`);
await png(square, 180, join(root, "src/app/apple-icon.png"));
await png(rounded, 192, join(root, "public/icons/icon-192.png"));
await png(rounded, 512, join(root, "public/icons/icon-512.png"));
await png(maskable, 512, join(root, "public/icons/icon-maskable-512.png"));

const iconPng = await sharp(Buffer.from(rounded)).resize(400, 400).png().toBuffer();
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
  .composite([{ input: iconPng, left: 80, top: 110 }])
  .png()
  .toFile(join(root, "public/og.png"));
console.log("public/og.png");

const fingerLiteral = fingers.map((d) => `  "${d}",`).join("\n");
const grooveLiteral = grooves.map((d) => `  "${d}",`).join("\n");
const streakLiteral = streaks.map((d) => `  "${d}",`).join("\n");
const sparkleLiteral = sparkles.map(([x1, y1, x2, y2]) => `  [${x1}, ${y1}, ${x2}, ${y2}],`).join("\n");

writeFileSync(
  join(root, "src/components/mark-paths.ts"),
  `/** Cupped palm catching a mango coin. Regenerated by scripts/render-brand.mjs. */
export const emerald = "${EMERALD}";
export const emeraldDeep = "${DEEP}";
export const mango = "${MANGO}";
export const mangoDeep = "${MANGO_DEEP}";
export const mangoShadow = "${MANGO_SHADOW}";
export const coral = "${CORAL}";
export const cream = "${CREAM}";
export const tile = "${PAPEL}";

export const placed = "translate(-22 6)";
export const palmLine = "${palmLine}";
export const knuckle = { cx: ${knuckle.cx}, cy: ${knuckle.cy}, rx: ${knuckle.rx}, ry: ${knuckle.ry} };

export const fingers = [
${fingerLiteral}
] as const;

export const grooves = [
${grooveLiteral}
] as const;

export const coin = { cx: ${coin.cx}, cy: ${coin.cy}, r: ${coin.r} };
export const coinC = "${coinC}";

export const streaks = [
${streakLiteral}
] as const;

export const sparkles = [
${sparkleLiteral}
] as const;
`,
);
}
