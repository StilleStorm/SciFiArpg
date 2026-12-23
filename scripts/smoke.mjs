// Scripted play-through of the built game in the bundled Chromium: real button clicks to get into a run,
// the test hook for fighting, then a boss, the end of the ticket, a death, and a frame-time measurement
// with 40 enemies. Usage: npm run smoke (builds first). Exits non-zero on page errors or a failed check.
// Pictures go to shots-smoke/. Env: SMOKE_PORT, SMOKE_OUT (build dir), SMOKE_DIR, PERF_MAX_MS (fail above this),
// SMOKE_HASH (#plotno: play as a player's phone does, see src/render/easel/setup.ts), SMOKE_UNCAPPED (measure without the 60 Hz limit), SMOKE_PART (a: the main play-through and the frame time, b: planets 2 to 8, c: planet 9, Akt II,
// the finale, stops, levels, the office; all: everything in one process; unset: the three parts at once).
import { levelLeg } from './smoke-level.mjs';
import { lessonLeg } from './smoke-lesson.mjs';
import { newcomerLeg } from './smoke-newcomer.mjs';
import { officeLeg } from './smoke-office.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { chromiumPath, launchArgs, pickCard } from './browser.mjs';

const PORT = Number(process.env.SMOKE_PORT ?? 4191);
const OUT = process.env.SMOKE_OUT ?? 'dist';
const SHOTS = process.env.SMOKE_DIR ?? 'shots-smoke';
/** The play-through in three parts that know nothing of each other; without SMOKE_PART all three run at once, each in its own process and on its own port. */
const PARTS = ['a', 'b', 'c'];
const PART = process.env.SMOKE_PART ?? '';
const part = (id) => PART === 'all' || PART === id;
if (PART === '') {
  const codes = await Promise.all(
    PARTS.map(
      (id, i) =>
        new Promise((done) => {
          const child = spawn(process.execPath, [process.argv[1]], { env: { ...process.env, SMOKE_PART: id, SMOKE_PORT: String(PORT + 420 + i) }, stdio: ['ignore', 'pipe', 'inherit'] });
          let rest = '';
          child.stdout.on('data', (d) => {
            const lines = (rest + d).split('\n');
            rest = lines.pop() ?? '';
            for (const l of lines) console.log(`${id} ${l}`);
          });
          child.on('close', (code) => done(code ?? 1));
        }),
    ),
  );
  console.log(codes.every((c) => c === 0) ? 'SMOKE PASSED (all parts)' : `SMOKE FAILED in part ${PARTS.filter((_, i) => codes[i] !== 0).join(', ')}`);
  process.exit(codes.every((c) => c === 0) ? 0 : 1);
}
const PERF_MAX = process.env.PERF_MAX_MS ? Number(process.env.PERF_MAX_MS) : null;
/** SMOKE_HASH=#plotno plays as a player's phone does: the figures are nowhere laid out, so whatever measures one gets nothing. */
const HASH = process.env.SMOKE_HASH ?? '';
const BASE = `http://127.0.0.1:${PORT}/SciFiArpg/${HASH}`;
const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The roster of case files: close a sheet over the base, then Pauza and Wyjdź. */
async function toRoster(page) {
  await page.locator('.ps-close').locator('visible=true').first().click({ timeout: 800 }).catch(() => undefined);
  await page.evaluate(() => window.__game.pause());
  await page.locator('[data-pause=exit]').click({ timeout: 3000 });
}
const shotOf = (p, name) => p.screenshot({ path: `${SHOTS}/${name}.png` });

mkdirSync(SHOTS, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', OUT, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
  stdio: 'ignore',
});
const stop = () => server.kill('SIGTERM');
process.on('exit', stop);

const problems = [];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` (${detail})` : ''}`);
};
const log = (...a) => console.log(' ', ...a);

async function waitForServer(url, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  throw new Error(`preview server did not start at ${url}`);
}

let browser;
try {
  await waitForServer(BASE);
  // SMOKE_UNCAPPED=1 lifts the 60 Hz limit so the frame time shows what a frame really costs.
  const extra = process.env.SMOKE_UNCAPPED ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [];
  browser = await chromium.launch({ executablePath: chromiumPath(), args: [...launchArgs, ...extra] });
  const ctx = await browser.newContext({
    viewport: { width: 844, height: 390 }, // the game is played sideways only (DESIGN 2)
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: UA,
    colorScheme: 'light',
    serviceWorkers: 'block',
  });
  // The only randomness outside the seeded run is the fresh seed of each ticket: pin it.
  await ctx.addInitScript(() => {
    Math.random = () => 0.4242;
    Date.now = () => 1.75e12;
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.text().includes('Service Worker registration blocked')) return;
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`console.${m.type()}: ${m.text()}`);
  });
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game !== undefined);
  await page.evaluate(() => document.fonts.ready);

  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  const screen = () => page.evaluate(() => window.__game.screen());
  const runState = () =>
    page.evaluate(() => {
      const s = window.__game.state();
      return s && { status: s.status, modal: s.modal, hp: s.player.hp, level: s.player.level, pending: s.hero.pendingLevels, kills: s.kills, page: s.pageIndex, pages: s.pageCount, victoryAt: s.victoryAt, boss: s.enemies.some((e) => e.boss) };
    });
  const clickText = async (txt) => {
    const el = page.locator('#ui').getByText(txt, { exact: false }).locator('visible=true').first();
    await el.click({ timeout: 5000 });
  };

  /**
   * The hung-controls bug: a sheet opened from a station (desk, notice board, Sklep, ticket) left the input off after it closed,
   * so no tap walked and the joystick never showed. For each steering mode and each sheet: open it with a real touch on the
   * station, close it with the real button, then a synthesized touch on the steering half must show the stick (joystick) or
   * walk there (tap), and the player must move.
   */
  async function controlsAfterSheets(p, pc, label) {
    const cd = await pc.newCDPSession(p);
    const tch = (type, x, y) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const vp = p.viewportSize();
    const stationScreen = (id) =>
      p.evaluate((sid) => {
        const st = window.__game.state().page.base.stations.find((x) => x.id === sid);
        const m = window.__game.screenMatrix();
        return { x: m.a * st.x + m.e, y: m.d * st.y + m.f };
      }, id);
    const standBy = async (id) => {
      await p.evaluate((sid) => {
        const g = window.__game;
        const st = g.state().page.base.stations.find((x) => x.id === sid);
        g.placePlayer(st.x, Math.max(st.y + 110, g.state().page.spawn.y)); // on the road: beside it a tap lands on a neighbour's plate
      }, id);
      await sleep(1300); // the camera follows
    };
    const tapStation = async (id) => {
      await standBy(id);
      const q = await stationScreen(id);
      await p.touchscreen.tap(q.x, q.y);
      await p.locator('.ps').first().waitFor({ state: 'visible', timeout: 3000 });
    };
    const openers = {
      biurko: () => tapStation('biurko'),
      tablica: () => tapStation('tablica'),
      kiosk: () => tapStation('kiosk'),
      ticket: async () => {
        await tapStation('biurko');
        await p.locator('#ui').getByText('Nowe zgłoszenie', { exact: false }).locator('visible=true').first().click({ timeout: 3000 });
        await p.locator('.ticket-sheet').waitFor({ state: 'visible', timeout: 3000 });
      },
    };
    const closeAll = async () => {
      for (let k = 0; k < 4 && (await p.locator('.ps').count()) > 0; k++) {
        await p.locator('.ps .ps-close').locator('visible=true').first().click({ timeout: 3000 });
        await sleep(250);
      }
    };
    const probe = async (mode) => {
      const st = await p.evaluate(() => {
        const s = window.__game.state();
        const m = window.__game.screenMatrix();
        return { x: s.player.x, y: s.player.y, sx: m.a * s.player.x + m.e, sy: m.d * s.player.y + m.f, status: s.status };
      });
      let joy = null;
      if (mode === 'joystick') {
        const sx = Math.round(vp.width * 0.2);
        const sy = Math.round(vp.height * 0.55);
        await tch('touchStart', sx, sy);
        await sleep(80);
        for (let i = 1; i <= 4; i++) {
          await tch('touchMove', sx + i * 10, sy + i * 8);
          await sleep(50);
        }
        joy = await p.evaluate(() => !document.querySelector('.joy').classList.contains('hidden'));
        await sleep(500);
        await tch('touchEnd', 0, 0);
      } else {
        // sideways on a phone held sideways: the street's menu lies along the bottom
        await (vp.width > vp.height ? p.touchscreen.tap(st.sx - 90, st.sy + 6) : p.touchscreen.tap(st.sx, st.sy + 80));
        await sleep(900);
      }
      const after = await p.evaluate(() => {
        const s = window.__game.state();
        return { x: s.player.x, y: s.player.y, status: s.status };
      });
      return { joy, moved: Math.hypot(after.x - st.x, after.y - st.y), status: after.status };
    };
    for (const mode of ['tap', 'joystick']) {
      await p.evaluate((m) => window.__game.setSteering(m), mode);
      for (const kind of ['biurko', 'tablica', 'kiosk', 'ticket']) {
        await p.evaluate(() => window.__game.startBase());
        await p.evaluate(() => document.querySelector('.card-layer .card-skip')?.click()); // S7: a fresh case file's opening page
        await sleep(600);
        let r = { error: '' };
        try {
          await openers[kind]();
          await closeAll();
          await sleep(300);
          r = await probe(mode);
        } catch (e) {
          r = { error: String(e).slice(0, 120) };
        }
        check(`${label}: ${mode}: after the ${kind} sheet closes the controls answer (${mode === 'joystick' ? 'the stick shows, ' : ''}the player moves)`, !r.error && r.status === 'running' && r.moved > 8 && (mode !== 'joystick' || r.joy === true), JSON.stringify(r));
      }
    }
  }

  /** One quick tap on the Pauza note opens the pause sheet and it stays open; the next tap (Wznów) closes it (no ghost click on the sheet). */
  async function pauseTap(p, label) {
    const box = await p.locator('.hud .pause-btn').boundingBox();
    await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(600);
    const open = await p.evaluate(() => ({ sheet: !!document.querySelector('.pause-sheet:not(.hidden)'), settings: !!document.querySelector('.set-grid'), status: window.__game.state().status }));
    check(`${label}: one quick tap on Pauza opens the pause sheet and it stays open`, open.sheet && !open.settings && open.status === 'paused', JSON.stringify(open));
    const rb = await p.locator('[data-pause=resume]').boundingBox();
    await p.touchscreen.tap(rb.x + rb.width / 2, rb.y + rb.height / 2);
    await sleep(500);
    const shut = await p.evaluate(() => ({ sheet: !!document.querySelector('.pause-sheet'), status: window.__game.state().status }));
    check(`${label}: the next tap (Wznów) closes it and the game runs on`, !shut.sheet && shut.status === 'running', JSON.stringify(shut));
  }

  /** Tunel and Pauza: the whole 44 x 44 px around each answers a tap (nothing laid over them, the update note included). */
  async function hitAreas(label) {
  const hits = await page.evaluate(() =>
    ['.hud .tunnel-btn', '.hud .pause-btn'].map((sel) => {
      const b = document.querySelector(sel);
      if (!b) return { sel, missing: true };
      const r = b.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const pts = [[0, 0], [-21, -21], [21, -21], [-21, 21], [21, 21], [-21, 0], [21, 0], [0, -21], [0, 21]];
      const miss = pts.filter(([dx, dy]) => document.elementFromPoint(cx + dx, cy + dy)?.closest(sel) !== b).length;
      return { sel, w: Math.round(r.width), h: Math.round(r.height), miss };
    }),
  );
  check(`${label}: Tunel and Pauza answer a tap anywhere in 44 x 44 px around them`, hits.every((h) => !h.missing && h.miss === 0), JSON.stringify(hits));
  }

  /** Take whatever holds the run: a law sheet, the update form (opened from the HUD line). Returns how many things it closed. */
  async function settle() {
    let closed = 0;
    for (let k = 0; k < 8; k++) {
      const st = await runState();
      if (!st) return closed;
      const later = page.locator('.sheet.assigning:not(.hidden) .report.later');
      if (await later.isVisible().catch(() => false)) {
        // a new skill was installed: the form asks which pad gets it; "Później" leaves the pads as they are
        await later.click({ timeout: 2000 });
        await sleep(300);
        closed++;
        continue;
      }
      const form = page.locator('.sheet:not(.hidden) .entry').first();
      if (await form.isVisible().catch(() => false)) {
        const open = page.locator('.sheet:not(.hidden) .entry:not(.locked)').first();
        await open.click({ timeout: 2000 });
        await page.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 });
        await sleep(1300); // the stamp lands, then the form closes
        closed++;
        continue;
      }
      if (st.modal) {
        const btn = page.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first();
        await btn.click({ timeout: 2000 }).catch(() => undefined);
        await sleep(400);
        closed++;
        continue;
      }
      const upd = page.locator('.hud .upd');
      if (st.status === 'running' && st.pending > 0 && !st.boss && st.victoryAt === null && (await upd.isVisible().catch(() => false))) {
        await upd.click({ timeout: 2000 }).catch(() => undefined); // the typed "aktualizacja dostepna" line under Reputacja
        await sleep(600);
        continue;
      }
      return closed;
    }
    return closed;
  }

  // S24: a case file is entered the way a player gets there: the save holds the campaign (the old closed list, or the planets so far), the archive is read back, and the base prints its cards itself
  const intoCase = async (pg, campaign) => {
    const ok = await pg.evaluate((camp) => {
      const g = window.__game;
      const a = JSON.parse(g.exportArchive());
      const c = a.meta.characters.find((x) => x.id === a.meta.activeCharacterId);
      c.character.campaign = camp;
      delete c.bookmark;
      return g.importArchive(JSON.stringify(a));
    }, campaign);
    await sleep(700);
    await pg.locator('.desk-sheet .ps-close').first().click({ timeout: 1500 }).catch(() => undefined); // an import opens the desk over the base: the card is under it
    return ok;
  };

  if (part('a')) {
  // ---------- 1. into a run through the real buttons ----------
  await sleep(1500);
  await clickText('Rozpocznij');
  await sleep(600);
  if ((await screen()) === 'profile') {
    await shot('01-profile');
    await page.locator('button.choose').locator('visible=true').first().click();
    await sleep(600);
  }
  await shot('02-base');
  await page.locator('.card-layer .card-skip').click({ timeout: 3000 }); // S7: the opening page of the first base is skipped with its button
  const baseSt = await page.evaluate(() => {
    const s = window.__game.state();
    return { screen: window.__game.screen(), phase: s.phase, enemies: s.enemies.length, time: s.time, pageIndex: s.pageIndex, layout: s.base.layout, open: document.querySelector('#page [data-exit-base]') !== null, note: document.querySelector('#page .base-exit-note') !== null, sheet: document.querySelector('.sheet:not(.hidden)') !== null };
  });
  check('after the profile the walkable base page is up: no enemies, the clock still, the exit open with no ticket step and no "wymaga zgłoszenia" note', baseSt.screen === 'baza' && baseSt.phase === 'base' && baseSt.enemies === 0 && baseSt.time === 0 && baseSt.pageIndex === 0 && baseSt.open && !baseSt.note && !baseSt.sheet, JSON.stringify(baseSt));
  const place = await page.evaluate(() => {
    const v = document.querySelector('.hud .field.place .val');
    const b = v?.parentElement;
    return { label: v?.closest('.field')?.querySelector('label')?.textContent ?? '', text: v?.textContent ?? '', fits: !!b && b.scrollWidth <= b.clientWidth + 1 };
  });
  check('the HUD names the base and the kind of place, and the word fits its blank', place.label === 'Baza' && /^(lądowisko|wioska|miasteczko)$/.test(place.text) && place.fits, JSON.stringify(place));
  // the walk cycle runs on the base page too (the base has no clock: the figures animate on the render clock)
  const baseWalk = await page.evaluate(async () => {
    const g = window.__game;
    const s = g.state();
    g.placePlayer(s.page.w / 2, s.page.h / 2);
    s.player.target = { x: s.page.w / 2 + 320, y: s.page.h / 2 };
    const phases = new Set();
    const legs = new Set();
    let moving = false;
    const t0 = performance.now();
    while (performance.now() - t0 < 1000) {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const f = document.querySelector('#world > g[data-kind="player"]');
      if (!f) continue;
      phases.add(f.dataset.phase);
      // a rigged hero (ART-1) turns its legs about the hips (transform), a legacy one swaps the leg paths (d)
      legs.add([...f.querySelectorAll('[data-leg]')].map((l) => `${l.getAttribute('d')}@${l.getAttribute('transform') ?? ''}`).join('|'));
      moving = moving || s.player.moving;
    }
    return { phases: [...phases], legs: legs.size, moving, time: s.time };
  });
  check('base: the walk cycle runs while the player walks (legs alternate, the base clock stays at 0)', baseWalk.moving && baseWalk.legs >= 2 && baseWalk.time === 0, JSON.stringify(baseWalk));
  // the wall of the base page: the "margines" note is written inside the base page (900 x 700), beside the player
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    g.placePlayer(s.page.w - s.page.inset - 40, s.page.h / 2);
    s.player.target = { x: s.page.w + 300, y: s.page.h / 2 };
  });
  await sleep(700);
  const edgeNote = await page.evaluate(() => {
    const s = window.__game.state();
    const xs = [...document.querySelectorAll('#fx text.t-note')].map((n) => Number(n.getAttribute('x')));
    return { xs, w: s.page.w, inset: s.page.inset };
  });
  check('the base page\'s wall writes the margin note inside the base page', edgeNote.xs.some((x) => x > edgeNote.w / 2 && x < edgeNote.w - edgeNote.inset), JSON.stringify(edgeNote));
  // a queued update opens from the HUD line in the base, and the pads cool down there (skills are not cast in the base)
  await page.evaluate(() => {
    const s = window.__game.state();
    s.hero.pendingLevels = 1;
    s.hero.cd[0] = 0.8;
  });
  await sleep(300);
  await page.locator('.hud .upd').click({ timeout: 3000 }).catch(() => undefined);
  const baseUpd = await page.locator('.sheet:not(.hidden) .entry').first().waitFor({ state: 'visible', timeout: 3000 }).then(() => true).catch(() => false);
  check('in the base a queued update opens from the HUD line', baseUpd);
  await shot('02a-base-update');
  await settle();
  await sleep(900);
  const baseHero = await page.evaluate(() => {
    const s = window.__game.state();
    window.__game.hero.cast(1);
    return { pending: s.hero.pendingLevels, cd0: s.hero.cd[0], cd1: s.hero.cd[1], status: s.status, phase: s.phase };
  });
  check('the update installs in the base, the pads cool down and a pad does nothing there', baseHero.pending === 0 && baseHero.cd0 === 0 && baseHero.cd1 === 0 && baseHero.status === 'running' && baseHero.phase === 'base', JSON.stringify(baseHero));
  // held upright: one notice over everything and the run on hold; turned back, the notice goes
  await page.setViewportSize({ width: 390, height: 844 });
  await sleep(500);
  const up = await page.evaluate(() => ({ note: !document.querySelector('.turn-note').hidden, status: window.__game.state().status }));
  await shot('02c-upright');
  await page.setViewportSize({ width: 844, height: 390 });
  await sleep(500);
  const flat = await page.evaluate(() => !document.querySelector('.turn-note').hidden);
  await page.locator('[data-pause=resume]').click({ timeout: 3000 });
  await sleep(300);
  check('an upright phone gets the notice and the game waits; sideways the notice goes', up.note && up.status === 'paused' && !flat, JSON.stringify({ up, flat }));
  // the base page: controls after every sheet of a station, and a single quick tap on Pauza
  await page.evaluate(() => window.__game.startBase());
  await sleep(600);
  await pauseTap(page, 'first base');
  await controlsAfterSheets(page, ctx, 'first base');
  // a real tap on the desk: the desk sheet opens at once
  await page.evaluate(() => window.__game.setSteering('tap'));
  await page.evaluate(() => window.__game.startBase());
  await page.evaluate(() => {
    const st = window.__game.state().page.base.stations.find((x) => x.id === 'biurko');
    window.__game.placePlayer(st.x, st.y + 130); // the street is longer than a portrait phone is wide: stand by the desk
  });
  await sleep(900);
  const desk = await page.evaluate(() => {
    const s = window.__game.state();
    const st = s.page.base.stations.find((x) => x.id === 'biurko');
    const m = window.__game.screenMatrix();
    return { x: m.a * st.x + m.e, y: m.d * st.y + m.f };
  });
  await page.touchscreen.tap(desk.x, desk.y);
  await page.waitForFunction(() => document.querySelector('.desk-sheet') !== null, null, { timeout: 12000 }).catch(() => undefined);
  check('tapping the desk opens its sheet at once', await page.evaluate(() => document.querySelector('.desk-sheet') !== null));
  await sleep(500);
  await shot('02b-desk');
  // Konfiguracja from the desk (S2): over the hidden desk sheet; Wróć shows the desk again
  await page.locator('[data-desk=konfiguracja]').click({ timeout: 3000 });
  await page.locator('.kf-sheet .kf-row').first().waitFor({ state: 'visible', timeout: 3000 });
  const kfDesk = await page.evaluate(() => ({ rows: document.querySelectorAll('.kf-sheet .kf-row').length, desk: !!document.querySelector('.desk-sheet:not(.hidden)'), stamps: document.querySelectorAll('.kf-sheet .kf-box.active .kf-stamp').length }));
  check('the desk line "Konfiguracja" opens the sheet over the hidden desk, § 1 stamped on the installed skills', kfDesk.rows === 10 && !kfDesk.desk && kfDesk.stamps >= 3, JSON.stringify(kfDesk));
  await page.locator('.kf-back').click({ timeout: 3000 });
  await sleep(300);
  check('Wróć from Konfiguracja shows the desk again', await page.evaluate(() => !document.querySelector('.kf-sheet') && !!document.querySelector('.desk-sheet:not(.hidden)')));
  await clickText('Nowe zgłoszenie');
  await sleep(600);
  await shot('03-ticket');
  await clickText('Zatwierdź zmiany');
  await sleep(1800);
  await shot('03b-base-open');
  await page.evaluate(() => {
    const at = window.__game.state().page.spawn;
    window.__game.placePlayer(at.x, at.y); // back to the landing spot, where the header is written
  });
  await sleep(300);
  check('the ticket form re-accepts the plan and keeps the player in the base, the exit open', (await screen()) === 'baza' && (await page.evaluate(() => window.__game.state().phase === 'base' && !document.querySelector('.ticket-sheet') && document.querySelector('#page [data-exit-base]') !== null)));
  const headerFits = (sel) =>
    page.evaluate((q) => {
      const lines = [...document.querySelectorAll(q)];
      const out = lines.filter((n) => {
        const r = n.getBoundingClientRect();
        return r.left < -1 || r.right > window.innerWidth + 1;
      });
      return { lines: lines.length, outside: out.length };
    }, sel);
  const bh = await headerFits('#page .base-header text.t-head');
  check('the clause header of the base is set inside the screen, two lines at most', bh.lines >= 1 && bh.lines <= 2 && bh.outside === 0, JSON.stringify(bh));
  const notesInBase = await page.evaluate(() => window.__game.notes());
  await page.evaluate(() => window.__game.walkToExit());
  await sleep(1800);
  check('reached the run through the real buttons and the exit of the base', (await screen()) === 'run' && (await page.evaluate(() => window.__game.state().phase)) === 'run');
  await shot('04-run-start');
  const rh = await headerFits('#page text.t-head');
  check('the clause header of the first page is set inside the screen, two lines at most', rh.lines >= 1 && rh.lines <= 2 && rh.outside === 0, JSON.stringify(rh));
  // the margin-note row (Potw., Tunel, Pauza) is measured from the DOM: the header at the page top, the claim bubbles and the
  // stamps keep out from under it and from under the pads
  const startAt = await page.evaluate(() => ({ x: window.__game.state().player.x, y: window.__game.state().player.y }));
  await page.evaluate(() => window.__game.placePlayer(600, 90));
  await sleep(1600);
  const clear = await page.evaluate(() => {
    const box = (n) => n.getBoundingClientRect();
    const hit = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
    const row = [...document.querySelectorAll('.pause-btn, .tunnel-btn, .potw-btn')].map(box).filter((r) => r.width > 0);
    const furniture = [...row, ...[...document.querySelectorAll('#ui .pad')].map(box).filter((r) => r.width > 0)];
    const head = [...document.querySelectorAll('#page text.t-head, #page text.t-head-top')].map((n) => {
      const r = box(n);
      // the glyphs, not the line box: about the font size above the baseline
      const size = parseFloat(getComputedStyle(n).fontSize) * (r.height / (n.getBBox().height || 1));
      return { left: r.left, right: r.right, bottom: r.bottom, top: r.bottom - size };
    });
    const bubbles = [...document.querySelectorAll('#world .bubble:not(.bubble-off)')].map(box).filter((r) => r.width > 0);
    return {
      row: row.length,
      headUnder: head.filter((h) => row.some((r) => hit(h, r))).length,
      head: head.length,
      bubbles: bubbles.length,
      bubblesUnder: bubbles.filter((b) => furniture.some((r) => hit(b, r))).length,
      measured: window.__game.keepOut()?.row !== null,
    };
  });
  check('the page header at the top of the page is clear of the Potw./Tunel/Pauza row (measured from the DOM)', clear.row === 3 && clear.head >= 2 && clear.headUnder === 0 && clear.measured, JSON.stringify(clear));
  check('no claim bubble shown under a pad or a margin note', clear.bubblesUnder === 0, JSON.stringify(clear));
  await page.evaluate((p) => window.__game.placePlayer(p.x, p.y), startAt);
  await sleep(600);
  const notesInRun = await page.evaluate(() => window.__game.notes());
  const lastBase = notesInBase.at(-1);
  const kept = lastBase !== undefined && notesInRun.some((n) => n.n === lastBase.n && n.text === lastBase.text);
  const ascending = notesInRun.every((n, i) => i === 0 || n.n === notesInRun[i - 1].n + 1);
  check('the footnotes run on from the base into the run (one numbering per ticket)', kept && ascending && notesInRun.length > notesInBase.length, `base ${notesInBase.length} notes, run ${notesInRun.length}, last ${notesInRun.at(-1)?.n}`);
  // sound: the real button clicks unlocked the context, the music started with the run (menus had none)
  const ctxState = await page.evaluate(() => window.__game.audio.contextState());
  check('the audio context was unlocked by the real clicks', ctxState === 'running', ctxState);
  await sleep(2500);
  const music = await page.evaluate(() => window.__game.audio.music());
  check('music is playing during the run', music !== null && music.bars >= 1, music ? `${music.id} ${music.bpm} bpm ${music.scale}, bars ${music.bars}` : 'none');
  await settle();

  // ---------- 2. walk, fight, kill ----------
  const k0 = (await runState())?.kills ?? 0;
  for (let i = 0; i < 12; i++) {
    await page.touchscreen.tap(120 + (i % 3) * 80, 300 + (i % 4) * 90);
    await sleep(500);
    await page.evaluate(() => window.__game.hitEnemy());
    if (i % 2) await page.evaluate(() => window.__game.killEnemy());
    if (i % 4 === 0) await page.locator('.pad.s1').click({ timeout: 800 }).catch(() => undefined);
    await settle();
  }
  const afterFight = await runState();
  check('at least one kill', (afterFight?.kills ?? 0) > k0, `kills ${afterFight?.kills}`);
  const music2 = await page.evaluate(() => window.__game.audio.music());
  check('the music kept going through the fight', music2 !== null && music2.bars > (music?.bars ?? 0), music2 ? `bars ${music2.bars}` : 'none');
  await shot('05-fight');

  // ---------- 3. the deferred update: HUD line, tap, form, install ----------
  await settle();
  await page.evaluate(() => {
    const s = window.__game.state();
    if (s) s.enemies.length = 0;
  });
  const before = await runState();
  await page.evaluate(() => window.__game.hero.levelUp());
  const queued = await runState();
  check('a level up queues the update and does not open the form', queued?.status === 'running' && queued.pending > (before?.pending ?? 0), `pending ${queued?.pending}`);
  await sleep(250);
  check('the HUD shows the "aktualizacja dostepna" line', await page.locator('.hud .upd').isVisible());
  // the update line never lies under a pad or a margin note, in every arrangement (the left-handed portrait with the
  // joystick hangs the Załączniki pad under the HUD on the left, where the line hung)
  const updClear = [];
  const settings0 = await page.evaluate(() => ({ ...window.__game.meta().settings }));
  for (const [steer, lefty] of [['tap', false], ['tap', true], ['joystick', false], ['joystick', true]]) {
    await page.evaluate(([st, l]) => {
      window.__game.setSteering(st);
      window.__game.setLeftHanded(l);
    }, [steer, lefty]);
    await sleep(120);
    updClear.push(
      await page.evaluate((label) => {
        const u = document.querySelector('.hud .upd').getBoundingClientRect();
        const hit = (b) => b.width > 0 && u.left < b.right && u.right > b.left && u.top < b.bottom && u.bottom > b.top;
        const under = [...document.querySelectorAll('#ui .pad, .pause-btn, .tunnel-btn, .potw-btn')].filter((n) => hit(n.getBoundingClientRect()));
        return { label, under: under.map((n) => n.className), onScreen: u.left >= 0 && u.right <= window.innerWidth };
      }, `${steer}${lefty ? '-lefty' : ''}`),
    );
  }
  await page.evaluate((st) => window.__game.setSettings({ ...st, steeringTouched: st.steeringTouched === true }), settings0);
  check('the "aktualizacja dostepna" line is clear of the pads and notes in portrait, tap and joystick, both hands', updClear.every((u) => u.under.length === 0 && u.onScreen), JSON.stringify(updClear));
  await shot('06-update-available');
  await page.locator('.hud .upd').click();
  await page.locator('.sheet:not(.hidden) .entry').first().waitFor({ state: 'visible', timeout: 3000 });
  await sleep(500);
  await shot('07-update-form');
  const closedForms = await settle();
  const afterUpdate = await runState();
  check('the update form closes after installing', closedForms > 0 && afterUpdate?.status === 'running' && afterUpdate.pending === 0, `status ${afterUpdate?.status}, pending ${afterUpdate?.pending}`);

  // ---------- 3b. the fourth and fifth skill (DESIGN 10.1): installed by the update, put on a pad, moved in the loadout ----------
  await settle();
  // the real path first: a permission, a level, the offer with skill 4, its entry and Zainstaluj; the form goes on to the assign step
  const givePermissions = () =>
    page.evaluate(() => {
      const g = window.__game;
      g.enemies.clear();
      for (const f of ['urzadzenia', 'powiadomienia', 'wygenerowane']) g.hero.givePermission(f);
      return g.hero.info().ranks[3];
    });
  let fam = await givePermissions();
  if (fam !== 0) {
    // the loot stream moves with every drop-table change: an elite of the first fight left its permission card and the update before
    // already installed skill 4. The leg needs a hero without it, so it starts again from a fresh ticket.
    await page.evaluate(() => window.__game.start(5, { heroId: 'pralka' }));
    await sleep(800);
    await settle();
    fam = await givePermissions();
  }
  let viaForm = false;
  for (let k = 0; k < 12 && fam === 0 && !viaForm; k++) {
    await page.evaluate(() => {
      window.__game.hero.levelUp();
      window.__game.hero.requestUpdate();
    });
    await page.locator('.sheet:not(.hidden) .entry').first().waitFor({ state: 'visible', timeout: 3000 });
    const offer = (await page.evaluate(() => window.__game.hero.info().offer)) ?? [];
    const want = offer.indexOf('skill4');
    const idx = want >= 0 ? want : Math.max(0, offer.findIndex((id) => id !== 'skill5'));
    await page.locator('.sheet:not(.hidden) .entry').nth(idx).click({ timeout: 2000 });
    await page.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 });
    await page.waitForFunction(() => !document.querySelector('.sheet:not(.hidden):not(.assigning) .entry.picked'), null, { timeout: 5000 });
    await sleep(200);
    if (await page.locator('.sheet.assigning:not(.hidden)').isVisible().catch(() => false)) {
      viaForm = want >= 0;
      await page.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }); // "Później": the pads stay [0, 1, 2]
      await sleep(300);
    }
  }
  const viaInfo = await page.evaluate(() => window.__game.hero.info());
  check('installing skill 4 from an offered entry goes on to "Przypisz do przycisku"; Później keeps the pads', viaForm && viaInfo.ranks[3] === 1 && viaInfo.pads.join() === '0,1,2' && viaInfo.status === 'running', JSON.stringify({ ranks: viaInfo.ranks, pads: viaInfo.pads, status: viaInfo.status }));
  const padWords = () => page.evaluate(() => ['s1', 's2', 's3'].map((c) => document.querySelector(`.pad.${c} .word`)?.textContent ?? ''));
  const w0 = await padWords();
  const asked = await page.evaluate(() => {
    const g = window.__game;
    g.enemies.clear();
    return { ok: g.hero.openAssign(3), info: g.hero.info() };
  });
  await page.locator('.sheet.assigning:not(.hidden) .assign-pad').first().waitFor({ state: 'visible', timeout: 3000 });
  const asWords = await page.locator('.sheet.assigning .assign-pad .assign-word').allTextContents();
  const asHead = await page.locator('.sheet.assigning h2').textContent();
  await shot('07b-update-assign');
  check('a new skill: the update form asks "Przypisz do przycisku" with the three words on the pads', asked.ok && asked.info.ranks[3] === 1 && asWords.length === 3 && asWords.every((w, i) => w === w0[i]) && /Przypisz do przycisku/i.test(asHead ?? ''), JSON.stringify({ asWords, w0, asHead }));
  await page.locator('.assign-pad[data-pad="1"]').click({ timeout: 3000 });
  await sleep(500);
  const assigned = await page.evaluate(() => ({ info: window.__game.hero.info(), form: !!document.querySelector('.sheet.assigning:not(.hidden)') }));
  const w1 = await padWords();
  check('picking pad 1 puts the new skill there, the form closes and the game runs on', assigned.info.pads.join() === '3,1,2' && !assigned.form && assigned.info.status === 'running', JSON.stringify(assigned.info.pads));
  check('the pad word changed to the new skill, the other two stayed', w1[0] !== w0[0] && w1[0].length > 0 && w1[1] === w0[1] && w1[2] === w0[2], JSON.stringify({ w0, w1 }));
  await page.evaluate(() => {
    const g = window.__game;
    g.hero.spawn(8);
    const s = g.state();
    // a ring of enemies round the player: the drum's cone (an aimed skill, auto-aimed on a tap) finds some whichever way it points
    s.enemies.forEach((e, i) => {
      e.x = s.player.x + Math.cos((i * Math.PI) / 4) * 60;
      e.y = s.player.y + Math.sin((i * Math.PI) / 4) * 60;
      e.hp = e.hpMax = 100000;
    });
    s.hero.cd.fill(0);
  });
  await page.locator('.pad.s1').click({ timeout: 3000 });
  await sleep(250);
  const cast4 = await page.evaluate(() => window.__game.hero.info().cd);
  check('tapping pad 1 casts skill 4 (cd[3] runs), not skill 1', cast4[3] > 0 && cast4[0] === 0, JSON.stringify(cast4));
  const ring = await page.evaluate(() => document.querySelector('.pad.s1')?.classList.contains('cooling') ?? false);
  check('the cooldown ring of pad 1 follows skill 4', ring);
  await page.evaluate(() => {
    window.__game.enemies.clear();
    window.__game.state().hero.cd.fill(0);
  });
  // the loadout: from the pause sheet, with the real buttons
  await page.locator('.hud .pause-btn').click({ timeout: 3000 });
  await sleep(400);
  await page.locator('[data-pause=skills]').click({ timeout: 3000 });
  await page.locator('.loadout-sheet .lo-row').first().waitFor({ state: 'visible', timeout: 3000 });
  await shot('08a-loadout');
  const lo = await page.evaluate(() => ({
    rows: document.querySelectorAll('.loadout-sheet .lo-row').length,
    off: [...document.querySelectorAll('.loadout-sheet .lo-row.off')].map((r) => r.getAttribute('data-skill')),
    pause: !!document.querySelector('.pause-sheet:not(.hidden)'),
    on: [...document.querySelectorAll('.loadout-sheet .lo-pad.on')].map((b) => `${b.closest('.lo-row').getAttribute('data-skill')}:${b.getAttribute('data-pad')}`),
    padButtons: document.querySelectorAll('.loadout-sheet .lo-row:not(.off) .lo-pad').length,
    small: [...document.querySelectorAll('.loadout-sheet .lo-pad')].filter((b) => b.getBoundingClientRect().height < 43).length,
    ranks: [...window.__game.hero.info().ranks],
  }));
  // the skills not installed are greyed: 1-3 and skill 4 (from the form above) are in, plus whatever the first level-up installed
  // (the seeded offer depends on the page the run is on, so the expectation reads the ranks instead of a fixed list)
  const notIn = lo.ranks.flatMap((r, i) => (i >= 3 && r === 0 ? [String(i)] : [])); // 1-3 are the base skills (on the pads)
  check('the pause line "Umiejętności" opens the loadout: ten rows (Pralka, S19), the skills not installed greyed, pad numbers on the installed', lo.rows === 10 && lo.off.join() === notIn.join() && lo.ranks[3] === 1 && !lo.pause && lo.padButtons === 3 * (10 - notIn.length) && lo.small === 0, JSON.stringify(lo));
  check('the loadout marks the pad each skill occupies', lo.on.join() === '1:2,2:3,3:1', lo.on.join());
  // tap skill 2 onto pad 3: the two swap (skill 3 goes to pad 2)
  await page.locator('.lo-row[data-skill="1"] .lo-pad[data-pad="3"]').click({ timeout: 3000 });
  await sleep(200);
  const swapped = await page.evaluate(() => ({ pads: window.__game.hero.info().pads, on: [...document.querySelectorAll('.loadout-sheet .lo-pad.on')].map((b) => `${b.closest('.lo-row').getAttribute('data-skill')}:${b.getAttribute('data-pad')}`) }));
  check('tapping a pad number moves the skill there, the displaced one swaps, the rows redraw', swapped.pads.join() === '3,2,1' && swapped.on.join() === '1:3,2:2,3:1', JSON.stringify(swapped));
  await page.locator('.lo-back').click({ timeout: 3000 });
  await sleep(300);
  const backed = await page.evaluate(() => ({ lo: !!document.querySelector('.loadout-sheet'), pause: !!document.querySelector('.pause-sheet:not(.hidden)'), status: window.__game.state().status }));
  check('Wróć closes the loadout and shows the pause sheet again', !backed.lo && backed.pause && backed.status === 'paused', JSON.stringify(backed));
  await page.locator('[data-pause=resume]').click({ timeout: 3000 });
  await sleep(500);
  const w2 = await padWords();
  check('after Wznów the pads carry the words of the new order', w2[0] === w1[0] && w2[1] === w1[2] && w2[2] === w1[1], JSON.stringify({ w1, w2 }));
  // the fifth skill, "Później": the pads stay
  const laterOk = await page.evaluate(() => {
    const g = window.__game;
    return g.hero.openAssign(4);
  });
  await page.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 3000 });
  await sleep(400);
  const laterState = await page.evaluate(() => ({ info: window.__game.hero.info(), form: !!document.querySelector('.sheet.assigning:not(.hidden)') }));
  check('"Później" leaves the pads as they are and closes the form', laterOk && laterState.info.pads.join() === '3,2,1' && laterState.info.ranks[4] === 1 && !laterState.form && laterState.info.status === 'running', JSON.stringify(laterState.info.pads));

  // ---------- 3c. paragraphs (S2): a level up offers the paragraph that opens, the pick is active, the pad shows the tag, the pause sheet switches it back ----------
  let paraOffer = null;
  for (let k = 0; k < 20 && !paraOffer; k++) {
    await page.evaluate(() => {
      window.__game.enemies.clear();
      window.__game.hero.levelUp();
    });
    await sleep(250);
    await page.locator('.hud .upd').click({ timeout: 3000 });
    await page.locator('.sheet:not(.hidden) .entry').first().waitFor({ state: 'visible', timeout: 3000 });
    const off = await page.evaluate(() => window.__game.hero.info());
    const at = off.offer.findIndex((id) => id.startsWith('para:'));
    if (at >= 0) paraOffer = { at, id: off.offer[at], level: off.level, offer: off.offer };
    else await settle();
  }
  check('a level up at the level a paragraph opens leads the update form with it, plus two other entries', paraOffer !== null && paraOffer.at === 0 && paraOffer.offer.length === 3, JSON.stringify(paraOffer));
  if (paraOffer) {
    const [, skillStr, nStr] = paraOffer.id.split(':');
    const skill = Number(skillStr);
    const n = Number(nStr);
    const tagText = await page.locator('.sheet:not(.hidden) .entry').nth(paraOffer.at).innerText();
    check('the paragraph entry is labelled "Paragraf" and names its number', /paragraf/i.test(tagText) && tagText.toLowerCase().replace(/\s+/g, ' ').includes(`paragraf ${n}`), tagText.replace(/\s+/g, ' '));
    await shot('07c-update-paragraph');
    await page.evaluate((i) => window.__game.hero.pickUpdate(i), paraOffer.at);
    await sleep(1300);
    await settle();
    const padsBefore = await page.evaluate(() => window.__game.hero.info().pads);
    await page.evaluate((i) => window.__game.hero.assignPad(1, i), skill);
    await sleep(300);
    const picked = await page.evaluate(() => ({ info: window.__game.hero.info(), tag: document.querySelector('.pad.s1 .ptag')?.textContent ?? null }));
    check('picking it makes the paragraph active and pad 1 wears the § tag', picked.info.paragraphs[skill] === n && picked.tag === `§${n}`, JSON.stringify({ para: picked.info.paragraphs, tag: picked.tag }));
    await shot('07d-pad-tag');
    // switch back to § 1 from the pause sheet with the real buttons
    await page.locator('.hud .pause-btn').click({ timeout: 3000 });
    await sleep(400);
    await page.locator('[data-pause=paragraphs]').click({ timeout: 3000 });
    await page.locator('.kf-sheet .kf-row').first().waitFor({ state: 'visible', timeout: 3000 });
    const kf = await page.evaluate((i) => ({
      rows: document.querySelectorAll('.kf-sheet .kf-row').length,
      active: document.querySelector(`.kf-sheet .kf-row[data-skill="${i}"] .kf-box.active`)?.getAttribute('data-n') ?? null,
      stamps: document.querySelectorAll('.kf-sheet .kf-box.active .kf-stamp').length,
      pause: !!document.querySelector('.pause-sheet:not(.hidden)'),
    }), skill);
    check('the pause line "Konfiguracja" opens the sheet over the hidden pause sheet, the active box stamped', kf.rows === 10 && kf.active === String(n) && kf.stamps >= 3 && !kf.pause, JSON.stringify(kf));
    await shot('08aa-konfiguracja');
    await page.locator(`.kf-sheet .kf-row[data-skill="${skill}"] .kf-box[data-n="1"]`).click({ timeout: 3000 });
    await sleep(200);
    await page.locator('.kf-back').click({ timeout: 3000 });
    await sleep(300);
    const kfBack = await page.evaluate(() => ({ kf: !!document.querySelector('.kf-sheet'), kfs: document.querySelectorAll('.kf-sheet').length, sheets: [...document.querySelectorAll('.sheet:not(.hidden)')].map((n) => n.className), pause: !!document.querySelector('.pause-sheet:not(.hidden)'), status: window.__game.state().status }));
    check('Wróć closes Konfiguracja and shows the pause sheet again', !kfBack.kf && kfBack.pause && kfBack.status === 'paused', JSON.stringify(kfBack));
    await page.locator('[data-pause=resume]').click({ timeout: 3000 });
    await sleep(400);
    const switched = await page.evaluate(() => ({ info: window.__game.hero.info(), tag: document.querySelector('.pad.s1 .ptag')?.textContent ?? null }));
    check('the switch to § 1 holds after Wznów and the pad tag is gone', switched.info.paragraphs[skill] === 1 && switched.tag === '' && switched.info.status === 'running', JSON.stringify({ para: switched.info.paragraphs, tag: switched.tag }));
    await page.evaluate((pads) => pads.forEach((k, i) => window.__game.hero.assignPad(i + 1, k)), padsBefore); // the order the rest of the smoke expects
  }

  // ---------- 3d. the Argument meter and the ultimate (S3): rebuttals fill it, the stamp pad inks in, a real tap casts ----------
  await settle();
  const ultLocked = await page.evaluate(() => ({ level: window.__game.state().player.level, pad: window.__game.ultimatePad(), shown: document.querySelector('.pad.ult')?.getClientRects().length ?? 0 }));
  if (ultLocked.level < 12) check('below level 12 the ultimate pad is hidden', ultLocked.pad?.hidden === true && ultLocked.shown === 0, JSON.stringify(ultLocked));
  const refused = await page.evaluate(() => {
    if (window.__game.state().player.level >= 12) return null;
    window.__game.fillMeter(1);
    const cast = window.__game.castUltimate();
    window.__game.fillMeter(0);
    return cast;
  });
  if (refused !== null) check('below level 12 a full meter casts nothing', refused === false);
  await page.evaluate(() => {
    window.__game.setLevel(Math.max(12, window.__game.state().player.level));
    window.__game.fillMeter(0);
  });
  // rebut until full: every standing claim answered with its own type (one rebuttal per claim; a fresh row each round)
  let rebuttals = 0;
  for (let k = 0; k < 20; k++) {
    const r = await page.evaluate(() => {
      const g = window.__game;
      g.enemies.clear();
      g.enemies.spawnFamily('urzadzenia', 6);
      const st = g.state();
      let n = 0;
      for (const e of st.enemies) {
        e.hp = e.hpMax = 1e6;
        if (e.claim && !e.claim.struck && g.enemies.hit(e.id, e.claim.type, 1)) n++;
      }
      return { n, meter: g.ultimateInfo().meter };
    });
    rebuttals += r.n;
    if (r.meter >= 1) break;
  }
  await sleep(300);
  const ultFull = await page.evaluate(() => ({ info: window.__game.ultimateInfo(), pad: window.__game.ultimatePad(), arg: document.querySelector('.hud .arg')?.classList.contains('full') ?? false }));
  check('rebuttals fill the Argument meter, the stamp pad is shown and ready, the HUD underline is full', ultFull.info.ready && ultFull.pad?.ready === true && ultFull.pad.hidden === false && ultFull.arg, JSON.stringify({ rebuttals, ...ultFull }));
  await shot('07e-ultimate-ready');
  // the crowd of six speaks through three bubbles at most, every one inside the screen; the ready pad's word is ink, underlined in ink (S28: red only when the stamp lands)
  const crowd = await page.evaluate(() => {
    const on = [...document.querySelectorAll('#world [data-kind="enemy"] [data-part="over"] > .bubble:not(.bubble-off)')].filter((b) => b.childElementCount > 0);
    const out = on.filter((b) => {
      const r = window.__game.rectOf(b);
      if (!r || r.width === 0) return true;
      return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1;
    }).length;
    const word = document.querySelector('.pad.ult .word');
    const cs = word ? getComputedStyle(word) : null;
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
    return { shown: on.length, out, color: cs?.color ?? '', line: cs?.textDecorationLine ?? '', lineColor: cs?.textDecorationColor ?? '', ink };
  });
  check('a crowd of six shows at most three claim bubbles, none past the screen edge', crowd.shown <= 3 && crowd.shown >= 1 && crowd.out === 0, JSON.stringify(crowd));
  check('the ready pad word is ink, underlined in ink (S28: red is for the stamp that lands)', crowd.line.includes('underline') && crowd.color === crowd.lineColor, JSON.stringify(crowd));
  await hitAreas('the meter full');
  const fxTexts = () => page.evaluate(() => [...document.querySelectorAll('#fx .stamp-frame')].length);
  const stampsBefore = await fxTexts();
  await page.locator('.pad.ult').click({ timeout: 3000 });
  await sleep(350);
  const ultCast = await page.evaluate(() => ({ info: window.__game.ultimateInfo(), pad: window.__game.ultimatePad(), area: document.querySelectorAll('#fx .ult-area').length }));
  const stampsAfter = await fxTexts();
  const ultStamp = await page.evaluate(() => {
    // the ultimate's own stamp: a device or an answer on the page may slam another one after it
    const all = [...document.querySelectorAll('#fx .stamp-frame')];
    const box = (n) => (n ? window.__game.rectOf(n) : null);
    const st = box(all.find((n) => /^CYKL/.test(n.parentElement?.textContent ?? '')) ?? all.at(-1));
    const hero = box(document.querySelector('#world [data-kind="player"]'));
    const bubbles = document.querySelectorAll('#world [data-kind="enemy"] [data-part="over"] > .bubble:not(.bubble-off)').length;
    if (!st || !hero) return { missing: true };
    const hy = hero.top + hero.height / 2;
    return { clear: hy < st.top || hy > st.bottom, inside: st.left >= 0 && st.right <= innerWidth && st.top >= 0 && st.bottom <= innerHeight, bubbles, box: [st.left, st.right, st.top, st.bottom].map(Math.round), texts: [...document.querySelectorAll('#fx .stamp-frame')].map((n) => n.parentElement?.textContent ?? '') };
  });
  check('the ultimate stamp lands beside the hero (not across him), inside the screen', ultStamp.clear === true && ultStamp.inside === true, JSON.stringify(ultStamp));
  check('a real tap on the pad casts: a stamp lands, the meter is empty, the pad is off again, the area is outlined', stampsAfter > stampsBefore && ultCast.info.meter === 0 && ultCast.info.active.length === 1 && ultCast.pad?.off === true && ultCast.area === 1, JSON.stringify({ stampsBefore, stampsAfter, ...ultCast }));
  await shot('07f-ultimate-cast');
  await hitAreas('the update note up');
  await page.evaluate(() => window.__game.enemies.clear()); // the immortal row goes before it can wear the player down
  await sleep(6500);
  const ultEnd = await page.evaluate(() => ({ info: window.__game.ultimateInfo(), area: document.querySelectorAll('#fx .ult-area').length }));
  check('the ultimate ends within 8 s and its outline is rubbed out', ultEnd.info.active.length === 0 && ultEnd.area === 0, JSON.stringify(ultEnd));
  await page.evaluate(() => window.__game.enemies.clear());
  await settle();

  // ---------- 4. inventory sheet ----------
  await page.evaluate(() => {
    window.__game.demoInventory();
    // S8 marks: the "ewentualny" bag item first (opened by default) and at magnitude tier III
    const bag = window.__game.state().player.inventory;
    const i = bag.findIndex((it) => it.affixes.includes('ewentualny'));
    if (i > 0) bag.unshift(...bag.splice(i, 1));
    if (bag[0]) bag[0].modTier = 3;
  });
  await page.locator('.pad.inv').click({ timeout: 2000 }).catch(() => undefined);
  await sleep(600);
  await shot('08-inventory');
  const marks = await page.evaluate(() => ({
    wornTier: document.querySelectorAll('.inv-worn .tier-mark').length,
    numeral: document.querySelector('.inv-plate.open .inv-title')?.textContent?.includes('(III)') ?? false,
    approx: [...document.querySelectorAll('.inv-plate.open .ttab td')].some((td) => /^ok\. /.test(td.textContent ?? '')),
  }));
  check('item marks: tier marks on the worn strip, the tier numeral after the name, "ok." on an ewentualny pewność', marks.wornTier >= 2 && marks.numeral && marks.approx, JSON.stringify(marks));
  await page.locator('.ps-close').click({ timeout: 2000 }).catch(() => undefined);
  await sleep(300);

  // ---------- 4a. S8 item marks per tier, gallery of 5 slots x 4 tiers ----------
  const gal = await page.evaluate(() => {
    window.__game.itemGallery('tiers');
    const cells = [...document.querySelectorAll('#item-gallery .gal-cell')];
    const rows = cells.map((c) => ({ tier: c.querySelector('.gal-name')?.textContent?.match(/\(([^()]+)\)\s*$/)?.[1] ?? '', tierMarks: c.querySelectorAll('.tier-mark').length, name: c.querySelector('.gal-name')?.textContent ?? '' }));
    window.__game.itemGallery('affixes');
    const affix = [...document.querySelectorAll('#item-gallery .gal-cell')].filter((c) => c.querySelector('.affix-mark')).length;
    window.__game.itemGallery('ground');
    const ground = document.querySelectorAll('#item-gallery .tier-mark').length;
    document.getElementById('item-gallery')?.remove();
    return { rows, affix, ground };
  });
  const byTier = (w) => gal.rows.filter((r) => r.tier === w);
  check(
    'S8 marks: 20 item figures; zwykły has no tier mark, nietypowy/rzadki/unikatowy have exactly one, names are clean Polish',
    gal.rows.length === 20 && byTier('zwykły').length === 5 && byTier('zwykły').every((r) => r.tierMarks === 0) && ['nietypowy', 'rzadki', 'unikatowy'].every((w) => byTier(w).length >= 1 && byTier(w).every((r) => r.tierMarks === 1)) && gal.rows.every((r) => !/items\.|undefined/.test(r.name)),
    JSON.stringify(gal.rows.map((r) => `${r.tier}:${r.tierMarks}`)),
  );
  check('S8 marks: absurd-affix figures draw a small mark and the ground plates draw tier marks', gal.affix >= 4 && gal.ground === 15, JSON.stringify({ affix: gal.affix, ground: gal.ground }));

  // ---------- 4a2. S17 sets and paragraph uniques: the card blocks, three pieces count, a worn unique grants ----------
  await page.evaluate(() => {
    const st = window.__game.state();
    window.__s17keep = { eq: { ...st.player.equipment }, inv: [...st.player.inventory] }; // put back after, so the later legs see the demo gear
    st.player.inventory.length = 0;
    for (const k of Object.keys(st.player.equipment)) delete st.player.equipment[k]; // nothing worn that a piece could clash with
    window.__game.giveNamed({ set: 'obieg', piece: 0 }, { wear: true });
    window.__game.giveNamed({ set: 'obieg', piece: 1 }, { wear: true });
    const third = window.__game.giveNamed({ set: 'obieg', piece: 2 }); // in the bag, opened first: its card shows the set block, two of three reached
    const bag = st.player.inventory;
    if (third) bag.unshift(...bag.splice(bag.indexOf(third), 1));
  });
  await page.locator('.pad.inv').click({ timeout: 2000 }).catch(() => undefined);
  await sleep(500);
  const setCard = await page.evaluate(() => ({
    block: document.querySelector('.inv-plate.open .inv-set')?.textContent ?? '',
    on: document.querySelectorAll('.inv-plate.open .inv-set-line.on').length,
    off: document.querySelectorAll('.inv-plate.open .inv-set-line.off').length,
    clips: document.querySelectorAll('.inv-worn .tier-mark path').length,
    sets: window.__game.state().player.sets ?? {},
  }));
  check('S17: a set piece\'s card shows its set block, the two-piece line reached and the three-piece one not; two worn pieces count', setCard.block.length > 0 && !/items\.|undefined/.test(setCard.block) && setCard.on === 1 && setCard.off === 1 && setCard.sets.obieg === 2, JSON.stringify(setCard));
  await page.locator('.ps-close').click({ timeout: 2000 }).catch(() => undefined);
  await sleep(300);
  const named = await page.evaluate(() => {
    const st = window.__game.state();
    st.player.inventory.length = 0; // the bag piece goes too, so the sheet opens the unique first
    const ids = ['program95', 'oczekiwanie', 'granica', 'masaplanety', 'zapasowe'];
    const u = ids.map((id) => window.__game.giveNamed({ unique: id })).find((x) => x !== null);
    if (u) st.player.inventory.unshift(...st.player.inventory.splice(st.player.inventory.indexOf(u), 1));
    return { unique: u?.uniqueId ?? null };
  });
  await page.locator('.pad.inv').click({ timeout: 2000 }).catch(() => undefined);
  await sleep(500);
  const paraCard = await page.evaluate(() => document.querySelector('.inv-plate.open .inv-para')?.textContent ?? '');
  check('S17: a paragraph unique\'s card names its paragraph and the hero it concerns, no raw keys', paraCard.length > 0 && !/items\.|heroes\.|undefined/.test(paraCard), `${named.unique}: ${paraCard.slice(0, 120)}`);
  await page.locator('.ps-close').click({ timeout: 2000 }).catch(() => undefined);
  await sleep(300);
  const worn = await page.evaluate((id) => {
    const st = window.__game.state();
    const piece = window.__game.giveNamed({ set: 'obieg', piece: 2 }, { wear: true });
    const u = st.player.inventory.find((i) => i.uniqueId === id);
    return { piece: piece !== null, sets: st.player.sets ?? {}, unique: !!u, status: st.status };
  }, named.unique);
  check('S17: the third piece worn completes the set (three counted), and the game runs on', worn.piece && worn.sets.obieg === 3 && worn.status === 'running', JSON.stringify(worn));
  await page.evaluate(() => {
    const st = window.__game.state();
    const keep = window.__s17keep;
    for (const k of Object.keys(st.player.equipment)) delete st.player.equipment[k];
    st.player.inventory.length = 0;
    st.player.inventory.push(...keep.inv);
    Object.assign(st.player.equipment, keep.eq);
    window.__game.recomputeStats();
  });

  // ---------- 4b. pause, resume, Zakończ and the bookmark (DESIGN 4.1) ----------
  await settle();
  await page.evaluate(() => {
    window.__keep = window.__game.state();
  });
  const pz0 = await page.evaluate(() => window.__game.state().time);
  await page.locator('.hud .pause-btn').click({ timeout: 3000 });
  await sleep(500);
  const pz1 = await page.evaluate(() => ({ status: window.__game.state().status, time: window.__game.state().time, sheet: !!document.querySelector('.pause-sheet') }));
  check('Pauza holds the run and opens the pause sheet', pz1.status === 'paused' && pz1.sheet && pz1.time >= pz0, JSON.stringify(pz1));
  await shot('08b-pause-sheet');
  await sleep(600);
  check('the clock stands still while the sheet is open', (await page.evaluate(() => window.__game.state().time)) === pz1.time);
  await page.locator('[data-pause=resume]').click({ timeout: 3000 });
  await sleep(500);
  const pz2 = await page.evaluate(() => ({ same: window.__keep === window.__game.state(), status: window.__game.state().status, time: window.__game.state().time }));
  check('Wznów continues the same state object', pz2.same && pz2.status === 'running' && pz2.time > pz1.time, JSON.stringify(pz2));
  await pauseTap(page, 'first run');
  // on to page 2, a wound, then Zakończ zgłoszenie
  await page.evaluate(() => window.__game.turnTo(1));
  await sleep(1500);
  await settle();
  await page.evaluate(() => {
    const g = window.__game;
    g.enemies.clear();
    g.hurtPlayer(12);
  });
  const pzBefore = await runState();
  await page.locator('.hud .pause-btn').click({ timeout: 3000 });
  await sleep(400);
  await page.locator('[data-pause=end]').click({ timeout: 3000 });
  await sleep(900);
  check("Zakończ goes to 'baza'", (await screen()) === 'baza', await screen());
  await page.evaluate(() => window.__game.station('biurko'));
  await sleep(500);
  const openLine = await page.locator('.open-line').textContent({ timeout: 3000 }).catch(() => null);
  check('the desk says the ticket was opened ex officio (no resume button; the exit leads into it)', typeof openLine === 'string' && /otwarto\s+z\s+urzędu/.test(openLine) && (await page.locator('.desk-sheet .resume-btn').count()) === 0, String(openLine));
  await shot('08c-baza-resume');
  const saved = await page.evaluate(() => ({ bookmark: window.__game.meta().bookmark ?? null, character: window.__game.character() }));
  check('the bookmark and the character were saved', saved.bookmark?.pageIndex === pzBefore?.page && saved.character !== null, JSON.stringify(saved.bookmark));
  const atBase = await page.evaluate(() => ({ phase: window.__game.state().phase, page: window.__game.state().pageIndex, resume: window.__game.state().base?.resume?.pageIndex ?? null }));
  check('the base is entered with the bookmark as its destination, the run has not started yet', atBase.phase === 'base' && atBase.page === saved.bookmark?.pageIndex && atBase.resume === saved.bookmark?.pageIndex, JSON.stringify(atBase));
  await clickText('Nowe zgłoszenie');
  await sleep(500);
  await clickText('Zostaw otwarte');
  await sleep(300);
  check('Nowe zgłoszenie over an open ticket asks first; leaving it open keeps the bookmark', await page.evaluate(() => window.__game.meta().bookmark !== undefined && window.__game.state().base?.resume != null));
  await page.locator('.desk-sheet .ps-close').first().click({ timeout: 1500 }).catch(() => undefined);
  await sleep(300);
  await page.evaluate(() => window.__game.walkToExit());
  await sleep(2000);
  await settle();
  const pzAfter = await page.evaluate(() => {
    const s = window.__game.state();
    return s && { screen: window.__game.screen(), page: s.pageIndex, hp: s.player.hp, hpMax: s.player.hpMax, note: window.__game.notes().map((n) => n.text).join(' ') };
  });
  check('resuming lands on the same page index with full racja', pzAfter?.screen === 'run' && pzAfter.page === pzBefore?.page && pzAfter.hp === pzAfter.hpMax, JSON.stringify({ page: pzAfter?.page, hp: pzAfter?.hp }));
  check('a footnote says the ticket was reassigned', (pzAfter?.note ?? '').includes('innemu konsultantowi'));
  await shot('08d-resumed');

  // ---------- 4c. the service tunnel: open, walk in, the base, return into the same run, the tape (DESIGN 4.1) ----------
  await settle();
  await page.evaluate(() => {
    const g = window.__game;
    g.enemies.clear();
    g.enemies.spawnFamily('urzadzenia', 3);
    window.__keep = g.state();
  });
  await page.locator('.hud .tunnel-btn').click({ timeout: 3000 });
  await sleep(600);
  const tn1 = await page.evaluate(() => ({ open: !!window.__game.state().tunnel, holes: document.querySelectorAll('#page .tn-hole').length }));
  check('Tunel cuts a hole at the player\'s feet', tn1.open && tn1.holes === 1, JSON.stringify(tn1));
  // a second tunnel a little further on closes the first with tape
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    g.placePlayer(s.tunnel.x - 130, s.tunnel.y);
  });
  await page.locator('.hud .tunnel-btn').click({ timeout: 3000 });
  await sleep(700);
  const tn2 = await page.evaluate(() => ({ holes: document.querySelectorAll('#page .tn-hole').length, tapes: document.querySelectorAll('#page .tn-tape').length }));
  check('a second tunnel tapes the first', tn2.holes === 2 && tn2.tapes === 1, JSON.stringify(tn2));
  await shot('08e-tunnel-open');
  // step off the hole, then walk back onto it with the real step (a target, the loop's own steps)
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    g.placePlayer(s.tunnel.x + 90, s.tunnel.y);
    s.player.target = { x: s.tunnel.x, y: s.tunnel.y };
  });
  await page.waitForFunction(() => window.__game.screen() === 'baza', null, { timeout: 8000 }).catch(() => undefined);
  await sleep(400);
  const tnHeld = await page.evaluate(() => {
    const s = window.__game.state();
    return { screen: window.__game.screen(), phase: s?.phase, held: window.__keep.status, other: window.__keep !== s, hole: !!s.tunnel, time: window.__keep.time };
  });
  check('walking onto the hole holds the run and opens the base with the hole in it', tnHeld.screen === 'baza' && tnHeld.phase === 'base' && tnHeld.held === 'paused' && tnHeld.other && tnHeld.hole, JSON.stringify(tnHeld));
  await shot('08f-tunnel-baza');
  await page.evaluate(() => window.__game.station('biurko'));
  await sleep(500);
  const tnLine = await page.locator('.tunnel-wait').textContent().catch(() => '');
  check('the desk shows the return line', /czeka na stronie/.test(tnLine ?? '') && (await page.locator('.tunnel-return').isVisible()), String(tnLine));
  await page.evaluate(() => document.querySelector('.ps-close').click());
  await sleep(700);
  check('the held run stands still while the player is in the base', (await page.evaluate(() => window.__keep.time)) === tnHeld.time);
  // the return, read in the same task: nothing can have stepped between the two snapshots
  const exact = await page.evaluate(() => {
    const snap = () => {
      const s = window.__keep;
      return JSON.stringify({ time: s.time, enemies: s.enemies.map((e) => [e.id, e.x, e.y, e.hp]), player: [s.player.x, s.player.y], pickups: s.pickups.map((k) => [k.id, k.x, k.y]) });
    };
    const before = snap();
    const ok = window.__game.returnFromTunnel();
    // the figures were on the page all along: none of them is being drawn in again
    const redrawn = [...document.querySelectorAll('#world > g[data-kind] path')].filter((p) => p.style.strokeDasharray !== '').length;
    return { ok, before, after: snap(), same: window.__keep === window.__game.state(), redrawn };
  });
  check('returning restores the same enemies, loot and clock, to the unit', exact.ok && exact.same && exact.before === exact.after, exact.before === exact.after ? '' : `${exact.before} vs ${exact.after}`);
  check('on the return the figures stand where they were, not drawn in again', exact.redrawn === 0, `${exact.redrawn} strokes drawing in`);
  await sleep(900);
  const tnBack = await page.evaluate(() => {
    const s = window.__game.state();
    return { screen: window.__game.screen(), status: s.status, same: window.__keep === s, time: s.time, tunnel: s.tunnel ?? null, tapes: document.querySelectorAll('#page .tn-tape').length };
  });
  check('the run continues from the clock where it stopped', tnBack.screen === 'run' && tnBack.status === 'running' && tnBack.same && tnBack.time > tnHeld.time && tnBack.time - tnHeld.time < 3, `${tnHeld.time.toFixed(2)} -> ${tnBack.time.toFixed(2)}`);
  check('the hole is taped, the earlier tape is back on the page and the tunnel is closed', tnBack.tunnel === null && tnBack.tapes === 2, JSON.stringify({ tapes: tnBack.tapes }));
  await shot('08g-tunnel-taped');

  // ---------- 5. the boss ----------
  await settle();
  const pages = (await runState())?.pages ?? 1;
  await page.evaluate((n) => window.__game.turnTo(n - 1), pages);
  await sleep(1500);
  await settle();
  await shot('09-boss-page');
  const boss = await page.evaluate(() => {
    const b = window.__game.state()?.enemies.find((e) => e.boss);
    return b ? { id: b.id, family: b.family } : null;
  });
  check('the boss spawns on the last page', boss !== null, boss ? boss.family : 'none');

  // ---------- 5a. Spór: the boss argues (DESIGN 5.4) ----------
  if (boss) {
    const sporOpen = async (phase, tries = 60) => {
      for (let i = 0; i < tries; i++) {
        const info = await page.evaluate(() => window.__game.spor.info());
        if (info?.open && info.phase === phase) return info;
        if (phase === 2) {
          // Weryfikacja: stand on a hydrant square; Hipoteza: stand in the outline; Prototyp: knock it below half racja
          await page.evaluate((id) => {
            const s = window.__game.state();
            const b = s?.enemies.find((e) => e.id === id);
            if (!s || !b) return;
            s.player.hp = s.player.hpMax;
            const grid = b.rt?.grid;
            if (grid) {
              const c = grid.cells[0];
              window.__game.placePlayer(grid.cx + ((c % 3) - 1) * 52, grid.cy + (Math.floor(c / 3) - 1) * 52);
            } else if (b.family === 'wygenerowane') window.__game.placePlayer(b.x + 10, b.y + 10);
            else if (b.hp > b.hpMax / 2 + 1) window.__game.enemies.hit(id, 'regulaminowy', 30);
          }, boss.id);
        }
        await sleep(200);
      }
      return null;
    };
    const first = await sporOpen(1, 40);
    check('the boss posts its first comment', first !== null && first.replies.length === 3, first ? first.commentKey : 'none');
    const dom1 = await page.evaluate(() => ({ buttons: document.querySelectorAll('.spor-reply').length, bubble: document.querySelectorAll('.spor-ask q').length }));
    check('three reply buttons and the comment over them are on the page', dom1.buttons === 3 && dom1.bubble === 1, JSON.stringify(dom1));
    await shot('09a-spor-prompt');
    if (first) {
      const wrong = [0, 1, 2].find((i) => i !== first.correct);
      const hp0 = await page.evaluate(() => {
        const s = window.__game.state();
        s.player.hp = s.player.hpMax;
        return s.player.hpMax;
      });
      await page.click(`.spor-reply[data-reply="${wrong}"]`);
      await sleep(150);
      const after = await page.evaluate(() => ({ hp: window.__game.state().player.hp, open: window.__game.spor.info()?.open, notes: window.__game.notes().map((n) => n.text), struck: document.querySelectorAll('.spor-reply.wrong').length }));
      check('a wrong reply costs racja, closes the prompt and prints the footnote', after.hp < hp0 && after.open === false && after.notes.some((n) => n.includes('nie na temat')), `${hp0} -> ${after.hp}`);
      check('the wrong reply costs 10% of the racja maximum', hp0 - after.hp === Math.round(hp0 * 0.1), `${hp0} -> ${after.hp}`);
      check('the wrong reply is struck where it stands', after.struck === 1);
      await shot('09b-spor-wrong');
      await sleep(1100);
      const gone = await page.evaluate(() => document.querySelectorAll('.spor-reply').length);
      check('the strip is removed after the answer', gone === 0, String(gone));
    }
    const second = await sporOpen(2, 60);
    check('the second comment comes with the boss phase', second !== null, second ? second.commentKey : 'none');
    if (second) {
      await page.evaluate(() => (window.__game.state().player.hp = window.__game.state().player.hpMax));
      await page.click(`.spor-reply[data-reply="${second.correct}"]`);
      await sleep(250);
      const won = await page.evaluate(() => window.__game.spor.info());
      const struck = await page.evaluate(() => document.querySelectorAll('.spor-ask.struck').length);
      check('the right reply opens the x2 window', won !== null && won.window > 0 && won.open === false, won ? won.window.toFixed(2) : 'none');
      check('the right reply strikes the comment through', struck === 1, String(struck));
      await shot('09c-spor-right');
      await sleep(900);
    }
  }
  let bossDead = false;
  for (let i = 0; i < 60 && boss; i++) {
    const alive = await page.evaluate((id) => {
      const s = window.__game.state();
      const b = s?.enemies.find((e) => e.id === id);
      if (!s || !b) return false;
      window.__game.placePlayer(b.x + 30, b.y);
      for (const t of ['regulaminowy', 'mechaniczny', 'egzystencjalny']) window.__game.enemies.hit(id, t, 60);
      return true;
    }, boss.id);
    if (!alive) {
      bossDead = true;
      break;
    }
    await sleep(150);
    await settle();
  }
  check('the boss dies', bossDead);
  await sleep(300);
  await shot('10-boss-dead');
  for (let i = 0; i < 30 && (await screen()) !== 'baza'; i++) {
    await sleep(300);
    await settle();
  }
  check("'baza' is reached after the boss", (await screen()) === 'baza', await screen());
  await shot('11-baza-after-boss');

  // ---------- 6. a death form ----------
  await page.evaluate(() => window.__game.station('biurko'));
  await sleep(500);
  await clickText('Nowe zgłoszenie');
  await sleep(500);
  await clickText('Zatwierdź zmiany');
  await sleep(1500);
  await page.evaluate(() => window.__game.walkToExit());
  await sleep(2000);
  await settle();
  await page.evaluate(() => {
    const s = window.__game.state();
    if (s) s.enemies.length = 0;
    window.__game.hurtPlayer(99999);
  });
  await sleep(1400);
  const deathForm = await page.locator('.sheet:not(.hidden)').first().isVisible().catch(() => false);
  check('a death form appears', deathForm);
  await shot('12-death');
  await sleep(7500);
  await shot('13-after-death');
  log('after the death form:', await screen(), JSON.stringify(await runState()));

  // ---------- 6b. landscape with the joystick (DESIGN 2) ----------
  // A second context at 844 x 390: the layout flips by itself, the joystick is the default steering, a thumb on the
  // left half steers while another finger taps a pad, and the figure fights while it walks.
  const lctx = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent: UA,
    colorScheme: 'light',
    serviceWorkers: 'block',
  });
  await lctx.addInitScript(() => {
    Math.random = () => 0.4242;
    Date.now = () => 1.75e12;
  });
  const lp = await lctx.newPage();
  lp.on('pageerror', (e) => problems.push(`pageerror (landscape): ${e.message}`));
  lp.on('console', (m) => {
    if (m.text().includes('Service Worker registration blocked')) return;
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`console.${m.type()} (landscape): ${m.text()}`);
  });
  await lp.goto(BASE, { waitUntil: 'load' });
  await lp.waitForFunction(() => window.__game !== undefined);
  await lp.evaluate(() => document.fonts.ready);
  const lcdp = await lctx.newCDPSession(lp);
  const touch = (type, points) => lcdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const lstate = () => lp.evaluate(() => {
    const s = window.__game.state();
    return s && { x: s.player.x, y: s.player.y, enemies: s.enemies.map((e) => ({ hp: e.hp, hpMax: e.hpMax })) };
  });

  // the base in landscape first: a single quick tap on Pauza, and the controls after every sheet of a station (both modes)
  await lp.evaluate(() => window.__game.startBase()); // (the hero stays the default one: the aiming leg below depends on it)
  await lp.evaluate(() => document.querySelector('.card-layer .card-skip')?.click()); // S7: the opening page of a fresh case file is skipped
  await sleep(900);
  await pauseTap(lp, 'landscape base');
  await controlsAfterSheets(lp, lctx, 'landscape base');
  await lp.evaluate(() => window.__game.setSteering('joystick'));
  await lp.evaluate(() => window.__game.start(31, { pageCount: 3, lawId: 'grawitacja' }));
  await sleep(1500);
  const ctl = await lp.evaluate(() => ({ ...window.__game.controls(), attr: document.documentElement.dataset.orient, steer: document.documentElement.dataset.steer }));
  check('landscape layout and the joystick by default at 844 x 390', ctl.orient === 'landscape' && ctl.attr === 'landscape' && ctl.steering === 'joystick' && ctl.steer === 'joystick', JSON.stringify(ctl));
  // one target dummy straight above the player, with a lot of racja
  await lp.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    g.enemies.clear();
    s.player.hp = s.player.hpMax = 1e9;
    s.hero.pendingLevels = 0;
    g.placePlayer(600, 900);
    const [id] = g.enemies.spawnFamily('urzadzenia', 1);
    const e = s.enemies.find((x) => x.id === id);
    e.hp = e.hpMax = 1e6;
    e.x = e.home.x = 600;
    e.y = e.home.y = 830;
  });
  await sleep(600); // drawn in
  // Sample every frame: an auto-attack while moving shows as attackTimer jumping up while player.moving is true.
  // The position at the very pointerup is kept, to see that the player stops within one step of the release.
  await lp.evaluate(() => {
    const w = window;
    w.__smokeLand = { autoWhileMoving: 0, releasedAt: null };
    let prev = 0;
    const tick = () => {
      const s = w.__game.state();
      if (!s) return;
      const p = s.player;
      if (p.moving && p.attackTimer > prev + 1e-6) w.__smokeLand.autoWhileMoving++;
      prev = p.attackTimer;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    document.getElementById('stage').addEventListener(
      'pointerup',
      () => {
        const s = w.__game.state();
        if (s && w.__smokeLand.releasedAt === null) w.__smokeLand.releasedAt = { x: s.player.x, y: s.player.y, speed: s.player.speed * s.law.speedMul };
      },
      { capture: true },
    );
  });
  const p0 = await lstate();
  // thumb down on the left half and pushed up; a second finger taps the first skill pad meanwhile.
  // (CDP: touchStart/touchMove list every active point, touchEnd lists the points that are lifted.)
  await touch('touchStart', [{ x: 160, y: 270, id: 1 }]);
  await sleep(100);
  for (let i = 1; i <= 3; i++) {
    await touch('touchMove', [{ x: 160, y: 270 - i * 8, id: 1 }]);
    await sleep(60);
  }
  const padBox = await lp.locator('.pad.s1').boundingBox();
  const padPoint = { x: padBox.x + padBox.width / 2, y: padBox.y + 26, id: 2 };
  const held = { x: 160, y: 246, id: 1 };
  await touch('touchStart', [held, padPoint]);
  await sleep(60);
  await touch('touchEnd', [padPoint]);
  await sleep(120);
  const joyShown = await lp.evaluate(() => !document.querySelector('.joy').classList.contains('hidden'));
  const padCooling = await lp.locator('.pad.s1.cooling').count();
  await lp.screenshot({ path: `${SHOTS}/15-landscape-joystick.png` });
  let last = held;
  for (let i = 1; i <= 12; i++) {
    last = { x: held.x, y: Math.max(200, held.y - i * 6), id: 1 };
    await touch('touchMove', [last]);
    await sleep(90);
  }
  const p1 = await lstate();
  await touch('touchEnd', [last]);
  await sleep(150);
  const joyHidden = await lp.evaluate(() => document.querySelector('.joy').classList.contains('hidden'));
  const p2 = await lstate();
  await sleep(400);
  const p3 = await lstate();
  const moved = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  check('the joystick is drawn under the thumb and hidden on release', joyShown && joyHidden, `shown ${joyShown}, hidden ${joyHidden}`);
  check('the player moved with the joystick', moved > 40, `${moved.toFixed(0)} units`);
  check('a pad tap works while the thumb steers (two touches)', padCooling > 0, `cooling pads ${padCooling}`);
  const land = await lp.evaluate(() => window.__smokeLand);
  const rel = land.releasedAt;
  const afterRelease = rel ? Math.hypot(p3.x - rel.x, p3.y - rel.y) : Infinity;
  const oneStep = rel ? rel.speed / 60 + 0.5 : 0;
  check('the player stops within one step of the release', afterRelease <= oneStep, `${afterRelease.toFixed(2)} units after pointerup (one step ${oneStep.toFixed(2)})`);
  check('the player stays stopped', Math.hypot(p3.x - p2.x, p3.y - p2.y) < 0.5, `${Math.hypot(p3.x - p2.x, p3.y - p2.y).toFixed(2)} units`);
  check('auto-attack fires while steering', land.autoWhileMoving > 0, `${land.autoWhileMoving} attacks while moving`);
  const fought = (p3.enemies[0]?.hp ?? 1) < (p3.enemies[0]?.hpMax ?? 1);
  check('an attack landed on the dummy', fought, `hp ${p3.enemies[0]?.hp}/${p3.enemies[0]?.hpMax}`);
  await lp.screenshot({ path: `${SHOTS}/16-landscape-after.png` });
  // ---------- 6c. aiming (DESIGN 5.6): hold a pad, drag, see the arrow, release; drag back onto the pad cancels ----------
  // The hero is Pralka (skill 3, Odwirowanie, is aimed by direction). One thumb steers on the left half while the other
  // aims on the pad: two pointer ids that must not disturb each other.
  await lp.evaluate(() => {
    const s = window.__game.state();
    s.hero.cd[2] = 0;
    window.__aimSeen = { dash: null };
    const watch = () => {
      const st = window.__game.state();
      if (st && st.hero.dash && !window.__aimSeen.dash) window.__aimSeen.dash = { dx: st.hero.dash.dx, dy: st.hero.dash.dy };
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  const aimPad = await lp.locator('.pad.s3').boundingBox();
  const aimCentre = { x: aimPad.x + aimPad.width / 2, y: aimPad.y + 26 };
  const aimPoint = { x: aimCentre.x - 70, y: aimCentre.y - 50, id: 5 };
  const aimHeld = { x: 160, y: 270, id: 4 };
  await touch('touchStart', [aimHeld]);
  await sleep(80);
  await touch('touchMove', [{ x: 160, y: 250, id: 4 }]);
  await sleep(60);
  await touch('touchStart', [{ x: 160, y: 250, id: 4 }, { ...aimCentre, id: 5 }]);
  await sleep(60);
  const aimBefore = await lstate();
  for (let i = 1; i <= 5; i++) {
    await touch('touchMove', [{ x: 160, y: 250 - i * 3, id: 4 }, { x: aimCentre.x + ((aimPoint.x - aimCentre.x) * i) / 5, y: aimCentre.y + ((aimPoint.y - aimCentre.y) * i) / 5, id: 5 }]);
    await sleep(70);
  }
  await sleep(150);
  const aimDuring = await lp.evaluate(() => {
    const g = document.querySelector('#aim-fx');
    const shaft = g?.querySelector('path');
    const s = window.__game.state();
    return {
      shown: !!g && g.style.opacity === '1',
      arrow: !!shaft && (shaft.getAttribute('d') ?? '').startsWith('M') && shaft.getAttribute('display') !== 'none',
      thick: document.querySelectorAll('.pad.s3 path[stroke-width="2.8"]').length,
      joy: !document.querySelector('.joy').classList.contains('hidden'),
      cd: s.hero.cd[2],
      x: s.player.x,
      y: s.player.y,
    };
  });
  await lp.screenshot({ path: `${SHOTS}/18-landscape-aiming.png` });
  await touch('touchEnd', [{ x: aimPoint.x, y: aimPoint.y, id: 5 }]);
  await sleep(120);
  const aimAfter = await lp.evaluate(() => {
    const s = window.__game.state();
    return { seen: window.__aimSeen.dash, cd: s.hero.cd[2], shown: document.querySelector('#aim-fx').style.opacity === '1' };
  });
  await touch('touchEnd', [{ x: 160, y: 235, id: 4 }]);
  await sleep(150);
  const want = { dx: aimPoint.x - aimCentre.x, dy: aimPoint.y - aimCentre.y };
  const wantLen = Math.hypot(want.dx, want.dy);
  const dot = aimAfter.seen ? (aimAfter.seen.dx * want.dx + aimAfter.seen.dy * want.dy) / wantLen : -1;
  check('aiming: a held pad draws the dotted arrow and its circle goes thicker', aimDuring.shown && aimDuring.arrow && aimDuring.thick > 0, JSON.stringify(aimDuring));
  check('aiming: the cooldown is not spent while held', aimDuring.cd === 0, `cd ${aimDuring.cd}`);
  check('aiming: the other thumb keeps steering during the hold', aimDuring.joy && Math.hypot(aimDuring.x - aimBefore.x, aimDuring.y - aimBefore.y) > 3, `joystick ${aimDuring.joy}, moved ${Math.hypot(aimDuring.x - aimBefore.x, aimDuring.y - aimBefore.y).toFixed(1)}`);
  check('aiming: release fires Odwirowanie in the dragged direction', aimAfter.seen !== null && dot > 0.99, `dash ${JSON.stringify(aimAfter.seen)}, want ${(want.dx / wantLen).toFixed(2)},${(want.dy / wantLen).toFixed(2)}, dot ${dot.toFixed(3)}`);
  check('aiming: the cooldown starts and the arrow is rubbed out', aimAfter.cd > 0 && !aimAfter.shown, JSON.stringify(aimAfter));
  // dragged out, then back onto the pad: nothing fires and no cooldown is spent
  await lp.evaluate(() => {
    const s = window.__game.state();
    s.hero.cd[2] = 0;
    s.hero.dash = null;
    window.__aimSeen.dash = null;
  });
  await touch('touchStart', [{ ...aimCentre, id: 6 }]);
  await sleep(60);
  await touch('touchMove', [{ x: aimCentre.x - 60, y: aimCentre.y - 40, id: 6 }]);
  await sleep(150);
  const outShown = await lp.evaluate(() => document.querySelector('#aim-fx').style.opacity === '1');
  await touch('touchMove', [{ x: aimCentre.x + 2, y: aimCentre.y + 1, id: 6 }]);
  await sleep(100);
  await touch('touchEnd', [{ x: aimCentre.x + 2, y: aimCentre.y + 1, id: 6 }]);
  await sleep(200);
  const cancelled = await lp.evaluate(() => {
    const s = window.__game.state();
    return { cd: s.hero.cd[2], dash: window.__aimSeen.dash, shown: document.querySelector('#aim-fx').style.opacity === '1' };
  });
  check('aiming: dragged back onto the pad cancels, no cooldown, the arrow goes', outShown && cancelled.cd === 0 && cancelled.dash === null && !cancelled.shown, `shown while out ${outShown}, ${JSON.stringify(cancelled)}`);
  // a quick tap is still the auto cast
  await touch('touchStart', [{ ...aimCentre, id: 7 }]);
  await sleep(50);
  await touch('touchEnd', [{ ...aimCentre, id: 7 }]);
  await sleep(150);
  const tapped = await lp.evaluate(() => window.__game.state().hero.cd[2]);
  check('aiming: a quick tap on the pad is the auto cast', tapped > 0, `cd ${tapped}`);
  await lp.evaluate(() => {
    const s = window.__game.state();
    s.hero.cd[2] = 0;
    s.hero.dash = null;
  });
  await sleep(300);

  // the footnote slip lies over the steering half: a thumb that lands on it steers, a quick tap on it opens the history
  const slip = await lp.locator('.foot').boundingBox();
  const onSlip = { x: Math.min(slip.x + 40, 844 / 2 - 30), y: slip.y + slip.height / 2, id: 3 };
  await touch('touchStart', [onSlip]);
  await sleep(80);
  await touch('touchMove', [{ ...onSlip, y: onSlip.y - 30 }]);
  await sleep(200);
  const slipSteer = await lp.evaluate(() => ({ joy: !document.querySelector('.joy').classList.contains('hidden'), history: !!document.querySelector('.pop-history') }));
  await touch('touchEnd', [{ ...onSlip, y: onSlip.y - 30 }]);
  await sleep(150);
  check('joystick mode: a thumb landing on the footnote slip steers', slipSteer.joy && !slipSteer.history, JSON.stringify(slipSteer));
  await touch('touchStart', [onSlip]);
  await sleep(50);
  await touch('touchEnd', [onSlip]);
  await sleep(300);
  const slipTap = await lp.evaluate(() => !!document.querySelector('.pop-history'));
  check('joystick mode: a quick tap on the footnote slip opens the history', slipTap);
  await lp.screenshot({ path: `${SHOTS}/17-landscape-footnote-history.png` });
  await lctx.close();

  // ---------- 6d. the Kartograf's laser and Nalesnik (DESIGN 10) ----------
  await page.evaluate(() => window.__game.start(11, { heroId: 'kartograf' }));
  await sleep(1400);
  const laser = await page.evaluate(async () => {
    const g = window.__game;
    const s = g.state();
    g.enemies.clear();
    g.placePlayer(600, 800);
    s.player.hp = s.player.hpMax = 1e9;
    const [id] = g.enemies.spawnFamily('urzadzenia', 1);
    const e = s.enemies.find((x) => x.id === id);
    e.x = 790;
    e.y = 796;
    e.home = { x: e.x, y: e.y };
    e.hp = e.hpMax = 1e9;
    e.attackTimer = 99;
    await new Promise((r) => setTimeout(r, 700));
    s.projectiles.length = 0;
    g.attack('player');
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    const label = [...document.querySelectorAll('#fx text.t-note')].map((n) => n.textContent).find((x) => /^\d+,\d\sm$/.test(x ?? '')) ?? null;
    const lines = document.querySelectorAll('#fx path.attack-ink').length;
    return { projectiles: s.projectiles.length, label, lines };
  });
  check('kartograf: the auto-attack is a hitscan laser: no projectile, a ruled line and a distance label in the fx layer', laser.projectiles === 0 && laser.label !== null && laser.lines >= 1, JSON.stringify(laser));
  await shot('15-kartograf-laser');

  // S9: a named elite is captioned with its full name and its kill leaves the extra item; pack minions carry the bracket
  const elite = await page.evaluate(async () => {
    const g = window.__game;
    const s = g.state();
    const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    g.enemies.clear();
    s.pickups.length = 0;
    s.player.hp = s.player.hpMax = 1e9;
    const id = g.enemies.spawnNamed('urzadzenia', 'pilny');
    const pack = g.enemies.spawnPack('powiadomienia', 'pilny');
    await frame();
    await frame();
    const nameLines = document.querySelectorAll(`[data-id="${id}"] [data-part="named"]`).length;
    const marks = pack.slice(1).filter((m) => document.querySelector(`[data-id="${m}"] [data-part="pack"]`)).length;
    const items = () => s.pickups.filter((k) => k.item).length;
    for (const m of pack) for (const t of ['regulaminowy', 'mechaniczny', 'egzystencjalny']) g.enemies.hit(m, t, 1e7);
    const before = items();
    for (const t of ['regulaminowy', 'mechaniczny', 'egzystencjalny']) g.enemies.hit(id, t, 1e7);
    const dead = !s.enemies.some((e) => e.id === id);
    return { id, nameLines, minions: pack.length - 1, marks, dead, items: items() - before };
  });
  check('named elite: two caption lines with the recorded name; its kill leaves the elite item and the guaranteed one', elite.nameLines === 2 && elite.dead && elite.items >= 2, JSON.stringify(elite));
  check('elite pack: every minion carries the bracket mark under its feet', elite.minions >= 2 && elite.marks === elite.minions, JSON.stringify(elite));

  // S9: the Sklep stamps its oferta and its adapter plate over the price
  const kinds = await page.evaluate(async () => {
    window.__game.openSklep();
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    const out = [...document.querySelectorAll('.sk-kind')].map((n) => n.textContent);
    const rows = document.querySelectorAll('.sk-row').length;
    document.querySelector('.ps-close')?.click();
    return { rows, kinds: out };
  });
  check('sklep: six plates, the oferta and the adapter plate each carry a kind stamp', kinds.rows === 6 && kinds.kinds.length === 2, JSON.stringify(kinds));

  // S10: a teczka is drawn, a tap (the boot-bound bus listener) walks the hero there and opens it; a seal walked onto
  // stamps zwolnienie on RunState.buffs; the Karta osobowa from the HUD's Reputacja prints the stamp and closes back to the run
  const content = await page.evaluate(async () => {
    const g = window.__game;
    const s = g.state();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    g.enemies.clear();
    s.player.hp = s.player.hpMax = 1e9;
    const itemsBefore = s.pickups.filter((k) => k.item).length;
    const folder = g.content.put('teczka', { dist: 140 });
    await raf();
    const drawn = document.querySelector(`#page [data-content="${folder}"]`) !== null;
    g.content.tap(folder);
    let opened = false;
    for (let i = 0; i < 40 && !opened; i++) {
      await sleep(100);
      opened = g.content.list().some((c) => c.id === folder && c.state === 'opened');
    }
    const loot = { items: s.pickups.filter((k) => k.item).length - itemsBefore };
    let stamped = false;
    const watch = new MutationObserver(() => {
      if ([...document.querySelectorAll('.t-stamp')].some((n) => /ZWOLNIEN|ZWOLNION|OPŁAT/i.test(n.textContent ?? ''))) stamped = true;
    });
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    const seal = g.content.put('pieczec', { seal: 'zwolnienie', dist: 120 });
    const it = g.content.list().find((c) => c.id === seal);
    if (it) s.player.target = { x: it.x, y: it.y };
    let used = false;
    for (let i = 0; i < 40 && !used; i++) {
      await sleep(100);
      used = g.content.list().some((c) => c.id === seal && c.state === 'used');
    }
    const onRun = (s.buffs ?? []).map((b) => b.id);
    await raf();
    watch.disconnect();
    const anyStamp = [...document.querySelectorAll('.t-stamp')].map((n) => n.textContent);
    const over = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return { drawn, opened, used, onRun, loot, stamped, anyStamp, status: s.status, modal: s.modal, over: over?.closest('.pop, .ps, .sheet, .screen')?.className ?? '' };
  });
  check('teczka: drawn on the page, a tap walks the hero there and opens it', content.drawn && content.opened && content.loot.items === 1, JSON.stringify(content));
  check('pieczęć: walked onto, it stamps zwolnienie on RunState.buffs', content.used && content.onRun.includes('zwolnienie') && (content.stamped || content.anyStamp.length > 0), JSON.stringify(content));
  await page.locator('.field.rep').first().click();
  await page.locator('.os-sheet').waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
  const card = await page.evaluate(() => ({
    open: document.querySelector('.os-sheet') !== null,
    stamp: [...document.querySelectorAll('.os-sheet .os-stamp')].some((n) => /ZWOLNIONO/.test(n.textContent ?? '')),
  }));
  await page.locator('.os-sheet .ps-close').first().click().catch(() => undefined);
  await sleep(200);
  const back = await page.evaluate(() => ({ open: document.querySelector('.os-sheet') !== null }));
  check('karta osobowa: Reputacja on the HUD opens it with the seal stamp; Zamknij closes it', card.open && card.stamp && !back.open, JSON.stringify({ card, back }));
  // S10: the base has the planet's clerk; his sheet opens from a tap; a side ticket taken, finished and reported pays its stars
  await page.evaluate(() => window.__game.startBase());
  await sleep(900);
  const clerkDrawn = (await page.locator('[data-station=urzednik]').count()) === 1;
  const clerkOpen = await page.evaluate(() => window.__game.station('urzednik'));
  await page.locator('.npc-sheet').waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
  const clerkLines = await page.locator('.npc-sheet .npc-line').count();
  await page.locator('.npc-sheet .ps-close').first().click().catch(() => undefined);
  await sleep(200);
  check('urzędnik: drawn on the base page, a tap opens his sheet with three lines', clerkDrawn && clerkOpen && clerkLines === 3, JSON.stringify({ clerkDrawn, clerkOpen, clerkLines }));
  await page.evaluate(() => {
    const st = window.__game.state().page.base.stations.find((x) => x.id === 'urzednik');
    window.__game.placePlayer(st.x, st.y + 130); // stand on the street before the office
  });
  await sleep(1300);
  const cb = await page.locator('[data-station=urzednik]').first().boundingBox();
  if (cb) await page.touchscreen.tap(cb.x + cb.width / 2, cb.y + cb.height / 2);
  const tapOpened = await page.locator('.npc-sheet').waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false);
  await page.locator('.npc-sheet .ps-close').first().click().catch(() => undefined);
  await sleep(200);
  check('urzędnik: a real touch on the figure opens his sheet', tapOpened, JSON.stringify({ cb }));
  // S18: the base paczkomat is a live station: an awizo waiting at the base is picked up for its fee into the bag, the sheet closes
  const parcel = await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    s.player.gwiazdki = Math.max(s.player.gwiazdki, 40);
    const a = g.giveAwizo({ tier: 'rzadki' }, 0);
    return { n: a?.n ?? 0, stars: s.player.gwiazdki, bag: s.player.inventory.length };
  });
  await page.evaluate(() => window.__game.station('paczkomat'));
  const pzOpen = await page.locator(`[data-awizo="${parcel.n}"]`).waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false);
  await page.locator(`[data-awizo="${parcel.n}"]`).click().catch(() => undefined);
  await sleep(200);
  const picked = await page.evaluate((n) => {
    const p = window.__game.state().player;
    return { stars: p.gwiazdki, bag: p.inventory.length, waiting: (p.awizos ?? []).some((a) => a.n === n), inBag: p.inventory.some((i) => i.number === n) };
  }, parcel.n);
  await page.locator('.paczkomat-sheet .ps-close').first().click().catch(() => undefined);
  await sleep(200);
  const pzClosed = (await page.locator('.paczkomat-sheet').count()) === 0;
  check(
    'paczkomat: the base station opens its sheet; Odbierz takes the fee, the parcel enters the bag; Zamknij closes',
    pzOpen && !picked.waiting && picked.inBag && picked.stars === parcel.stars - 15 && pzClosed,
    JSON.stringify({ parcel, pzOpen, picked, pzClosed }),
  );
  // ---------- 6k. S18: reklamacja at the Sklep, a rare drop by post to the base paczkomat, the bin refuses a wycofany item ----------
  {
    const t18 = Date.now();
    await page.evaluate(() => window.__game.startBase(7));
    await sleep(900);
    const gear = await page.evaluate(() => {
      const g = window.__game;
      const s = g.state();
      s.player.gwiazdki = 400;
      // a rolled rzadki may be one the kiosk refuses (about 1 in 10: "w wersji próbnej" or wycofany); the leg needs two it takes
      const takeable = () => {
        for (let k = 0; k < 12; k++) {
          const it = g.giveItem('rzadki');
          if (it && g.reclaimRefusal(it) === null) return it;
        }
        return null;
      };
      const a = takeable();
      const b = takeable();
      const bad = g.giveItem('rzadki');
      if (bad && !bad.affixes.includes('wycofany')) {
        bad.affixes.push('wycofany');
        g.renameItem(bad);
      }
      return { a: a?.number ?? 0, b: b?.number ?? 0, bad: bad?.number ?? 0, stars: s.player.gwiazdki };
    });
    const mods = (n) =>
      page.evaluate((num) => {
        const it = window.__game.state().player.inventory.find((i) => i.number === num);
        return it ? { affixes: [...it.affixes], mods: JSON.stringify(it.mods ?? null), n: (it.reklamacje ?? []).length } : null;
      }, n);
    const before = await mods(gear.a);
    await page.evaluate(() => window.__game.station('kiosk'));
    await page.locator('[data-rek="toggle"]').waitFor({ state: 'visible', timeout: 4000 }).catch(() => undefined);
    await page.locator('[data-rek="toggle"]').click().catch(() => undefined);
    const rowA = page.locator(`button[data-rek="${gear.a}"]`);
    const rowShown = await rowA.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false);
    await rowA.dispatchEvent('click', undefined, { timeout: 2000 }).catch(() => undefined);
    await sleep(300);
    const after = await mods(gear.a);
    const starsAfter = await page.evaluate(() => window.__game.state().player.gwiazdki);
    // the item is refused on this planet now: its row carries no button, the other rzadki still has one; the wycofany row has none
    const refusedNoBtn = (await page.locator(`button[data-rek="${gear.a}"]`).count()) === 0;
    const otherBtn = (await page.locator(`button[data-rek="${gear.b}"]`).count()) === 1;
    const badNoBtn = (await page.locator(`button[data-rek="${gear.bad}"]`).count()) === 0;
    const afterRefusal = await mods(gear.a);
    const diff = before && after ? after.mods !== before.mods || after.affixes.join() !== before.affixes.join() : false;
    check(
      'S18 reklamacja: the Sklep re-rolls the item (one entry on its record, the purse pays); the row then has no button, the wycofany one never had',
      rowShown && diff && after.n === before.n + 1 && starsAfter < gear.stars && refusedNoBtn && otherBtn && badNoBtn && afterRefusal?.n === after.n,
      JSON.stringify({ rowShown, before, after, starsAfter, gearStars: gear.stars, refusedNoBtn, otherBtn, badNoBtn }),
    );
    await page.locator('.ps-close').locator('visible=true').first().click({ timeout: 800 }).catch(() => undefined);
    await sleep(200);

    // a rare drop by post: named elites are slain in a run until an awizo is filed (seeded stream, bounded)
    await page.evaluate(() => window.__game.start(23, { pageCount: 3 }));
    await sleep(500);
    const post = await page.evaluate(() => {
      const g = window.__game;
      const s = g.state();
      s.player.hp = s.player.hpMax = 1e9;
      s.player.gwiazdki = Math.max(s.player.gwiazdki, 60);
      let kills = 0;
      while ((s.player.awizos ?? []).length === 0 && kills < 60) {
        const id = g.enemies.spawnNamed('urzadzenia', 'pilny');
        for (const t of ['regulaminowy', 'mechaniczny', 'egzystencjalny']) g.enemies.hit(id, t, 1e7);
        g.enemies.clear();
        s.pickups.length = 0;
        kills++;
      }
      const a = (s.player.awizos ?? [])[0];
      return { kills, n: a?.n ?? 0, tier: a?.item.tier ?? null, number: a?.item.number ?? 0, bag: s.player.inventory.length };
    });
    check('S18 przesyłka: a drop is filed as an awizo, not put in the bag', post.n > 0 && post.number === post.n, JSON.stringify(post));
    // Zakończ keeps the bookmark and the parcel on its page; another ticket gives the first up and the parcel goes to the base,
    // where Odbierz at the paczkomat takes 15 gwiazdek and puts it in the bag
    await page.evaluate(() => window.__game.endTicket());
    await page.evaluate(() => window.__game.start(24, { pageCount: 3 }));
    await sleep(300);
    await page.evaluate(() => window.__game.startBase(7));
    await sleep(900);
    const pre = await page.evaluate((n) => {
      const g = window.__game;
      const p = g.state().player;
      p.gwiazdki = Math.max(p.gwiazdki, 60);
      return { waiting: (p.awizos ?? []).some((a) => a.n === n), stars: p.gwiazdki };
    }, post.n);
    check('S18 przesyłka: the awizo is kept after the ticket', pre.waiting, JSON.stringify(pre));
    await page.evaluate(() => window.__game.station('paczkomat'));
    const card = page.locator(`[data-awizo="${post.n}"]`);
    const cardShown = await card.waitFor({ state: 'visible', timeout: 3000 }).then(() => true, () => false);
    await card.click().catch(() => undefined);
    await sleep(250);
    const got = await page.evaluate((n) => {
      const p = window.__game.state().player;
      return { stars: p.gwiazdki, waiting: (p.awizos ?? []).some((a) => a.n === n), inBag: p.inventory.some((i) => i.number === n) };
    }, post.n);
    check('S18 paczkomat: Odbierz at the base takes 15 gwiazdek and the posted item enters the bag', cardShown && got.inBag && !got.waiting && got.stars === pre.stars - 15, JSON.stringify({ cardShown, got, pre }));
    await page.locator('.paczkomat-sheet .ps-close').first().click().catch(() => undefined);
    await sleep(200);

    // the bin: the wycofany item is refused (still in the bag, a footnote says why), a plain one goes
    await page.evaluate(() => window.__game.startBase(7));
    await sleep(700);
    const badNum = gear.bad;
    await page.evaluate(() => window.__game.openInventory());
    await sleep(500);
    const binTap = async (num) => {
      await page.evaluate((n) => {
        const plate = [...document.querySelectorAll('.inv-plate')].find((pl) => pl.textContent?.includes(`Ryc. ${n}.`));
        if (plate && !plate.classList.contains('open')) plate.querySelector('.inv-row')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, num);
      await sleep(250);
      return page.evaluate((n) => {
        const plate = [...document.querySelectorAll('.inv-plate.open')].find((pl) => pl.textContent?.includes(`Ryc. ${n}.`));
        const btn = [...(plate?.querySelectorAll('.inv-actions .ps-btn') ?? [])].find((b) => b.textContent?.startsWith('Do kosza'));
        btn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return btn !== undefined;
      }, num);
    };
    const tapped = await binTap(badNum);
    await sleep(300);
    const binAsk = await page.locator('.inv-ask').count();
    const stillThere = await page.evaluate((n) => window.__game.state().player.inventory.some((i) => i.number === n), badNum);
    const notes = await page.evaluate(() => window.__game.notes());
    check(
      'S18 kosz: a wycofany z obiegu item is refused (no confirmation, still in the bag, the Asystent says it can only be dropped)',
      tapped && binAsk === 0 && stillThere && JSON.stringify(notes).includes('wycofany'),
      JSON.stringify({ tapped, binAsk, stillThere, notes }),
    );
    // control: a plain rzadki asks for confirmation (the refusal above is the wycofany rule, not a dead button)
    await binTap(gear.b);
    await sleep(250);
    check('S18 kosz: a plain rzadki item asks for confirmation', (await page.locator('.inv-ask').count()) === 1);
    await page.locator('.ps-close').locator('visible=true').first().click({ timeout: 800 }).catch(() => undefined);
    await sleep(200);
    await page.evaluate(() => window.__game.startBase());
    await sleep(700);
    log(`S18 leg wall time ${Date.now() - t18} ms (pinned clock)`);
  }
  // the board: accept from the sheet, finish by the hook, report from the sheet; stars and the stamped card
  await page.evaluate(() => window.__game.station('tablica'));
  await page.locator('[data-bq=accept]').first().waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
  const stars0 = await page.evaluate(() => window.__game.state().player.gwiazdki);
  const qid = await page.locator('[data-bq=accept]').first().getAttribute('data-quest').catch(() => null);
  await page.locator('[data-bq=accept]').first().click().catch(() => undefined);
  await sleep(200);
  const takenUi = await page.locator(`[data-quest="${qid}"] [data-bq=drop]`).count();
  const fin = await page.evaluate((id) => window.__game.quests.finish(id), qid);
  await page.locator('.ps-close').first().click().catch(() => undefined);
  await sleep(200);
  await page.evaluate(() => window.__game.station('tablica'));
  await page.locator(`[data-bq=report][data-quest="${qid}"]`).waitFor({ state: 'visible', timeout: 3000 }).catch(() => undefined);
  await page.locator(`[data-bq=report][data-quest="${qid}"]`).click().catch(() => undefined);
  await sleep(200);
  const board = await page.evaluate((id) => ({
    stars: window.__game.state().player.gwiazdki,
    stamped: document.querySelector(`[data-quest="${id}"] .bq-stamp`) !== null,
    active: window.__game.quests.active().some((a) => a.id === id),
  }), qid);
  await page.locator('.ps-close').first().click().catch(() => undefined);
  check('tablica: accept on the board, finish, report: ZAŁATWIONO stamped, stars paid, off the list', qid !== null && takenUi === 1 && fin && board.stamped && board.stars > stars0 && !board.active, JSON.stringify({ qid, takenUi, fin, stars0, board }));
  const quest = await page.evaluate(() => {
    const q = window.__game.quests;
    const s = window.__game.state();
    const stars0 = s.player.gwiazdki;
    const done0 = q.done();
    const id = q.accept(q.offers()[0]?.id ?? 'kill');
    const taken = q.active().length;
    if (id) q.finish(id);
    const reported = id ? q.report(id) : false;
    return { id, taken, reported, done: q.done() - done0, stars: s.player.gwiazdki - stars0, left: q.active().length };
  });
  check('side ticket: taken from the board, reported done, pays stars and leaves the list', quest.id !== null && quest.taken >= 1 && quest.reported && quest.done === 1 && quest.stars > 0 && quest.left === quest.taken - 1, JSON.stringify(quest));

  await page.evaluate(() => window.__game.start(12, { heroId: 'nalesnik' }));
  await sleep(1400);
  await settle(); // the regulamin sheet of a fresh run holds the clock until it is accepted
  const nal = await page.evaluate(async () => {
    const g = window.__game;
    const s = g.state();
    const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const disc = () => document.querySelector('#world > g[data-kind="player"] [data-part="disc"]');
    const pores = () => document.querySelector('#world > g[data-kind="player"] [data-part="pores"]');
    g.enemies.clear();
    g.placePlayer(600, 800);
    s.player.hp = s.player.hpMax = 1e9;
    await sleep(300);
    const shown = () => (disc() ? disc().style.display !== 'none' : null);
    const standing = disc()?.getAttribute('transform') ?? null;
    const standingShown = shown();
    // walk: the disc stands on its edge (the lying disc hidden), the craters turn
    s.player.target = { x: 1000, y: 800 };
    const tfs = new Set();
    const rolls = new Set();
    for (let i = 0; i < 40; i++) {
      await raf();
      tfs.add(disc()?.getAttribute('transform'));
      rolls.add(pores()?.getAttribute('transform'));
    }
    const walking = disc()?.getAttribute('transform') ?? null;
    const walkingShown = shown();
    s.player.target = null;
    await sleep(800);
    const flat = disc()?.getAttribute('transform') ?? null;
    const flatShown = shown();
    // the flip of the auto-attack
    const [id] = g.enemies.spawnFamily('urzadzenia', 1);
    const e = s.enemies.find((x) => x.id === id);
    e.x = s.player.x + 44;
    e.y = s.player.y;
    e.home = { x: e.x, y: e.y };
    e.hp = e.hpMax = 1e9;
    e.attackTimer = 99;
    await sleep(700);
    const flips = [];
    let slap = 0;
    g.attack('player');
    const t0 = performance.now();
    while (performance.now() - t0 < 300) {
      await raf();
      const m = /scale\(([-\d.]+) ([-\d.]+)\)/.exec(disc()?.getAttribute('transform') ?? '');
      if (m) flips.push(Number(m[2]));
      slap = Math.max(slap, document.querySelectorAll('#fx .attack-ink').length);
    }
    return { standing, walking, flat, standingShown, walkingShown, flatShown, tfs: tfs.size, rolls: rolls.size, minFlip: Math.min(...flips), maxFlip: Math.max(...flips), slap };
  });
  // ART-2 (2026-11-30): the lying disc is its own part, translated to the ground and unscaled at rest; rolling hides it and shows the
  // disc on its edge, whose craters (`pores`) turn
  const lying = (tf) => /^translate\(0 [\d.]+\)$/.test(tf ?? '');
  check('nalesnik: standing it lies flat, the full disc', lying(nal.standing) && lying(nal.flat) && nal.standingShown === true && nal.flatShown === true, JSON.stringify(nal));
  check('nalesnik: walking it stands on its edge and the craters turn', nal.walkingShown === false && nal.rolls > 5, JSON.stringify(nal));
  check('nalesnik: the auto-attack turns the disc over (vertical scale passes through negative to 1) with an ink slap', nal.minFlip < -0.5 && nal.maxFlip > 0.9 && nal.slap >= 1, JSON.stringify(nal));
  const skills = await page.evaluate(async () => {
    const g = window.__game;
    const s = g.state();
    const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    g.enemies.clear();
    s.page.obstacles.length = 0; // nothing for the roll to bounce off
    g.placePlayer(600, 800);
    const ids = g.enemies.spawnFamily('urzadzenia', 3);
    ids.forEach((id, i) => {
      const e = s.enemies.find((x) => x.id === id);
      e.x = 680 + i * 40;
      e.y = 800 + (i - 1) * 14;
      e.home = { x: e.x, y: e.y };
      e.hp = e.hpMax = 1e9;
    });
    await new Promise((r) => setTimeout(r, 600));
    const out = {};
    out.orbita = g.aimCast(1, { kind: 'kierunek', dx: 1, dy: 0 });
    await new Promise((r) => setTimeout(r, 700));
    out.satellite = s.hero.orbit !== null;
    out.gravity = g.hero.cast(2) && s.hero.gravity !== null;
    await new Promise((r) => setTimeout(r, 300));
    out.flag = g.aimCast(3, { kind: 'wskazanie', x: s.player.x + 100, y: s.player.y }) && s.zones.some((z) => z.variant === 'wniosek');
    await raf();
    await raf();
    out.flagDrawn = document.querySelectorAll('#world .zone-wniosek').length;
    return out;
  });
  check('nalesnik: Orbita rolls and catches a satellite, Grawitacja pulls, Wniosek plants one flag that is drawn', skills.orbita && skills.satellite && skills.gravity && skills.flag && skills.flagDrawn === 1, JSON.stringify(skills));
  await shot('16-nalesnik-skills');

  // ---------- 6e. every hero casts every skill (S1 registry) ----------
  const castAll = {};
  for (const [i, id] of ['pralka', 'konsultant', 'petlowiec', 'kartograf', 'nalesnik'].entries()) {
    await page.evaluate((a) => window.__game.start(30 + a.i, { heroId: a.id }), { i, id });
    await sleep(300);
    // a law may open its banner on the first page: answer it as the player would
    if (await page.evaluate(() => window.__game.state().modal === 'cookies')) await page.locator('.cookie button').last().click({ timeout: 3000 });
    castAll[id] = await page.evaluate(() => {
      const g = window.__game;
      const s = g.state();
      g.enemies.clear();
      s.player.hp = s.player.hpMax = 1e9;
      s.hero.pendingLevels = 0;
      g.placePlayer(600, 800);
      g.hero.spawn(6);
      const st0 = s.status;
      const ids = g.hero.info().skillIds;
      for (let k = 3; k < ids.length; k++) g.hero.installSkill(k); // a filled hero (S19) has up to eleven
      const out = { hero: g.hero.info().heroId, cast: [], cd: [], st0, st1: s.status, n: ids.length };
      out.para = [];
      // every skill with each of its three paragraphs (S2): the patched cast fires and starts a cooldown too
      for (const n of [1, 2, 3]) {
        for (let k = 0; k < ids.length; k++) {
          // a step back (Przerwa techniczna) or a throw moves the hero or the crowd: every cast starts from the same spot with a crowd in reach
          g.enemies.clear();
          g.placePlayer(600, 800);
          g.hero.spawn(6);
          g.hero.assignPad(1, k);
          if (!g.hero.setParagraph(ids[k], n, true)) out.para.push(`${ids[k]}:${n}`);
          for (const e of s.enemies) e.hp = e.hpMax = 1e9;
          s.hero.cd.fill(0); // the previous skill's cooldown is not what is tested
          const ok = g.hero.cast(1);
          if (!ok && !out.why) out.why = { k, n, pend: s.hero.pendingLevels, off: g.hero.info().offer, lvl: s.player.level, t: s.time, status: s.status, modal: s.modal, phase: s.phase, bot: s.law.botTime, cd: [...s.hero.cd], pads: [...s.hero.pads], ranks: [...s.hero.ranks] };
          out.cast.push(ok);
          out.cd.push(g.hero.info().cd[k] > 0);
          g.advance(0.5);
        }
      }
      out.active = g.hero.info().paragraphs;
      return out;
    });
    const r = castAll[id];
    check(`${id}: all ${r.n} skills cast and start a cooldown with § 1, § 2 and § 3`, r.hero === id && r.n >= 5 && r.cast.length === 3 * r.n && r.cast.every(Boolean) && r.cd.every(Boolean) && r.para.length === 0 && r.active.length === r.n && r.active.every((n) => n === 3), JSON.stringify(r));
  }
  await shot('16b-every-hero-cast');

  // ---------- 6e3. S19/S20/S21: every ultimate of Pralka, Konsultant, Petlowiec, Kartograf and Nalesnik (the slot's and ultimates 2 and 3) in all three paragraphs casts, runs and ends ----------
  for (const [i, h] of [
    { id: 'pralka', ults: ['pelnyCykl', 'uznanieOsobowosci', 'reklamacja'] },
    { id: 'konsultant', ults: ['przekazanie', 'koniecKolejki', 'ankieta'] },
    { id: 'petlowiec', ults: ['zebranie', 'cofniecie', 'przedwczesny'] },
    { id: 'kartograf', ults: ['mapaOstateczna', 'skreslenie', 'pomiarKontrolny'] },
    { id: 'nalesnik', ults: ['decyzjaKomisji', 'zderzenie', 'pelnia'] },
  ].entries()) {
    await page.evaluate((a) => window.__game.start(50 + a.i, { heroId: a.id, lawId: 'grawitacja' }), { i, id: h.id }); // a law that opens a banner mid-leg would hold the clock
    await sleep(300);
    if (await page.evaluate(() => window.__game.state().modal === 'cookies')) await page.locator('.cookie button').last().click({ timeout: 3000 });
    const res = await page.evaluate((ults) => {
      const g = window.__game;
      const s = g.state();
      const out = [];
      s.hero.pendingLevels = 0;
      g.setLevel(40);
      for (const u of ults) {
        for (const n of [1, 2, 3]) {
          g.enemies.clear();
          g.placePlayer(600, 800);
          g.hero.spawn(6);
          for (const e of s.enemies) e.hp = e.hpMax = 1e9;
          s.hero.ultimateId = u;
          s.hero.ult = { para: n, active: [], idle: 0 };
          s.law.botTime = 0; // the page's law (the bot answers for a few seconds) forbids casts; the ultimate itself is what this leg asks about
          s.player.statuses.length = 0; // the previous cast's crowd may have laid a status on him: this leg asks whether the ultimate itself casts
          s.player.hp = s.player.hpMax = 1e9;
          g.fillMeter(1);
          const cast = g.castUltimate();
          const during = g.ultimateInfo();
          // an ultimate that recomputes his stats (Uznanie osobowości) sets racja back to the real maximum: the leg keeps him alive
          // second by second, or the crowd of six would kill him mid-leg and the death slip would hold the next cast
          for (let k = 0; k < 10; k++) {
            g.advance(1);
            s.player.hp = s.player.hpMax = 1e9;
          }
          const after = g.ultimateInfo();
          const why = cast ? undefined : { st: s.player.statuses.map((x) => x.kind), modal: s.modal, status: s.status, phase: s.phase, bot: s.law.botTime, lvl: s.player.level, ready: g.ultimateInfo().ready, act: g.ultimateInfo().active, open: [...document.querySelectorAll('#ui > *:not(.hidden)')].map((x) => x.className).filter((c) => /sheet|pop|form|sk-|upd/.test(c)), pending: s.hero.pendingLevels };
          out.push({ u, n, cast, why, ran: during.active.includes(u), ended: after.active.length === 0, meter: after.meter });
        }
      }
      return out;
    }, h.ults);
    check(`${h.id}: all three ultimates cast and end with § 1, § 2 and § 3`, res.length === 9 && res.every((r) => r.cast && r.ran && r.ended && r.meter === 0), JSON.stringify(res.filter((r) => !(r.cast && r.ran && r.ended && r.meter === 0))));
  }

  // ---------- 6e4. S20: Petlowiec's Opóźnienie brackets the HUD racja line; Cofnięcie zgłoszenia strikes the slip's last footnote ----------
  {
    await page.evaluate(() => window.__game.start(60, { heroId: 'petlowiec', lawId: 'grawitacja' }));
    await sleep(300);
    if (await page.evaluate(() => window.__game.state().modal === 'cookies')) await page.locator('.cookie button').last().click({ timeout: 3000 });
    const pre = await page.evaluate(() => {
      const g = window.__game;
      const s = g.state();
      g.enemies.clear();
      s.player.hp = s.player.hpMax = 1e6;
      s.hero.pendingLevels = 0;
      g.setLevel(40);
      const k = g.hero.info().skillIds.indexOf('opoznienie');
      s.hero.ranks[k] = Math.max(1, s.hero.ranks[k] ?? 0);
      g.hero.assignPad(1, k);
      s.hero.cd.fill(0);
      s.law.botTime = 0;
      return { k, cast: g.hero.cast(1) };
    });
    await sleep(250); // the HUD is patched on the render frames
    const bracket = await page.evaluate(() => document.querySelector('.hud .racja path.bracket')?.getAttribute('d') ?? '');
    await shot('16c-opoznienie-bracket');
    check('S20 petlowiec: Opóźnienie draws a bracket on the HUD racja line while it logs', pre.cast === true && bracket.startsWith('M'), JSON.stringify({ pre, bracket }));
    const struck = await page.evaluate(() => {
      const g = window.__game;
      const s = g.state();
      g.advance(8); // Opóźnienie is over and paid
      const before = document.querySelectorAll('.foot .fn.struck').length;
      const notes = document.querySelectorAll('.foot .fn').length;
      g.enemies.clear();
      g.hero.spawn(3);
      s.hero.ultimateId = 'cofniecie';
      s.hero.ult = { para: 1, active: [], idle: 0 };
      s.law.botTime = 0;
      g.fillMeter(1);
      const cast = g.castUltimate();
      return { notes, before, cast, after: document.querySelectorAll('.foot .fn.struck').length, last: document.querySelector('.foot .fn:last-child')?.classList.contains('struck') ?? false };
    });
    await sleep(250);
    await shot('16d-cofniecie-struck-note');
    const bracketAfter = await page.evaluate(() => document.querySelector('.hud .racja path.bracket')?.getAttribute('d') ?? '');
    check('S20 petlowiec: the bracket is gone once Opóźnienie is paid', bracketAfter === '', JSON.stringify({ bracketAfter }));
    check('S20 petlowiec: Cofnięcie zgłoszenia strikes the last footnote on the slip', struck.cast && struck.notes > 0 && struck.after === struck.before + 1 && struck.last, JSON.stringify(struck));
  }

  // ---------- 6e5. S21: Nalesnik's Zaokrąglenie § 3 lies him flat: an enemy shot skims off (costs 1 racja) and Pory (passive 8) returns 0.3x to its sender ----------
  {
    await page.evaluate(() => window.__game.start(61, { heroId: 'nalesnik', lawId: 'grawitacja' }));
    await sleep(300);
    if (await page.evaluate(() => window.__game.state().modal === 'cookies')) await page.locator('.cookie button').last().click({ timeout: 3000 });
    const r = await page.evaluate(() => {
      const g = window.__game;
      const s = g.state();
      g.enemies.clear();
      s.hero.pendingLevels = 0;
      g.setLevel(40);
      g.placePlayer(600, 800);
      const k = g.hero.info().skillIds.indexOf('zaokraglenie');
      g.hero.installSkill(k);
      g.hero.assignPad(1, k);
      const para = g.hero.setParagraph('zaokraglenie', 3, true);
      s.hero.upgrades['passive8'] = 1;
      s.hero.cd.fill(0);
      s.law.botTime = 0;
      s.player.statuses.length = 0;
      s.player.hp = s.player.hpMax = 1e6;
      const cast = g.hero.cast(1);
      g.hero.spawn(1);
      const e = s.enemies[0];
      if (!e) return { para, cast, enemy: false };
      e.hp = e.hpMax = 1e6;
      e.x = s.player.x + 300;
      e.y = s.player.y;
      const hp0 = s.player.hp;
      s.projectiles.push({ kind: 'projectile', id: 900000001, x: s.player.x + 4, y: s.player.y, r: 5, vx: 0, vy: 0, ttl: 1, damage: 500, damageType: 'mechaniczny', owner: 'enemy', from: e.id });
      g.advance(0.05);
      return { para, cast, enemy: true, flat: s.player.flat === true, cost: hp0 - s.player.hp, returned: 1e6 - e.hp, left: s.projectiles.some((x) => x.id === 900000001) };
    });
    await sleep(200);
    await shot('16e-nalesnik-flat');
    check('S21 nalesnik: Zaokrąglenie § 3 lies him flat, a 500 shot costs him 1 racja and Pory answers its sender', r.para && r.cast && r.enemy && r.flat && r.cost === 1 && r.returned > 0 && !r.left, JSON.stringify(r));
  }

  // ---------- 6e2. S19: Konsultant's Wstrzymanie oplat cuts the in-run kiosk's service fee (20% -> 14% after three asks) ----------
  {
    await page.evaluate(() => window.__game.start(41, { heroId: 'konsultant' }));
    await sleep(300);
    if (await page.evaluate(() => window.__game.state().modal === 'cookies')) await page.locator('.cookie button').last().click({ timeout: 3000 });
    const pre = await page.evaluate(() => {
      const g = window.__game;
      const s = g.state();
      g.enemies.clear();
      s.player.hp = s.player.hpMax = 1e9;
      s.hero.pendingLevels = 0;
      s.player.gwiazdki = 5000;
      s.hero.upgrades['passive10'] = 1;
      const k = g.hero.info().skillIds.indexOf('pomoc');
      g.hero.assignPad(1, k);
      let asked = 0;
      for (let i = 0; i < 3; i++) {
        s.hero.cd.fill(0);
        if (g.hero.cast(1)) asked++;
        g.advance(0.2);
      }
      s.law.officeOpen = true; // a clause may have shut the office or sent the bot: the fee is what is tested
      s.law.botTime = false;
      return { k, asked, opened: g.openKiosk() };
    });
    await page.locator('.sk-buy button').first().click({ timeout: 3000 }).catch(() => undefined);
    await sleep(200);
    const fee = await page.evaluate(() => {
      const row = document.querySelector('.sk-checkout tr.fee');
      const total = document.querySelector('.sk-checkout tr.total td:last-child')?.textContent ?? '';
      const price = document.querySelector('.sk-checkout tr:first-child td:last-child')?.textContent ?? '';
      return { label: row?.querySelector('td')?.textContent ?? '', fee: row?.querySelector('td:last-child')?.textContent ?? '', total, price };
    });
    const p = Number(fee.price);
    check(
      'S19 Konsultant passive 10: three asks cut the kiosk fee to 14% and the checkout total follows',
      pre.asked === 3 && pre.opened === 'sheet' && fee.label.includes('14') && p > 0 && Math.abs(Number(fee.fee) - p * 0.14) < 1 && Number(fee.total) === p + Number(fee.fee),
      JSON.stringify({ pre, fee }),
    );
    await page.locator('.ps-close').locator('visible=true').first().click({ timeout: 800 }).catch(() => undefined);
    await sleep(200);
  }

  // ---------- 6f. Konfiguracja and the Karta uprawnień (S4): a pad and a column changed at the desk hold in the run and after a reload ----------
  await page.evaluate(() => window.__game.startBase());
  await sleep(700);
  await page.evaluate(() => window.__game.station('biurko'));
  await page.locator('[data-desk=konfiguracja]').click({ timeout: 3000 });
  await page.locator('.kf-sheet .kf-row').first().waitFor({ state: 'visible', timeout: 3000 });
  const lo0 = await page.evaluate(() => window.__game.loadoutInfo());
  const kfRow = await page.evaluate(() => [...document.querySelectorAll('.kf-sheet .kf-row')].find((r) => !r.classList.contains('off') && !r.querySelector('.kf-pad.on[data-pad="1"]'))?.dataset.skill);
  await page.locator(`.kf-sheet .kf-row[data-skill="${kfRow}"] .kf-pad[data-pad="1"]`).click({ timeout: 3000 });
  if ((await page.locator('.kf-sheet .kf-spec.on').count()) > 0) await page.locator('.kf-sheet .kf-spec.on').click({ timeout: 3000 }); // start from no column
  const kfSpec = await page.evaluate(() => [...document.querySelectorAll('.kf-sheet .kf-spec')].find((b) => parseInt(b.querySelector('.kf-spec-n').textContent, 10) >= 2)?.dataset.spec);
  await page.locator(`.kf-sheet .kf-spec[data-spec="${kfSpec}"]`).click({ timeout: 3000 });
  await sleep(300);
  const lo1 = await page.evaluate(() => window.__game.loadoutInfo());
  const kfShown = await page.evaluate(() => ({
    slot1: document.querySelector('.kf-sheet .kf-slot[data-slot="1"] .kf-slotv')?.textContent,
    row1: document.querySelector('.kf-sheet .kf-row .kf-pad.on[data-pad="1"]')?.closest('.kf-row')?.querySelector('.kf-name')?.textContent,
    granted: !!document.querySelector('.kf-sheet .kf-cap-line i.granted'),
    pressed: document.querySelector('.kf-sheet .kf-spec.on')?.dataset.spec,
  }));
  check(
    'Konfiguracja: a pad and a column changed at the desk; the run state, the slot line and the capstone line agree',
    lo1 !== null && lo1.pads.join() !== lo0.pads.join() && lo1.specialization === kfSpec && lo1.capstone !== null && kfShown.slot1 === kfShown.row1 && kfShown.granted && kfShown.pressed === kfSpec,
    JSON.stringify({ before: lo0, after: lo1, kfRow, kfSpec, kfShown }),
  );
  await shot('19-konfiguracja-loadout');
  await page.locator('.kf-back').click({ timeout: 3000 });
  await sleep(300);
  // the chart from the desk: stamps on what is held, the chosen column's capstone granted
  await page.locator('[data-desk=karta]').click({ timeout: 3000 });
  await page.locator('.kt-sheet .kt-col').first().waitFor({ state: 'visible', timeout: 3000 });
  const kt = await page.evaluate((spec) => ({
    cols: document.querySelectorAll('.kt-sheet .kt-col').length,
    approved: [...document.querySelectorAll('.kt-sheet .kt-node.skill[data-state=granted] .kt-stamp')].filter((n) => /ZATWIERDZONO/.test(n.textContent)).length,
    gated: document.querySelectorAll('.kt-sheet .kt-node[data-state=gated] .kt-gate').length,
    cap: document.querySelector(`.kt-sheet .kt-cap[data-capstone="${spec}"]`)?.classList.contains('granted'),
    caps: document.querySelectorAll('.kt-sheet .kt-cap.granted').length,
    desk: !!document.querySelector('.desk-sheet:not(.hidden)'),
  }), kfSpec);
  check('Karta uprawnień: three columns, ZATWIERDZONO on unlocked skills, one capstone granted (the chosen column), over the hidden desk', kt.cols === 3 && kt.approved >= 3 && kt.cap === true && kt.caps === 1 && !kt.desk, JSON.stringify(kt));
  await shot('20-karta');
  await page.locator('.kt-back').click({ timeout: 3000 });
  await sleep(300);
  check('Wróć from the chart shows the desk again', await page.evaluate(() => !document.querySelector('.kt-sheet') && !!document.querySelector('.desk-sheet:not(.hidden)')));
  await page.locator('.desk-sheet .ps-close').first().click({ timeout: 1500 }).catch(() => undefined);
  await page.evaluate(() => {
    window.__game.acceptTicket();
    window.__game.walkToExit();
  });
  await sleep(1800);
  const lo2 = await page.evaluate(() => ({ phase: window.__game.state().phase, ...window.__game.loadoutInfo() }));
  check('the run starts with the desk loadout: same pads, the capstone in force', lo2.phase === 'run' && lo2.pads.join() === lo1.pads.join() && lo2.capstone === lo1.capstone && lo2.specialization === kfSpec, JSON.stringify(lo2));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__game !== undefined);
  await page.evaluate(() => window.__game.startBase());
  await sleep(700);
  const lo3 = await page.evaluate(() => window.__game.loadoutInfo());
  check('after a reload the character keeps the pads and the column', lo3 !== null && lo3.pads.join() === lo1.pads.join() && lo3.specialization === kfSpec && lo3.capstone === lo1.capstone, JSON.stringify(lo3));

  // ---------- 6g. S5: potwierdzenia, damage numbers, text size, export/import ----------
  await page.evaluate(() => window.__game.start(13, { pageCount: 5, lawId: 'grawitacja' }));
  await sleep(1500);
  await settle();
  // damage numbers: off by default, a digit beside the hit when on
  const dmgOff = await page.evaluate(() => {
    window.__game.hitEnemy();
    return [...document.querySelectorAll('.dmg')].filter((n) => n.style.opacity !== '0').length;
  });
  await page.evaluate(() => window.__game.setSettings({ damageNumbers: true }));
  const dmgOn = await page.evaluate(() => {
    window.__game.hitEnemy();
    return [...document.querySelectorAll('.dmg')].filter((n) => n.style.opacity !== '0').map((n) => n.querySelector('.t-dmg')?.textContent ?? '');
  });
  check('damage numbers: none while off; a handwritten digit beside the hit when on', dmgOff === 0 && dmgOn.length === 1 && /^\d+$/.test(dmgOn[0]), JSON.stringify({ dmgOff, dmgOn }));
  await page.evaluate(() => window.__game.setSettings({ damageNumbers: false }));
  // text size: the step sets --ts on the root
  const ts = await page.evaluate(() => {
    const read = () => getComputedStyle(document.documentElement).getPropertyValue('--ts').trim();
    window.__game.setSettings({ textSize: 2 });
    const big = read();
    window.__game.setSettings({ textSize: 0 });
    return { big, normal: read() };
  });
  check('text size: the largest step sets --ts 1.3, the first 1', ts.big === '1.3' && ts.normal === '1', JSON.stringify(ts));
  await page.evaluate(() => {
    const s = window.__game.state();
    s.enemies.length = 0;
    window.__game.setHeldPotwierdzenia(0);
  });
  // drop -> heal: hurt, a slip laid 60 units off is pulled in and restores a quarter
  const rc1 = await page.evaluate(() => {
    const g = window.__game;
    const p = g.state().player;
    g.hurtPlayer(Math.round(p.hpMax * 0.5));
    return { hp: p.hp, max: p.hpMax };
  });
  await page.evaluate(() => window.__game.dropPotwierdzenie(60));
  await sleep(900);
  const rc2 = await page.evaluate(() => ({ hp: window.__game.state().player.hp, left: window.__game.state().pickups.filter((k) => k.potwierdzenie).length, held: window.__game.heldPotwierdzenia() }));
  check('potwierdzenie: a dropped slip is pulled in and heals 25% of racja', rc2.left === 0 && rc2.held === 0 && Math.abs(rc2.hp - rc1.hp - Math.round(rc1.max * 0.25)) < 1.5, JSON.stringify({ rc1, rc2 }));
  // full -> held
  await page.evaluate(() => {
    const p = window.__game.state().player;
    p.hp = p.hpMax;
    window.__game.dropPotwierdzenie(60);
  });
  await sleep(900);
  const held1 = await page.evaluate(() => ({ held: window.__game.heldPotwierdzenia(), slips: document.querySelectorAll('.potw-btn .slip').length }));
  check('potwierdzenie: taken at full racja it is held and drawn on the HUD note', held1.held === 1 && held1.slips === 1, JSON.stringify(held1));
  // tap use
  const tap0 = await page.evaluate(() => {
    const g = window.__game;
    const p = g.state().player;
    g.hurtPlayer(Math.round(p.hpMax * 0.4));
    return p.hp;
  });
  await page.locator('.potw-btn').tap({ timeout: 2000 });
  await sleep(200);
  const tap1 = await page.evaluate(() => ({ hp: window.__game.state().player.hp, held: window.__game.heldPotwierdzenia() }));
  check('potwierdzenie: a tap on the note uses the held slip and heals', tap1.held === 0 && tap1.hp > tap0, JSON.stringify({ tap0, ...tap1 }));
  // auto-use below 15%
  const auto = await page.evaluate(() => {
    const g = window.__game;
    const p = g.state().player;
    p.hp = p.hpMax;
    g.setHeldPotwierdzenia(3);
    const notes0 = g.notes().length;
    g.hurtPlayer(Math.round(p.hpMax * 0.9));
    return { held: g.heldPotwierdzenia(), hp: p.hp, max: p.hpMax, notes: g.notes().length - notes0 };
  });
  await sleep(200);
  const stackShown = await page.evaluate(() => ({ slips: document.querySelectorAll('.potw-btn .slip').length, count: document.querySelector('.potw-btn .count')?.textContent ?? '' }));
  check('potwierdzenie: a blow that would leave under 15% uses one first, with a footnote', auto.held === 2 && auto.hp > 0 && auto.notes >= 1, JSON.stringify(auto));
  check('potwierdzenie: two held read as two drawn slips and a typed count', stackShown.slips === 2 && stackShown.count.includes('2'), JSON.stringify(stackShown));
  await shot('21-potwierdzenia');
  // the bug line on the pause sheet
  await page.evaluate(() => window.__game.pause());
  await sleep(300);
  check('pause: "Zgłoś problem z grą" is on the sheet', (await page.locator('[data-pause=report]').count()) === 1);
  await page.evaluate(() => window.__game.resume());
  // export -> import equality: the archive read back replaces the save and exports the same
  await page.evaluate(() => window.__game.startBase());
  await sleep(700);
  const arch = await page.evaluate(() => {
    const g = window.__game;
    const a = g.exportArchive();
    g.setSettings({ textSize: 1 }); // the save moves on after the export
    const changed = g.meta().settings.textSize;
    const ok = g.importArchive(a);
    const b = g.exportArchive();
    const refused = g.importArchive('{"kind":"other"}');
    const ma = JSON.parse(a).meta;
    const mb = JSON.parse(b).meta;
    const keys = (x, y, pre) => Object.keys({ ...x, ...y }).flatMap((k) => (JSON.stringify(x?.[k]) === JSON.stringify(y?.[k]) ? [] : x?.[k] && typeof x[k] === 'object' && !Array.isArray(x[k]) ? keys(x[k], y?.[k], `${pre}${k}.`) : [`${pre}${k}: ${JSON.stringify(x?.[k])?.slice(0, 60)} -> ${JSON.stringify(y?.[k])?.slice(0, 60)}`]));
    const differ = keys(ma, mb, '');
    return { ok, refused, changed, same: differ.length === 0, differ, screen: g.screen(), ts: g.meta().settings.textSize ?? 0, desk: !!document.querySelector('.desk-sheet') };
  });
  check('archive: export -> import gives back the same save, the base is printed again with the desk open; a foreign file is refused', arch.ok && !arch.refused && arch.same && arch.changed === 1 && arch.ts === 0 && arch.screen === 'baza' && arch.desk, JSON.stringify(arch));
  await page.locator('.desk-sheet .ps-close').first().click({ timeout: 1500 }).catch(() => undefined);

  // ---------- 6h. S6: the roster settles a held run, a second case file keeps its own progress, the archive moves an item ----------
  await page.evaluate(() => window.__game.start(17, { pageCount: 5 }));
  await sleep(1500);
  await settle();
  const r0 = await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    window.__keep = s;
    g.setLevel(4); // a level the new file must not share
    return { level: s.player.level, ticket: s.ticket.number, opened: g.openTunnel() };
  });
  const rHeld = await page.evaluate(() => window.__game.enterTunnel());
  await sleep(500);
  await page.evaluate(() => window.__game.station('biurko'));
  await toRoster(page);
  await page.locator('.roster .rs-case').first().waitFor({ state: 'visible', timeout: 3000 });
  const r1 = await page.evaluate(() => {
    const g = window.__game;
    return { screen: g.screen(), state: g.state() === null, bm: g.meta().bookmark?.ticketNumber ?? null, back: g.returnFromTunnel(), files: document.querySelectorAll('.roster .rs-case').length, active: document.querySelector('.roster .rs-case.active')?.dataset.case ?? null };
  });
  check('the roster opens from Wyjdź on the pause sheet over a held run: the run is settled with a bookmark, nothing stays live or held', r0.opened && rHeld && r1.screen === 'profile' && r1.state && r1.bm === r0.ticket && !r1.back && r1.files >= 1 && r1.active !== null, JSON.stringify({ r0, rHeld, r1 }));
  await shot('21-roster');
  await page.locator('[data-roster=new]').click({ timeout: 3000 });
  await page.locator('button.choose').locator('visible=true').first().waitFor({ timeout: 3000 });
  await page.locator('button.choose').locator('visible=true').last().click({ timeout: 3000 });
  await page.waitForFunction(() => window.__game.screen() === 'baza', null, { timeout: 5000 }).catch(() => undefined);
  await sleep(500);
  const r2 = await page.evaluate(() => {
    const m = window.__game.meta();
    return { screen: window.__game.screen(), files: m.characters.length, active: m.activeCharacterId, level: m.character?.level ?? 0, bag: m.character?.inventory.length ?? -1, bm: !!m.bookmark };
  });
  check('a new case file starts at level 1 with an empty bag and no bookmark, and becomes the active one', r2.screen === 'baza' && r2.files === r1.files + 1 && r2.active !== r1.active && r2.level === 1 && r2.bag === 0 && !r2.bm, JSON.stringify(r2));
  await page.evaluate(() => window.__game.station('biurko'));
  await toRoster(page);
  await page.locator(`.roster .rs-case[data-case="${r1.active}"] [data-roster=open]`).click({ timeout: 3000 });
  await page.waitForFunction(() => window.__game.screen() === 'baza', null, { timeout: 5000 }).catch(() => undefined);
  await sleep(500);
  const r3 = await page.evaluate(() => {
    const m = window.__game.meta();
    return { active: m.activeCharacterId, level: m.character?.level ?? 0, bm: m.bookmark?.ticketNumber ?? null, files: m.characters.length };
  });
  check('opening the first file again gives back its level and its bookmark; the new file stays in the roster', r3.active === r1.active && r0.level === 4 && r3.level === r0.level && r3.bm === r0.ticket && r3.files === r2.files, JSON.stringify({ r0, r3 }));
  // the archive: an item of the bag goes to the personal archive and the live bag follows
  await page.evaluate(() => window.__game.giveItem?.());
  await page.evaluate(() => window.__game.station('biurko'));
  await page.locator('[data-desk=archiwum]').click({ timeout: 3000 });
  await page.locator('.ar-sheet').waitFor({ state: 'visible', timeout: 3000 });
  const a0 = await page.evaluate(() => ({ bag: window.__game.state().player.inventory.length, personal: document.querySelectorAll('.ar-sheet .ar-sec[data-place=personal] .ar-cell[data-uid]').length }));
  if (a0.bag > 0) {
    await page.locator('.ar-sheet .ar-sec[data-place=bag] .ar-cell[data-uid]').first().click({ timeout: 3000 });
    await page.locator('.ar-sheet .ar-move[data-to=personal]').click({ timeout: 3000 });
    await sleep(300);
  }
  const a1 = await page.evaluate(() => ({ bag: window.__game.state().player.inventory.length, stored: window.__game.meta().character?.inventory.length ?? -1, personal: document.querySelectorAll('.ar-sheet .ar-sec[data-place=personal] .ar-cell[data-uid]').length }));
  check('Archiwum: an item moved from the bag to the personal archive leaves the live bag and the stored one', a0.bag > 0 && a1.bag === a0.bag - 1 && a1.stored === a1.bag && a1.personal === a0.personal + 1, JSON.stringify({ a0, a1 }));
  // personal -> shared: the shared archive is the one the other case file sees too
  const sh0 = await page.evaluate(() => window.__game.meta().sharedArchive?.length ?? -1);
  await page.locator('.ar-sheet .ar-sec[data-place=personal] .ar-cell[data-uid]').first().click({ timeout: 3000 });
  await page.locator('.ar-sheet .ar-move[data-to=shared]').click({ timeout: 3000 });
  await sleep(300);
  const sh1 = await page.evaluate(() => {
    const m = window.__game.meta();
    return { shared: m.sharedArchive?.length ?? -1, personal: m.characters.find((c) => c.id === m.activeCharacterId)?.archive?.length ?? -1, cells: document.querySelectorAll('.ar-sheet .ar-sec[data-place=shared] .ar-cell[data-uid]').length };
  });
  check('Archiwum: an item moved on to the shared archive is stored there and shown there', a0.bag > 0 && sh1.shared === sh0 + 1 && sh1.cells === sh1.shared, JSON.stringify({ sh0, sh1 }));
  await shot('22-archive');
  await page.locator('.ar-sheet .ps-close').first().click({ timeout: 1500 }).catch(() => undefined);
  await sleep(300);
  await page.locator('.desk-sheet .ps-close').first().click({ timeout: 1500 }).catch(() => undefined);

  // ---------- 6b'. a page gate (S11a): a drawn barrier over the exit corner until its condition holds ----------
  {
    await page.evaluate(() => window.__game.start(11, { pageCount: 4 }));
    await sleep(900);
    const gset = await page.evaluate(() => ({ set: window.__game.gate.set('teczka'), info: window.__game.gate.info(), drawn: document.querySelector('#page [data-obstacle="gate"]') !== null }));
    check('a gate fixture puts a drawn barrier on the exit corner of the page', gset.set && gset.info?.holds === true && gset.info.obstacle && gset.drawn, JSON.stringify(gset));
    await page.evaluate(() => window.__game.gate.approach());
    await sleep(300);
    await shot('gate-held');
    const held = await page.evaluate(() => ({ push: window.__game.gate.push(6), notes: window.__game.notes().map((n) => n.text).join(' ') }));
    check('the barrier holds: the player cannot reach the corner, the page does not turn, the Asystent names the condition', !held.push.turned && held.push.dist > 100 && held.notes.includes('teczki'), JSON.stringify(held));
    const lifted = await page.evaluate(() => {
      const s = window.__game.state();
      const c = { kind: 'teczka', id: 901, x: 300, y: 300, seed: 3, opened: true };
      s.page.content = [...(s.page.content ?? []), c];
      window.__game.advance(0.2);
      return { gate: window.__game.gate.info(), drawn: document.querySelector('#page [data-obstacle="gate"]') !== null, notes: window.__game.notes().map((n) => n.text).join(' ') };
    });
    check('once a teczka is taken the gate lifts: obstacle and drawing gone, a footnote says so', lifted.gate === null && !lifted.drawn && lifted.notes.includes('odblokowano'), JSON.stringify(lifted));
    const through = await page.evaluate(() => window.__game.gate.push(8));
    const askedAt = through.turned || (await pickCard(page));
    check('and the exit corner turns the page', askedAt && (await page.evaluate(() => window.__game.state().pageIndex)) === 1, JSON.stringify(through));
    await sleep(900);
    await page.evaluate(() => window.__game.startBase());
    await sleep(500);
  }

  // ---------- 6c. the campaign (S7): opening card, priority, a closed ticket moves the planet on, free travel ----------
  {
    const cctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await cctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const cp = await cctx.newPage();
    cp.on('pageerror', (e) => problems.push(`campaign pageerror: ${e.message}`));
    await cp.goto(BASE, { waitUntil: 'load' });
    await cp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await cp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await sleep(600);
    if ((await cp.evaluate(() => window.__game.screen())) === 'profile') {
      await cp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
      await sleep(900);
    }
    const first = await cp.evaluate(() => ({ card: document.querySelector('.card-layer')?.dataset.card ?? null, plan: window.__game.state()?.plan ?? null, seen: window.__game.meta().character?.campaign?.cards ?? null }));
    check('campaign: a new case file opens on the opening page, the desk holds the planet 1 campaign ticket, the card is kept as seen', first.card === 'opening' && first.plan?.kind === 'campaign' && first.plan?.planet === 0 && first.seen?.opening === true, JSON.stringify(first));
    await cp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await cp.evaluate(() => window.__game.go('ticket'));
    await cp.locator('.ticket-sheet').waitFor({ state: 'visible', timeout: 3000 });
    const form = await cp.evaluate(() => ({
      planet: document.querySelector('.ticket-sheet .tform .trow .tval')?.textContent ?? '',
      locked: [...document.querySelectorAll('.ticket-sheet .tk-prio')].filter((b) => b.disabled).map((b) => b.dataset.priority),
      travel: document.querySelectorAll('.ticket-sheet .tk-travel').length,
    }));
    check('campaign: the ticket names the planet from the campaign table, Wysoki and Krytyczny are locked at level 1, no travel before the case', /Planeta/.test(form.planet) && form.locked.join() === 'wysoki,krytyczny' && form.travel === 0, JSON.stringify(form));
    await shotOf(cp, 'S7-campaign-ticket');
    await cp.locator('.ticket-sheet .tk-prio[data-priority=niski]').click({ timeout: 2000 });
    await cp.locator('.ticket-sheet button.start').click({ timeout: 2000 });
    await sleep(1400);
    await cp.evaluate(() => window.__game.walkToExit());
    await sleep(2500);
    const inRun = await cp.evaluate(() => ({ screen: window.__game.screen(), plan: window.__game.state()?.plan ?? null }));
    check('campaign: the priority chosen on the form is on the run (RunState.plan)', inRun.screen === 'run' && inRun.plan?.priority === 'niski' && inRun.plan?.planet === 0, JSON.stringify(inRun));
    await cp.evaluate(() => {
      const s = window.__game.state();
      s.victoryAt = s.time;
    });
    await sleep(2500);
    const after = await cp.evaluate(() => ({
      screen: window.__game.screen(),
      campaign: window.__game.meta().character?.campaign ?? null,
      plan: window.__game.state()?.plan ?? null,
      card: document.querySelector('.card-layer')?.dataset.card ?? null,
      history: window.__game.meta().history.length,
    }));
    check('campaign: a completed ticket closes planet 1 once, the save holds it, the next base is planet 2 with its chapter card', after.screen === 'baza' && after.campaign?.current === 1 && after.campaign?.closed?.join() === '0' && after.plan?.planet === 1 && after.card === 'chapter' && after.history === 1, JSON.stringify(after));
    await cp.locator('.card-layer .card-skip').click({ timeout: 3000 }).catch(() => undefined);
    const skipped = await cp.evaluate(() => ({ layer: !!document.querySelector('.card-layer'), screen: window.__game.screen() }));
    check('campaign: one tap on the chapter card skips it and leaves the base free', !skipped.layer && skipped.screen === 'baza', JSON.stringify(skipped));
    // the case closed: the desk lists every planet for free travel; a pick re-lays the base, accepts at once and shows the card rewritten
    await cp.evaluate(() => {
      window.__game.state().campaign = { current: 0, closed: [0, 1, 2, 3, 4, 5, 6, 7, 8], finalTicket: false, caseClosed: true, extras: 0, cards: { opening: true, chapters: [0, 1, 2, 3, 4, 5, 6, 7, 8] } };
    });
    await cp.evaluate(() => window.__game.go('ticket'));
    await cp.locator('.ticket-sheet .tk-travel').waitFor({ state: 'visible', timeout: 3000 });
    const rows = await cp.evaluate(() => document.querySelectorAll('.ticket-sheet .tk-travel-row[data-planet]').length);
    await shotOf(cp, 'S7-campaign-travel');
    await cp.locator('.ticket-sheet .tk-travel-row[data-planet="1"] button').click({ timeout: 2000 });
    await sleep(900);
    const trav = await cp.evaluate(() => {
      const s = window.__game.state();
      return { rows: 0, screen: window.__game.screen(), plan: s?.plan ?? null, accepted: s?.phase === 'base' && s?.pageIndex === 0, card: document.querySelector('.card-layer')?.dataset.card ?? null, sheet: !!document.querySelector('.ticket-sheet') };
    });
    trav.rows = rows;
    check('campaign: after the case planets 1..CAMPAIGN_LAST (nine) are offered; travel to planet 2 accepts a travel ticket there and shows the rewritten card', rows === 9 && trav.screen === 'baza' && trav.plan?.kind === 'travel' && trav.plan?.planet === 1 && trav.accepted && trav.card === 'rewritten' && !trav.sheet, JSON.stringify(trav));
    // enemies scale: the same family and seed, Niski on planet 1 against Krytyczny on planet 8
    const hpOf = async (plan) => {
      await cp.evaluate((pl) => window.__game.start(21, { plan: pl }), plan);
      await sleep(600);
      return cp.evaluate(() => {
        window.__game.enemies.spawnFamily('urzadzenia', 1);
        return window.__game.enemies.list()[0]?.hp ?? 0;
      });
    };
    const hpLow = await hpOf({ kind: 'campaign', planet: 0, priority: 'niski', lawId: 'ciasteczka' });
    const hpHigh = await hpOf({ kind: 'campaign', planet: 7, priority: 'krytyczny', lawId: 'czas-wsteczny' });
    check('campaign: the same enemy has more racja on a late planet at Krytyczny than on planet 1 at Niski', hpLow > 0 && hpHigh > hpLow * 2, JSON.stringify({ hpLow, hpHigh }));
    // S9: planet 3 at Wysoki: item level inside 14..18, a pack and a named elite appear, the named kill pays its guaranteed item
    await cp.evaluate(() => window.__game.start(33, { plan: { kind: 'campaign', planet: 2, priority: 'wysoki', lawId: 'ciasteczka' }, pageCount: 5 }));
    await sleep(600);
    const s9 = await cp.evaluate(async () => {
      const g = window.__game;
      const s = g.state();
      const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
      g.enemies.clear();
      s.pickups.length = 0;
      s.player.hp = s.player.hpMax = 1e9;
      const pack = g.enemies.spawnPack('powiadomienia', 'pilny');
      const id = g.enemies.spawnNamed('urzadzenia', 'pilny');
      await frame();
      await frame();
      const listed = g.enemies.list();
      const named = listed.find((e) => e.id === id);
      const packed = listed.filter((e) => pack.includes(e.id));
      const kill = (i) => { for (const t of ['regulaminowy', 'mechaniczny', 'egzystencjalny']) g.enemies.hit(i, t, 1e7); };
      for (const m of pack) kill(m);
      s.pickups.length = 0;
      kill(id);
      const items = s.pickups.filter((k) => k.item).map((k) => ({ tier: k.item.tier, level: k.item.level }));
      return { packSize: packed.length, namedAffixes: named?.affixes.length ?? 0, named: !!named?.named, items, priority: s.plan?.priority };
    });
    const inBand = s9.items.every((i) => i.level >= 14 && i.level <= 18);
    check('S9 planet 3 Wysoki: a pack of 3+ and a named elite with 2-3 affixes appear', s9.priority === 'wysoki' && s9.packSize >= 3 && s9.named && s9.namedAffixes >= 2 && s9.namedAffixes <= 3, JSON.stringify(s9));
    check('S9 planet 3 Wysoki: the named kill leaves a nietypowy+ item and every drop is item level 14-18', s9.items.length >= 1 && inBand && s9.items.some((i) => i.tier !== 'zwykly'), JSON.stringify(s9.items));
    await cctx.close();
  }

  // ---------- 6d. planet 1 content (S12): opening page, clerk, side tickets, location pages, the boss with its variant line and Spór ----------
  {
    const pctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await pctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const pp = await pctx.newPage();
    pp.on('pageerror', (e) => problems.push(`S12 pageerror: ${e.message}`));
    pp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S12 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => pp.evaluate(fn, arg);
    await pp.goto(BASE, { waitUntil: 'load' });
    await pp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await pp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await pp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await pp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    const open = await ev(() => {
      const l = document.querySelector('.card-layer');
      return { kind: l?.dataset.card ?? null, text: l?.textContent ?? '', plan: window.__game.state()?.plan ?? null };
    });
    check('S12 opening page: the card of a new case file carries the story text, no key and no placeholder', open.kind === 'opening' && open.plan?.planet === 0 && open.text.length > 60 && !/story\.|screens\.cards|\[brak/i.test(open.text), JSON.stringify({ kind: open.kind, len: open.text.length, head: open.text.slice(0, 80) }));
    await shotOf(pp, 'S12-opening');
    await pp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await pp.waitForFunction(() => !document.querySelector('.card-layer'), null, { timeout: 4000 }).catch(() => undefined);
    await sleep(600);
    const base = await ev(() => {
      const s = window.__game.state();
      return { screen: window.__game.screen(), planet: s?.plan?.planet, clerk: document.querySelectorAll('[data-station=urzednik]').length, offers: window.__game.quests.offers().map((o) => o.id) };
    });
    check('S12 planet 1 base: the clerk is drawn and the board carries the h:p1 side tickets', base.screen === 'baza' && base.planet === 0 && base.clerk === 1 && base.offers.filter((id) => id.startsWith('h:p1:')).length === 3, JSON.stringify(base));
    await ev(() => window.__game.station('urzednik'));
    await pp.locator('.npc-sheet').waitFor({ state: 'visible', timeout: 3000 });
    const clerk = await ev(() => ({ lines: document.querySelectorAll('.npc-sheet .npc-line').length, text: document.querySelector('.npc-sheet')?.textContent ?? '' }));
    check('S12 the clerk of planet 1: his sheet shows three story lines, no key', clerk.lines === 3 && !/story\.p1/.test(clerk.text) && clerk.text.length > 80, JSON.stringify({ lines: clerk.lines, head: clerk.text.slice(0, 100) }));
    await shotOf(pp, 'S12-clerk');
    await pp.locator('.npc-sheet .ps-close').first().click().catch(() => undefined);
    await sleep(200);
    await ev(() => window.__game.station('tablica'));
    await pp.locator('[data-bq=accept]').first().waitFor({ state: 'visible', timeout: 3000 });
    const shown = await ev(() => [...document.querySelectorAll('[data-bq=accept]')].map((b) => b.getAttribute('data-quest')));
    const qid = shown[0];
    await pp.locator('[data-bq=accept]').first().click();
    await sleep(200);
    const stars0 = await ev(() => window.__game.state().player.gwiazdki);
    const q = await ev((id) => {
      const g = window.__game;
      const fin = g.quests.finish(id);
      return { fin, reported: g.quests.report(id), stars: g.state().player.gwiazdki };
    }, qid);
    check('S12 side ticket h:p1:* is listed on the board, taken, finished, reported and pays stars', qid === 'h:p1:a' && shown.filter((id) => id.startsWith('h:p1:')).length === 3 && q.fin && q.reported && q.stars > stars0, JSON.stringify({ shown, stars0, q }));
    await pp.locator('.ps-close').locator('visible=true').first().click({ timeout: 800 }).catch(() => undefined);
    await sleep(200);
    // pages of every location type of the planet, then the boss
    await ev(() => window.__game.start(33, { plan: { kind: 'campaign', planet: 0, priority: 'niski', lawId: 'grawitacja' }, pageCount: 4 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await pp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const types = new Set();
    const shotDone = new Set();
    const pagesInfo = [];
    const nPages = await ev(() => window.__game.state().pages.length);
    for (let i = 0; i < nPages; i++) {
      if (i > 0) {
        await ev((k) => {
          window.__game.state().enemies.length = 0;
          window.__game.turnTo(k);
        }, i);
        await pp.waitForFunction((k) => window.__game.state()?.pageIndex === k && !window.__game.state().turning, i, { timeout: 6000 }).catch(() => undefined);
        await sleep(500);
      }
      const info = await ev(() => {
        const s = window.__game.state();
        const props = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
        return { i: s.pageIndex, loc: s.page.location ?? null, props: props.length, drawn: props.filter((n) => n.childElementCount > 0).length };
      });
      pagesInfo.push(info);
      if (info.loc) {
        types.add(info.loc);
        if (!shotDone.has(info.loc) && info.i < nPages - 1) {
          shotDone.add(info.loc);
          await shotOf(pp, `S12-${info.loc}`);
        }
      }
    }
    check('S12 pages: both planet-1 location types (przedmiescie, magazyn) appear on the run, each drawn with props', types.has('przedmiescie') && types.has('magazyn') && pagesInfo.filter((p) => p.loc && p.props > 0).length >= 2 && pagesInfo.every((p) => p.props === p.drawn), JSON.stringify(pagesInfo));
    await pp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      const v = document.querySelector('[data-part=variant]');
      return b ? { id: b.id, family: b.family, hp: b.hpMax, variant: v?.textContent ?? null } : null;
    });
    check('S12 boss: Prototyp has 260 racja and the variant line under its name', boss !== null && boss.hp === 260 && boss.variant === 'Prototyp, seria 1, egzemplarz pokazowy', JSON.stringify(boss));
    await shotOf(pp, 'S12-boss');
    if (boss) {
      let first = null;
      for (let i = 0; i < 50 && !first; i++) {
        const info = await ev(() => window.__game.spor.info());
        if (info?.open && info.phase === 1) first = info;
        else await sleep(200);
      }
      const bub = await ev(() => document.querySelector('.spor-ask q')?.textContent ?? '');
      const reps = await ev(() => [...document.querySelectorAll('.spor-reply')].map((n) => n.textContent ?? ''));
      check('S12 Spór: the planet comment (story.p1.boss.spor1) is posted with three replies, as text, not as keys', first !== null && first.commentKey === 'story.p1.boss.spor1.comment' && first.replies.every((r) => r.textKey.startsWith('story.p1.boss.spor1.reply.')) && bub.length > 10 && !/story\./.test(bub) && reps.length === 3 && reps.every((r) => r.length > 2 && !/story\./.test(r)), JSON.stringify({ key: first?.commentKey, bub, reps }));
      await shotOf(pp, 'S12-spor');
      if (first) {
        await ev(() => (window.__game.state().player.hp = window.__game.state().player.hpMax));
        await pp.click(`.spor-reply[data-reply="${first.correct}"]`);
        await sleep(250);
        const won = await ev(() => window.__game.spor.info());
        check('S12 Spór: the right reply to the planet comment opens the x2 window', won !== null && won.window > 0 && won.open === false, won ? won.window.toFixed(2) : 'none');
      }
    }
    await pctx.close();
  }

  }

  if (part('b')) {
  // ---------- 6e. planet 2 content (S13): chapter card, clerk, the parcel gate on page 2 and its key teczka, serwerownia, the boss variant ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S13 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S13 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    // the case file stands at planet 2: planet 1 closed
    await ev(() => {
      const m = window.__game.meta();
      window.__game.setMeta({ ...m, character: { ...m.character, campaign: { current: 1, closed: [0], finalTicket: false, caseClosed: false, extras: 0, cards: { opening: true, chapters: [] } } } });
      window.__game.startBase(5);
    });
    await sleep(900);
    const card = await ev(() => {
      const l = document.querySelector('.card-layer');
      return { kind: l?.dataset.card ?? null, text: l?.textContent ?? '', planet: window.__game.state()?.plan?.planet, law: window.__game.state()?.plan?.lawId };
    });
    check('S13 chapter card: planet 2 carries its story text, no key and no placeholder; the first ticket prints the headline clause Ciasteczka', card.kind === 'chapter' && card.planet === 1 && card.law === 'ciasteczka' && /Dwudziest/.test(card.text) && !/story\.|screens\.cards|\[brak/i.test(card.text), JSON.stringify({ kind: card.kind, planet: card.planet, law: card.law, head: card.text.slice(0, 90) }));
    await shotOf(qp, 'S13-chapter');
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 }).catch(() => undefined);
    await sleep(500);
    const base = await ev(() => ({ planet: window.__game.state()?.plan?.planet, clerk: document.querySelectorAll('[data-station=urzednik]').length, offers: window.__game.quests.offers().map((o) => o.id) }));
    check('S13 planet 2 base: the clerk is drawn and the board carries the three h:p2 side tickets', base.planet === 1 && base.clerk === 1 && base.offers.filter((id) => id.startsWith('h:p2:')).length === 3, JSON.stringify(base));
    await ev(() => window.__game.station('urzednik'));
    await qp.locator('.npc-sheet').waitFor({ state: 'visible', timeout: 3000 });
    const clerk = await ev(() => ({ lines: document.querySelectorAll('.npc-sheet .npc-line').length, text: document.querySelector('.npc-sheet')?.textContent ?? '' }));
    check('S13 the clerk of planet 2: Starszy Referent ds. Zaległości, three story lines, no key', clerk.lines === 3 && /Zaległości/.test(clerk.text) && !/story\.p2/.test(clerk.text), JSON.stringify({ lines: clerk.lines, head: clerk.text.slice(0, 100) }));
    await shotOf(qp, 'S13-clerk');
    await qp.locator('.npc-sheet .ps-close').first().click().catch(() => undefined);
    await sleep(200);

    // the run: page 1 magazyn, page 2 magazyn with the parcel gate
    await ev(() => window.__game.start(41, { plan: { kind: 'campaign', planet: 1, priority: 'niski', lawId: 'grawitacja' }, pageCount: 4 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const turn = async (k) => {
      await ev((n) => {
        window.__game.state().enemies.length = 0;
        window.__game.turnTo(n);
      }, k);
      await qp.waitForFunction((n) => window.__game.state()?.pageIndex === n && !window.__game.state().turning, k, { timeout: 6000 }).catch(() => undefined);
      await sleep(500);
    };
    await turn(1);
    const gate0 = await ev(() => {
      const s = window.__game.state();
      return {
        loc: s.page.location,
        info: window.__game.gate.info(),
        wall: document.querySelectorAll('#page [data-obstacle=gate][data-gate-look=parcels]').length,
        figure: document.querySelectorAll('#page [data-gate-figure]').length,
        keys: window.__game.content.list().filter((c) => c.key).length,
      };
    });
    check('S13 gate: page 2 is a magazyn with a parcel wall, a Magazynier at the gap and exactly one key teczka', gate0.loc === 'magazyn' && gate0.info?.kind === 'teczka' && gate0.info.holds && gate0.info.look === 'parcels' && gate0.info.figure && gate0.info.keyTeczka && gate0.wall === 1 && gate0.figure === 1 && gate0.keys === 1, JSON.stringify(gate0));
    await ev(() => window.__game.gate.approach());
    await sleep(500);
    const noted = await ev(() => window.__game.notes().map((n) => n.text));
    check('S13 gate: at the blocked corner the Asystent names the condition (the list przewozowy, in a teczka on this page)', noted.some((x) => /listu przewozowego/.test(x) && /Wyjście zastawiono/.test(x)), JSON.stringify(noted.slice(-3)));
    await shotOf(qp, 'S13-gate-before');
    // a real tap on the figure writes its one line
    await ev(() => {
      const h = window.__game;
      h.state().player.suspended = true;
      const e = h.state().page.exit;
      h.placePlayer(e.x + (e.corner[1] === 'l' ? 180 : -180), e.y + (e.corner[0] === 't' ? 180 : -180));
    });
    await sleep(1400);
    const fig = await ev(() => {
      const r = document.querySelector('#page [data-gate-figure]')?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    });
    if (fig) await qp.touchscreen.tap(fig.x, fig.y);
    await sleep(500);
    const figNote = await ev(() => window.__game.notes().map((n) => n.text));
    check('S13 gate: a tap on the Magazynier writes his one line as a footnote, no sheet', fig !== null && figNote.some((x) => /Nie wydaję\. Wydaję za okazaniem\./.test(x)) && !(await qp.locator('.npc-sheet').count()), JSON.stringify({ fig, last: figNote.slice(-2) }));
    await ev(() => { window.__game.state().player.suspended = false; });
    // another folder opened does not lift it; the key folder does
    const other = await ev(() => {
      const h = window.__game;
      const id = h.content.put('teczka');
      h.content.open(id);
      h.advance(0.2);
      return { holds: h.gate.info()?.holds ?? null };
    });
    check('S13 gate: any other teczka opened leaves the parcel wall standing', other.holds === true, JSON.stringify(other));
    const lifted = await ev(() => {
      const h = window.__game;
      const key = h.content.list().find((c) => c.key);
      h.content.open(key.id);
      h.advance(0.2);
      return { info: h.gate.info(), page: h.state().page.gate === undefined, notes: h.notes().map((n) => n.text) };
    });
    check('S13 gate: opening the list przewozowy lifts it and the lift footnote is the planet own', lifted.info === null && lifted.page && lifted.notes.some((x) => /List przewozowy okazano/.test(x)) && !lifted.notes.some((x) => /Przejście odblokowano/.test(x)), JSON.stringify(lifted.notes.slice(-2)));
    await sleep(350);
    await shotOf(qp, 'S13-gate-lifting');
    await sleep(2600);
    const after = await ev(() => ({ wall: document.querySelectorAll('#page [data-obstacle=gate]').length, figure: document.querySelectorAll('#page [data-gate-figure]').length }));
    check('S13 gate: the parcels are struck through and drawn away, the figure walks off the page', after.wall === 0 && after.figure === 0, JSON.stringify(after));
    await shotOf(qp, 'S13-gate-after');

    // serwerownia: page 3, props drawn; the boss page
    await turn(2);
    const hall = await ev(() => {
      const s = window.__game.state();
      const props = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
      const kinds = new Set(s.page.obstacles.filter((o) => o.kind === 'prop').map((o) => o.variant));
      return { loc: s.page.location, props: props.length, drawn: props.filter((n) => n.childElementCount > 0).length, kinds: [...kinds] };
    });
    check('S13 page 3: a serwerownia, every prop drawn (racks in corridors)', hall.loc === 'serwerownia' && hall.props >= 12 && hall.props === hall.drawn && hall.kinds.includes('rack'), JSON.stringify(hall));
    await ev(() => {
      const h = window.__game;
      h.state().player.suspended = true;
      const racks = h.state().page.obstacles.filter((q) => q.variant === 'rack');
      const mid = racks.sort((a, b) => Math.abs(a.y - 800) - Math.abs(b.y - 800))[0];
      if (mid) h.placePlayer(mid.x + 150, mid.y + 40);
    });
    await sleep(900);
    await shotOf(qp, 'S13-serwerownia');
    await ev(() => { window.__game.state().player.suspended = false; });
    await turn(3);
    await qp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      const v = document.querySelector('[data-part=variant]');
      return b ? { family: b.family, hp: b.hpMax, loc: window.__game.state().page.location, variant: v?.textContent ?? null } : null;
    });
    check('S13 boss: Prototyp on the last serwerownia page has 360 racja and the variant line under its name', boss !== null && boss.hp === 360 && boss.loc === 'serwerownia' && boss.variant === 'Prototyp, seria 2, aktualizacja zaległa', JSON.stringify(boss));
    await shotOf(qp, 'S13-boss');
    if (boss) {
      let first = null;
      for (let i = 0; i < 50 && !first; i++) {
        const info = await ev(() => window.__game.spor.info());
        if (info?.open && info.phase === 1) first = info;
        else await sleep(200);
      }
      const bub = await ev(() => document.querySelector('.spor-ask q')?.textContent ?? '');
      check('S13 Spór: the planet 2 comment (story.p2.boss.spor1) is posted as text, and the right reply is the egzystencjalny one', first !== null && first.commentKey === 'story.p2.boss.spor1.comment' && /nowa wersja/.test(bub) && first.replies[first.correct].textKey.endsWith('.egzystencjalny'), JSON.stringify({ key: first?.commentKey, bub, right: first ? first.replies[first.correct].textKey : null }));
    }
    await qctx.close();
  }

  // ---------- 6f. planet 3 content (S14): chapter card, clerk, the turnstile gate on page 4 held by a named elite, biuro, the boss variant ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S14 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S14 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    // the case file stands at planet 3: planets 1 and 2 closed
    await ev(() => {
      const m = window.__game.meta();
      window.__game.setMeta({ ...m, character: { ...m.character, campaign: { current: 2, closed: [0, 1], finalTicket: false, caseClosed: false, extras: 0, cards: { opening: true, chapters: [] } } } });
      window.__game.startBase(5);
    });
    await sleep(900);
    const card = await ev(() => {
      const l = document.querySelector('.card-layer');
      return { kind: l?.dataset.card ?? null, text: l?.textContent ?? '', planet: window.__game.state()?.plan?.planet, law: window.__game.state()?.plan?.lawId };
    });
    check('S14 chapter card: planet 3 carries its story text, no key and no placeholder; the first ticket prints the headline clause Parzystość', card.kind === 'chapter' && card.planet === 2 && card.law === 'parzystosc' && /Dwudziest/.test(card.text) && !/story\.|screens\.cards|\[brak/i.test(card.text), JSON.stringify({ kind: card.kind, planet: card.planet, law: card.law, head: card.text.slice(0, 90) }));
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 }).catch(() => undefined);
    await sleep(500);
    const base = await ev(() => ({ planet: window.__game.state()?.plan?.planet, clerk: document.querySelectorAll('[data-station=urzednik]').length, offers: window.__game.quests.offers().map((o) => o.id) }));
    check('S14 planet 3 base: the clerk is drawn and the board carries the three h:p3 side tickets', base.planet === 2 && base.clerk === 1 && base.offers.filter((id) => id.startsWith('h:p3:')).length === 3, JSON.stringify(base));
    await ev(() => window.__game.station('urzednik'));
    await qp.locator('.npc-sheet').waitFor({ state: 'visible', timeout: 3000 });
    const clerk = await ev(() => ({ lines: document.querySelectorAll('.npc-sheet .npc-line').length, text: document.querySelector('.npc-sheet')?.textContent ?? '' }));
    check('S14 the clerk of planet 3: Pełnomocnik ds. Aktualizacji, three story lines, no key', clerk.lines === 3 && /Aktualizacji/.test(clerk.text) && !/story\.p3/.test(clerk.text), JSON.stringify({ lines: clerk.lines, head: clerk.text.slice(0, 100) }));
    await qp.locator('.npc-sheet .ps-close').first().click().catch(() => undefined);
    await sleep(200);

    // the run: pages 1-2 przedmiescie, page 3 serwerownia, pages 4-5 biuro; the gate on page 4
    await ev(() => window.__game.start(41, { plan: { kind: 'campaign', planet: 2, priority: 'niski', lawId: 'grawitacja' }, pageCount: 5 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const turn = async (k) => {
      await ev((n) => {
        window.__game.state().enemies.length = 0;
        window.__game.turnTo(n);
      }, k);
      await qp.waitForFunction((n) => window.__game.state()?.pageIndex === n && !window.__game.state().turning, k, { timeout: 6000 }).catch(() => undefined);
      await sleep(500);
    };
    const locs = await ev(() => window.__game.state().pages.map((q) => q.location));
    check('S14 pages: przedmiescie, przedmiescie, serwerownia, biuro, biuro', locs.join() === 'przedmiescie,przedmiescie,serwerownia,biuro,biuro', JSON.stringify(locs));
    const props = await ev(() => {
      const s = window.__game.state();
      const nodes = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
      return { props: nodes.length, drawn: nodes.filter((n) => n.childElementCount > 0).length, kinds: [...new Set(s.page.obstacles.filter((o) => o.kind === 'prop').map((o) => o.variant))] };
    });
    check('S14 page 1: a przedmiescie with every prop drawn', props.props >= 6 && props.props === props.drawn, JSON.stringify(props));
    await turn(3);
    const gate0 = await ev(() => {
      const s = window.__game.state();
      const named = window.__game.enemies.list().filter((e) => e.named);
      return {
        loc: s.page.location,
        info: window.__game.gate.info(),
        wall: document.querySelectorAll('#page [data-obstacle=gate][data-gate-look=turnstile]').length,
        arm: document.querySelectorAll('#page [data-turnstile-arm]').length,
        figure: document.querySelectorAll('#page [data-gate-figure]').length,
        named: named.map((e) => e.named),
        props: [...document.querySelectorAll('#page [data-obstacle="prop"]')].filter((n) => n.childElementCount > 0).length,
      };
    });
    check('S14 gate: page 4 is a biuro with a turnstile, a Portier and exactly one named elite, Ochrona Obiektu', gate0.loc === 'biuro' && gate0.info?.kind === 'elite' && gate0.info.holds && gate0.info.look === 'turnstile' && gate0.info.figure && gate0.wall === 1 && gate0.arm === 1 && gate0.figure === 1 && gate0.named.length === 1 && gate0.named[0] === 'Ochrona Obiektu' && gate0.props >= 6, JSON.stringify(gate0));
    // another named elite slain (the hook forces one): it does not count for the gate
    const held = await ev(() => {
      const h = window.__game;
      const id = h.state().page.gate?.eliteId ?? null;
      h.advance(0.1);
      const other = h.enemies.spawnNamed('urzadzenia');
      if (other !== null) h.enemies.hit(other, 'mechaniczny', 99999);
      h.advance(0.2);
      return { holds: h.gate.info()?.holds ?? null, id, other, alive: h.enemies.list().some((e) => e.id === id) };
    });
    check('S14 gate: another named elite slain leaves the turnstile standing; the gate elite is still alive', held.holds === true && typeof held.id === 'number' && held.alive, JSON.stringify(held));
    // at the blocked corner the Asystent names the condition (the elite stays in the room)
    await ev(() => {
      const h = window.__game;
      const e = h.state().page.exit;
      h.state().player.suspended = true;
      h.placePlayer(e.x + (e.corner[1] === 'l' ? 200 : -200), e.y + (e.corner[0] === 't' ? 200 : -200));
      h.advance(0.1);
    });
    await sleep(500);
    const noted = await ev(() => window.__game.notes().map((n) => n.text));
    check('S14 gate: at the blocked corner the Asystent names the condition (ochrona obiektu, on this page)', noted.some((x) => /ochrona obiektu/i.test(x) && /Bramk/.test(x)), JSON.stringify(noted.slice(-3)));
    await shotOf(qp, 'S14-gate-before');
    // slay the gate elite (the hook hits it as a plain damage type): the gate lifts
    await ev(() => {
      const h = window.__game;
      const id = h.state().page.gate?.eliteId;
      h.enemies.hit(id, 'mechaniczny', 99999);
      h.advance(0.2);
    });
    await sleep(600); // the kill's level opens a sheet first: the lift is written on the next running step, after the sheet is put away
    if (await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)) {
      await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
      await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
      await sleep(300);
      await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
      await sleep(300);
    }
    await sleep(500);
    const lifted = await ev(() => {
      const h = window.__game;
      return { info: h.gate.info(), page: h.state().page.gate === undefined, notes: h.notes().map((n) => n.text) };
    });
    check('S14 gate: when Ochrona Obiektu is slain the gate lifts and the lift footnote is the planet own (Portier)', lifted.info === null && lifted.page && lifted.notes.some((x) => /Portier przeszedł na stronę oczekujących/.test(x)) && !lifted.notes.some((x) => /Przejście odblokowano/.test(x)), JSON.stringify(lifted.notes.slice(-2)));
    await sleep(350);
    await shotOf(qp, 'S14-gate-lifting');
    await sleep(2800);
    const after = await ev(() => ({ wall: document.querySelectorAll('#page [data-obstacle=gate]').length, arm: document.querySelectorAll('#page [data-turnstile-arm]').length, walking: document.querySelectorAll('#page [data-gate-figure]').length, seated: document.querySelectorAll('#page [data-gate-seated]').length, chair: document.querySelectorAll('#page [data-gate-chair]').length }));
    check('S14 gate: the turnstile is struck and gone, the Portier sits on a waiting chair instead of walking off', after.wall === 0 && after.arm === 0 && after.walking === 0 && after.seated === 1 && after.chair === 1, JSON.stringify(after));
    await shotOf(qp, 'S14-gate-after');

    await ev(() => { window.__game.state().player.suspended = false; });
    // queued level-ups (the kills of a page of zones come at other levels) open the update form when the turn is calm: put them away
    const putAwayUpdates = async () => {
      for (let i = 0; i < 4; i++) {
        await sleep(400);
        if (!(await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false))) return;
        await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
        await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
        await sleep(300);
        await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
      }
    };
    await putAwayUpdates();
    await turn(4);
    await putAwayUpdates();
    await qp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    const turnedS14 = await ev(() => { const s = window.__game.state(); return { pi: s.pageIndex, turning: s.turning, status: s.status, modal: s.modal ?? null, n: s.enemies.length, sheets: [...document.querySelectorAll('.sheet:not(.hidden)')].map((n) => n.className) }; });
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      const v = document.querySelector('[data-part=variant]');
      return b ? { hp: b.hpMax, range: b.attackRange, loc: window.__game.state().page.location, variant: v?.textContent ?? null, arm: document.querySelectorAll('#world g[data-kind="enemy"] [data-part=arm]').length } : null;
    });
    check('S14 boss: Prototyp on the biuro hall has attackRange 60, the variant line and its one extra arm', boss !== null && boss.range === 60 && boss.loc === 'biuro' && boss.variant === 'Prototyp, seria 3, wersja biurowa' && boss.arm === 1, JSON.stringify({ boss, turnedS14 }));
    await shotOf(qp, 'S14-boss');
    if (boss) {
      let first = null;
      for (let i = 0; i < 50 && !first; i++) {
        const info = await ev(() => window.__game.spor.info());
        if (info?.open && info.phase === 1) first = info;
        else await sleep(200);
      }
      check('S14 Spór: the planet 3 comment (story.p3.boss.spor1) is posted and the right reply is the mechaniczny one', first !== null && first.commentKey === 'story.p3.boss.spor1.comment' && first.replies[first.correct].textKey.endsWith('.mechaniczny'), JSON.stringify({ key: first?.commentKey, right: first ? first.replies[first.correct].textKey : null }));
    }
    await qctx.close();
  }

  // ---------- 6g'. planet 4 content (S23): chapter card, clerk, side ticket, miasto and biuro pages, the boss variant ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S23 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S23 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    // S24: planet 4 is entered through the case file: a save closed at the old CAMPAIGN_LAST (planets 1-3) is reopened, the base is planet 4's
    // and prints the red "Sprawę wznowiono" card first, then the chapter card (checked in the S24 leg below); here the reopened card is skipped
    const into4 = await intoCase(qp, { current: 0, closed: [0, 1, 2], finalTicket: false, caseClosed: true, extras: 0, cards: { opening: true, chapters: [0, 1, 2, -1, -2, -3], finale: true } });
    await sleep(900);
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 }).catch(() => undefined);
    await sleep(700);
    const card = await ev(() => {
      const l = document.querySelector('.card-layer');
      return { kind: l?.dataset.card ?? null, text: l?.textContent ?? '', planet: window.__game.state()?.plan?.planet, law: window.__game.state()?.plan?.lawId };
    });
    check('S23 chapter card: planet 4 (entered through the reopened case file) carries its story text, no key and no placeholder; the plan is planet 4', into4 === true && card.kind === 'chapter' && card.planet === 3 && /Dwudziest/.test(card.text) && /przekierowan/i.test(card.text) && !/story\.|screens\.cards|\[brak/i.test(card.text), JSON.stringify({ kind: card.kind, planet: card.planet, law: card.law, head: card.text.slice(0, 90) }));
    await shotOf(qp, 'S23-card');
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 }).catch(() => undefined);
    await sleep(500);
    const base = await ev(() => ({ planet: window.__game.state()?.plan?.planet, clerk: document.querySelectorAll('[data-station=urzednik]').length, offers: window.__game.quests.offers().map((o) => o.id) }));
    check('S23 planet 4 base: the clerk is drawn and the board carries the three h:p4 side tickets', base.planet === 3 && base.clerk === 1 && base.offers.filter((id) => id.startsWith('h:p4:')).length === 3, JSON.stringify(base));
    await shotOf(qp, 'S23-base');
    await ev(() => window.__game.station('urzednik'));
    await qp.locator('.npc-sheet').waitFor({ state: 'visible', timeout: 3000 });
    const clerk = await ev(() => ({ lines: document.querySelectorAll('.npc-sheet .npc-line').length, text: document.querySelector('.npc-sheet')?.textContent ?? '' }));
    check('S23 the clerk of planet 4: Referent ds. Eskalacji, three story lines, no key', clerk.lines === 3 && /Eskalacji/.test(clerk.text) && !/story\.p4/.test(clerk.text), JSON.stringify({ lines: clerk.lines, head: clerk.text.slice(0, 100) }));
    await shotOf(qp, 'S23-clerk');
    await qp.locator('.npc-sheet .ps-close').first().click().catch(() => undefined);
    await sleep(200);
    await ev(() => window.__game.station('tablica'));
    await qp.locator('[data-bq=accept]').first().waitFor({ state: 'visible', timeout: 3000 });
    const shown = await ev(() => [...document.querySelectorAll('[data-bq=accept]')].map((b) => b.getAttribute('data-quest')));
    const qid = shown[0];
    await qp.locator('[data-bq=accept]').first().click();
    await sleep(200);
    const stars0 = await ev(() => window.__game.state().player.gwiazdki);
    const q = await ev((id) => {
      const g = window.__game;
      const fin = g.quests.finish(id);
      return { fin, reported: g.quests.report(id), stars: g.state().player.gwiazdki };
    }, qid);
    check('S23 side ticket h:p4:* is listed on the board, taken, finished, reported and pays stars', qid === 'h:p4:a' && shown.filter((id) => id.startsWith('h:p4:')).length === 3 && q.fin && q.reported && q.stars > stars0, JSON.stringify({ shown, stars0, q }));
    await qp.locator('.ps-close').locator('visible=true').first().click({ timeout: 800 }).catch(() => undefined);
    await sleep(200);

    // the run: pages 1-3 miasto, pages 4-5 biuro; no gate; the boss on the last page
    await ev(() => window.__game.start(43, { plan: { kind: 'campaign', planet: 3, priority: 'niski', lawId: 'godziny-konsultanta' }, pageCount: 5 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const turn = async (k) => {
      await ev((n) => {
        window.__game.state().enemies.length = 0;
        window.__game.turnTo(n);
      }, k);
      await qp.waitForFunction((n) => window.__game.state()?.pageIndex === n && !window.__game.state().turning, k, { timeout: 6000 }).catch(() => undefined);
      await sleep(500);
    };
    const drawn = () => ev(() => {
      const s = window.__game.state();
      const nodes = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
      return { loc: s.page.location, gate: s.page.gate !== undefined, props: nodes.length, drawn: nodes.filter((n) => n.childElementCount > 0).length, kinds: [...new Set(s.page.obstacles.filter((o) => o.kind === 'prop').map((o) => o.variant))] };
    });
    const locs = await ev(() => window.__game.state().pages.map((p) => p.location));
    check('S23 pages: miasto, miasto, miasto, biuro, biuro', locs.join() === 'miasto,miasto,miasto,biuro,biuro', JSON.stringify(locs));
    const m1 = await drawn();
    check('S23 page 1: a miasto with every prop drawn and no gate', m1.loc === 'miasto' && !m1.gate && m1.props >= 6 && m1.props === m1.drawn && m1.kinds.includes('kamienica'), JSON.stringify(m1));
    await shotOf(qp, 'S23-miasto-1');
    await turn(2);
    const m3 = await drawn();
    check('S23 page 3: a miasto with every prop drawn', m3.loc === 'miasto' && m3.props >= 6 && m3.props === m3.drawn, JSON.stringify(m3));
    await shotOf(qp, 'S23-miasto-3');
    await turn(3);
    const b4 = await drawn();
    check('S23 page 4: a biuro with every prop drawn and no gate', b4.loc === 'biuro' && !b4.gate && b4.props >= 4 && b4.props === b4.drawn, JSON.stringify(b4));
    await shotOf(qp, 'S23-biuro');
    await turn(4);
    await qp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      const v = document.querySelector('[data-part=variant]');
      return b ? { hp: b.hpMax, loc: window.__game.state().page.location, variant: v?.textContent ?? null } : null;
    });
    check('S23 boss: Weryfikacja on the biuro hall has racja 260 and the variant line', boss !== null && boss.hp === 260 && boss.loc === 'biuro' && boss.variant === 'Weryfikacja, instancja druga, formularz rozszerzony', JSON.stringify(boss));
    await shotOf(qp, 'S23-boss');
    if (boss) {
      let first = null;
      for (let i = 0; i < 50 && !first; i++) {
        const info = await ev(() => window.__game.spor.info());
        if (info?.open && info.phase === 1) first = info;
        else await sleep(200);
      }
      check('S23 Spór: the planet 4 comment (story.p4.boss.spor1) is posted and the right reply is the regulaminowy one', first !== null && first.commentKey === 'story.p4.boss.spor1.comment' && first.replies[first.correct].textKey.endsWith('.regulaminowy'), JSON.stringify({ key: first?.commentKey, right: first ? first.replies[first.correct].textKey : null }));
    }
    await qctx.close();
  }

  // ---------- 6h'. planet 5 content (S23): chapter card, clerk, ticket a paying a set piece by awizo, miasto then centrum, the parcels gate held by Doreczyciel, the koszyk boss ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S23p5 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S23p5 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    // S24: planet 5 is entered through the case file: four planets closed, the base is planet 5's and prints its chapter card
    const into5 = await intoCase(qp, { current: 4, closed: [0, 1, 2, 3], finalTicket: false, caseClosed: false, extras: 0, cards: { opening: true, chapters: [0, 1, 2, 3] } });
    await sleep(900);
    const card5 = await ev(() => ({ kind: document.querySelector('.card-layer')?.dataset.card ?? null, plan: window.__game.state()?.plan?.planet ?? null, text: document.querySelector('.card-layer')?.textContent ?? '' }));
    check('S23p5 chapter card: the case file with four planets closed opens planet 5 with its own chapter card, no key', into5 === true && card5.kind === 'chapter' && card5.plan === 4 && !/story\.|screens\.cards|\[brak/i.test(card5.text), JSON.stringify({ into5, kind: card5.kind, plan: card5.plan, text: card5.text.slice(0, 80) }));
    await qp.locator('.card-layer .card-skip').click({ timeout: 1500 }).catch(() => undefined);
    await sleep(400);
    const base = await ev(() => ({ planet: window.__game.state()?.plan?.planet, clerk: document.querySelectorAll('[data-station=urzednik]').length, offers: window.__game.quests.offers().map((o) => o.id) }));
    check('S23p5 planet 5 base: the clerk is drawn and the board carries the three h:p5 side tickets', base.planet === 4 && base.clerk === 1 && base.offers.filter((id) => id.startsWith('h:p5:')).length === 3, JSON.stringify(base));
    // ticket a: reported, it pays one piece of Ostatnia mila as an awizo (not into the bag)
    const awizo = await ev(() => {
      const h = window.__game;
      const taken = h.quests.accept('h:p5:a');
      h.quests.finish('h:p5:a');
      const paid = h.quests.report('h:p5:a');
      return { taken, paid, awizos: h.awizos() };
    });
    check('S23p5 ticket a: reported, one awizo is waiting at the base paczkomat (a piece of the hosted set)', awizo.taken === 'h:p5:a' && awizo.paid === true && awizo.awizos.length === 1 && awizo.awizos[0].page === 0, JSON.stringify(awizo));

    // the run: pages 1-3 miasto (page 3 gated), pages 4-6 centrum
    await ev(() => window.__game.start(41, { plan: { kind: 'campaign', planet: 4, priority: 'niski', lawId: 'oplata-serwisowa' }, pageCount: 6 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const turn = async (k) => {
      await ev((n) => {
        window.__game.state().enemies.length = 0;
        window.__game.turnTo(n);
      }, k);
      await qp.waitForFunction((n) => window.__game.state()?.pageIndex === n && !window.__game.state().turning, k, { timeout: 6000 }).catch(() => undefined);
      await sleep(500);
    };
    const locs = await ev(() => window.__game.state().pages.map((q) => q.location));
    check('S23p5 pages: miasto x3, centrum x3', locs.join() === 'miasto,miasto,miasto,centrum,centrum,centrum', JSON.stringify(locs));
    await turn(2);
    const gate0 = await ev(() => {
      const named = window.__game.enemies.list().filter((e) => e.named);
      return {
        info: window.__game.gate.info(),
        wall: document.querySelectorAll('#page [data-obstacle=gate][data-gate-look=parcels]').length,
        figure: document.querySelectorAll('#page [data-gate-figure]').length,
        named: named.map((e) => e.named),
      };
    });
    check('S23p5 gate: page 3 has a wall of parcels, a Dyspozytor and exactly one named elite, Doręczyciel', gate0.info?.kind === 'elite' && gate0.info.holds && gate0.info.look === 'parcels' && gate0.wall === 1 && gate0.figure === 1 && gate0.named.length === 1 && gate0.named[0] === 'Doręczyciel', JSON.stringify(gate0));
    await ev(() => {
      const h = window.__game;
      const id = h.state().page.gate?.eliteId;
      h.enemies.hit(id, 'mechaniczny', 99999);
      h.advance(0.2);
    });
    for (let k = 0; k < 12 && !(await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)); k++) await sleep(250);
    if (await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)) {
      await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
      await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
      await sleep(300);
      await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
      await sleep(300);
    }
    await sleep(500);
    const lifted = await ev(() => ({ info: window.__game.gate.info(), page: window.__game.state().page.gate === undefined, notes: window.__game.notes().map((n) => n.text) }));
    check('S23p5 gate: when Doręczyciel is slain the gate lifts with the planet own footnote', lifted.info === null && lifted.page && lifted.notes.some((x) => /skreślono\s+z\s+grafiku/.test(x)), JSON.stringify({ info: lifted.info, page: lifted.page, notes: lifted.notes.slice(-2) }));
    await ev(() => { window.__game.state().player.suspended = false; });
    await turn(3);
    const props = await ev(() => {
      const s = window.__game.state();
      const nodes = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
      return { loc: s.page.location, props: nodes.length, drawn: nodes.filter((n) => n.childElementCount > 0).length };
    });
    check('S23p5 page 4: a centrum with every prop drawn', props.loc === 'centrum' && props.props >= 6 && props.props === props.drawn, JSON.stringify(props));
    // the levels from the elite's kill may have left an update sheet open: put it away until the page turn can populate the hall
    await turn(5);
    for (let k = 0; k < 4 && !(await ev(() => window.__game.state()?.enemies.some((e) => e.boss))); k++) {
      if (await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)) {
        await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
        await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
        await sleep(300);
        await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
      }
      await sleep(900);
    }
    await qp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      const v = document.querySelector('[data-part=variant]');
      return b ? { hp: b.hpMax, loc: window.__game.state().page.location, variant: v?.textContent ?? null, carts: document.querySelectorAll('[data-part=koszyk]').length, hydrants: document.querySelectorAll('[data-part=grid] path[d*="M-4 8L-4-4"]').length } : null;
    });
    check('S23p5 boss: Weryfikacja on the centrum hall with the variant line and the grid drawn as two shopping carts', boss !== null && boss.loc === 'centrum' && /^Weryfikacja, wersja sklepowa, w\s+promocji$/.test(boss.variant ?? '') && boss.carts === 2 && boss.hydrants === 0, JSON.stringify(boss));
    const hint = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      if (b) window.__game.placePlayer(b.x, b.y + 120);
      window.__game.advance(0.3);
      return window.__game.notes().map((n) => n.text);
    });
    check('S23p5 boss: the captcha hint is the planet own (koszykami)', hint.some((x) => /kratki\s+z\s+koszykami/.test(x)), JSON.stringify(hint.slice(-2)));
    if (boss) {
      let first = null;
      for (let i = 0; i < 50 && !first; i++) {
        const info = await ev(() => window.__game.spor.info());
        if (info?.open && info.phase === 1) first = info;
        else await sleep(200);
      }
      check('S23p5 Spór: the planet 5 comment (story.p5.boss.spor1) is posted and the right reply is the egzystencjalny one', first !== null && first.commentKey === 'story.p5.boss.spor1.comment' && first.replies[first.correct].textKey.endsWith('.egzystencjalny'), JSON.stringify({ key: first?.commentKey, right: first ? first.replies[first.correct].textKey : null }));
    }
    await qctx.close();
  }

  // ---------- 6h''. planet 6 content (S24): clerk, tickets, centrum/serwerownia/archiwum, the teczka gate with the Archiwista, the Ankieta and its survey row ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S24p6 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S24p6 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    // planet 6 is entered through the case file (CAMPAIGN_LAST = 6): a save with five planets closed opens planet 6's base and its chapter card
    const into6 = await intoCase(qp, { current: 5, closed: [0, 1, 2, 3, 4], finalTicket: false, caseClosed: false, extras: 0, cards: { opening: true, chapters: [0, 1, 2, 3, 4] } });
    await sleep(900);
    const card6 = await ev(() => ({ kind: document.querySelector('.card-layer')?.dataset.card ?? null, plan: window.__game.state()?.plan?.planet ?? null, text: document.querySelector('.card-layer')?.textContent ?? '' }));
    check('S24p6 chapter card: the case file with five planets closed opens planet 6 with its own chapter card, no key', into6 === true && card6.kind === 'chapter' && card6.plan === 5 && !/story\.|screens\.cards|\[brak/i.test(card6.text), JSON.stringify({ into6, kind: card6.kind, plan: card6.plan, text: card6.text.slice(0, 80) }));
    await qp.locator('.card-layer .card-skip').click({ timeout: 1500 }).catch(() => undefined);
    await sleep(400);
    const base = await ev(() => ({ planet: window.__game.state()?.plan?.planet, clerk: document.querySelectorAll('[data-station=urzednik]').length, offers: window.__game.quests.offers().map((o) => o.id) }));
    check('S24p6 planet 6 base: the clerk is drawn and the board carries the three h:p6 side tickets', base.planet === 5 && base.clerk === 1 && base.offers.filter((id) => id.startsWith('h:p6:')).length === 3, JSON.stringify(base));

    await ev(() => window.__game.start(43, { plan: { kind: 'campaign', planet: 5, priority: 'niski', lawId: 'weryfikacja-dwuetapowa' }, pageCount: 6 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const turn = async (k) => {
      await ev((n) => {
        window.__game.state().enemies.length = 0;
        window.__game.turnTo(n);
      }, k);
      await qp.waitForFunction((n) => window.__game.state()?.pageIndex === n && !window.__game.state().turning, k, { timeout: 6000 }).catch(() => undefined);
      await sleep(500);
    };
    const locs = await ev(() => window.__game.state().pages.map((q) => q.location));
    check('S24p6 pages: centrum x2, serwerownia, archiwum x3', locs.join() === 'centrum,centrum,serwerownia,archiwum,archiwum,archiwum', JSON.stringify(locs));
    await turn(3);
    const gate0 = await ev(() => {
      const s = window.__game.state();
      const props = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
      return {
        loc: s.page.location,
        info: window.__game.gate.info(),
        wall: document.querySelectorAll('#page [data-obstacle=gate]').length,
        figure: document.querySelectorAll('#page [data-gate-figure]').length,
        keys: window.__game.content.list().filter((c) => c.key).length,
        props: props.length,
        drawn: props.filter((n) => n.childElementCount > 0).length,
      };
    });
    check('S24p6 gate: page 4 is an archiwum with every prop drawn, the hatched band, an Archiwista and exactly one key teczka', gate0.loc === 'archiwum' && gate0.info?.kind === 'teczka' && gate0.info.holds && !gate0.info.look && gate0.info.keyTeczka && gate0.wall === 1 && gate0.figure === 1 && gate0.keys === 1 && gate0.props >= 6 && gate0.props === gate0.drawn, JSON.stringify(gate0));
    await ev(() => window.__game.gate.approach());
    await sleep(500);
    const noted = await ev(() => window.__game.notes().map((n) => n.text));
    check('S24p6 gate: at the blocked corner the Asystent names the condition (nagranie, w teczce)', noted.some((x) => /Wyjście\s+z\s+archiwum\s+wymaga\s+okazania\s+nagrania/.test(x)), JSON.stringify(noted.slice(-3)));
    await shotOf(qp, 'S24p6-gate-before');
    const lifted = await ev(() => {
      const h = window.__game;
      const key = h.content.list().find((c) => c.key);
      h.content.open(key.id);
      h.advance(0.2);
      return { info: h.gate.info(), page: h.state().page.gate === undefined, notes: h.notes().map((n) => n.text) };
    });
    check('S24p6 gate: opening the nagranie lifts it with the planet own footnote', lifted.info === null && lifted.page && lifted.notes.some((x) => /Nagranie\s+okazano/.test(x)), JSON.stringify({ info: lifted.info, page: lifted.page, notes: lifted.notes.slice(-2) }));
    await turn(5);
    for (let k = 0; k < 4 && !(await ev(() => window.__game.state()?.enemies.some((e) => e.boss))); k++) {
      if (await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)) {
        await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
        await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
        await sleep(300);
        await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
      }
      await sleep(900);
    }
    await qp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      return b ? { hp: b.hpMax, loc: window.__game.state().page.location, name: [...document.querySelectorAll('text')].some((x) => /^\s*ANKIETA\s*$/.test(x.textContent ?? '')), variant: document.querySelector('[data-part=variant]') !== null } : null;
    });
    check('S24p6 boss: the Ankieta on the archiwum reading room, racja 300, named, no variant line', boss !== null && boss.loc === 'archiwum' && boss.hp === 300 && boss.name && !boss.variant, JSON.stringify(boss));
    const row = await ev(() => {
      const h = window.__game;
      h.state().player.suspended = false;
      const b = h.state().enemies.find((e) => e.boss);
      if (b) h.placePlayer(b.x, b.y + 220);
      h.advance(4.5);
      return { cells: document.querySelectorAll('[data-part=survey] > g').length, notes: h.notes().map((n) => n.text) };
    });
    await sleep(500);
    const rowDom = await ev(() => ({ cells: document.querySelectorAll('[data-part=survey] > g').length }));
    check('S24p6 boss: after 4 s the survey row of five squares is drawn and the hint is written', (row.cells === 5 || rowDom.cells === 5) && row.notes.some((x) => /Oceń\s+rozmowę\s+w\s+skali/.test(x)), JSON.stringify({ row: row.cells, dom: rowDom.cells, notes: row.notes.slice(-2) }));
    await shotOf(qp, 'S24p6-boss-row');
    let first = null;
    for (let i = 0; i < 50 && !first; i++) {
      const info = await ev(() => window.__game.spor.info());
      if (info?.open && info.phase === 1) first = info;
      else await sleep(200);
    }
    check('S24p6 Spór: the planet 6 comment (story.p6.boss.spor1) is posted and the right reply is the regulaminowy one', first !== null && first.commentKey === 'story.p6.boss.spor1.comment' && first.replies[first.correct].textKey.endsWith('.regulaminowy'), JSON.stringify({ key: first?.commentKey, right: first ? first.replies[first.correct].textKey : null }));
    await qctx.close();
  }

  // ---------- 6i. planet 7 content (S26): jaskinia x3 then rownina x3, every prop drawn, no gate, Hipoteza with racja 300 and the variant line (entered by the run hook: planets 7-9 are past CAMPAIGN_LAST until S27) ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S26p7 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S26p7 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    await ev(() => window.__game.start(43, { plan: { kind: 'campaign', planet: 6, priority: 'niski', lawId: 'nie-przeszkadzac' }, pageCount: 6 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const turn = async (k) => {
      await ev((n) => {
        window.__game.state().enemies.length = 0;
        window.__game.turnTo(n);
      }, k);
      await qp.waitForFunction((n) => window.__game.state()?.pageIndex === n && !window.__game.state().turning, k, { timeout: 6000 }).catch(() => undefined);
      await sleep(500);
    };
    const drawn = () => ev(() => {
      const s = window.__game.state();
      const nodes = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
      return { loc: s.page.location, gate: s.page.gate !== undefined, props: nodes.length, drawn: nodes.filter((n) => n.childElementCount > 0).length };
    });
    const locs = await ev(() => window.__game.state().pages.map((p) => p.location));
    check('S26p7 pages: jaskinia x3, rownina x3', locs.join() === 'jaskinia,jaskinia,jaskinia,rownina,rownina,rownina', JSON.stringify(locs));
    const j1 = await drawn();
    check('S26p7 page 1: a jaskinia with every prop drawn and no gate', j1.loc === 'jaskinia' && !j1.gate && j1.props >= 6 && j1.props === j1.drawn, JSON.stringify(j1));
    await shotOf(qp, 'S26-jaskinia-1');
    await turn(2);
    const j3 = await drawn();
    check('S26p7 page 3: a jaskinia with every prop drawn', j3.loc === 'jaskinia' && j3.props >= 6 && j3.props === j3.drawn, JSON.stringify(j3));
    await turn(3);
    const r4 = await drawn();
    check('S26p7 page 4: a rownina with every prop drawn and no gate', r4.loc === 'rownina' && !r4.gate && r4.props >= 4 && r4.props === r4.drawn, JSON.stringify(r4));
    await shotOf(qp, 'S26-rownina-4');
    await turn(5);
    await qp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      const v = document.querySelector('[data-part=variant]');
      return b ? { hp: b.hpMax, loc: window.__game.state().page.location, variant: v?.textContent ?? null } : null;
    });
    check('S26p7 boss: Hipoteza on the rownina has racja 300 and the variant line', boss !== null && boss.hp === 300 && boss.loc === 'rownina' && boss.variant === 'Hipoteza, wersja robocza, uzupełniona', JSON.stringify(boss));
    await shotOf(qp, 'S26-boss-p7');
    await qctx.close();
  }

  // ---------- 6i'. planet 8 content (S26): rownina/jaskinia/wyzyna, the elite gate on the last jaskinia page, wyzyna props, Hipoteza with the dlon arm (entered by the run hook: planets 7-9 are past CAMPAIGN_LAST until S27) ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S26p8 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S26p8 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    // the base of planet 8 (clerk, h:p8 board, ticket a's awizo) is out of reach until S27 raises CAMPAIGN_LAST: the case file is pulled back to planet 6, so
    // those are covered in planets/p8.test.ts and the leg enters the run by the hook
    await ev(() => window.__game.start(43, { plan: { kind: 'campaign', planet: 7, priority: 'niski', lawId: 'grawitacja' }, pageCount: 6 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const turn = async (k) => {
      await ev((n) => {
        window.__game.state().enemies.length = 0;
        window.__game.turnTo(n);
      }, k);
      await qp.waitForFunction((n) => window.__game.state()?.pageIndex === n && !window.__game.state().turning, k, { timeout: 6000 }).catch(() => undefined);
      await sleep(500);
    };
    const locs = await ev(() => window.__game.state().pages.map((q) => q.location));
    check('S26p8 pages: rownina x2, jaskinia x2, wyzyna x2', locs.join() === 'rownina,rownina,jaskinia,jaskinia,wyzyna,wyzyna', JSON.stringify(locs));
    await turn(3);
    const gate0 = await ev(() => {
      const named = window.__game.enemies.list().filter((e) => e.named);
      return {
        loc: window.__game.state().page.location,
        info: window.__game.gate.info(),
        wall: document.querySelectorAll('#page [data-obstacle=gate]').length,
        figure: document.querySelectorAll('#page [data-gate-figure]').length,
        named: named.map((e) => e.named),
      };
    });
    check('S26p8 gate: page 4 is the last jaskinia page, the hatched band, a Rachmistrz and exactly one named elite, Użytkownik Potwierdzający', gate0.loc === 'jaskinia' && gate0.info?.kind === 'elite' && gate0.info.holds && !gate0.info.look && gate0.wall === 1 && gate0.figure === 1 && gate0.named.length === 1 && gate0.named[0] === 'Użytkownik Potwierdzający', JSON.stringify(gate0));
    await ev(() => {
      const h = window.__game;
      const id = h.state().page.gate?.eliteId;
      h.enemies.hit(id, 'mechaniczny', 99999);
      h.advance(0.2);
    });
    for (let k = 0; k < 12 && !(await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)); k++) await sleep(250);
    if (await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)) {
      await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
      await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
      await sleep(300);
      await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
      await sleep(300);
    }
    await sleep(500);
    const lifted = await ev(() => ({ info: window.__game.gate.info(), page: window.__game.state().page.gate === undefined, notes: window.__game.notes().map((n) => n.text) }));
    check('S26p8 gate: when the Użytkownik is slain the gate lifts with the planet own footnote', lifted.info === null && lifted.page && lifted.notes.some((x) => /Odsetek\s+potwierdzających/.test(x)), JSON.stringify({ info: lifted.info, page: lifted.page, notes: lifted.notes.slice(-2) }));
    await ev(() => { window.__game.state().player.suspended = false; });
    await turn(4);
    for (let k = 0; k < 4 && (await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)); k++) {
      await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
      await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
      await sleep(300);
      await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
      await sleep(300);
    }
    const props = await ev(() => {
      const s = window.__game.state();
      const nodes = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
      return { loc: s.page.location, props: nodes.length, drawn: nodes.filter((n) => n.childElementCount > 0).length };
    });
    check('S26p8 page 5: a wyzyna with every prop drawn', props.loc === 'wyzyna' && props.props >= 6 && props.props === props.drawn, JSON.stringify(props));
    await shotOf(qp, 'S26-wyzyna-5');
    await turn(5);
    for (let k = 0; k < 4 && !(await ev(() => window.__game.state()?.enemies.some((e) => e.boss))); k++) {
      if (await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)) {
        await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
        await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
        await sleep(300);
        await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
      }
      await sleep(900);
    }
    await qp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      const v = document.querySelector('[data-part=variant]');
      return b ? { hp: b.hpMax, reach: b.attackRange, loc: window.__game.state().page.location, variant: v?.textContent ?? null, arm: document.querySelectorAll('#world g[data-kind="enemy"] [data-part=arm]').length } : null;
    });
    check('S26p8 boss: Hipoteza on the wyzyna summit, racja 260, reach 60, the variant line and one arm drawn', boss !== null && boss.loc === 'wyzyna' && boss.hp === 260 && boss.reach === 60 && boss.variant === 'Hipoteza, wygenerowana ponownie, anatomia poprawiona' && boss.arm === 1, JSON.stringify(boss));
    let first = null;
    for (let i = 0; i < 50 && !first; i++) {
      const info = await ev(() => window.__game.spor.info());
      if (info?.open && info.phase === 1) first = info;
      else await sleep(200);
    }
    check('S26p8 Spór: the planet 8 comment (story.p8.boss.spor1) is posted and the right reply is the regulaminowy one', first !== null && first.commentKey === 'story.p8.boss.spor1.comment' && first.replies[first.correct].textKey.endsWith('.regulaminowy'), JSON.stringify({ key: first?.commentKey, right: first ? first.replies[first.correct].textKey : null }));
    await shotOf(qp, 'S26-boss-p8');
    await qctx.close();
  }

  }

  if (part('c')) {
  // ---------- 6l. planet 9 content (S27): archiwum and biuro with the observatory props, the teczka gate on page 3, the Wizualizacja with its observation posts (entered by the run hook: planet 9 does not depend on CAMPAIGN_LAST) ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S27p9 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S27p9 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    await ev(() => window.__game.start(49, { plan: { kind: 'campaign', planet: 8, priority: 'niski', lawId: 'czas-wsteczny' }, pageCount: 6 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    const settle = async () => {
      for (let k = 0; k < 4 && (await qp.locator('.sheet:not(.hidden) .entry').first().isVisible().catch(() => false)); k++) {
        await qp.locator('.sheet:not(.hidden) .entry').first().click({ timeout: 2000 }).catch(() => undefined);
        await qp.locator('.sheet:not(.hidden) .install').click({ timeout: 2000 }).catch(() => undefined);
        await sleep(300);
        await qp.locator('.sheet.assigning:not(.hidden) .report.later').click({ timeout: 2000 }).catch(() => undefined);
        await sleep(300);
      }
    };
    const turn = async (k) => {
      await ev((n) => {
        window.__game.state().enemies.length = 0;
        window.__game.turnTo(n);
      }, k);
      await qp.waitForFunction((n) => window.__game.state()?.pageIndex === n && !window.__game.state().turning, k, { timeout: 6000 }).catch(() => undefined);
      await sleep(500);
      await settle();
    };
    const locs = await ev(() => window.__game.state().pages.map((q) => q.location));
    check('S27p9 pages: archiwum x3, biuro x3', locs.join() === 'archiwum,archiwum,archiwum,biuro,biuro,biuro', JSON.stringify(locs));
    const props = async () =>
      ev(() => {
        const nodes = [...document.querySelectorAll('#page [data-obstacle="prop"]')];
        return { loc: window.__game.state().page.location, props: nodes.length, drawn: nodes.filter((n) => n.childElementCount > 0).length };
      });
    await turn(1);
    const a1 = await props();
    check('S27p9 page 2: an archiwum with every prop drawn', a1.loc === 'archiwum' && a1.props >= 6 && a1.props === a1.drawn, JSON.stringify(a1));
    await shotOf(qp, 'S27-archiwum-2');
    await turn(2);
    const gate0 = await ev(() => ({ loc: window.__game.state().page.location, info: window.__game.gate.info(), wall: document.querySelectorAll('#page [data-obstacle=gate]').length, figure: document.querySelectorAll('#page [data-gate-figure]').length, keys: window.__game.state().page.content.filter((c) => c.kind === 'teczka' && c.key).length }));
    check('S27p9 gate: page 3 is the last archiwum page, a teczka gate on the hatched band with a Dyżurny and one key folder', gate0.loc === 'archiwum' && gate0.info?.kind === 'teczka' && gate0.info.holds && !gate0.info.look && gate0.wall === 1 && gate0.figure === 1 && gate0.keys === 1, JSON.stringify(gate0));
    await turn(3);
    const b3 = await props();
    check('S27p9 page 4: a biuro with every prop drawn', b3.loc === 'biuro' && b3.props >= 5 && b3.props === b3.drawn, JSON.stringify(b3));
    await shotOf(qp, 'S27-biuro-4');
    await turn(5);
    for (let k = 0; k < 4 && !(await ev(() => window.__game.state()?.enemies.some((e) => e.boss))); k++) await sleep(900);
    await qp.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss), null, { timeout: 8000 }).catch(() => undefined);
    await sleep(600);
    const boss = await ev(() => {
      const b = window.__game.state().enemies.find((e) => e.boss);
      return b ? { hp: b.hpMax, e: b.existence, claim: b.claim?.textKey ?? null, loc: window.__game.state().page.location, variant: document.querySelector('[data-part=variant]')?.textContent ?? null, name: [...document.querySelectorAll('#world g[data-kind="enemy"] text')].map((x) => x.textContent ?? '').some((x) => /WIZUALIZACJA/.test(x)) } : null;
    });
    check('S27p9 boss: the Wizualizacja on the biuro hall, racja 320, existence 0.4, named, no variant line', boss !== null && boss.loc === 'biuro' && boss.hp === 320 && boss.e === 0.4 && boss.claim === 'enemies.claim.boss.wizualizacja' && boss.name && !boss.variant, JSON.stringify(boss));
    let first = null;
    for (let i = 0; i < 50 && !first; i++) {
      const info = await ev(() => window.__game.spor.info());
      if (info?.open && info.phase === 1) first = info;
      else await sleep(200);
    }
    check('S27p9 Spór: the planet 9 comment (story.p9.boss.spor1) is posted and the right reply is the egzystencjalny one', first !== null && first.commentKey === 'story.p9.boss.spor1.comment' && first.replies[first.correct].textKey.endsWith('.egzystencjalny'), JSON.stringify({ key: first?.commentKey, right: first ? first.replies[first.correct].textKey : null }));
    // hold the boss and the player still, and let the hero's blows rest, so only the posts move its racja
    await ev(() => {
      const g = window.__game;
      const s = g.state();
      const b = s.enemies.find((e) => e.boss);
      b.rt.speedMul = 0;
      b.rt.atkSpeed = 0.0001;
      b.attackTimer = 1e6;
      s.player.attackTimer = 1e6;
      s.player.suspended = false;
      s.enemies = [b];
      g.spor.answer(g.spor.info().correct);
    });
    // the first post: 4 s after arrival (some of that has gone), then it is drawn on the floor
    for (let i = 0; i < 60 && !(await ev(() => window.__game.state().enemies[0].rt.obs.posts.length > 0)); i++) await ev(() => window.__game.advance(0.2));
    await sleep(500);
    const post1 = await ev(() => {
      const b = window.__game.state().enemies[0];
      const q = b.rt.obs.posts[0];
      return { n: b.rt.obs.posts.length, solid: q ? !q.generated : null, drawn: document.querySelectorAll('#world [data-part="posts"] [data-post]').length };
    });
    check('S27p9 posts: one solid observation post is marked and drawn on the floor', post1.n === 1 && post1.solid === true && post1.drawn === 1, JSON.stringify(post1));
    await shotOf(qp, 'S27-boss-post');
    // 2 s inside: observed, held for 3 s, existence 1
    await ev(() => {
      const g = window.__game;
      const s = g.state();
      const q = s.enemies[0].rt.obs.posts[0];
      s.player.x = q.x;
      s.player.y = q.y;
      for (let i = 0; i < 24; i++) {
        s.player.hp = s.player.hpMax;
        g.advance(0.1);
      }
    });
    const seen = await ev(() => {
      const b = window.__game.state().enemies[0];
      return { held: b.statuses.some((x) => x.kind === 'zablokowany'), e: b.existence, posts: b.rt.obs.posts.length, notes: window.__game.notes().map((n) => n.text).slice(-4) };
    });
    check('S27p9 posts: 2 s in the post observes: the Wizualizacja is held (zablokowany) and exists at 1, the post goes', seen.held && seen.e === 1 && seen.posts === 0 && seen.notes.some((x) => /Dokonano obserwacji/.test(x)), JSON.stringify(seen));
    // an unanswered post: after 6 s two Wygenerowane of tier 1 and the next post (the hold of 3 s runs out first; the wait for the next post is cut short)
    await ev(() => {
      const g = window.__game;
      const s = g.state();
      s.player.x = 100;
      s.player.y = 100;
      const b = s.enemies[0];
      for (let i = 0; i < 36; i++) {
        s.player.hp = s.player.hpMax;
        g.advance(0.1);
      }
      b.rt.obs.wait = 0.05;
      s.enemies = s.enemies.filter((e) => e.boss);
      for (let i = 0; i < 5; i++) g.advance(0.1);
    });
    const before = await ev(() => {
      const s = window.__game.state();
      return { held: s.enemies[0].statuses.some((x) => x.kind === 'zablokowany'), posts: s.enemies[0].rt.obs.posts.length, gen: s.enemies.filter((e) => e.family === 'wygenerowane' && !e.boss).length };
    });
    await ev(() => {
      const g = window.__game;
      const s = g.state();
      for (let i = 0; i < 66; i++) {
        s.player.hp = s.player.hpMax;
        s.player.x = 100;
        s.player.y = 100;
        g.advance(0.1);
      }
    });
    const filled = await ev(() => {
      const s = window.__game.state();
      const small = s.enemies.filter((e) => e.family === 'wygenerowane' && !e.boss && e.tier === 1).length;
      return { small, gen: s.enemies.filter((e) => e.family === 'wygenerowane' && !e.boss).length, posts: s.enemies[0].rt.obs.posts.length, age: s.enemies[0].rt.obs.age, notes: window.__game.notes().map((n) => n.text).slice(-8) };
    });
    check('S27p9 posts: a post left unanswered summons two Wygenerowane of tier 1 and a new post is marked', before.posts === 1 && !before.held && filled.small >= 2 && filled.gen >= 2 && filled.posts === 1 && filled.age < 2, JSON.stringify({ before, filled }));
    // phase 2: at half racja two posts round the player, one dotted; 2 s in the dotted one heals a tenth and clears both
    await ev(() => {
      const g = window.__game;
      const s = g.state();
      s.enemies = s.enemies.filter((e) => e.boss);
      const b = s.enemies[0];
      s.player.x = 600;
      s.player.y = 600;
      b.hp = b.hpMax / 2 - 5;
      for (let i = 0; i < 70 && b.rt.obs.posts.length !== 2; i++) {
        s.player.hp = s.player.hpMax;
        g.advance(0.1);
      }
    });
    await sleep(500);
    const two = await ev(() => {
      const b = window.__game.state().enemies[0];
      return { phase: b.rt.phase, posts: b.rt.obs.posts.map((q) => q.generated), drawn: document.querySelectorAll('#world [data-part="posts"] [data-post]').length, dotted: document.querySelectorAll('#world [data-part="posts"] [stroke-dasharray="2 6"]').length };
    });
    check('S27p9 phase 2: two posts round the player, one solid and one dotted, both drawn', two.phase === 2 && two.posts.length === 2 && two.posts.filter(Boolean).length === 1 && two.drawn === 2 && two.dotted === 1, JSON.stringify(two));
    await shotOf(qp, 'S27-boss-phase2');
    const heal = await ev(() => {
      const g = window.__game;
      const s = g.state();
      const b = s.enemies[0];
      const q = b.rt.obs.posts.find((p) => p.generated);
      const hp0 = b.hp;
      s.player.x = q.x;
      s.player.y = q.y;
      for (let i = 0; i < 24; i++) {
        s.player.hp = s.player.hpMax;
        g.advance(0.1);
      }
      return { gained: b.hp - hp0, tenth: b.hpMax * 0.1, posts: b.rt.obs.posts.length, held: b.statuses.some((x) => x.kind === 'zablokowany') };
    });
    check('S27p9 phase 2: 2 s in the dotted post heals a tenth of the racja, clears both posts and does not hold the boss', Math.abs(heal.gained - heal.tenth) < 2 && heal.posts === 0 && !heal.held, JSON.stringify(heal));
    await qctx.close();
  }

  // ---------- 6k'. Akt II systems (S24): the reopened card for a save with the old closed list, once; the two elite affixes ----------
  {
    const qctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await qctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const qp = await qctx.newPage();
    qp.on('pageerror', (e) => problems.push(`S24 pageerror: ${e.message}`));
    qp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S24 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => qp.evaluate(fn, arg);
    await qp.goto(BASE, { waitUntil: 'load' });
    await qp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await qp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await qp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 });
    await sleep(500);
    const oldSave = { current: 0, closed: [0, 1, 2], finalTicket: false, caseClosed: true, extras: 0, cards: { opening: true, chapters: [0, 1, 2, -1, -2, -3], finale: true } };
    const ok = await intoCase(qp, oldSave);
    await sleep(900);
    const red = await ev(() => {
      const l = document.querySelector('.card-layer');
      const camp = window.__game.meta().character?.campaign;
      return { kind: l?.dataset.card ?? null, red: l?.classList.contains('rewritten') ?? false, text: l?.textContent ?? '', stamp: l?.querySelector('.card-stamp')?.textContent ?? '', hero: !!l?.querySelector('.card-hero'), flag: camp?.reopened ?? null, current: camp?.current ?? null, closed: camp?.closed ?? null };
    });
    check('S24 reopened: a save closed at planets 1-3 shows the red "Sprawę wznowiono" card first, with the WZNOWIONO stamp, its three story lines and no hero line; the flag is taken', ok === true && red.kind === 'reopened' && red.red && red.stamp === 'WZNOWIONO' && /Sprawę wznowiono/.test(red.text) && /Wnioskodawca pozostaje na liście oczekujących/.test(red.text) && !red.hero && red.flag === null && red.current === 3 && red.closed.join() === '0,1,2' && !/story\.|screens\.cards|\[brak/i.test(red.text), JSON.stringify(red));
    await shotOf(qp, 'S24-reopened');
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 }).catch(() => undefined);
    await sleep(900);
    const next = await ev(() => ({ kind: document.querySelector('.card-layer')?.dataset.card ?? null, plan: window.__game.state()?.plan?.planet ?? null }));
    check('S24 reopened: the planet 4 chapter card follows it', next.kind === 'chapter' && next.plan === 3, JSON.stringify(next));
    await qp.locator('.card-layer .card-skip').click({ timeout: 3000 }).catch(() => undefined);
    await sleep(500);
    const again = await ev(() => {
      const g = window.__game;
      const a = g.exportArchive();
      g.importArchive(a);
      return { ok: true };
    });
    await sleep(900);
    const once = await ev(() => ({ kind: document.querySelector('.card-layer')?.dataset.card ?? null, flag: window.__game.meta().character?.campaign?.reopened ?? null }));
    check('S24 reopened: the card is shown once; the saved case file reads back without it', again.ok && once.kind !== 'reopened' && once.flag === null, JSON.stringify(once));
    await qp.locator('.card-layer .card-skip').click({ timeout: 1500 }).catch(() => undefined);

    // the two affixes on planet 4
    await ev(() => window.__game.start(47, { plan: { kind: 'campaign', planet: 3, priority: 'niski', lawId: 'godziny-konsultanta' }, pageCount: 3 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    await ev(() => {
      const g = window.__game;
      g.state().player.suspended = true;
      g.state().player.level = 25; // a kill must not print the update form that holds the run
      g.enemies.clear();
      g.enemies.spawnFamily('urzadzenia', 1, { elite: 'dwuetapowy' });
    });
    await sleep(500);
    const d0 = await ev(() => {
      const e = window.__game.enemies.list()[0];
      const st = window.__game.state().enemies[0];
      return { claim: e?.claim ?? null, type: st?.claim?.type ?? null, bubble: [...document.querySelectorAll('#world g[data-kind="enemy"] .bubble')].map((b) => b.textContent ?? '') };
    });
    check('S24 dwuetapowy: the elite\'s claim bubble reads "1/2"', /claimStep\.urzadzenia\..+\.1$/.test(d0.claim ?? '') && d0.bubble.some((x) => /\(1\/2\)/.test(x)), JSON.stringify(d0));
    await ev((ty) => {
      const g = window.__game;
      g.state().enemies[0].hp = g.state().enemies[0].hpMax = 9999;
      g.enemies.hit(g.enemies.list()[0].id, ty, 5);
    }, d0.type);
    await sleep(600);
    const d1 = await ev(() => ({ struck: window.__game.state().enemies[0]?.claim?.struck ?? false, claim: window.__game.enemies.list()[0]?.claim ?? null, bubble: [...document.querySelectorAll('#world g[data-kind="enemy"] .bubble')].map((b) => b.textContent ?? '') }));
    check('S24 dwuetapowy: the first rebuttal does not break the claim, the bracket moves to 2/2', !d1.struck && /\.2$/.test(d1.claim ?? '') && d1.bubble.some((x) => /\(2\/2\)/.test(x)), JSON.stringify(d1));
    await ev((ty) => {
      const g = window.__game;
      g.advance(0.6);
      g.enemies.hit(g.enemies.list()[0].id, ty, 5);
    }, d0.type);
    const d2 = await ev(() => ({ struck: window.__game.state().enemies[0]?.claim?.struck ?? false }));
    check('S24 dwuetapowy: the second rebuttal breaks it', d2.struck === true, JSON.stringify(d2));

    await ev(() => {
      const g = window.__game;
      g.enemies.clear();
      g.enemies.spawnFamily('urzadzenia', 1, { elite: 'oddzwaniajacy' });
    });
    await sleep(400);
    const o0 = await ev(() => {
      const g = window.__game;
      const e = g.state().enemies[0];
      const max = e.hpMax;
      g.enemies.hit(e.id, 'mechaniczny', 99999);
      return { max, gone: g.state().enemies.length === 0 };
    });
    await ev(() => window.__game.advance(1));
    const o1 = await ev(() => window.__game.enemies.list().length);
    await ev(() => window.__game.advance(3.4));
    await sleep(600);
    const o2 = await ev(() => {
      const g = window.__game;
      const e = g.state().enemies[0];
      return { n: g.state().enemies.length, hp: e?.hp ?? 0, max: e?.hpMax ?? 0, claim: e?.claim?.textKey ?? null, affix: e?.elite?.affix ?? null, bubble: [...document.querySelectorAll('#world g[data-kind="enemy"] .bubble')].map((b) => b.textContent ?? ''), restrike: document.querySelectorAll('#fx .restrike').length };
    });
    check('S24 oddzwaniajacy: struck, it is gone for 4 s, then returns once at 30% racja with the claim "Oddzwaniam"', o0.gone && o1 === 0 && o2.n === 1 && o2.affix === 'oddzwaniajacy' && Math.abs(o2.hp / o2.max - 0.3) < 0.05 && o2.claim === 'enemies.claim.oddzwaniam' && o2.bubble.some((x) => /Oddzwaniam/.test(x)), JSON.stringify({ o0, o1, o2 }));
    check('S24 oddzwaniajacy: it is inked again over its strike (the two strokes drawn again on its spot as it returns)', o2.restrike === 1, JSON.stringify({ restrike: o2.restrike }));
    await shotOf(qp, 'S24-oddzwaniajacy');

    // S26: the two Akt III affixes on planet 7 (index 6): niepotwierdzony flickers on a non-Wygenerowane body, polubiony is shielded by the crowd
    await ev(() => window.__game.start(48, { plan: { kind: 'campaign', planet: 6, priority: 'niski', lawId: 'godziny-konsultanta' }, pageCount: 3 }));
    await sleep(700);
    for (let k = 0; k < 4 && (await ev(() => window.__game.state()?.modal ?? null)); k++) {
      await qp.locator('.pop-wrap .form-btn, .pop-wrap button').locator('visible=true').first().click({ timeout: 2000 }).catch(() => undefined);
      await sleep(400);
    }
    await ev(() => {
      const g = window.__game;
      g.state().player.suspended = true;
      g.state().player.level = 25;
      g.enemies.clear();
      g.enemies.spawnFamily('urzadzenia', 1, { elite: 'niepotwierdzony' });
    });
    await sleep(400);
    // ART 2.4: existence is drawn as inherited stroke-opacity on the body group (no group opacity); absent = solid
    const opac = () => ev(() => {
      const f = document.querySelector('#world g[data-kind="enemy"] [data-part="fig"]');
      if (!f) return -1;
      const o = f.getAttribute('stroke-opacity');
      return o === null ? 1 : Number(o);
    });
    await ev(() => window.__game.advance(3));
    const n0 = await ev(() => window.__game.enemies.list()[0]?.existence ?? null);
    await ev(() => window.__game.advance(2.6));
    await sleep(300);
    const n1 = await ev(() => window.__game.enemies.list()[0]?.existence ?? null);
    const n1o = await opac();
    await shotOf(qp, 'S26-niepotwierdzony');
    await ev(() => window.__game.advance(2.5));
    await sleep(300);
    const n2 = await ev(() => window.__game.enemies.list()[0]?.existence ?? null);
    const n2o = await opac();
    check('S26 niepotwierdzony: a Urządzenia body is solid, flickers to 0.3 after 6 s (drawn lighter), and is solid again after 2 s', n0 === null && n1 === 0.3 && n2 === null && n1o < 0.9 && n2o >= 0.99, JSON.stringify({ n0, n1, n1o, n2, n2o }));

    await ev(() => {
      const g = window.__game;
      g.enemies.clear();
      g.enemies.spawnFamily('urzadzenia', 1, { elite: 'polubiony' });
    });
    await sleep(300);
    const pol = await ev(() => {
      const g = window.__game;
      const e = g.state().enemies[0];
      e.hp = e.hpMax = 99999;
      g.enemies.hit(e.id, 'mechaniczny', 1000);
      const alone = e.hpMax - e.hp;
      const ids = g.enemies.spawnFamily('urzadzenia', 6);
      g.state().enemies.filter((x) => ids.includes(x.id)).forEach((x, i) => {
        x.x = e.x + 40 + i * 12;
        x.y = e.y + 30;
        x.home = { x: x.x, y: x.y };
      });
      const e2 = g.state().enemies.find((x) => x.elite?.affix === 'polubiony');
      e2.hp = e2.hpMax = 99999;
      g.enemies.hit(e2.id, 'mechaniczny', 1000);
      return { alone, crowd: e2.hpMax - e2.hp, n: g.state().enemies.length };
    });
    await sleep(300);
    await shotOf(qp, 'S26-polubiony');
    check('S26 polubiony: with a crowd around it the elite takes 40% less', pol.alone > 0 && Math.abs(pol.crowd / pol.alone - 0.6) < 0.08, JSON.stringify(pol));
    await qctx.close();
  }

  // ---------- 6j. the finale (S15): the return card, then per hero the three phases through the hook, the stamp, the case closed ----------
  {
    const fctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await fctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const fp = await fctx.newPage();
    fp.on('pageerror', (e) => problems.push(`S15 pageerror: ${e.message}`));
    fp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error' || m.type() === 'warning') problems.push(`S15 console.${m.type()}: ${m.text()}`);
    });
    const ev = (fn, arg) => fp.evaluate(fn, arg);
    await fp.goto(BASE, { waitUntil: 'load' });
    await fp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await fp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await fp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
    await fp.locator('.card-layer').first().waitFor({ state: 'visible', timeout: 5000 });
    await fp.locator('.card-layer .card-paper').first().click({ timeout: 3000 });
    await sleep(300);
    // the return ticket on the desk: its own red card once, PRZEPISANO, the three lines of story.finale.card
    const card = await ev(() => {
      const h = window.__game;
      h.setCampaignView({ planetIndex: 0, closed: [0, 1, 2], caseClosed: false, finale: true });
      h.startBase();
      const c = document.querySelector('.card-layer');
      const stamp = c?.querySelector('.card-stamp')?.getBoundingClientRect();
      const last = [...(c?.querySelectorAll('.card-line') ?? [])].pop()?.getBoundingClientRect();
      return c
        ? { kind: c.dataset.card, red: c.classList.contains('rewritten'), stamp: c.querySelector('.card-stamp')?.textContent, title: c.querySelector('.card-title')?.textContent, lines: c.querySelectorAll('.card-line').length, text: c.textContent, clear: stamp && last ? stamp.top >= last.bottom - 2 : false }
        : null;
    });
    check('S15 return card: the final ticket base shows its red card (Bilet powrotny, PRZEPISANO, three story lines, the stamp clear of the text)', card !== null && card.kind === 'finale' && card.red && card.stamp === 'PRZEPISANO' && /Planeta Dwudziesta Trzecia/.test(card.title ?? '') && card.lines === 3 && /Asystent w\s+wersji 0\.9/.test(card.text) && card.clear, JSON.stringify(card && { kind: card.kind, stamp: card.stamp, title: card.title, lines: card.lines, clear: card.clear }));
    await shotOf(fp, 'S15-return-card');
    await ev(() => {
      document.querySelector('.card-layer .card-paper')?.click();
      window.__game.setCampaignView(null);
    });
    // the caption under each hero's face (story.finale.face.<hero>.name, upper case as the boss captions are)
    const faceName = { pralka: 'SERWISANT AUTORYZOWANY', konsultant: 'KIEROWNIK KOLEJKI', petlowiec: 'WĘZEŁ', kartograf: 'PLANETA NIEISTNIEJĄCA', nalesnik: 'OBSERWATORIUM' };
    const heroes = Object.keys(faceName);
    for (const hero of heroes) {
      const begun = await ev((id) => {
        const h = window.__game;
        const s = h.finale.start(id, { lawId: 'parzystosc', seed: 5 });
        if (!s) return null;
        s.player.hp = s.player.hpMax = 1e9;
        return { info: h.finale.info(), screen: h.screen(), struck: document.querySelectorAll('#page [data-struck]').length, exit: s.page.exit ?? null };
      }, hero);
      check(`S15 ${hero}: the final ticket is one struck base page, the Anomalia at the desk in its first form`, begun !== null && begun.info?.stage === 'form' && begun.info.heroId === hero && begun.screen === 'run' && begun.struck >= 4, JSON.stringify(begun && { stage: begun.info?.stage, struck: begun.struck, screen: begun.screen }));
      await ev(() => window.__game.advance(4));
      await sleep(250);
      const p1 = await ev(() => {
        const h = window.__game;
        const notes = h.notes().map((n) => n.text);
        return { key: h.spor.info()?.commentKey ?? null, bubble: [...document.querySelectorAll('.spor-ask q')].map((b) => b.textContent ?? '').join(' '), number: h.state().ticket.number, old: notes.some((x) => /^Zjawisko lokalne: urządzenie/.test(x)), fix: notes.some((x) => /^Sprostowanie: nie jest to zjawisko lokalne/.test(x)) };
      });
      check(`S15 ${hero}: phase 1 posts its Spór comment with the ticket number filled in, and the old note is followed by its correction`, p1.key === 'story.finale.phase1.spor.comment' && p1.bubble.includes(String(p1.number)) && !p1.bubble.includes('{') && p1.old && p1.fix, JSON.stringify({ key: p1.key, bubble: p1.bubble.slice(0, 40), old: p1.old, fix: p1.fix }));
      const face = await ev(() => {
        const h = window.__game;
        const ok = h.finale.skipTo('face');
        h.advance(2);
        return { ok, info: h.finale.info() };
      });
      await sleep(400);
      const faceDom = await ev((id) => {
        const g = document.querySelector(`[data-kind=enemy][data-id="${id}"]`);
        return { caption: [...(g?.querySelectorAll('text') ?? [])].map((x) => x.textContent ?? '').filter((x) => /^[A-ZĄĆĘŁŃÓŚŹŻ ]{5,}$/.test(x)), measured: document.querySelectorAll('[data-part=measured] path').length };
      }, face.info?.id);
      check(`S15 ${hero}: phase 2 wears the hero's own face (its figure, its caption${hero === 'kartograf' ? ', six measuring arcs' : ''})`, face.ok && face.info?.stage === 'face' && faceDom.caption.join(' ').includes(faceName[hero]) && faceDom.measured === (hero === 'kartograf' ? 6 : 0), JSON.stringify({ stage: face.info?.stage, caption: faceDom.caption, measured: faceDom.measured }));
      await shotOf(fp, `S15-face-${hero}`);
      const last = await ev(() => {
        const h = window.__game;
        const ok = h.finale.skipTo('last');
        h.advance(1);
        return { ok, info: h.finale.info() };
      });
      check(`S15 ${hero}: phase 3 is the existence finish (a coefficient on the body)`, last.ok && last.info?.stage === 'last' && typeof last.info.existence === 'number', JSON.stringify(last.info));
      const end = await ev(() => {
        const h = window.__game;
        const ok = h.finale.skipTo('end');
        const stamp = [...document.querySelectorAll('#world text, #ui div, #ui span')].some((x) => x.childElementCount === 0 && /SPRAWĘ ZAMKNIĘTO/.test(x.textContent ?? ''));
        return { ok, stamp, info: h.finale.info() };
      });
      await sleep(500);
      const stamped = end.stamp || (await ev(() => [...document.querySelectorAll('text, div, span')].some((x) => x.childElementCount === 0 && /SPRAWĘ ZAMKNIĘTO/.test(x.textContent ?? ''))));
      check(`S15 ${hero}: the closing stamp SPRAWĘ ZAMKNIĘTO falls once`, end.ok && end.info?.stage === 'done' && stamped, JSON.stringify({ ok: end.ok, stage: end.info?.stage, stamped }));
      // the stamp is read on clean paper: no bubble speaks over it, it lies clear of the desk's drawing; the final footnote is alone and whole on the slip
      // the closing notes are staggered on the run clock (the final one at 1.8 s, the run filed at 2.8 s): read them at 1.9 s
      await ev(() => window.__game.advance(1.9));
      await sleep(150);
      const atStamp = await ev(() => {
        const st = [...document.querySelectorAll('#fx text.t-stamp')].find((x) => /SPRAWĘ ZAMKNIĘTO/.test(x.textContent ?? ''))?.parentElement?.querySelector('.stamp-frame rect')?.getBoundingClientRect();
        const desk = document.querySelector('[data-station="biurko"]')?.getBoundingClientRect();
        const bubbles = [...document.querySelectorAll('#world .bubble')].filter((b) => b.childElementCount > 0 && Number(getComputedStyle(b).opacity) > 0.05 && !b.classList.contains('bubble-off')).length;
        const list = document.querySelector('.foot .fn-list');
        const ln = list?.querySelector('.fn:last-child');
        const fr = document.querySelector('.foot')?.getBoundingClientRect();
        const lr = ln?.getBoundingClientRect();
        const offDesk = st && desk ? st.bottom <= desk.top + 4 || st.top >= desk.bottom - 4 : null;
        return { st: st && [Math.round(st.top), Math.round(st.bottom)], desk: desk && [Math.round(desk.top), Math.round(desk.bottom)], bubbles, offDesk, notes: list?.children.length ?? 0, finalLast: /Zgłoszenie czeka na rozpatrzenie\.$/.test(ln?.textContent ?? ''), whole: !!(fr && lr && ln && lr.top >= fr.top - 1 && lr.bottom <= fr.bottom + 1 && ln.scrollHeight <= ln.clientHeight + 1) };
      });
      check(`S15 ${hero}: at the closing stamp no bubble speaks, the stamp lies off the desk's drawing, the final footnote is alone and whole on the run's slip`, atStamp.bubbles === 0 && atStamp.offDesk !== false && atStamp.notes === 1 && atStamp.finalLast && atStamp.whole, JSON.stringify(atStamp));
      const meets = await ev(() => window.__game.notes().filter((n) => /^Napotkano (Prototyp|Weryfikację|Hipotezę|urządzenia|powiadomienia|istoty)/.test(n.text)).map((n) => n.text.slice(0, 24)));
      check(`S15 ${hero}: no first-meet note for the Anomalia's bodies (the duel of footnotes replaces them)`, meets.length === 0, JSON.stringify(meets));
      await ev(() => window.__game.advance(3.5));
      await fp.waitForFunction(() => window.__game.screen() === 'baza', null, { timeout: 5000 }).catch(() => undefined);
      await sleep(300);
      const closed = await ev(() => {
        const h = window.__game;
        const s = h.state();
        const last = h.notes().slice(-1)[0]?.text ?? '';
        const foot = document.querySelector('.foot');
        const fr = foot?.getBoundingClientRect();
        const ln = foot?.querySelector('.fn:last-child');
        const lr = ln?.getBoundingClientRect();
        return { screen: h.screen(), phase: s?.phase, c: s?.campaign, plan: s?.plan?.kind, finalNote: /^Sprawę zamknięto prawidłowo/.test(last), whole: !!(fr && lr && ln && lr.top >= fr.top - 1 && lr.bottom <= fr.bottom + 1 && ln.scrollHeight <= ln.clientHeight + 1) };
      });
      check(`S15 ${hero}: back on the base the final footnote is printed again and shown whole on the slip`, closed.finalNote && closed.whole, JSON.stringify({ finalNote: closed.finalNote, whole: closed.whole }));
      check(`S15 ${hero}: the case is closed and the endgame opens on the base (caseClosed, no final ticket, extras on the desk)`, closed.screen === 'baza' && closed.phase === 'base' && closed.c?.caseClosed === true && closed.c.finalTicket === false && [0, 1, 2].every((n) => closed.c.closed.includes(n)) && closed.plan !== 'final', JSON.stringify({ screen: closed.screen, c: closed.c && { closed: closed.c.closed, finalTicket: closed.c.finalTicket, caseClosed: closed.c.caseClosed }, plan: closed.plan }));
      await ev(() => document.querySelector('.card-layer .card-paper')?.click());
    }
    await fctx.close();
  }

  // ---------- 6k2. S21a Przystanki: walk over two stops, the base, the stop board by real taps, travel to the second ----------
  {
    const sctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
    await sctx.addInitScript(() => {
      Math.random = () => 0.4242;
      Date.now = () => 1.75e12;
    });
    const sp = await sctx.newPage();
    sp.on('pageerror', (e) => problems.push(`stops pageerror: ${e.message}`));
    sp.on('console', (m) => {
      if (m.text().includes('Service Worker registration blocked')) return;
      if (m.type() === 'error') problems.push(`stops console.error: ${m.text()}`);
    });
    await sp.goto(BASE, { waitUntil: 'load' });
    await sp.waitForFunction(() => window.__game !== undefined);
    await sleep(1200);
    await sp.locator('#ui').getByText('Rozpocznij', { exact: false }).locator('visible=true').first().click({ timeout: 5000 });
    await sleep(600);
    if ((await sp.evaluate(() => window.__game.screen())) === 'profile') {
      await sp.locator('button.choose').locator('visible=true').first().click({ timeout: 5000 });
      await sleep(900);
    }
    await sp.locator('.card-layer .card-skip').click({ timeout: 3000 }).catch(() => undefined);
    await sp.evaluate(() => window.__game.go('ticket'));
    await sp.locator('.ticket-sheet').waitFor({ state: 'visible', timeout: 3000 });
    await sp.locator('.ticket-sheet button.start').click({ timeout: 2000 });
    await sleep(1400);
    await sp.evaluate(() => window.__game.walkToExit());
    await sp.waitForFunction(() => window.__game.screen() === 'run' && window.__game.state()?.pageIndex === 0, null, { timeout: 8000 });
    // a kill on the way can print the "Dostepna aktualizacja" form, which holds the run: close it with its own button
    const dismiss = async () => {
      for (let k = 0; k < 4; k++) {
        const btn = sp.locator('.pop-wrap button').locator('visible=true').first();
        if (!(await btn.isVisible().catch(() => false))) return;
        await btn.click({ timeout: 2000 }).catch(() => undefined);
        await sleep(500);
      }
    };
    const walkOver = async (idx) => {
      await dismiss();
      // stand beside the post, then really walk onto it: the hook only places the hero, the step does the registering
      await sp.waitForFunction((i) => window.__game.state()?.pageIndex === i && window.__game.stops.info().stop !== null, idx, { timeout: 8000 });
      await sp.evaluate(() => {
        window.__game.enemies.clear();
        window.__game.stops.place(true);
      });
      // the step registers it once the loop has run
      await sp.waitForFunction(() => window.__game.stops.info().stop?.registered === true, null, { timeout: 5000 });
      await sleep(300);
    };
    await walkOver(0);
    const r0 = await sp.evaluate(() => ({ list: window.__game.stops.list(), saved: window.__game.meta().character?.stops ?? null, info: window.__game.stops.info() }));
    check('S21a: walking over the first stop registers page 1 on planet 1 and the save holds it', r0.list[0]?.join() === '0' && r0.saved?.[0]?.join() === '0' && r0.info.stop?.registered === true, JSON.stringify({ list: r0.list, saved: r0.saved }));
    const count = r0.info.count;
    check('S21a: the ticket has a stop on every second page (0, 2, ...)', JSON.stringify(r0.info.carries) === JSON.stringify(Array.from({ length: Math.ceil(count / 2) }, (_, i) => i * 2)) && count >= 3, JSON.stringify({ count, carries: r0.info.carries }));
    // on to page 3 (index 2): the exit twice
    for (const next of [1, 2]) {
      await sp.evaluate(() => {
        window.__game.enemies.clear();
        const e = window.__game.state().page.exit;
        window.__game.placePlayer(e.x + (e.corner[1] === 'l' ? 45 : -45), e.y + (e.corner[0] === 't' ? 45 : -45));
      });
      await dismiss();
      await pickCard(sp); // the corner asks where the case goes
      await sp.waitForFunction((i) => window.__game.state()?.pageIndex === i, next, { timeout: 12000 });
      await sleep(500);
      await dismiss();
    }
    await walkOver(2);
    const r2 = await sp.evaluate(() => ({ list: window.__game.stops.list(), saved: window.__game.meta().character?.stops ?? null }));
    check('S21a: walking over the second stop registers page 3 as well, saved', r2.list[0]?.join() === '0,2' && r2.saved?.[0]?.join() === '0,2', JSON.stringify(r2));
    // leave the run (Zakonczenie through the stop itself would be a tap on the post; use the pause path as the player does)
    await sp.evaluate(() => window.__game.stops.place(false));
    await sleep(300);
    const at = await sp.evaluate(() => {
      const m = window.__game.screenMatrix();
      const p = window.__game.state().page.stop;
      return { x: m.a * p.x + m.e, y: m.d * (p.y - 30) + m.f };
    });
    await sp.touchscreen.tap(at.x, at.y);
    await sp.waitForFunction(() => window.__game.screen() === 'baza', null, { timeout: 8000 });
    await sleep(900);
    const back = await sp.evaluate(() => ({ phase: window.__game.state()?.phase, bm: window.__game.meta().bookmark?.pageIndex ?? null }));
    check('S21a: a real tap on a registered post in the run goes back to the base (bookmark on that page)', back.phase === 'base' && back.bm === 2, JSON.stringify(back));
    // the board: a real tap on the station
    await sp.evaluate(() => {
      const s = window.__game.state();
      const b = s.page.base.stations.find((x) => x.id === 'przystanek');
      window.__game.placePlayer(b.x - 110, b.y + 90);
    });
    await sleep(900);
    const bat = await sp.evaluate(() => {
      const m = window.__game.screenMatrix();
      const b = window.__game.state().page.base.stations.find((x) => x.id === 'przystanek');
      return { x: m.a * b.x + m.e, y: m.d * (b.y - 30) + m.f };
    });
    await sp.touchscreen.tap(bat.x, bat.y + 18);
    await sp.locator('.stops-sheet').waitFor({ state: 'visible', timeout: 4000 });
    const board = await sp.evaluate(() => [...document.querySelectorAll('.stops-sheet .stop-go')].map((b) => b.dataset.stop));
    check('S21a: the board lists the two registered stops of planet 1', board.join() === '0:0,0:2', board.join());
    await shotOf(sp, 'S21a-stop-board');
    const go = sp.locator('.stops-sheet .stop-go[data-stop="0:2"]');
    const gb = await go.boundingBox();
    await sp.touchscreen.tap(gb.x + gb.width / 2, gb.y + gb.height / 2);
    await sp.waitForFunction(() => !document.querySelector('.stops-sheet'), null, { timeout: 4000 });
    await sleep(900);
    const trip = await sp.evaluate(() => ({ screen: window.__game.screen(), phase: window.__game.state()?.phase, idx: window.__game.state()?.pageIndex, count: window.__game.state()?.pageCount, planet: window.__game.state()?.plan?.planet, bm: window.__game.meta().bookmark?.pageIndex ?? null }));
    check('S21a: the board tap leaves the base ready to print page 3 of planet 1', trip.screen === 'baza' && trip.idx === 2 && trip.planet === 0 && trip.count >= 3 && trip.bm === 2, JSON.stringify(trip));
    await sp.evaluate(() => window.__game.walkToExit());
    await sp.waitForFunction(() => window.__game.screen() === 'run', null, { timeout: 8000 });
    await sleep(900);
    const arr = await sp.evaluate(() => {
      const s = window.__game.state();
      return { planet: s.plan?.planet, idx: s.pageIndex, count: s.pageCount, priority: s.plan?.priority, planetName: window.__game.meta().bookmark?.planetName ?? null, registered: window.__game.stops.list() };
    });
    // item level (ITEMS 5.1) mirrored: base of planet 1 = 1, page offset min(2, floor(i*3/n)), Normalny +0
    const ilvl = 1 + Math.min(2, Math.floor((arr.idx * 3) / arr.count));
    check('S21a: walking out lands on page 3 of planet 1 with the page-3 item level, registrations kept', arr.planet === 0 && arr.idx === 2 && arr.priority === 'normalny' && ilvl > 1 + Math.min(2, Math.floor(0 / arr.count)) && arr.registered[0]?.join() === '0,2', JSON.stringify({ ...arr, ilvl }));
    await sctx.close();
  }

  // ---------- 6m. LEVEL (2026-11-30): one page of zones played through, dormant packs, plan, cull, exit; an old bookmark (scripts/smoke-level.mjs) ----------
  await levelLeg({ browser, BASE, UA, check, problems, sleep });

  // ---------- 6n. the office (2026-12): devices, a narada, the courts, the referral cards, the key folder, the ticket of the day (scripts/smoke-office.mjs) ----------
  await officeLeg({ browser, BASE, UA, check, problems, sleep });
  // ---------- 6o. Pouczenie: the first claim holds the world until it is answered (scripts/smoke-lesson.mjs) ----------
  await lessonLeg({ browser, BASE, UA, check, problems, sleep });
  await newcomerLeg({ browser, BASE, UA, check, problems, sleep });

  }

  if (part('a')) {
  // ---------- 7. frame time with 40 enemies ----------
  // a fresh run: the death slip of the step above may still hold the old one
  await page.evaluate(() => window.__game.start(11, { pageCount: 5, lawId: 'grawitacja' }));
  await sleep(1500);
  await settle();
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    if (!s) return;
    g.enemies.clear();
    s.player.hp = s.player.hpMax = 1e9; // stay alive for the whole measurement
    s.hero.pendingLevels = 0;
    for (const f of ['urzadzenia', 'powiadomienia', 'wygenerowane']) g.enemies.spawnFamily(f, f === 'urzadzenia' ? 14 : 13);
    for (const e of s.enemies) e.hp = e.hpMax = 1e9; // nobody dies during the measurement
  });
  await sleep(1500); // let them be drawn in
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const m0 = await metrics();
  const perf = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const deltas = [];
        let last = performance.now();
        const t0 = last;
        const tick = (now) => {
          deltas.push(now - last);
          last = now;
          if (now - t0 < 5000) requestAnimationFrame(tick);
          else resolve({ deltas, enemies: window.__game.state()?.enemies.length ?? 0 });
        };
        requestAnimationFrame(tick);
      }),
  );
  const m1 = await metrics();
  const d = perf.deltas.slice(1).sort((a, b) => a - b);
  const avg = d.reduce((a, b) => a + b, 0) / d.length;
  const p95 = d[Math.floor(d.length * 0.95)] ?? 0;
  const frames = d.length;
  const per = (k) => (((m1[k] ?? 0) - (m0[k] ?? 0)) * 1000) / frames;
  console.log(
    `PERF ${perf.enemies} enemies: frame ${avg.toFixed(2)} ms avg, ${p95.toFixed(1)} ms p95 over ${frames} frames; main thread per frame: task ${per('TaskDuration').toFixed(2)} ms (script ${per('ScriptDuration').toFixed(2)}, layout ${per('LayoutDuration').toFixed(2)}, style ${per('RecalcStyleDuration').toFixed(2)})`,
  );
  await shot('14-forty-enemies');
  check('40 enemies on the page for the measurement', perf.enemies >= 40, String(perf.enemies));

  // the third answer in a row, given with a pad, brings up the jury
  await page.evaluate(() => window.__game.start(7));
  await sleep(600);
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    g.enemies.clear();
    s.player.hp = s.player.hpMax = 1e6;
    for (const id of g.enemies.spawnFamily('urzadzenia', 6)) {
      const e = s.enemies.find((x) => x.id === id);
      if (e) Object.assign(e, { x: s.player.x + 90, y: s.player.y - 20, hp: 1e6, hpMax: 1e6 });
    }
    s.dispute = { streak: 2, best: 2, until: s.time + 60, total: 2 };
  });
  await page.locator('.pad.can').first().waitFor({ timeout: 4000 }).catch(() => undefined);
  await page.locator('.pad.can').first().click({ timeout: 3000 }).catch(() => undefined);
  await sleep(700);
  const jury = await page.evaluate(() => ({ on: document.querySelector('.jury.on') !== null, marks: [...document.querySelectorAll('.jury .jr-mark')].map((n) => n.textContent), title: document.querySelector('.jury .jr-title')?.textContent ?? '' }));
  await shot('15-jury');
  check('a row of answers brings up the jury with three marks and its title', jury.on && jury.marks.length === 3 && jury.marks.every((m) => m && !m.includes('jury')) && jury.title.length > 0, JSON.stringify(jury));

  // the struck are torn in two, and the halves leave nothing behind
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    s.dispute = undefined;
    const id = s.enemies[0]?.id;
    if (id !== undefined) g.enemies.hit(id, 'mechaniczny', 1e9);
  });
  const torn = await page.waitForFunction(() => document.querySelectorAll('.torn-half .rip').length >= 2, null, { timeout: 3000 }).then(() => true, () => false);
  await shot('15-torn');
  const swept = await page.waitForFunction(() => !document.querySelector('.torn-half'), null, { timeout: 4000 }).then(() => true, () => false);
  check('a struck enemy is torn in two and the halves are cleared away', torn && swept, JSON.stringify({ torn, swept }));

  // the final argument: a strip with the hero and the name of the ultimate, which leaves by itself
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    s.time += 100;
    for (let i = 0; i < 14; i++) g.hero.levelUp();
    s.player.meter = 1;
  });
  await sleep(200);
  await page.evaluate(() => window.__game.castUltimate());
  await sleep(350);
  const strip = await page.evaluate(() => document.querySelector('.ult-strip strong')?.textContent ?? '');
  await shot('15-ultimate');
  await sleep(1300);
  const stripGone = await page.evaluate(() => !document.querySelector('.ult-strip'));
  check('an ultimate opens with its strip and the strip leaves', strip.length > 2 && !strip.includes('.ult.') && stripGone, JSON.stringify({ strip, stripGone }));

  // the parties: a boss met in a run of some length is presented once; the run stands still meanwhile, a key moves on
  await page.evaluate(() => window.__game.start(7, { heroId: 'pralka', plan: { kind: 'campaign', planet: 0, priority: 'normalny', lawId: 'czas-wsteczny' } }));
  await sleep(600);
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.state();
    s.time += 100;
    s.player.hp = s.player.hpMax = 1e6;
    g.turnTo(s.pageCount - 1);
  });
  await page.waitForFunction(() => window.__game.state()?.enemies.some((e) => e.boss) && !window.__game.state()?.turning, null, { timeout: 8000 }).catch(() => undefined);
  await page.evaluate(() => {
    const e = window.__game.state().enemies.find((x) => x.boss);
    if (e) window.__game.placePlayer(e.x - 180, e.y + 90);
  });
  await page.waitForSelector('.parties', { timeout: 4000 }).catch(() => undefined);
  await sleep(500);
  const stand = () => page.evaluate(() => ({ names: [...document.querySelectorAll('.parties .po-name strong')].map((n) => n.textContent), t: window.__game.state()?.time ?? 0 }));
  const meet0 = await stand();
  await sleep(300);
  const meet1 = await stand();
  await shot('15-parties');
  await page.keyboard.press('Space');
  await sleep(500);
  const meet2 = await stand();
  check('the parties are presented by name before a boss and the run stands still', meet1.names.length === 2 && meet1.names.every((n) => n && !n.includes('.')) && meet0.t === meet1.t, JSON.stringify([meet0, meet1]));
  check('a key puts the poster away, once and for all', meet2.names.length === 0 && meet2.t > meet1.t, JSON.stringify(meet2));

  // the closing protocol: a won ticket of some length ends on its poster over the base; the button files it
  await page.evaluate(() => window.__game.start(7));
  await sleep(600);
  await page.evaluate(() => {
    const s = window.__game.state();
    s.enemies.length = 0;
    s.kills = 20;
    s.dispute = { streak: 0, best: 13, until: 0, total: 19 };
    s.time += 200;
    s.victoryAt = s.time;
  });
  await page.locator('.closing .cl-go').waitFor({ state: 'visible', timeout: 6000 }).catch(() => undefined);
  await sleep(900);
  await shot('15-closing');
  const closing = await page.evaluate(() => ({ screen: window.__game.screen(), finding: document.querySelector('.closing')?.dataset.finding ?? null, text: document.querySelector('.closing')?.textContent ?? '' }));
  await page.locator('.closing .cl-go').click({ timeout: 3000 }).catch(() => undefined);
  await sleep(300);
  const filed = await page.evaluate(() => document.querySelector('.closing') === null);
  check('the closing protocol stands over the base with its finding, no key shows, and the button files it', closing.screen === 'baza' && closing.finding === 'bezsporna' && !/screens\./.test(closing.text) && filed, JSON.stringify({ ...closing, filed }));

  // choosing a hero: all of them in the line-up, one touch shows one
  await page.evaluate(() => window.__game.hero.profile());
  await page.locator('.profile .lu').nth(3).click({ timeout: 3000 });
  const lineup = await page.evaluate(() => ({ n: document.querySelectorAll('.profile .lu').length, on: [...document.querySelectorAll('.profile .lu')].findIndex((b) => b.getAttribute('aria-pressed') === 'true'), dyes: document.querySelectorAll('.profile .avatar .dye').length }));
  check('the line-up shows every hero in costume and picks the one touched', lineup.n >= 5 && lineup.on === 3 && lineup.dyes > 5, JSON.stringify(lineup));
  if (PERF_MAX !== null) check(`average frame under ${PERF_MAX} ms`, avg <= PERF_MAX, `${avg.toFixed(2)} ms`);
  }
} catch (e) {
  problems.push(`script: ${e instanceof Error ? e.message : String(e)}`);
} finally {
  await browser?.close();
  stop();
}

check('no page or console errors', problems.length === 0);
for (const p of problems.slice(0, 15)) console.log(' -', p.slice(0, 300));
const failed = checks.filter((c) => !c.ok);
console.log(failed.length === 0 ? 'SMOKE PASSED' : `SMOKE FAILED: ${failed.map((c) => c.name).join('; ')}`);
process.exit(failed.length === 0 ? 0 : 1);
