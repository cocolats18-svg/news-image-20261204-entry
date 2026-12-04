// The world in one day — 4 December 2026.
// A fresh, deterministic front-page generator: draws a 1024x1024 newspaper
// front page summing up Friday 4 December 2026's world news, then writes it
// as a PNG to $MAKEFUN_OUTPUT_DIR/entry.png (default /output).
// Node 22, standard library only, no network, no time or randomness:
// two runs write byte-identical files.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

// ---- palette ----
const PAPER = [247, 242, 231];
const INK = [20, 36, 62];
const RED = [179, 39, 30];
const GOLD = [201, 151, 28];
const TEAL = [31, 110, 107];
const WHITE = [255, 255, 255];
const CARD = [255, 253, 247];
const GREY = [90, 96, 110];

// ---- pixel buffer ----
const px = new Uint8Array(W * H * 3);
function fill(c: number[]) {
  for (let i = 0; i < W * H; i++) { px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2]; }
}
function set(x: number, y: number, c: number[]) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: number[]) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, c);
}
function hline(x0: number, x1: number, y: number, c: number[], t = 1) {
  for (let t0 = 0; t0 < t; t0++) for (let x = x0; x <= x1; x++) set(x, y + t0, c);
}
function vline(x: number, y0: number, y1: number, c: number[], t = 1) {
  for (let t0 = 0; t0 < t; t0++) for (let y = y0; y <= y1; y++) set(x + t0, y, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: number[]) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let e = dx + dy, x = x0, y = y0;
  for (;;) { set(x, y, c); if (x === x1 && y === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x += sx; } if (e2 <= dx) { e += dx; y += sy; } }
}
function circle(cx: number, cy: number, r: number, c: number[], filled = false) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = x * x + y * y;
    if (filled ? d <= r * r : d <= r * r && d >= (r - 2) * (r - 2)) set(cx + x, cy + y, c);
  }
}
function ring(cx: number, cy: number, rx: number, ry: number, c: number[]) {
  for (let a = 0; a < 360; a++) {
    const t = (a * Math.PI) / 180;
    set(Math.round(cx + rx * Math.cos(t)), Math.round(cy + ry * Math.sin(t)), c);
  }
}

// ---- 5x7 bitmap font (authored here): A-Z, 0-9 and . , $ % ' - : / ( ) & ! ----
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11], B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e], D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f], F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f], H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e], J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11], L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11], N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e], P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d], R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e], T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e], V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11], X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04], Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e], '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f], '3': [0x1e, 0x01, 0x01, 0x0e, 0x01, 0x01, 0x1e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02], '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e], '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e], '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  '.': [0, 0, 0, 0, 0, 0x0c, 0x0c], ',': [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  '$': [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04], '%': [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0], '-': [0, 0, 0, 0x0e, 0, 0, 0],
  ':': [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0], '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02], ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  '&': [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d], '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};
function textWidth(s: string, scale: number): number { return s.length * 6 * scale - scale; }
function drawText(x: number, y: number, s: string, scale: number, c: number[]) {
  let cx = x;
  for (const ch of s) {
    const g = FONT[ch] ?? FONT[' '];
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
      if ((g[r]! >> (4 - col)) & 1) rect(cx + col * scale, y + r * scale, scale, scale, c);
    }
    cx += 6 * scale;
  }
}
function drawTextCenter(cx: number, y: number, s: string, scale: number, c: number[]) {
  drawText(cx - Math.floor(textWidth(s, scale) / 2), y, s, scale, c);
}

// ---- pictograms ----
function globe(cx: number, cy: number, r: number, c: number[]) {
  circle(cx, cy, r, c);
  ring(cx, cy, Math.floor(r * 0.55), r, c);
  hline(cx - r, cx + r, cy, c, 2);
  ring(cx, cy, r, Math.floor(r * 0.4), c);
  // a rough Africa-shaped landmass blob, narrow and tall
  for (let y = -r + 10; y < r - 8; y++) for (let x = -10; x < 16; x++) {
    if (x * x + y * y < (r - 4) * (r - 4) && y > -r * 0.35 && y < r * 0.55) {
      if ((x * 2 + y) % 3 !== 0) set(cx + x, cy + y, GOLD);
    }
  }
}
function wheat(cx: number, cy: number, s: number, c: number[]) {
  // a bowl of grain: bowl arc + three wheat stalks
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * 22 * s;
    vline(x, cy - 46 * s, cy - 6 * s, c, 2);
    for (let k = 0; k < 4; k++) {
      const y = cy - (14 + k * 9) * s;
      line(x, y, x - 8 * s, y - 6 * s, c);
      line(x, y, x + 8 * s, y - 6 * s, c);
    }
  }
  // a bowl of grain: trapezoid bowl under three wheat stalks
  for (let k = 0; k < 14; k++) hline(cx - 30 * s + k * 2, cx + 30 * s - k * 2, cy + (6 + k) * s, c, 2);
  hline(cx - 34 * s, cx + 34 * s, cy + 4 * s, c, 3);
}
function sun(cx: number, cy: number, r: number, c: number[]) {
  circle(cx, cy, r, c, true);
  for (let a = 0; a < 8; a++) {
    const t = (a * Math.PI) / 4;
    line(Math.round(cx + (r + 6) * Math.cos(t)), Math.round(cy + (r + 6) * Math.sin(t)),
      Math.round(cx + (r + 22) * Math.cos(t)), Math.round(cy + (r + 22) * Math.sin(t)), c);
  }
  circle(cx, cy, Math.floor(r * 0.55), WHITE, true);
}
function quake(cx: number, cy: number, s: number, c: number[]) {
  // cracked ground + leaning buildings (crack drawn twice for weight)
  line(cx - 44 * s, cy + 30 * s, cx - 18 * s, cy + 8 * s, c);
  line(cx - 44 * s, cy + 31 * s, cx - 18 * s, cy + 9 * s, c);
  line(cx - 18 * s, cy + 8 * s, cx + 2 * s, cy + 26 * s, c);
  line(cx - 18 * s, cy + 9 * s, cx + 2 * s, cy + 27 * s, c);
  line(cx + 2 * s, cy + 26 * s, cx + 26 * s, cy + 4 * s, c);
  line(cx + 2 * s, cy + 27 * s, cx + 26 * s, cy + 5 * s, c);
  line(cx + 26 * s, cy + 4 * s, cx + 46 * s, cy + 28 * s, c);
  line(cx + 26 * s, cy + 5 * s, cx + 46 * s, cy + 29 * s, c);
  rect(cx - 40 * s, cy - 34 * s, 20 * s, 34 * s, c);
  rect(cx - 6 * s, cy - 46 * s, 18 * s, 46 * s, c);
  rect(cx + 22 * s, cy - 26 * s, 18 * s, 26 * s, c);
  // windows cut out
  rect(cx - 34 * s, cy - 26 * s, 8 * s, 8 * s, PAPER);
  rect(cx, cy - 38 * s, 6 * s, 8 * s, PAPER);
  rect(cx + 27 * s, cy - 18 * s, 7 * s, 7 * s, PAPER);
}
function parliament(cx: number, cy: number, s: number, c: number[]) {
  // pediment + columns
  line(cx - 46 * s, cy - 18 * s, cx, cy - 44 * s, c);
  line(cx, cy - 44 * s, cx + 46 * s, cy - 18 * s, c);
  hline(cx - 46 * s, cx + 46 * s, cy - 18 * s, c, 3);
  for (let i = -2; i <= 2; i++) rect(cx + i * 18 * s - 3 * s, cy - 15 * s, 6 * s, 34 * s, c);
  hline(cx - 48 * s, cx + 48 * s, cy + 20 * s, c, 4);
  circle(cx, cy - 34 * s, 4 * s, c, true);
}
function chessboard(cx: number, cy: number, cell: number, c: number[]) {
  const n = 4, size = n * cell;
  rect(cx - size / 2 - 3, cy - size / 2 - 3, size + 6, size + 6, c);
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) {
    rect(cx - size / 2 + col * cell, cy - size / 2 + r * cell, cell, cell, (r + col) % 2 === 0 ? c : WHITE);
  }
  // a king piece standing on a light square, bottom row
  const kx = cx - size / 2 + 3 * cell + cell / 2, ky = cy - size / 2 + 3 * cell + cell / 2;
  circle(kx, ky - 2, 11, RED, true);
  circle(kx, ky - 2, 14, RED);
  vline(kx, ky - 20, ky - 12, RED, 4);
  hline(kx - 7, kx + 7, ky - 16, RED, 4);
  // a pawn on a dark square, top row
  const px2 = cx - size / 2 + cell / 2, py2 = cy - size / 2 + cell / 2;
  circle(px2, py2, 8, WHITE, true);
  rect(px2 - 8, py2 + 4, 16, 5, WHITE);
}

// ---- page layout ----
fill(PAPER);

// Masthead
rect(0, 0, W, 148, INK);
rect(0, 148, W, 6, GOLD);
drawTextCenter(W / 2, 26, 'THE WORLD IN ONE DAY', 6, WHITE);
drawTextCenter(W / 2, 92, 'FRIDAY 4 DECEMBER 2026', 4, GOLD);

// Lead story: UAE quits the Sudan mediation Quad
const LX = 24, LY = 172, LW = W - 48, LH = 208;
rect(LX, LY, LW, LH, CARD);
rect(LX, LY, LW, 4, RED);
for (let t = 0; t < 3; t++) { hline(LX, LX + LW - 1, LY + t, INK); hline(LX, LX + LW - 1, LY + LH - 1 - t, INK); vline(LX + t, LY, LY + LH - 1, INK); vline(LX + LW - 1 - t, LY, LY + LH - 1, INK); }
drawText(LX + 28, LY + 30, 'UAE QUITS SUDAN QUAD', 5, INK);
drawText(LX + 28, LY + 96, 'MEDIATION GROUP DOWN', 3, RED);
drawText(LX + 28, LY + 128, 'TO THREE', 3, RED);
drawText(LX + 28, LY + 168, 'ABU DHABI WALKS OUT AT ONCE', 2, GREY);
globe(LX + LW - 118, LY + LH / 2 + 6, 62, INK);

// Grid of four stories
interface Panel { x: number; y: number; w: number; h: number; tag: string; head: string; sub: string; color: number[]; draw: (cx: number, cy: number) => void; }
const panels: Panel[] = [
  { x: 24, y: 404, w: 476, h: 178, tag: 'HUNGER', head: 'UN APPEALS FOR $2.8BN', sub: 'HORN OF AFRICA FAMINE RISK', color: TEAL, draw: (cx, cy) => wheat(cx, cy, 1, TEAL) },
  { x: 524, y: 404, w: 476, h: 178, tag: 'CLIMATE', head: 'RECORD EL NINO TO PEAK', sub: 'STRONGEST EVER, UN SAYS', color: RED, draw: (cx, cy) => sun(cx, cy, 26, RED) },
  { x: 24, y: 606, w: 476, h: 178, tag: 'QUAKE', head: 'QUAKE HITS TURKEY', sub: 'MAGNITUDE 5.5 IN CORUM', color: INK, draw: (cx, cy) => quake(cx, cy, 1, INK) },
  { x: 524, y: 606, w: 476, h: 178, tag: 'INDIA', head: "INDIA PASSES WOMEN'S BILL", sub: 'RESERVATION IN PARLIAMENT', color: GOLD, draw: (cx, cy) => parliament(cx, cy, 1, GOLD) },
];
for (const p of panels) {
  rect(p.x, p.y, p.w, p.h, CARD);
  rect(p.x, p.y, p.w, 4, p.color);
  for (let t = 0; t < 2; t++) { hline(p.x, p.x + p.w - 1, p.y + t, INK); hline(p.x, p.x + p.w - 1, p.y + p.h - 1 - t, INK); vline(p.x + t, p.y, p.y + p.h - 1, INK); vline(p.x + p.w - 1 - t, p.y, p.y + p.h - 1, INK); }
  drawText(p.x + 18, p.y + 16, p.tag, 2, p.color);
  drawText(p.x + 18, p.y + 52, p.head, 3, INK);
  drawText(p.x + 18, p.y + 92, p.sub, 2, GREY);
  p.draw(p.x + p.w - 78, p.y + 118);
}

// Bottom strip: chess
const BX = 24, BY = 808, BW = W - 48, BH = 168;
rect(BX, BY, BW, BH, CARD);
rect(BX, BY, BW, 4, INK);
for (let t = 0; t < 3; t++) { hline(BX, BX + BW - 1, BY + t, INK); hline(BX, BX + BW - 1, BY + BH - 1 - t, INK); vline(BX + t, BY, BY + BH - 1, INK); vline(BX + BW - 1 - t, BY, BY + BH - 1, INK); }
drawText(BX + 28, BY + 30, 'GUKESH DRAWS GAME 7', 5, INK);
drawText(BX + 28, BY + 96, 'WORLD CHESS CHAMPIONSHIP, GENEVA', 3, RED);
drawText(BX + 28, BY + 132, 'DEFENDING CHAMPION HOLDS', 2, GREY);
chessboard(BX + BW - 130, BY + BH / 2 + 4, 22, INK);

// Footer
drawTextCenter(W / 2, 994, 'SIX STORIES FROM AROUND THE WORLD', 2, GREY);

// ---- minimal PNG encoder (RGB, filter 0, zlib deflate) ----
const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = (CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8)) >>> 0;
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) { raw[y * (1 + W * 3)] = 0; raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1); }
const idat = deflateSync(raw, { level: 9 });
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', idat),
  chunk('IEND', Buffer.alloc(0)),
]);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`wrote ${join(outDir, 'entry.png')} (${png.length} bytes, ${W}x${H})`);
