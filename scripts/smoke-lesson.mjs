// Smoke leg "Pouczenie" (DESIGN 2.1): on a fresh file the first claim holds the world until the pad with its sign answers it, a stray tap
// does nothing, the answer lands, the lesson is kept and not given again; and a scripted browser without #pouczenia never sees one.
// Used by scripts/smoke.mjs; runnable alone against a running preview: node scripts/smoke-lesson.mjs <base url>.

/** The address with one more word asked for (src/core/address.ts). */
export const withHash = (base, hash) => (hash && base.includes('#') ? `${base}+${hash.slice(1)}` : `${base}${hash}`);

export async function lessonLeg({ browser, BASE, UA, check, problems, sleep }) {
  const t0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`lesson leg: ${e.message}`));
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('Service Worker')) problems.push(`lesson leg ${m.type()}: ${m.text()}`);
  });
  const load = async (hash) => {
    await page.goto('about:blank');
    await page.goto(withHash(BASE, hash), { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game !== undefined);
    await page.evaluate(() => window.__game.start(11, { heroId: 'pralka', plan: { kind: 'campaign', planet: 1, priority: 'normalny', lawId: 'czas-wsteczny' } }));
  };
  const state = () =>
    page.evaluate(() => {
      const s = window.__game.state();
      const l = document.querySelector('.lesson');
      const on = l !== null && !l.classList.contains('hidden');
      return { held: on && !l.classList.contains('free'), text: l?.textContent ?? '', time: s.time, streak: s.dispute?.streak ?? 0, learnt: window.__game.meta().settings.lessons ?? [] };
    });
  /** Walks at the nearest opponent until the sheet comes up. */
  const meet = async (sec) => {
    const until = Date.now() + sec * 1000;
    while (Date.now() < until) {
      const s = await state();
      if (s.held) return s;
      await page.evaluate(() => {
        const { player: p, enemies } = window.__game.state();
        p.hp = p.hpMax;
        const near = enemies.filter((e) => e.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
        if (near) p.target = { x: near.x, y: near.y };
      });
      await sleep(100);
    }
    return null;
  };
  try {
    await load('#pouczenia');
    const held = await meet(20);
    check('the first claim of a new file holds the world', held !== null && !/lesson\./.test(held.text), JSON.stringify(held));
    if (held) {
      await sleep(500);
      await page.touchscreen.tap(240, 200);
      await sleep(200);
      const still = await state();
      check('a stray tap neither leaves the lesson nor moves the world', still.held && still.time === held.time, JSON.stringify(still));
      const ring = await page.evaluate(() => {
        const r = document.querySelector('.ls-ring').getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      await page.touchscreen.tap(ring.x, ring.y);
      const went = await page.waitForFunction((was) => window.__game.state().time > was + 0.2 && (window.__game.meta().settings.lessons ?? []).includes('claim') && (window.__game.state().dispute?.streak ?? 0) > 0, held.time, { timeout: 4000 }).then(() => true, () => false);
      const after = await state();
      check('the pad with the same sign answers and the world goes on', went && after.time > held.time, JSON.stringify(after));
    }
    await load('');
    const again = await meet(5);
    check('a scripted game is not stopped by a lesson', again === null, JSON.stringify(again));
  } finally {
    await ctx.close();
  }
  console.log(`LESSON leg: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

if (process.argv[1]?.endsWith('smoke-lesson.mjs') && process.argv[2]) {
  const { chromium } = await import('playwright-core');
  const { chromiumPath, launchArgs } = await import('./browser.mjs');
  const browser = await chromium.launch({ executablePath: chromiumPath(), args: launchArgs });
  let bad = 0;
  const problems = [];
  const check = (name, ok, detail = '') => {
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` -- ${detail}`}`);
  };
  try {
    await lessonLeg({ browser, BASE: process.argv[2], UA: 'Mozilla/5.0 (iPhone)', check, problems, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
  } catch (e) {
    problems.push(String(e));
  }
  await browser.close();
  for (const p of problems) console.log(' -', p);
  process.exit(bad === 0 && problems.length === 0 ? 0 : 1);
}
