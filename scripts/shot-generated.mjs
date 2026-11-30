// Screenshots for the Wygenerowane family alone: a grid of bodies, tiers, elites, night, landscape.
// Usage: npx vite build --outDir dist-fin && SHOT_PORT=4262 SHOT_OUT=dist-fin SHOT_DIR=shots-fin node scripts/shot-generated.mjs
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumPath, launchArgs } from './browser.mjs';

const PORT = Number(process.env.SHOT_PORT ?? 4262);
const OUT = process.env.SHOT_OUT ?? 'dist-fin';
const SHOTS = process.env.SHOT_DIR ?? 'shots-fin';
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
const stop = () => server.kill('SIGTERM');
process.on('exit', stop);

const problems = [];
let browser;
try {
  await waitForServer(BASE);
  browser = await chromium.launch({ executablePath: chromiumPath(), args: launchArgs });
  for (const orient of ['portrait', 'landscape']) {
    const viewport = orient === 'portrait' ? { width: 390, height: 844 } : { width: 844, height: 390 };
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'light', serviceWorkers: 'block' });
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game !== undefined);
    await page.evaluate(() => document.fonts.ready);
    const shot = (name) => page.screenshot({ path: `${SHOTS}/gen-${name}.png` });
    const wait = (ms) => page.waitForTimeout(ms);
    const g = (fn, arg) => page.evaluate(fn, arg);
    async function stage(seed) {
      await g((s) => window.__game.start(s, { lawId: 'parzystosc', pageCount: 5 }), seed);
      await wait(900);
      await g(() => {
        window.__game.placePlayer(600, 1000);
        window.__game.enemies.clear();
        window.__game.state().player.suspended = true;
      });
      await wait(700);
    }
    // put the enemies in a grid around the player, `cols` wide
    const grid = (cols, dx, dy, y0) =>
      g(([cols, dx, dy, y0]) => {
        const s = window.__game.state();
        s.enemies.forEach((e, i) => {
          e.x = s.player.x + ((i % cols) - (cols - 1) / 2) * dx;
          e.y = s.player.y + y0 - Math.floor(i / cols) * dy;
          e.home = { x: e.x, y: e.y };
        });
      }, [cols, dx, dy, y0]);

    if (orient === 'landscape') {
      await stage(3);
      await g(() => window.__game.enemies.spawnFamily('wygenerowane', 10));
      await grid(5, 110, 110, -50);
      await wait(1200);
      await shot('landscape');
      await context.close();
      continue;
    }
    // seeds chosen so that every body and both wing poses are on the sheet (dragon, hand, bear, nogacz by row)
    await stage(3);
    await g(() => {
      const seeds = [1, 4, 6, 3, 8, 9, 2, 14, 15, 5, 7, 20];
      window.__game.enemies.spawnFamily('wygenerowane', 12);
      window.__game.state().enemies.forEach((e, i) => (e.seed = seeds[i] ?? e.seed));
    });
    await grid(3, 115, 100, 40);
    await wait(1200);
    await shot('bodies');
    await stage(3);
    for (let tier = 1; tier <= 4; tier++) {
      await g((t) => {
        const seeds = [1, 3, 2, 5];
        const [a, b] = window.__game.enemies.spawnFamily('wygenerowane', 2, { tier: t });
        for (const e of window.__game.state().enemies) if (e.id === a || e.id === b) e.seed = seeds[(t - 1 + (e.id === b ? 1 : 0)) % 4];
      }, tier);
    }
    await grid(2, 150, 100, 40);
    await wait(1200);
    await shot('tiers');
    await stage(5);
    for (const a of ['zweryfikowany', 'sponsorowany', 'nieuchronny', 'domniemany', 'pilny', 'poufny']) await g((a) => window.__game.enemies.spawnFamily('wygenerowane', 1, { elite: a }), a);
    await grid(2, 160, 130, 40);
    await wait(1200);
    await shot('elites');
    await stage(7);
    await g(() => {
      window.__game.enemies.spawnFamily('wygenerowane', 9);
      window.__game.setTheme('night');
    });
    await grid(3, 110, 115, 60);
    await wait(1200);
    await shot('night');
    await g(() => window.__game.setTheme('day'));
    await context.close();
  }
} finally {
  await browser?.close();
  stop();
}
if (problems.length) console.error(problems.join('\n'));
else console.log(`shots written to ${SHOTS}/`);
process.exit(problems.length ? 1 : 0);
