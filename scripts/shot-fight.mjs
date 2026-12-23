// Staged fights: node scripts/shot-fight.mjs <prefix>. Needs a build in dist/.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
const PRE = process.argv[2] ?? 'f';
const PORT = 4311;
const srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', process.env.OUT ?? 'dist', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = `http://127.0.0.1:${PORT}/SciFiArpg/`;
for (let i = 0; i < 60; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not yet */ } await sleep(150); }
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const one = async (name, o) => {
  const c = await b.newContext({ ...o, serviceWorkers: 'block' });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  p.on('console', (m) => m.type() === 'warning' && console.log('WARN', m.text()));
  await p.goto(URL); await p.waitForFunction(() => window.__game);
  await p.evaluate((seed) => window.__game.start(seed), Number(process.argv[3] ?? 11)); await sleep(700);
  await p.evaluate(() => { const g = window.__game, s = g.state(); const e = s.enemies.find((q) => !q.boss) ?? s.enemies[0]; g.placePlayer(e.x - 120, e.y + 40); s.player.hp = s.player.hpMax = 400; });
  await sleep(1100);
  const shot = (n) => p.screenshot({ path: `shots-rework/${PRE}-${name}-${n}.png` });
  await shot('1');
  for (let k = 0; k < 8; k++) {
    const key = await p.evaluate(() => ['.s1', '.s2', '.s3'].findIndex((q) => document.querySelector(`.pad${q}`)?.matches('.can:not(.cooling)')));
    if (key >= 0) await p.keyboard.press(['q', 'w', 'e'][key]);
    await sleep(key >= 0 ? 260 : 350);
    if (key >= 0) await shot(`cast${k}`);
    await sleep(500);
  }
  await p.keyboard.press('Space'); await sleep(90); await shot('dodge');
  console.log(name, await p.evaluate(() => JSON.stringify({ d: window.__game.state()?.dispute, k: window.__game.state()?.kills, hp: window.__game.state()?.player.hp })));
  await c.close();
};
try {
  await Promise.all([one('pc', { viewport: { width: 1440, height: 810 }, colorScheme: 'light' }), one('phone', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' })]);
} finally { await b.close(); srv.kill(); }
