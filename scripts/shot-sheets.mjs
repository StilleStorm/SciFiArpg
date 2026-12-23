// Every sheet and form a player meets: node scripts/shot-sheets.mjs <prefix>. Needs a build in dist/.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
const PRE = process.argv[2] ?? 's';
const PORT = 4312;
const srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', process.env.OUT ?? 'dist', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = `http://127.0.0.1:${PORT}/SciFiArpg/`;
for (let i = 0; i < 60; i++) { try { if ((await fetch(URL)).ok) break; } catch { /* not yet */ } await sleep(150); }
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const one = async (name, o) => {
  const c = await b.newContext({ ...o, colorScheme: 'light', serviceWorkers: 'block' });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERR', name, e.message));
  await p.goto(URL); await p.waitForFunction(() => window.__game);
  const shot = (n) => p.screenshot({ path: `shots-rework/${PRE}-${name}-${n}.png` });
  await sleep(2600); await shot('0cover');
  await p.click('.cover-foot .start'); await sleep(900); await shot('1profile');
  await p.click('.choose'); await sleep(1500); await shot('2after');
  for (let k = 0; k < 6; k++) { await p.evaluate(() => document.querySelector('.card-layer .card-skip')?.click()); await sleep(250); }
  await sleep(500); await shot('3base');
  for (let i = 1; i <= 6; i++) {
    await p.evaluate((n) => document.querySelectorAll('.bm-item')[n - 1]?.click(), i);
    await sleep(700); await shot(`4st${i}`);
    for (let k = 0; k < 3; k++) { await p.keyboard.press('Escape'); await sleep(120); }
    await p.evaluate(() => { for (const q of ['.ps-close', '.sheet:not(.hidden) .report', '.link-btn.back']) document.querySelector(q)?.click(); });
    await sleep(250);
  }
  await c.close();
};
try {
  await Promise.all([one('pc', { viewport: { width: 1440, height: 810 } }), one('phone', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }), one('tall', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })]);
} finally { await b.close(); srv.kill(); }
