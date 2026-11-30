// The hero drawings alone: each hero standing and mid-stride (4x), beside one enemy at play size (2x, portrait and landscape),
// and the night edition. For judging the figures themselves (line weight, part count, silhouette), not the fight.
// Usage: SHOT_PORT=4211 SHOT_OUT=dist-la1 SHOT_DIR=shots-la1 npx vite build --outDir dist-la1 && node scripts/shot-hero-figures.mjs
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumPath, launchArgs } from './browser.mjs';

const PORT = Number(process.env.SHOT_PORT ?? 4211);
const OUT = process.env.SHOT_OUT ?? 'dist-la1';
const SHOTS = process.env.SHOT_DIR ?? 'shots-la1';
const BASE = `http://127.0.0.1:${PORT}/SciFiArpg/`;
const ONLY = process.env.HEROES ? process.env.HEROES.split(',') : ['pralka', 'konsultant', 'petlowiec', 'kartograf', 'nalesnik'];
const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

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

async function open(viewport, scale) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game !== undefined);
  await page.evaluate(() => document.fonts.ready);
  return { ctx, page };
}

/** Start a run with `heroId`, clear the page, park the hero at (600, 800), optionally one harmless enemy `dist` to the right. */
const setup = (page, heroId, family, dist) =>
  page.evaluate(
    async ({ heroId, family, dist }) => {
      const g = window.__game;
      g.start(11, { heroId });
      await new Promise((r) => setTimeout(r, 1400));
      g.enemies.clear();
      g.placePlayer(600, 800);
      const s = g.state();
      s.player.hp = s.player.hpMax = 1e9;
      s.player.attackTimer = 99;
      if (family) {
        const [id] = g.enemies.spawnFamily(family, 1);
        const e = s.enemies.find((x) => x.id === id);
        e.x = s.player.x + dist;
        e.y = s.player.y - 4;
        e.home = { x: e.x, y: e.y };
        e.mode = 'wander';
        e.wanderTimer = 99;
        e.hp = e.hpMax = 1e9;
        e.attackTimer = 99;
      }
      await new Promise((r) => setTimeout(r, 900));
    },
    { heroId, family, dist },
  );

const clipAround = (page, sel, w, h) =>
  page.evaluate(
    ({ sel, w, h }) => {
      const rects = [...document.querySelectorAll(sel)].map((n) => n.getBoundingClientRect());
      const x0 = Math.min(...rects.map((r) => r.left));
      const x1 = Math.max(...rects.map((r) => r.right));
      const y0 = Math.min(...rects.map((r) => r.top));
      const y1 = Math.max(...rects.map((r) => r.bottom));
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      return { x: Math.max(0, Math.round(cx - w / 2)), y: Math.max(0, Math.round(cy - h / 2)), width: w, height: h };
    },
    { sel, w, h },
  );

const PLAYER = '#world > g[data-kind="player"]';
const PAIR = '#world > g[data-kind="player"], #world > g[data-kind="enemy"]';

try {
  await waitForServer(BASE);
  browser = await chromium.launch({ executablePath: chromiumPath(), args: launchArgs });

  // ---- alone, 4x: standing, mid-stride ----
  {
    const { ctx, page } = await open({ width: 390, height: 844 }, 4);
    for (const id of ONLY) {
      await setup(page, id, null, 0);
      await page.evaluate(() => (window.__game.state().status = 'paused'));
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${SHOTS}/fig-${id}-stand.png`, clip: await clipAround(page, PLAYER, 130, 130) });
      await page.evaluate(() => {
        const s = window.__game.state();
        s.status = 'running';
        s.player.target = { x: s.player.x + 400, y: s.player.y };
      });
      await page.waitForTimeout(230);
      await page.evaluate(() => (window.__game.state().status = 'paused'));
      await page.waitForTimeout(60);
      await page.screenshot({ path: `${SHOTS}/fig-${id}-walk.png`, clip: await clipAround(page, PLAYER, 130, 130) });
    }
    await ctx.close();
  }

  // ---- motion (ART-1), 3x: the held poses of the rig, each frozen on the game clock ----
  // idle (two breath poses a second apart), the four walk poses, the anticipation and the strike of the auto-attack, the recoil;
  // then the silhouette (every stroke and fill forced to ink) at play size
  {
    const { ctx, page } = await open({ width: 390, height: 844 }, 3);
    /** Run `ms` of game time in steps of at most 33 ms with a rendered frame after each, and stay paused. */
    const advance = (ms, walk) =>
      page.evaluate(
        async ({ ms, walk }) => {
          const g = window.__game;
          const s = g.state();
          const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)));
          for (let left = ms; left > 0; left -= 33) {
            s.status = 'running';
            if (walk) s.player.target = { x: s.player.x + 400, y: s.player.y };
            g.advance(Math.min(33, left) / 1000);
            s.status = 'paused';
            await raf();
          }
          await raf();
          await raf();
        },
        { ms, walk },
      );
    const snap = async (id, name) => page.screenshot({ path: `${SHOTS}/pose-${id}-${name}.png`, clip: await clipAround(page, PLAYER, 150, 130) });
    for (const id of ONLY) {
      // the enemy waits out of the picture until the attack
      await setup(page, id, 'urzadzenia', 500);
      await page.evaluate(() => (window.__game.state().status = 'paused'));
      await advance(40, false);
      await snap(id, '1-idle-a');
      await advance(1000, false);
      await snap(id, '1-idle-b');
      // the first pose of a walk is the start lean; then the four poses, 100 ms each
      await advance(34, true);
      await snap(id, '2-start');
      for (let i = 0; i < 4; i++) {
        await advance(100, true);
        await snap(id, `3-walk-${i}`);
      }
      // the stop (ART-2): the first pose after the walk ends, and the one after it (the Nalesnik settles like a coin)
      await page.evaluate(() => (window.__game.state().player.target = null));
      await advance(34, false);
      await snap(id, '3-walk-4-stop-a');
      await advance(100, false);
      await snap(id, '3-walk-5-stop-b');
      // stand again beside the enemy, strike it: 40 ms in is the anticipation, 100 ms the strike, 250 the follow-through
      await page.evaluate(() => {
        const g = window.__game;
        const s = g.state();
        s.player.target = null;
        g.placePlayer(600, 800);
        s.player.facing = 1;
      });
      await advance(400, false);
      await page.evaluate(() => {
        const g = window.__game;
        const s = g.state();
        for (const e of s.enemies) {
          e.x = 600 + 84;
          e.y = 796;
          e.home = { x: e.x, y: e.y };
        }
        s.status = 'running';
        g.attack('player');
        s.status = 'paused';
      });
      await advance(40, false);
      await snap(id, '4-anticipation');
      await advance(60, false);
      await snap(id, '5-strike');
      await advance(150, false);
      await snap(id, '6-follow');
      await advance(400, false);
      // a blow: Racja drops by a tenth, the next frame recoils
      await page.evaluate(() => {
        const s = window.__game.state();
        s.player.hp -= s.player.hpMax * 0.1;
      });
      await advance(34, false);
      await snap(id, '7-recoil');
      await advance(400, false);
      await page.evaluate(() => {
        for (const e of window.__game.state().enemies) e.x += 400;
      });
      await advance(34, false);
      await page.addStyleTag({ content: '#world g.hero *, #world g[data-kind="enemy"] * { stroke: #1b1711 !important; fill: #1b1711 !important; }' }).then((h) => h.evaluate((n) => n.setAttribute('data-silhouette', '1')));
      await page.waitForTimeout(80);
      await page.screenshot({ path: `${SHOTS}/pose-${id}-8-silhouette.png`, clip: await clipAround(page, PLAYER, 150, 130) });
      await page.evaluate(() => document.querySelector('style[data-silhouette]')?.remove());
    }
    await ctx.close();
  }

  // ---- beside an enemy, 2x, portrait and landscape ----
  for (const [tag, viewport] of [
    ['port', { width: 390, height: 844 }],
    ['land', { width: 844, height: 390 }],
  ]) {
    const { ctx, page } = await open(viewport, 2);
    for (const id of ONLY) {
      await setup(page, id, 'urzadzenia', 85);
      await page.evaluate(() => (window.__game.state().status = 'paused'));
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${SHOTS}/fig-${tag}-${id}.png`, clip: await clipAround(page, PAIR, 240, 150) });
    }
    await ctx.close();
  }

  // ---- night edition, each hero, 2x ----
  {
    const { ctx, page } = await open({ width: 390, height: 844 }, 2);
    await page.evaluate(() => window.__game.setTheme('night'));
    for (const id of ONLY) {
      await setup(page, id, null, 0);
      await page.evaluate(() => (window.__game.state().status = 'paused'));
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${SHOTS}/fig-night-${id}.png`, clip: await clipAround(page, PLAYER, 130, 110) });
    }
    await ctx.close();
  }
} catch (err) {
  problems.push(String(err?.stack ?? err));
} finally {
  await browser?.close();
  stop();
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`hero figures: ${SHOTS}/fig-*.png`);
