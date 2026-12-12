// Cut the two tower strips into ten webp pictures.
// tools/towers-strip-a.png holds towers 1..5, tools/towers-strip-b.png 6..10.
// Each cell is 300x480. Run: node tools/build-towers.mjs
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const CELL_W = 300;
const CELL_H = 480;


// index 1..10, same order as towers-strip-info.txt
const NAMES = [
  '01-electromagnetic-rings',
  '02-crystal-prism',
  '03-orbital-elevator',
  '04-gravity-vortex',
  '05-solar-plasma',
  '06-circuit-matrix',
  '07-asteroid-chain',
  '08-wormhole-rings',
  '09-starlight-helix',
  '10-plasma-railgun'
];

const STRIPS = [
  { src: 'tools/towers-strip-a.png', from: 0 },
  { src: 'tools/towers-strip-b.png', from: 5 }
];

const OUT = 'assets/tower';
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

for (const s of STRIPS) {
  if (!fs.existsSync(s.src)) {
    console.error('missing ' + s.src);
    process.exit(1);
  }
}

fs.mkdirSync(OUT, { recursive: true });

let total = 0;
for (const strip of STRIPS) {
  const meta = await sharp(strip.src).metadata();
  if (meta.width !== CELL_W * 5) console.warn(strip.src + ' width ' + meta.width + ', expected ' + CELL_W * 5);
  if (meta.height !== CELL_H) console.warn(strip.src + ' height ' + meta.height + ', expected ' + CELL_H);

  for (let i = 0; i < 5; i++) {
    const name = NAMES[strip.from + i];
    const cell = await sharp(strip.src)
      .ensureAlpha()
      .extract({ left: i * CELL_W, top: 0, width: CELL_W, height: CELL_H })
      .png()
      .toBuffer();

    // Trim the empty margin, then lift the width to ~280 px.
    let cut = cell;
    try {
      cut = await sharp(cell).trim({ background: CLEAR, threshold: 1 }).png().toBuffer();
    } catch (e) {
      console.warn('trim skipped for ' + name + ': ' + e.message);
    }

    const buf = await sharp(cut)
      .resize({ height: CELL_H, fit: 'inside' })
      .webp({ quality: 92, alphaQuality: 100, effort: 6 })
      .toBuffer();

    const out = path.join(OUT, name + '.webp');
    fs.writeFileSync(out, buf);
    total += buf.length;
    const info = await sharp(buf).metadata();
    console.log('ok', name, info.width + 'x' + info.height, buf.length + ' bytes');
  }
}
console.log('towers', NAMES.length, 'bytes', total);
