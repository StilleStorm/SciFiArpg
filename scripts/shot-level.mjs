// The big page (LEVEL batch): portrait, landscape and night frames at the entrance, mid-page and the exit, with the plan
// strony and the culling. Usage: npx vite build --outDir dist-level && SHOT_PORT=4241 SHOT_OUT=dist-level SHOT_DIR=shots-level node scripts/shot-level.mjs
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumPath, launchArgs } from './browser.mjs';

const PORT = Number(process.env.SHOT_PORT ?? 4241);
const OUT = process.env.SHOT_OUT ?? 'dist-level';
const SHOTS = process.env.SHOT_DIR ?? 'shots-level';
const BASE = `http://127.0.0.1:${PORT}/SciFiArpg/`;

async function waitForServer(url, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`preview server did not start at ${url}`);
}

mkdirSync(SHOTS, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', OUT, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore' });
process.on('exit', () => server.kill('SIGTERM'));

const problems = [];
let browser;
try {
  await waitForServer(BASE);
  browser = await chromium.launch({ executablePath: chromiumPath(), args: launchArgs });
  for (const [tag, viewport] of [['port', { width: 390, height: 844 }], ['land', { width: 844, height: 390 }]]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light', serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game !== undefined);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.__game.start(11, { pageCount: 5 }));
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => {
      const s = window.__game.state();
      return { w: s.page.w, h: s.page.h, gen: s.page.gen, zones: (s.page.zones ?? []).length, entry: s.page.entry, exit: s.page.exit, enemies: s.enemies.length };
    });
    console.log(tag, JSON.stringify(info));
    const spots = [
      ['entrance', info.entry],
      ['mid', { x: info.w / 2, y: info.h / 2 }],
      ['exit', info.exit ? { x: info.exit.x + (info.exit.x < info.w / 2 ? 160 : -160), y: info.exit.y + (info.exit.y < info.h / 2 ? 180 : -180) } : info.entry],
    ];
    for (const [name, at] of spots) {
      await page.evaluate(({ x, y }) => window.__game.placePlayer(x, y), at);
      await page.evaluate(() => window.__game.advance(0.6));
      await page.waitForTimeout(500);
      const shown = await page.evaluate(() => {
        const vis = (sel) => [...document.querySelectorAll(sel)].filter((n) => n.style.display !== 'none').length;
        return { enemies: vis('[data-kind="enemy"]'), allEnemies: document.querySelectorAll('[data-kind="enemy"]').length, ink: vis('[data-page-ink] > *'), allInk: document.querySelectorAll('[data-page-ink] > *').length };
      });
      console.log(tag, name, JSON.stringify(shown));
      await page.screenshot({ path: `${SHOTS}/${tag}-${name}.png` });
    }
    await page.evaluate(() => window.__game.setTheme('night'));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/${tag}-exit-night.png` });
    await page.evaluate(() => window.__game.setTheme('day'));
    await page.evaluate(() => document.getElementById('ui').classList.add('lefty'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/${tag}-exit-lefty.png` });
    await context.close();
  }
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
if (problems.length) {
  console.log(problems.join('\n'));
  process.exitCode = 1;
}
