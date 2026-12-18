/* Piece 13 regression: every campaign level 1..110 must be winnable by the
 * seeded balance bot, inside the attempt limits, bosses must die, the
 * difficulty curve must stay smooth, and the game must open with 0 console errors.
 *
 * Run:  node .pw/test-balance.mjs
 * (needs the local game server on 127.0.0.1:8123; this script starts one if missing)
 */
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '..');
const PORT = Number(process.env.PORT || 8123);
const SEED = Number(process.env.SEED || 130013);

function up() {
  return new Promise((res) => {
    const rq = http.get(`http://127.0.0.1:${PORT}/index.html`, (r) => { r.resume(); res(r.statusCode === 200); });
    rq.on('error', () => res(false));
    rq.setTimeout(1500, () => { rq.destroy(); res(false); });
  });
}

async function ensureServer() {
  if (await up()) return null;
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], {
    cwd: path.join(ROOT, 'dist/game'), stdio: 'ignore'
  });
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 200));
    if (await up()) return srv;
  }
  throw new Error('could not start local server on port ' + PORT);
}

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  [' + detail + ']' : ''));
}

const srv = await ensureServer();
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bal-test-'));
const outFile = path.join(outDir, 'result.json');

try {
  const script = fs.existsSync(path.join(DIR, 'balance.mjs')) ? 'balance.mjs' : path.join(ROOT, 'tools/balance-sim.mjs');
  const r = spawnSync(process.execPath, [script, '--no-report', '--out', outFile, '--seed', String(SEED)], {
    cwd: DIR, env: process.env, stdio: 'inherit', timeout: 280000
  });
  check('balance bot run exits 0 (all levels pass inside the limits)', r.status === 0, 'exit ' + r.status);
  if (!fs.existsSync(outFile)) {
    check('result JSON was written', false, outFile);
  } else {
    const data = JSON.parse(fs.readFileSync(outFile, 'utf8'));
    const meta = data.meta;
    const lv = data.levels;
    const byN = new Map(lv.map((x) => [x.n, x]));
    check('console errors while opening and playing the game == 0', meta.errors.length === 0, meta.errors.slice(0, 3).join(' | '));
    check('110 levels recorded (1..110)', lv.length === 110 && Array.from({ length: 110 }, (_, i) => i + 1).every((n) => byN.has(n) && byN.get(n).name), lv.length + ' levels');
    const lost = lv.filter((x) => !x.won);
    check('every level 1..110 is won by the bot', lost.length === 0, lost.map((x) => x.n).join(',') || 'none lost');
    const overN = lv.filter((x) => !x.boss && x.attempts > meta.maxNormal);
    const overB = lv.filter((x) => x.boss && x.attempts > meta.maxBoss);
    check(`normal levels won in <= ${meta.maxNormal} attempts`, overN.length === 0, overN.map((x) => x.n + ':' + x.attempts).join(',') || 'ok');
    check(`boss levels won in <= ${meta.maxBoss} attempts`, overB.length === 0, overB.map((x) => x.n + ':' + x.attempts).join(',') || 'ok');
    const bossNums = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110];
    const bosses = lv.filter((x) => x.boss);
    check('all 11 bosses present (10,20,...,110)', bosses.length === 11 && bossNums.every((n) => byN.get(n) && byN.get(n).boss), bosses.map((x) => x.n).join(','));
    const notDown = bosses.filter((x) => {
      const a = x.runs[x.runs.length - 1];
      return !(a.win && a.bossDown);
    });
    check('every boss is destroyed on the winning run', notDown.length === 0, notDown.map((x) => x.n).join(',') || 'all 11 destroyed');
    const bossHp = bosses.map((x) => byN.get(x.n).bossMaxHp);
    check('boss HP curve is strictly increasing', bossHp.every((h, i) => i === 0 || h > bossHp[i - 1]), bossHp.join(','));
    const tun = meta.tuning;
    const inc = (k) => tun.every((t, i) => i === 0 || t[k] >= tun[i - 1][k]);
    check('galaxy HP / speed / density / boss HP are non-decreasing', inc('hp') && inc('speed') && inc('density') && inc('bossHp'), 'ok');
    check('boss shot multiplier is non-increasing (bosses never get faster shots late)', tun.every((t, i) => i === 0 || t.bossShot <= tun[i - 1].bossShot), tun.map((t) => t.bossShot).join(','));
    let maxStep = 1;
    for (let i = 1; i < tun.length; i++) {
      const a = tun[i - 1].hp * tun[i - 1].density;
      const b = tun[i].hp * tun[i].density;
      maxStep = Math.max(maxStep, b / a);
    }
    check('no crazy jump between galaxies (HP x density step <= 1.25)', maxStep <= 1.25, 'max step x' + maxStep.toFixed(3));
    const badTime = lv.filter((x) => !(x.timeLimit >= 20) || !(x.bestTime > 0));
    check('every level has a sane timer and the bot finished in time', badTime.length === 0, badTime.map((x) => x.n).join(',') || 'ok');
    const badKills = lv.filter((x) => x.kills < x.target);
    check('every winning run reached its kill target', badKills.length === 0, badKills.map((x) => x.n).join(',') || 'ok');
    const hitsLeft = bosses.filter((x) => {
      const a = x.runs[x.runs.length - 1];
      return a.hitsLost >= a.lives;
    });
    check('no boss killed the bot on the winning run (never a one-hit wipe)', hitsLeft.length === 0, hitsLeft.map((x) => x.n).join(',') || 'ok');
  }
} finally {
  if (srv) srv.kill();
  try { fs.rmSync(outDir, { recursive: true, force: true }); } catch (e) { /* ignore */ }
}

const failed = checks.filter((c) => !c.ok);
console.log('\n' + (failed.length === 0 ? `BALANCE REGRESSION: ALL ${checks.length} CHECKS PASS` : `BALANCE REGRESSION: ${failed.length} CHECK(S) FAILED`));
process.exit(failed.length === 0 ? 0 : 1);
