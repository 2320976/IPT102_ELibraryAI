import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

function crc(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit += 1) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return (value ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const name = Buffer.from(type);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const check = Buffer.alloc(4);
  check.writeUInt32BE(crc(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, check]);
}

function png(size, paint) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = y * (size * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b] = paint(x / size, y / size);
      const index = row + 1 + x * 4;
      raw[index] = r;
      raw[index + 1] = g;
      raw[index + 2] = b;
      raw[index + 3] = 255;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function mark(x, y) {
  const paper = x > 0.28 && x < 0.72 && y > 0.16 && y < 0.84;
  const spine = paper && x < 0.36;
  const line = paper && y > 0.32 && y < 0.36 && x > 0.42 && x < 0.64;
  if (line) return [138, 70, 48];
  if (spine) return [226, 168, 138];
  if (paper) return [243, 239, 230];
  return [27, 36, 48];
}

mkdirSync("android/assets", { recursive: true });
writeFileSync("android/assets/icon.png", png(512, mark));
writeFileSync("android/assets/splash.png", png(512, (x, y) => (Math.hypot(x - 0.5, y - 0.5) < 0.34 ? mark(x, y) : [27, 36, 48])));
console.log("wrote android/assets/icon.png and splash.png");
