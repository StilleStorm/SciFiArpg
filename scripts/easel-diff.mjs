// The easel against the browser: the same frozen moment is photographed as the easel painted it and as the browser draws the same
// SVG, and the two are compared pixel by pixel. Run after touching src/render/easel or using something new of SVG in a drawing.
//   npm run build && node scripts/easel-diff.mjs [--out dir] [--dist dist]
// Fails when more than LIMIT of a picture's pixels differ by more than a hair (edges are smoothed a little differently).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromiumPath, launchArgs } from './browser.mjs';

const arg = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : or;
};
const OUT = arg('out', 'shots-easel');
const DIST = arg('dist', 'dist');
const PORT = Number(arg('port', 4391));
const LIMIT = 0.003;
const VIEW = { width: 915, height: 412 };
mkdirSync(OUT, { recursive: true });

const FIGHTS = [
  { name: 'pralka', hero: 'pralka', planet: 0, spawn: ['urzadzenia', 'formularze'], cast: [1, 2] },
  { name: 'konsultant', hero: 'konsultant', planet: 1, spawn: ['turysci', 'anomalia'], cast: [1, 3] },
  { name: 'petlowiec', hero: 'petlowiec', planet: 3, spawn: ['urzednicy', 'urzadzenia'], cast: [1, 2] },
  { name: 'kartograf', hero: 'kartograf', planet: 5, spawn: ['formularze', 'anomalia'], cast: [2, 3], night: true },
  { name: 'nalesnik', hero: 'nalesnik', planet: 7, spawn: ['turysci', 'urzadzenia'], cast: [1, 3] },
  { name: 'base', base: true },
];

const server = spawn('npx', ['vite', 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { detached: true, stdio: 'ignore' });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {
    // already gone
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const browser = await chromium.launch({ executablePath: chromiumPath(), args: launchArgs });
try {
  await sleep(1500);
  const judge = await (await browser.newContext()).newPage();
  const compare = (a, b) =>
    judge.evaluate(async ([a, b]) => {
      const load = async (s) => createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
      const [p, q] = [await load(a), await load(b)];
      const c = new OffscreenCanvas(p.width, p.height);
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(p, 0, 0);
      const A = x.getImageData(0, 0, p.width, p.height).data;
      x.clearRect(0, 0, p.width, p.height);
      x.drawImage(q, 0, 0);
      const B = x.getImageData(0, 0, p.width, p.height).data;
      const W = p.width;
      const far = (i, j) => Math.max(Math.abs(A[i] - B[j]), Math.abs(A[i + 1] - B[j + 1]), Math.abs(A[i + 2] - B[j + 2]));
      const out = new ImageData(p.width, p.height);
      let n = 0;
      for (let i = 0; i < A.length; i += 4) {
        // a pixel counts when nothing within one pixel of it in the other picture is like it
        let d = far(i, i);
        if (d > 60) for (const o of [4, -4, W * 4, -W * 4, W * 4 + 4, W * 4 - 4, 4 - W * 4, -4 - W * 4]) if (B[i + o] !== undefined) d = Math.min(d, far(i, i + o));
        const off = d > 60;
        if (off) n++;
        out.data.set(off ? [220, 0, 0, 255] : [A[i] / 2 + 127, A[i + 1] / 2 + 127, A[i + 2] / 2 + 127, 255], i);
      }
      x.putImageData(out, 0, 0);
      const blob = await c.convertToBlob();
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let s = '';
      for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return { share: n / (A.length / 4), diff: btoa(s) };
    }, [a.toString('base64'), b.toString('base64')]);

  await Promise.all(
    FIGHTS.map(async (f) => {
      const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block', colorScheme: f.night ? 'dark' : 'light' });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => {
        console.log(`FAIL ${f.name}: ${e.message}`);
        failed++;
      });
      // the world can be stopped between two frames, so that both pictures are of one moment
      await page.addInitScript(() => {
        const raf = window.requestAnimationFrame.bind(window);
        const held = [];
        window.__still = false;
        window.requestAnimationFrame = (cb) => (window.__still ? held.push(cb) : raf(cb));
        window.__go = () => {
          window.__still = false;
          for (const cb of held.splice(0)) raf(cb);
        };
      });
      await page.goto(`http://localhost:${PORT}/SciFiArpg/`);
      await page.waitForFunction(() => window.__game);
      await page.evaluate((f) => {
        if (f.base) window.__game.go('baza', 1);
        else window.__game.start(5, { heroId: f.hero, plan: { kind: 'campaign', planet: f.planet, priority: 'normalny', lawId: 'parzystosc' } });
      }, f);
      await sleep(1800);
      if (!f.base) await page.evaluate((f) => f.spawn.forEach((x) => window.__game.enemies.spawnFamily(x, 4)), f);
      await sleep(1600);
      const both = async (tag) => {
        await page.evaluate(() => {
          window.__still = true;
          document.getElementById('ui').style.visibility = 'hidden'; // the pads beat on their own clock
        });
        await sleep(120);
        await page.evaluate(() => window.__game.easel.settle());
        const easel = await page.screenshot();
        await page.evaluate(() => {
          document.documentElement.removeAttribute('data-easel');
          document.getElementById('easel').style.visibility = 'hidden';
        });
        await sleep(80);
        const drawn = await page.screenshot();
        await page.evaluate(() => {
          document.documentElement.dataset.easel = 'measured';
          document.getElementById('easel').style.visibility = '';
          document.getElementById('ui').style.visibility = '';
          window.__go();
        });
        const { share, diff } = await compare(easel, drawn);
        const name = `${f.name}-${tag}`;
        writeFileSync(join(OUT, `${name}-easel.png`), easel);
        writeFileSync(join(OUT, `${name}-drawn.png`), drawn);
        writeFileSync(join(OUT, `${name}-diff.png`), Buffer.from(diff, 'base64'));
        const ok = share <= LIMIT;
        if (!ok) failed++;
        console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${(share * 100).toFixed(3)} % of the picture differs`);
      };
      await both('still');
      if (f.base) return;
      for (const slot of f.cast) {
        await page.evaluate((slot) => {
          const s = window.__game.state();
          s.player.hp = s.player.hpMax;
          window.__game.hero.cast(slot, { kind: 'auto' });
        }, slot);
        await sleep(150);
        await both(`skill${slot}`);
        await sleep(700);
      }
    }),
  );
} finally {
  await browser.close();
  stop();
}
process.exit(failed > 0 ? 1 : 0);
