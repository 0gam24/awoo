/**
 * 사이트 아이콘 생성 — 아우혜택 브랜드 심볼(assets/brand/awoo-emblem-512.png) 기반.
 * 180/192/512 PNG와 16·32·48 favicon.ico를 생성한다.
 * 사용: node scripts/generate-icons.mjs
 */

import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'assets', 'brand', 'awoo-emblem-512.png');

const pngs = {};
for (const size of [16, 32, 48, 180, 192, 512]) {
  pngs[size] = await sharp(SOURCE)
    .resize(size, size, { fit: 'cover' })
    .png({ compressionLevel: 9 })
    .toBuffer();
}
await writeFile(`${ROOT}/public/apple-touch-icon.png`, pngs[180]);
await writeFile(`${ROOT}/public/icon-192.png`, pngs[192]);
await writeFile(`${ROOT}/public/icon-512.png`, pngs[512]);

// ICO(PNG 내장) — 16·32·48
const sizes = [16, 32, 48];
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((sz, i) => {
  const b = 6 + i * 16;
  header.writeUInt8(sz, b);
  header.writeUInt8(sz, b + 1);
  header.writeUInt8(0, b + 2);
  header.writeUInt8(0, b + 3);
  header.writeUInt16LE(1, b + 4);
  header.writeUInt16LE(32, b + 6);
  header.writeUInt32LE(pngs[sz].length, b + 8);
  header.writeUInt32LE(offset, b + 12);
  offset += pngs[sz].length;
});
await writeFile(
  `${ROOT}/public/favicon.ico`,
  Buffer.concat([header, ...sizes.map((s) => pngs[s])]),
);

for (const f of ['apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
  const m = await sharp(`${ROOT}/public/${f}`).metadata();
  const st = await sharp(`${ROOT}/public/${f}`).stats();
  console.log(
    f,
    m.width,
    m.height,
    'channels std',
    st.channels.map((c) => c.stdev.toFixed(1)).join(','),
  );
}
