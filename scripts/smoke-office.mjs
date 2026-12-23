// Smoke leg "the office" (DESIGN 4 and 5.2c): the devices work on enemies, a narada runs through its agenda to a prize picked by key, the
// folded corner asks where the case goes and a card turns the page, the courts climb with a row of answers and draw an appeal, a key folder
// on a gated page is what the arrow and a tap lead to, and the ticket of the day starts from the cover, is scored and filed without
// touching any case file. Real taps and keys where a player has them; the hook places things and shortens the fights.
// Used by scripts/smoke.mjs; runnable alone against a running preview: node scripts/smoke-office.mjs <base url>.

export async function officeLeg({ browser, BASE, UA, check, problems, sleep }) {
  const t0 = Date.now();
  const open = async (vp) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => problems.push(`office leg: ${e.message}`));
    page.on('console', (m) => {
      if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('Service Worker')) problems.push(`office leg ${m.type()}: ${m.text()}`);
    });
    await page.goto(BASE, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game !== undefined);
    return { ctx, page };
  };

  const run = async () => {
    const { ctx, page } = await open({ width: 844, height: 390 });
    try {
      const start = (planet = 1) =>
        page.evaluate((pl) => {
          const g = window.__game;
          g.start(11, { heroId: 'pralka', plan: { kind: 'campaign', planet: pl, priority: 'normalny', lawId: 'czas-wsteczny' } });
          const s = g.state();
          s.player.hp = s.player.hpMax = 1e5;
          s.page.devices = [];
          const z = s.page.zones.find((q) => q.order === 1) ?? s.page.zones[0];
          g.placePlayer(z.x + z.w / 2, z.y + z.h / 2);
          return s.enemies.length;
        }, planet);

      // devices: each one does its own thing to a pack beside it
      await start();
      const dev = {};
      for (const kind of ['regal', 'numerkomat', 'ksero', 'niszczarka', 'poczta']) {
        dev[kind] = await page.evaluate((k) => {
          const g = window.__game;
          const s = g.state();
          const o = g.office;
          s.page.devices.length = 0;
          const pack = s.enemies.filter((e) => !e.boss && !e.elite).slice(0, 5);
          pack.forEach((e, i) => {
            e.hp = e.hpMax = 1000;
            e.x = s.player.x + 210 + (i % 3) * 34;
            e.y = s.player.y - 30 + Math.floor(i / 3) * 50;
          });
          const at = { x: s.player.x, y: s.player.y };
          const tube = k === 'poczta'; // the tube is not used, it is stepped into
          const id = o.put(k, tube ? 10 : 110, 0);
          const went = tube || o.use(id);
          g.advance(0.9);
          return { went, state: o.devices().find((d) => d.id === id)?.state, lost: pack.reduce((n, e) => n + (e.hpMax - Math.max(0, e.hp)), 0), moved: Math.hypot(s.player.x - at.x, s.player.y - at.y) };
        }, kind);
      }
      check('every office device goes off beside a pack', Object.values(dev).every((d) => d.went), JSON.stringify(dev));
      check('the shelf and the shredder cost the pack racja, the tube moves the hero', dev.regal.lost > 300 && dev.niszczarka.lost > 0 && dev.poczta.moved > 200, JSON.stringify(dev));

      // the courts: a row of answers climbs them, the other side appeals
      await start();
      const court = await page.evaluate(() => {
        const g = window.__game;
        const s = g.state();
        s.enemies.length = 0;
        s.time += 30;
        s.dispute = { streak: 5, best: 5, until: s.time + 6, total: 5 };
        g.advance(0.2);
        return { n: s.dispute.instance, came: s.enemies.length };
      });
      await sleep(250);
      const widget = await page.evaluate(() => document.querySelector('.office .inst')?.textContent ?? '');
      check('a row of answers takes the case to a higher court and the other side appeals', court.n >= 2 && court.came >= 1, JSON.stringify({ ...court, widget }));

      // a narada: three points, then a choice of three, taken with a key
      await start();
      await page.evaluate(() => {
        const s = window.__game.state();
        s.enemies.length = 0;
        window.__game.office.meeting(0, -60);
      });
      let meet = null;
      for (let i = 0; i < 40; i++) {
        meet = await page.evaluate(() => {
          const g = window.__game;
          const s = g.state();
          const m = s.page.meeting;
          g.advance(0.5);
          for (const e of s.enemies) if (m.ids.includes(e.id)) e.hp = Math.min(e.hp, 1);
          g.attack();
          g.advance(0.4);
          return { ...g.office.meetingState(), modal: s.modal };
        });
        if (meet.modal) break;
      }
      await page.locator('.ch-card').first().waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
      const prizes = await page.locator('.ch-card').count();
      const bag0 = await page.evaluate(() => window.__game.state().pickups.filter((k) => k.item).length + window.__game.state().player.inventory.length);
      await sleep(650);
      await page.keyboard.press('2');
      await page.waitForFunction(() => window.__game.state().modal === null, null, { timeout: 3000 }).catch(() => undefined);
      const after = await page.evaluate(() => ({ modal: window.__game.state().modal, bag: window.__game.state().pickups.filter((k) => k.item).length + window.__game.state().player.inventory.length }));
      check('a narada goes through its agenda and ends on three things to choose from', meet?.modal === 'nagroda' && prizes === 3, JSON.stringify({ meet, prizes }));
      check('a key takes one of them and the run goes on', after.modal === null && after.bag > bag0, JSON.stringify({ bag0, after }));

      // the corner: walking out asks where the case goes, a tap on a card turns the page
      await start();
      const asked = await page.evaluate(() => {
        const g = window.__game;
        const s = g.state();
        s.enemies.length = 0;
        const e = s.page.exit;
        g.placePlayer(e.x + (e.corner[1] === 'l' ? 150 : -150), e.y + (e.corner[0] === 't' ? 150 : -150));
        s.player.target = { x: e.x, y: e.y };
        g.advance(2.5);
        return s.modal;
      });
      await page.locator('.ch-card').first().waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
      const cards = await page.locator('.ch-card').count();
      const words = await page.evaluate(() => document.querySelector('.choice')?.textContent ?? '');
      await sleep(650);
      await page.locator('.ch-card').nth(1).tap({ timeout: 3000 });
      await page.waitForFunction(() => window.__game.state().pageIndex === 1 && !window.__game.state().turning, null, { timeout: 6000 }).catch(() => undefined);
      const next = await page.evaluate(() => ({ page: window.__game.state().pageIndex, ref: window.__game.state().referral ?? null, modal: window.__game.state().modal }));
      check('the folded corner asks where the case goes, with three cards and no bare key', asked === 'skierowanie' && cards === 3 && !/world\.|screens\./.test(words), JSON.stringify({ asked, cards, words: words.slice(0, 200) }));
      check('a tapped card turns the page and its department holds there', next.page === 1 && next.ref?.page === 1 && next.modal === null, JSON.stringify(next));

      // the gated page of planet 2: the arrow leads to the key folder, and a tap on it walks there and opens it
      const gate = await page.evaluate(() => {
        const s = window.__game.state();
        s.enemies.length = 0;
        const k = s.page.content.find((c) => c.kind === 'teczka' && c.key);
        return { holds: window.__game.gate.info()?.holds, key: k ? { id: k.id, x: k.x, y: k.y } : null };
      });
      await sleep(700);
      const sign = await page.evaluate(() => document.querySelector('.exit-pointer-sign')?.getAttribute('d') ?? '');
      const opened = await page.evaluate((k) => {
        const g = window.__game;
        const s = g.state();
        for (let i = 0; i < 90; i++) {
          s.enemies.length = 0;
          if (!s.player.target && i % 4 === 0) {
            g.content.tap(k.id);
            s.player.target = { x: k.x, y: k.y };
          }
          g.advance(0.5);
          if (s.page.content.find((c) => c.id === k.id).opened) return { i, gate: g.gate.info()?.holds ?? false };
        }
        return { i: -1, at: [s.player.x, s.player.y] };
      }, gate.key);
      check('on a gated page the arrow carries the sign of a folder', gate.holds === true && sign.length > 0, JSON.stringify({ gate, sign }));
      check('the key folder can be walked to and opens the gate', opened.i >= 0 && opened.gate === false, JSON.stringify({ gate, opened }));
    } finally {
      await ctx.close();
    }
  };

  const law = async () => {
    const { ctx, page } = await open({ width: 844, height: 390 });
    try {
      await page.locator('.cover-foot .start').click({ timeout: 4000 });
      await page.locator('.profile .choose').click({ timeout: 4000 });
      await page.locator('.card-skip').click({ timeout: 3000 }).catch(() => undefined);
      await sleep(400);
      await page.evaluate(() => window.__game.go('run', 11));
      // the clause is drawn: the one of the cookies opens with its banner, and a player answers it first
      const banner = await page.waitForFunction(() => window.__game.state()?.modal === 'cookies' && document.querySelector('.pop-wrap button') !== null, null, { timeout: 1500 }).then(() => true, () => false);
      if (banner) await page.locator('.pop-wrap button').last().click({ timeout: 3000 });
      const at = await page.waitForFunction(() => {
        const s = window.__game.state();
        return s?.phase === 'run' && s.status === 'running' && !s.modal && !s.turning && s.time > 0.5;
      }, null, { timeout: 8000 }).then(() => 'running', () => page.evaluate(() => { const s = window.__game.state(); return JSON.stringify({ phase: s?.phase, status: s?.status, modal: s?.modal, turning: s?.turning, time: s?.time }); }));
      // one claim answered with a real key, its slip on the balloon, and the page saved
      await page.evaluate(() => {
        const g = window.__game;
        const s = g.state();
        s.enemies.length = 0;
        s.player.hp = s.player.hpMax = 9999;
        g.enemies.spawnFamily('urzadzenia', 1);
        const e = s.enemies[0];
        Object.assign(e, { x: s.player.x + 120, y: s.player.y - 20, hp: 9000, hpMax: 9000, claim: { textKey: 'enemies.claim.urzadzenia.sensors', type: 'mechaniczny' } });
      });
      await page.keyboard.press('q');
      const slip = await page.locator('.rp-tag text').first().textContent({ timeout: 2500 }).catch(() => null);
      await page.evaluate(() => {
        window.__game.state().enemies.length = 0;
        window.__game.pause();
        window.__game.go('baza');
      });
      await sleep(900);
      await page.locator('.card-skip').click({ timeout: 500 }).catch(() => undefined);
      await page.locator('[data-menu=biurko]').click({ timeout: 3000 });
      await page.locator('.desk-rulings').click({ timeout: 3000 });
      const book = await page.evaluate(() => ({
        saved: Object.keys(window.__game.meta().rulings ?? {}),
        known: document.querySelectorAll('.ru-entry:not(.ru-blank)').length,
        blank: document.querySelectorAll('.ru-blank').length,
        text: document.querySelector('.rulings')?.textContent ?? '',
      }));
      await page.keyboard.press('Escape');
      const closed = await page.evaluate(() => document.querySelector('.rulings') === null && document.querySelector('.desk-sheet') !== null);
      check('an answered claim becomes a precedent and says so on the riposte', slip !== null && slip.length > 5 && !slip.includes('rulings.') && book.saved.includes('enemies.claim.urzadzenia.sensors'), JSON.stringify({ at, slip, saved: book.saved }));
      check('the collection opens from the desk: the known in words, the rest blacked out; Esc goes back to the desk', book.known === 1 && book.blank === 23 && !/rulings\.|enemies\./.test(book.text) && closed, JSON.stringify({ ...book, text: book.text.slice(0, 80), closed }));
    } finally {
      await ctx.close();
    }
  };

  const daily = async () => {
    const { ctx, page } = await open({ width: 844, height: 390 });
    try {
      const files = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !/meta/.test(k)).sort()));
      const before = await files();
      await page.locator('.daily-call').first().tap({ timeout: 4000 });
      await page.locator('.daily.dl-call .dl-foot button').first().waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined);
      const call = await page.evaluate(() => document.querySelector('.daily')?.textContent ?? '');
      await page.locator('.daily.dl-call .dl-foot button').first().tap({ timeout: 4000 });
      await page.waitForFunction(() => window.__game.state()?.daily, null, { timeout: 6000 }).catch(() => undefined);
      const on = await page.evaluate(() => ({ daily: window.__game.state()?.daily ?? null, phase: window.__game.state()?.phase, pages: window.__game.state()?.pageCount, pend: window.__game.state()?.hero.pendingLevels }));
      check('the ticket of the day starts from the slip on the cover', on.daily !== null && on.phase === 'run' && !/daily\./.test(call), JSON.stringify({ on, call: call.slice(0, 160) }));
      await page.evaluate(() => {
        const s = window.__game.state();
        s.kills = 40;
        window.__game.daily.file(false);
      });
      await sleep(1200);
      const end = await page.evaluate(() => ({ book: window.__game.daily.book(), text: document.querySelector('.daily')?.textContent ?? '' }));
      const row = Object.values(end.book)[0];
      check('an attempt is scored, written in the book and shown', row !== undefined && row.score > 0 && row.tries === 1 && end.text.length > 40 && !/daily\./.test(end.text), JSON.stringify(end).slice(0, 300));
      check('no case file is touched by it', (await files()) === before);
    } finally {
      await ctx.close();
    }
  };

  await Promise.all([run(), daily(), law()]);
  console.log(`OFFICE leg: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

if (process.argv[1]?.endsWith('smoke-office.mjs') && process.argv[2]) {
  const { chromium } = await import('playwright-core');
  const { chromiumPath, launchArgs } = await import('./browser.mjs');
  const browser = await chromium.launch({ executablePath: chromiumPath(), args: launchArgs });
  const checks = [];
  const problems = [];
  const check = (name, ok, detail = '') => {
    checks.push({ name, ok });
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` -- ${detail}`}`);
  };
  try {
    await officeLeg({ browser, BASE: process.argv[2], UA: 'Mozilla/5.0 (iPhone)', check, problems, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
  } catch (e) {
    problems.push(String(e));
  }
  await browser.close();
  for (const p of problems) console.log(' -', p);
  process.exit(checks.every((c) => c.ok) && problems.length === 0 ? 0 : 1);
}
