// Smoke leg "Nowe akta" (DESIGN 2.1): a new file made by hand is opened one thing at a time. The base has the clerk and the way out, the
// run has one argument on the pads, the second comes with its card and works, and after the first closed ticket the kiosk and the desk
// stand in the town, marked as new until they are looked at. Used by scripts/smoke.mjs; runnable alone: node scripts/smoke-newcomer.mjs <base url>.

import { withHash } from './smoke-lesson.mjs';

export async function newcomerLeg({ browser, BASE, UA, check, problems, sleep }) {
  const t0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`newcomer leg: ${e.message}`));
  page.on('console', (m) => {
    if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('Service Worker')) problems.push(`newcomer leg ${m.type()}: ${m.text()}`);
  });
  const words = async (txt) => page.locator('#ui').getByText(txt, { exact: false }).locator('visible=true').first().tap({ timeout: 5000 });
  const pastCards = async () => {
    for (let i = 0; i < 4; i++) {
      const skip = page.locator('.card-skip').locator('visible=true').first();
      if (!(await skip.isVisible().catch(() => false))) return;
      await skip.tap();
      await sleep(500);
    }
  };
  const town = () =>
    page.evaluate(() => ({
      menu: [...document.querySelectorAll('.base-menu button')].filter((b) => b.getClientRects().length > 0).map((b) => b.textContent ?? ''),
      stands: window.__game.state().page.base.stations.map((s) => s.id),
      now: document.querySelector('.base-menu')?.textContent ?? '',
      unseen: window.__game.state().unseen ?? null,
    }));
  const pads = () => page.evaluate(() => ['s1', 's2', 's3', 'inv'].filter((c) => document.querySelector(`.pad.${c}`)?.getClientRects().length));
  try {
    await page.goto(withHash(BASE, '#pouczenia'), { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game !== undefined);
    await sleep(400);
    await words('Rozpocznij');
    await sleep(500);
    await page.locator('button.choose').locator('visible=true').first().tap({ timeout: 5000 });
    await page.waitForFunction(() => window.__game.state()?.phase === 'base', undefined, { timeout: 8000 });
    await sleep(900);
    await pastCards();
    const first = await town();
    check('a new file finds the clerk and the way out in the town, and nothing else to choose', first.stands.join() === 'urzednik' && first.menu.length === 2 && !/screens\./.test(first.now), JSON.stringify(first));
    await page.locator('.bm-go').tap({ timeout: 3000 });
    await page.waitForFunction(() => window.__game.state()?.phase === 'run' && !window.__game.state().turning, undefined, { timeout: 8000 });
    await sleep(700);
    const one = await pads();
    check('the first run has one argument on the pads and no bag', one.join() === 's1', JSON.stringify(one));
    // seven answered, and it is quiet around: the second argument is handed over with the world held
    await page.evaluate(() => {
      const s = window.__game.state();
      s.enemies.length = 0;
      s.kills = 9;
      s.openedAt = -99;
    });
    const card = await page.waitForFunction(() => document.querySelector('.lesson.grant:not(.hidden)')?.textContent, undefined, { timeout: 6000 }).then((h) => h.jsonValue(), () => null);
    const two = await pads();
    check('the second argument comes with a card that names it', typeof card === 'string' && !/lesson\./.test(card) && two.join() === 's1,s2', JSON.stringify({ card, two }));
    if (card !== null) {
      await sleep(500);
      await page.locator('.ls-skip').tap({ timeout: 3000 });
      const on = await page.waitForFunction((was) => window.__game.state().time > was + 0.3, await page.evaluate(() => window.__game.state().time), { timeout: 4000 }).then(() => true, () => false);
      check('the card is put away and the world goes on', on, '');
    }
    // the first ticket is closed: back in the town two stands are up
    await page.evaluate(() => {
      const m = window.__game.meta();
      const file = JSON.parse(localStorage.getItem('zgloszenie.meta'));
      void m;
      for (const c of file.characters) {
        c.character.opened = ['skill2', 'skill3', 'bag', 'potw', 'plan'];
        c.character.campaign.closed = [0];
        c.character.campaign.current = 1;
        c.character.campaign.cards = { opening: true, chapters: [0, 1, 2, 3] };
        delete c.bookmark;
      }
      delete file.bookmark;
      sessionStorage.setItem('newcomer', JSON.stringify(file));
    });
    await page.addInitScript(() => {
      const next = sessionStorage.getItem('newcomer');
      if (next) {
        localStorage.setItem('zgloszenie.meta', next);
        sessionStorage.removeItem('newcomer');
      }
    });
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__game !== undefined);
    await page.evaluate(() => window.__game.go('baza', 3));
    await sleep(900);
    await pastCards();
    const second = await town();
    check('after the first closed ticket the kiosk and the desk stand, both new, and the town says which first', second.stands.join() === 'biurko,kiosk,urzednik' && second.unseen?.length === 2 && /kiosk/i.test(second.now), JSON.stringify(second));
    await page.locator('.base-menu button').filter({ hasText: 'Kiosk' }).first().tap({ timeout: 3000 });
    await page.locator('.ps').first().waitFor({ state: 'visible', timeout: 3000 });
    if (process.env.PIC) await page.screenshot({ path: process.env.PIC });
    await page.locator('.ps .ps-close').locator('visible=true').first().tap({ timeout: 3000 });
    await sleep(400);
    const seen = await town();
    check('a stand looked at is no longer new', seen.unseen?.join() === 'biurko', JSON.stringify(seen.unseen));
  } finally {
    await ctx.close();
  }
  console.log(`NEWCOMER leg: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

if (process.argv[1]?.endsWith('smoke-newcomer.mjs') && process.argv[2]) {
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
    await newcomerLeg({ browser, BASE: process.argv[2], UA: 'Mozilla/5.0 (iPhone)', check, problems, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
  } catch (e) {
    problems.push(String(e));
  }
  await browser.close();
  for (const p of problems) console.log(' -', p);
  process.exit(bad === 0 && problems.length === 0 ? 0 : 1);
}
