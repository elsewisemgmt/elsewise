#!/usr/bin/env node
/**
 * Generates the favicon set and the default social preview image from the
 * brand logo (src/assets/brand/elsewise-logo.svg) into public/:
 *
 *   favicon.svg         rounded-square icon with the mark only
 *   favicon.ico         16, 32 and 48 px PNG renders of the same design
 *   apple-touch-icon.png  180x180, full-bleed background (iOS rounds corners)
 *   og-default.png      1200x630 social preview with the full logo
 *
 * Re-run (`npm run brand:assets`) whenever the logo SVG or the brand colours
 * change, and commit the generated files.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOGO = path.join(ROOT, 'src/assets/brand/elsewise-logo.svg');
const PUBLIC = path.join(ROOT, 'public');

const BG = '#100f0d';
const FG = '#f2f0ec';

const svg = await readFile(LOGO, 'utf8');
const markPath = svg.match(/<path id="mark" d="([^"]+)"/)?.[1];
const wordmarkPath = svg.match(/<path id="wordmark"[^>]*? d="([^"]+)"/)?.[1];
const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1];
if (!markPath || !wordmarkPath || !viewBox) {
  console.error(`Could not find the mark, wordmark and viewBox in ${LOGO}`);
  process.exit(1);
}
const [vbX, vbY, vbW, vbH] = viewBox.split(/\s+/).map(Number);

/** Bounding box of the mark, measured from an alpha render (4 px per unit). */
async function markBounds() {
  const scale = 4;
  const size = 1000;
  const { data, info } = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size * scale}" height="${size * scale}" viewBox="0 0 ${size} ${size}"><path d="${markPath}"/></svg>`,
    ),
  )
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  let minX = info.width;
  let minY = info.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * info.channels + 3] > 127) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error('The mark rendered empty');
  return {
    x: minX / scale,
    y: minY / scale,
    w: (maxX + 1 - minX) / scale,
    h: (maxY + 1 - minY) / scale,
  };
}

const num = (n) => String(Math.round(n * 1000) / 1000);

/** Square SVG (viewBox 0 0 100 100) with the mark centred by its bounding box. */
function iconSvg({ rounded, padding, size }) {
  const box = bounds;
  const inner = 100 * (1 - 2 * padding);
  const k = inner / Math.max(box.w, box.h);
  const tx = 50 - (box.x + box.w / 2) * k;
  const ty = 50 - (box.y + box.h / 2) * k;
  const rect = rounded
    ? `<rect width="100" height="100" rx="22" fill="${BG}"/>`
    : `<rect width="100" height="100" fill="${BG}"/>`;
  const dim = size ? ` width="${size}" height="${size}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg"${dim} viewBox="0 0 100 100">${rect}<path fill="${FG}" transform="translate(${num(tx)} ${num(ty)}) scale(${num(k)})" d="${markPath}"/></svg>\n`;
}

/** ICO container with embedded PNG images (supported since Windows Vista). */
function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size, 0);
    entry.writeUInt8(size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

const bounds = await markBounds();
console.log(
  `Mark bounds: x ${bounds.x}, y ${bounds.y}, ${bounds.w} x ${bounds.h}`,
);

const faviconSvg = iconSvg({ rounded: true, padding: 0.14 });
await writeFile(path.join(PUBLIC, 'favicon.svg'), faviconSvg);

await sharp(
  Buffer.from(iconSvg({ rounded: false, padding: 0.16, size: 720 })),
)
  .resize(180, 180)
  .png({ palette: true, compressionLevel: 9 })
  .toFile(path.join(PUBLIC, 'apple-touch-icon.png'));

const icoImages = [];
for (const size of [16, 32, 48]) {
  const png = await sharp(
    Buffer.from(iconSvg({ rounded: true, padding: 0.14, size: size * 8 })),
  )
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();
  icoImages.push({ size, png });
}
await writeFile(path.join(PUBLIC, 'favicon.ico'), buildIco(icoImages));

const ogHeight = 300;
const ogWidth = Math.round((ogHeight * vbW) / vbH);
const scale = 4;
const logo = await sharp(
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ogWidth * scale}" height="${ogHeight * scale}" viewBox="${vbX} ${vbY} ${vbW} ${vbH}"><g fill="${FG}"><path d="${markPath}"/><path fill-rule="evenodd" d="${wordmarkPath}"/></g></svg>`,
  ),
)
  .resize(ogWidth, ogHeight)
  .png()
  .toBuffer();
await sharp({
  create: { width: 1200, height: 630, channels: 3, background: BG },
})
  .composite([{ input: logo, gravity: 'centre' }])
  .png({ palette: true, compressionLevel: 9 })
  .toFile(path.join(PUBLIC, 'og-default.png'));
