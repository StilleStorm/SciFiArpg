// A player's-eye pass: cover, roster, base, a page walked and fought. node scripts/shot-rework.mjs <prefix> [port]
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
const PRE = process.argv[2] ?? 'a';
const PORT = 4310;
const srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', process.env.OUT ?? 'dist', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = `http://127.0.0.1:${PORT}/SciFiArpg/`;
for (let i = 0; i < 60; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not yet */ } await sleep(200); }
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
try {
  await Promise.all([['phone', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], ['pc', { viewport: { width: 1440, height: 810 } }], ['tall', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]].map(async ([name, o]) => {
    const c = await b.newContext({ ...o, colorScheme: 'light', serviceWorkers: 'block' });
    const p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto(URL); await p.waitForFunction(() => window.__game);
    await sleep(900);
    const shot = (n) => p.screenshot({ path: `shots-rework/${PRE}-${name}-${n}.png` });
    await sleep(1700); await shot('1cover'); await sleep(1500); await shot('1cover2');
    await p.click('.cover-foot .start'); await sleep(900); await shot('2roster');
    await p.evaluate(() => window.__game.startBase(7)); await sleep(1500); await shot('3basecard');
    await p.evaluate(() => document.querySelector('.card-layer .card-skip')?.click()); await sleep(1200); await shot('4base');
    await p.evaluate(() => window.__game.start(7)); await sleep(1500); await shot('5run');
    await p.evaluate(() => { const g = window.__game, s = g.state(); const e = s.enemies[0]; g.placePlayer(e.x - 130, e.y + 20); s.player.hp = s.player.hpMax = 900; }); await sleep(900); await shot('6fight'); await sleep(1200); await shot('7fight');
    await c.close();
  }));
} finally { await b.close(); srv.kill(); }
