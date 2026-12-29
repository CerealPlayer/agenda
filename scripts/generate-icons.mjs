import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

// CRC32 table for valid PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter type None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function insideRoundedRect(x, y, rx, ry, rw, rh, radius) {
  const cx = Math.max(rx + radius, Math.min(x, rx + rw - radius));
  const cy = Math.max(ry + radius, Math.min(y, ry + rh - radius));
  const dx = x - cx;
  const dy = y - cy;
  return (
    x >= rx &&
    x <= rx + rw &&
    y >= ry &&
    y <= ry + rh &&
    dx * dx + dy * dy <= radius * radius
  );
}

function renderIcon(size, { maskable = false, rounded = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const bg = [0x43, 0x38, 0xca, 255]; // #4338ca deep indigo
  const page = [0xfa, 0xf9, 0xf6, 255]; // #faf9f6 warm canvas
  const line = [0xc7, 0xd2, 0xfe, 255]; // soft indigo notebook lines
  const ribbon = [0xf5, 0x9e, 0x0b, 255]; // amber bookmark accent

  // Keep artwork comfortably inside the 80% safe zone when maskable
  const pad = maskable ? size * 0.24 : size * 0.18;
  const pageX = pad;
  const pageY = pad * 0.92;
  const pageW = size - pad * 2;
  const pageH = size - pageY * 2;
  const pageR = size * 0.06;

  const ribbonX = pageX + pageW * 0.68;
  const ribbonW = pageW * 0.16;
  const ribbonTop = pageY - size * 0.01;
  const ribbonBot = pageY + pageH * 0.44;
  const notchY = pageY + pageH * 0.34;

  const lineStartX = pageX + pageW * 0.16;
  const lineEndX = pageX + pageW * 0.84;
  const lineH = Math.max(2, size * 0.032);
  const lineYs = [
    pageY + pageH * 0.56,
    pageY + pageH * 0.7,
    pageY + pageH * 0.84,
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      let color = bg;

      if (rounded && !insideRoundedRect(x, y, 0, 0, size - 1, size - 1, size * 0.22)) {
        color = [0, 0, 0, 0];
      } else if (insideRoundedRect(x, y, pageX, pageY, pageW, pageH, pageR)) {
        color = page;

        // Horizontal notebook rules
        for (let i = 0; i < lineYs.length; i++) {
          const ly = lineYs[i];
          const endX = i === 2 ? pageX + pageW * 0.62 : lineEndX;
          if (x >= lineStartX && x <= endX && y >= ly - lineH / 2 && y <= ly + lineH / 2) {
            color = line;
          }
        }

        // Amber bookmark ribbon
        if (x >= ribbonX && x <= ribbonX + ribbonW && y >= ribbonTop && y <= ribbonBot) {
          const center = ribbonX + ribbonW / 2;
          const distFromCenter = Math.abs(x - center) / (ribbonW / 2);
          const cutoff = ribbonBot - (ribbonBot - notchY) * (1 - distFromCenter);
          if (y <= cutoff) {
            color = ribbon;
          }
        }
      }

      rgba[idx] = color[0];
      rgba[idx + 1] = color[1];
      rgba[idx + 2] = color[2];
      rgba[idx + 3] = color[3];
    }
  }

  return encodePng(size, size, rgba);
}

const outDir = path.resolve("public/icons");
fs.mkdirSync(outDir, { recursive: true });

const specs = [
  { file: "icon-192.png", size: 192, options: { rounded: true } },
  { file: "icon-512.png", size: 512, options: { rounded: true } },
  { file: "maskable-512.png", size: 512, options: { maskable: true } },
  { file: "apple-touch-icon.png", size: 180, options: { maskable: false } },
];

for (const spec of specs) {
  const buf = renderIcon(spec.size, spec.options);
  fs.writeFileSync(path.join(outDir, spec.file), buf);
  console.log(`Generated public/icons/${spec.file} (${buf.length} bytes)`);
}
