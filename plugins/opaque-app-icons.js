// Config plugin: makes every app-icon picture in the generated iOS asset catalogue opaque RGB.
//
// expo-alternate-app-icons writes its pictures as RGBA, and the dark AppIcon is RGBA too.
// App Store Connect rejects an app icon that has an alpha channel (ITMS-90717), so after
// prebuild this rewrites each PNG under ios/**/*.appiconset as 8-bit RGB. It refuses any
// partly transparent pixel instead of flattening it, so the picture cannot change colour.
//
// It uses withFinalizedMod, not withDangerousMod, so it runs after every other mod has
// written its files (a dangerous mod runs before the ones registered earlier, and the
// alternate-icon pictures would not exist yet). It needs only Node built-ins: no dependency.
const { Buffer } = require('node:buffer');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { withFinalizedMod } = require('expo/config-plugins');

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// Colour-description chunks that must survive, so viewers read the same colours.
const KEEP_BEFORE_DATA = new Set(['gAMA', 'sRGB', 'cHRM', 'iCCP', 'pHYs']);
const SKIP_DIRS = new Set(['Pods', 'build', 'DerivedData']);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function readChunks(png) {
  const chunks = [];
  let pos = SIGNATURE.length;
  while (pos + 8 <= png.length) {
    const length = png.readUInt32BE(pos);
    const type = png.toString('latin1', pos + 4, pos + 8);
    chunks.push({ type, data: png.subarray(pos + 8, pos + 8 + length) });
    pos += 12 + length;
    if (type === 'IEND') break;
  }
  return chunks;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  return pb <= pc ? b : c;
}

/** Undoes the per-row PNG filters of an 8-bit, 4-channel, non-interlaced image. */
function unfilter(raw, width, height) {
  const bpp = 4;
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  let prev = Buffer.alloc(stride);
  let src = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[src++];
    const row = out.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const left = x >= bpp ? row[x - bpp] : 0;
      const up = prev[x];
      const upLeft = x >= bpp ? prev[x - bpp] : 0;
      const value = raw[src + x];
      let predicted;
      switch (filter) {
        case 0: predicted = 0; break;
        case 1: predicted = left; break;
        case 2: predicted = up; break;
        case 3: predicted = (left + up) >> 1; break;
        case 4: predicted = paeth(left, up, upLeft); break;
        default: throw new Error(`opaque-app-icons: unknown PNG filter ${filter} on row ${y}`);
      }
      row[x] = (value + predicted) & 0xff;
    }
    src += stride;
    prev = row;
  }
  return out;
}

/**
 * Returns the picture as an 8-bit RGB PNG, or null when it is already opaque RGB.
 * Throws when a pixel is not fully opaque, or the format is not 8-bit RGBA/RGB.
 */
function toOpaqueRgbPng(png, file) {
  if (!png.subarray(0, SIGNATURE.length).equals(SIGNATURE)) throw new Error(`opaque-app-icons: ${file} is not a PNG`);
  const chunks = readChunks(png);
  const ihdr = chunks.find((c) => c.type === 'IHDR')?.data;
  if (!ihdr) throw new Error(`opaque-app-icons: ${file} has no IHDR`);
  const width = ihdr.readUInt32BE(0);
  const height = ihdr.readUInt32BE(4);
  const bitDepth = ihdr[8];
  const colourType = ihdr[9];
  const interlace = ihdr[12];
  const hasTransparencyKey = chunks.some((c) => c.type === 'tRNS');
  if (bitDepth !== 8 || interlace !== 0) throw new Error(`opaque-app-icons: ${file} is ${bitDepth}-bit interlace ${interlace}; expected 8-bit, non-interlaced`);
  if (colourType === 2 && !hasTransparencyKey) return null; // already opaque RGB
  if (colourType !== 6) throw new Error(`opaque-app-icons: ${file} has colour type ${colourType}; expected RGBA (6) or RGB (2)`);

  const idat = Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data));
  const rgba = unfilter(zlib.inflateSync(idat), width, height);

  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    if (rgba[i + 3] !== 255) throw new Error(`opaque-app-icons: ${file} has a partly transparent pixel (alpha ${rgba[i + 3]}); refusing to flatten it`);
    rgb[j] = rgba[i];
    rgb[j + 1] = rgba[i + 1];
    rgb[j + 2] = rgba[i + 2];
  }

  const stride = width * 3;
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    scanlines[y * (stride + 1)] = 0; // filter type 0 (none)
    rgb.copy(scanlines, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const header = Buffer.from(ihdr);
  header[9] = 2; // colour type RGB; bit depth, compression, filter and interlace stay as they were
  const kept = chunks.filter((c) => KEEP_BEFORE_DATA.has(c.type)).map((c) => chunk(c.type, c.data));
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', header),
    ...kept,
    chunk('IDAT', zlib.deflateSync(scanlines, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Every PNG inside an *.appiconset folder under the generated ios/ directory. */
function appIconPngs(dir) {
  const found = [];
  if (!fs.existsSync(dir)) return found;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.name.endsWith('.appiconset')) {
      for (const file of fs.readdirSync(full)) if (file.endsWith('.png')) found.push(path.join(full, file));
    } else {
      found.push(...appIconPngs(full));
    }
  }
  return found;
}

function withOpaqueAppIcons(config) {
  return withFinalizedMod(config, [
    'ios',
    async (config) => {
      const files = appIconPngs(path.join(config.modRequest.projectRoot, 'ios'));
      let rewritten = 0;
      for (const file of files) {
        const opaque = toOpaqueRgbPng(fs.readFileSync(file), file);
        if (opaque) {
          fs.writeFileSync(file, opaque);
          rewritten++;
        }
      }
      console.log(`opaque-app-icons: ${files.length} app-icon PNGs checked, ${rewritten} flattened to RGB`);
      return config;
    },
  ]);
}

module.exports = withOpaqueAppIcons;
