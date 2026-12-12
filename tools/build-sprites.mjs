// Build every sprite sheet from the image service and write webp strips.
// Run: node tools/build-sprites.mjs
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const MANIFEST = `
enemies/viper 72 e854532b-8a05-43a7-b96d-26452f6a9dcd
enemies/mantis 72 12de3b33-a012-45d6-9347-794056b51672
enemies/void_stalker 72 6731884b-35c8-4db4-a063-3beb18ce2cf9
enemies/overlord 72 5dec28e1-7001-4d48-96e9-c54dd7a2d247
enemies/stinger 72 2fe98b00-4f17-45fb-af47-f94cfb50e025
enemies/phantom 72 8d4437b4-ad54-4402-8871-dff415b20b01
enemies/swarmer 72 0729ea23-66e2-4e17-bef0-e22218da5002
enemies/aegis 72 691e47fb-d4b5-42e3-8392-da7103948e41
enemies/arachnid 72 6c16a77a-9f77-4a3f-b347-3f8955ffbe9c
enemies/golem 72 a53fb3d3-9422-4bd1-893e-05c258a1f53c
enemies/void_ray 72 7a960e0e-3089-4760-9890-be7b94696151
enemies/nebula_eye 72 f131487b-0f2a-4a34-8f92-41a6e730c44a
enemies/hornet 72 7e829de4-f002-4ee8-8462-565ea764e417
enemies/slime 72 c3370502-c106-4735-b9f1-12cdb4430f5f
enemies/scarab 72 4065b545-f751-4416-93c6-185cd04fe0d3
enemies/hydra 72 988ddce2-757e-4437-aef0-5054555e67f6
enemies/wraith 72 2c65d662-b2c1-4b34-99ea-1248d90f4874
enemies/leech 72 fba79037-5e2a-4212-baec-c90e47429005
ships/s1_cyan_interceptor 96 af163c8d-c0f5-478f-9ee7-8e4797644bd2
ships/s2_golden_dreadnought 96 ec6ab628-55ff-4344-becd-931efd6ff0bf
ships/s3_bio_crescent 96 546e403a-2ac0-4d40-a696-da4830adebdb
ships/s4_catamaran 96 ca915e8b-d5be-47e8-b347-9cf19f303586
ships/s5_neon_drone 96 723b1882-6496-4292-830a-24c05bfa52b7
ships/s6_gunship 96 38cf5889-3cd9-410f-9b03-f74462e29e07
ships/s7_emerald_ring 96 cce1c18f-7d49-4455-9259-62fb879d0511
ships/s8_crimson_hammerhead 96 230cbf43-8873-4181-9ad4-7ec2eb79e577
ships/s9_cobalt_triwing 96 c3391619-85b0-4eda-81ca-3c8dac055c42
ships/s10_solar_scorpion 96 ec75946e-4296-4d0a-9ff2-c9aa5f113984
ships/s11_violet_needle 96 25c47390-c4b9-4d36-8ec1-df832f088815
ships/s12_rust_scrapper 96 2548fdce-b858-4b48-92cb-79ddff9b211c
ships/s13_chrono_hourglass 96 eedca44e-0843-4d30-9464-d2c4aff9665b
ships/s14_inferno_trident 96 81b49068-b154-4eb2-b521-01a02fcfcfe8
ships/s15_crystal_prism 96 2b9b9dfd-334a-4ffd-8324-e726af24c8bf
ships/s16_tesla_bomber 96 cac8c2e2-381c-4a2a-920a-283ffb20f389
ships/s17_manta 96 3ba6b715-722a-4ca3-ab09-b9e46677a37b
ships/s18_orbital_pod 96 be628eac-3f8d-4ea0-8906-d9110e30e259
showroom/sp1_pharaoh_scarab 96 824a6bdc-7f87-470e-bb80-137246440313
showroom/sp2_snowflake 96 1f263eb8-9cae-4101-8e36-bf9c3acdfd66
showroom/sp3_oni 96 f4cd678f-19cf-4e64-9da7-73e6c160e44e
showroom/sp4_acid_hydra 96 a8afdc11-c45e-447f-a1b0-07de35eea97c
showroom/sp5_void_cube 96 806cd009-7fca-4834-9fb0-e334e8a46a24
showroom/sp6_solar_sail 96 4c084106-9254-4502-a9a9-7bbd842274ad
bosses/b1_ignis_core 128 d9b74a30-8861-41b1-aa57-e709d5662ef1
bosses/b2_cryolith 128 6f511af5-0924-40e3-b756-9d6ebbd329d7
bosses/b3_bio_matriarch 128 4d0e23f5-3756-4a0f-bec6-0943fbc7e426
bosses/b4_volt_titan 128 99fe7ea5-8774-4dc1-9e91-7c0667059406
bosses/b5_void_singularity 128 202816f7-7d8d-4bcb-bbf1-efa04d3afd3e
bosses/b6_nebula_medusa 128 82b53e34-f809-45bc-80f7-0703a92d1521
bosses/b7_chrono_sphinx 128 ba17f927-6083-40a0-aefb-ec6926cb1f34
bosses/b8_abyssal_kraken 128 4f53bd9d-cc51-4675-971a-77b6b71a015d
bosses/b9_oblivion_fortress 128 4f0cbd28-52d5-46e9-982d-5efa2c315dfb
bosses/b10_omega_seraph 128 5cdf3c0d-7e79-4f76-b0b0-104af827a822
`;

const OUT = 'assets/sprite';
const RAW = '/tmp/sprite-raw';

async function keyOut(input) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const mag = Math.min(r, b) - g;
    let a = data[i + 3];
    if (mag > 60 && g < 130) a = Math.max(0, Math.round(255 * (1 - (mag - 60) / 70)));
    out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a < 20 ? 0 : a;
    if (out[i + 3] > 24) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  }
  if (maxX < 0) throw new Error('nothing left after key: ' + input);
  const w = maxX - minX + 1, h = maxY - minY + 1;
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left: minX, top: minY, width: w, height: h }).png().toBuffer();
}

async function fit(png, size, ratio = 0.94) {
  const m = await sharp(png).metadata();
  const scale = (size * ratio) / Math.max(m.width, m.height);
  const w = Math.max(1, Math.round(m.width * scale)), h = Math.max(1, Math.round(m.height * scale));
  const small = await sharp(png).resize(w, h, { fit: 'fill' }).png().toBuffer();
  return sharp(small).extend({
    top: Math.floor((size - h) / 2), bottom: Math.ceil((size - h) / 2),
    left: Math.floor((size - w) / 2), right: Math.ceil((size - w) / 2),
    background: { r: 0, g: 0, b: 0, alpha: 0 }
  }).png().toBuffer();
}

async function shear(png, size, k) {
  const out = await sharp(png).affine([[1, k], [0, 1]], { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const m = await sharp(out).metadata();
  const left = Math.max(0, Math.round((m.width - size) / 2));
  const top = Math.max(0, Math.round((m.height - size) / 2));
  return sharp(out).extract({ left, top, width: size, height: size }).png().toBuffer();
}

async function make(input, output, size) {
  const keyed = await keyOut(input);
  const base = await fit(keyed, size);
  const left = await shear(base, size, 0.26);
  const right = await shear(base, size, -0.26);
  const thrust = await fit(keyed, size, 1.0);
  const frames = [base, left, right, thrust];
  const strip = await sharp({ create: { width: size * 4, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(frames.map((b, i) => ({ input: b, left: i * size, top: 0 })))
    .webp({ quality: 80, alphaQuality: 88, effort: 6 }).toBuffer();
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, strip);
  return strip.length;
}

async function download(id, dest) {
  const url = 'https://www.codebuff.com/api/v1/generate-image/' + id + '.jpg';
  const res = await fetch(url);
  if (!res.ok) throw new Error('download failed ' + res.status + ' ' + url);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

const rows = MANIFEST.trim().split('\n').map(l => l.trim().split(/\s+/));
fs.mkdirSync(RAW, { recursive: true });
let total = 0, done = 0;
for (const [rel, size, id] of rows) {
  const raw = path.join(RAW, rel.replace(/\//g, '_') + '.jpg');
  const out = path.join(OUT, rel + '.webp');
  if (!fs.existsSync(raw)) await download(id, raw);
  total += await make(raw, out, parseInt(size, 10));
  done++;
  console.log('ok', rel, done + '/' + rows.length);
}
console.log('sheets', done, 'bytes', total);
