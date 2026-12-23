// Smoke leg "pages as levels" (LEVEL, quality pass 2026-11-30): one 2400x3000 page of zones played through as a player would.
// The entrance zone is quiet; the hero walks the route to the exit (a breadth-first path over the colliders, the scripts/pathwalk.mjs
// idea, but the enemies stay); a pack wakes as a group when the hero comes near while a far pack still sleeps (a dormant enemy gets
// no AI step: its runtime and position do not change); the page plan hatches the visited zones; figures off the view are culled
// (display:none); the exit turns the page. Then a bookmark without `gen` (made before the pages of zones) resumes at the page entrance.
// Used by scripts/smoke.mjs; runnable alone against a running preview: node scripts/smoke-level.mjs <base url>.

import { pickCard } from './browser.mjs';

/** In the page: the path cells from the player to the exit (null when there is none). */
function routeToExit() {
  const s = window.__game.state();
  const pg = s.page;
  const e = pg.exit;
  if (!e) return null;
  const G = 20;
  const R = 22;
  const W = Math.ceil(pg.w / G);
  const H = Math.ceil(pg.h / G);
  const blocked = new Uint8Array(W * H);
  const lo = pg.inset + R;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x * G < lo || x * G > pg.w - lo || y * G < lo || y * G > pg.h - lo) blocked[y * W + x] = 1;
  for (const o of pg.obstacles)
    for (const c of o.colliders) {
      const rr = c.r + R;
      for (let y = Math.max(0, Math.floor((c.y - rr) / G)); y <= Math.min(H - 1, Math.ceil((c.y + rr) / G)); y++)
        for (let x = Math.max(0, Math.floor((c.x - rr) / G)); x <= Math.min(W - 1, Math.ceil((c.x + rr) / G)); x++) if (Math.hypot(x * G - c.x, y * G - c.y) < rr) blocked[y * W + x] = 1;
    }
  const prev = new Int32Array(W * H).fill(-2);
  const start = Math.round(s.player.y / G) * W + Math.round(s.player.x / G);
  prev[start] = -1;
  const q = [start];
  let found = -1;
  for (let qi = 0; qi < q.length; qi++) {
    const cur = q[qi];
    const cx = cur % W;
    const cy = (cur - cx) / W;
    if (Math.hypot(cx * G - e.x, cy * G - e.y) < 85) {
      found = cur;
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (prev[ni] !== -2 || blocked[ni]) continue;
      if (dx && dy && (blocked[cy * W + nx] || blocked[ny * W + cx])) continue;
      prev[ni] = cur;
      q.push(ni);
    }
  }
  if (found < 0) return null;
  const cells = [];
  for (let c = found; c >= 0; c = prev[c]) cells.push(c);
  cells.reverse();
  const way = cells.filter((_, i) => i % 5 === 0 || i === cells.length - 1).map((c) => ({ x: (c % W) * G, y: Math.floor(c / W) * G }));
  way.push({ x: e.x, y: e.y });
  window.__lvlWay = { way, k: 0, page: s.pageIndex };
  return way.length;
}

/** In the page: one second of walking the route (60 steps); per pack its nearest distance and how many members changed (moved or ticked). */
function walkSecond() {
  const g = window.__game;
  const s = g.state();
  const w = window.__lvlWay;
  const sig = (e) => `${Math.round(e.x)},${Math.round(e.y)},${JSON.stringify(e.rt ?? null)}`;
  const before = new Map(s.enemies.map((e) => [e.id, sig(e)]));
  for (let i = 0; i < 60 && s.pageIndex === w.page && !s.turning; i++) {
    if (s.modal || s.status !== 'running') break;
    s.player.hp = s.player.hpMax; // the leg is about the walk, not the fight
    const t = w.way[w.k];
    if (Math.hypot(s.player.x - t.x, s.player.y - t.y) < 16 && w.k < w.way.length - 1) w.k++;
    s.player.target = w.way[w.k];
    g.advance(1 / 60);
  }
  const packs = {};
  for (const e of s.enemies) {
    if (e.pack === undefined) continue;
    const p = (packs[e.pack] ??= { n: 0, changed: 0, minD: Infinity });
    p.n++;
    if (before.get(e.id) !== sig(e)) p.changed++;
    p.minD = Math.min(p.minD, Math.round(Math.hypot(e.x - s.player.x, e.y - s.player.y)));
  }
  return { t: Math.round(s.time), page: s.pageIndex, turning: s.turning, modal: s.modal ?? null, status: s.status, k: w.k, of: w.way.length, packs };
}

/** In the page, after a frame was drawn: the view cull of the enemies far from and near the hero, and the zones coloured on the page plan. */
function viewNow() {
  const s = window.__game.state();
  const views = [...document.querySelectorAll('#world [data-id]')];
  const byId = new Map(views.map((v) => [Number(v.getAttribute('data-id')), v]));
  let farHidden = 0;
  let farShown = 0;
  let nearShown = 0;
  let nearHidden = 0;
  for (const e of s.enemies) {
    const v = byId.get(e.id);
    if (!v) continue;
    const d = Math.hypot(e.x - s.player.x, e.y - s.player.y);
    const hidden = v.style.display === 'none';
    if (d > 1400) hidden ? farHidden++ : farShown++;
    else if (d < 200) hidden ? nearHidden++ : nearShown++;
  }
  // this leg walks a second at a time and gives the camera two frames for it, so it lags: until the hero is in the picture, what stands by them is off the view
  const m = document.querySelector('#world').getScreenCTM();
  const hx = m.a * s.player.x + m.e;
  const hy = m.d * s.player.y + m.f;
  const heroSeen = hx > 0 && hy > 0 && hx < innerWidth && hy < innerHeight;
  const plan = document.querySelector('.page-plan');
  const hatched = plan ? plan.querySelectorAll('.plan-zone.seen').length : -1;
  return { farHidden, farShown, nearShown, nearHidden, heroSeen, hatched, planShown: !!plan && !plan.classList.contains('hidden') };
}

export async function levelLeg({ browser, BASE, UA, check, problems, sleep }) {
  const t0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: 'light', serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    Math.random = () => 0.4242;
    Date.now = () => 1.75e12;
  });
  const lp = await ctx.newPage();
  lp.on('pageerror', (e) => problems.push(`level pageerror: ${e.message}`));
  lp.on('console', (m) => {
    if (m.text().includes('Service Worker registration blocked')) return;
    if (m.type() === 'error') problems.push(`level console.error: ${m.text()}`);
  });
  try {
    await lp.goto(BASE, { waitUntil: 'load' });
    await lp.waitForFunction(() => window.__game !== undefined);
    await lp.evaluate(() => window.__game.start(7301, { heroId: 'pralka', plan: { kind: 'campaign', planet: 0, priority: 'normalny', lawId: 'ciasteczka' } }));
    await sleep(500);
    for (let i = 0; i < 8; i++) {
      // the clause's pop-up (the cookies of the law) holds the run: answer it as a player would, with a tap
      const held = await lp.evaluate(() => !!window.__game.state().modal);
      if (!held) break;
      const btn = lp.locator('.pop-wrap button').locator('visible=true').last();
      if ((await btn.count()) > 0) await btn.click({ timeout: 3000 });
      await sleep(400);
    }
    await lp.evaluate(() => {
      const g = window.__game;
      g.advance(0.5); // the page fills on the first steps
      for (const e of g.state().enemies) e.hp = e.hpMax = 1e9; // nobody dies: no levels, no drops, the packs stay whole
    });
    await sleep(200);
    const start = await lp.evaluate(() => {
      const s = window.__game.state();
      const ent = s.page.zones.find((z) => z.kind === 'route' && z.order === 0);
      const inEnt = ent ? s.enemies.filter((e) => e.x >= ent.x && e.x <= ent.x + ent.w && e.y >= ent.y && e.y <= ent.y + ent.h).length : -1;
      const nearest = Math.min(...s.enemies.map((e) => Math.hypot(e.x - s.player.x, e.y - s.player.y)));
      const packs = new Set(s.enemies.filter((e) => e.pack !== undefined).map((e) => e.pack)).size;
      return { gen: s.page.gen, w: s.page.w, h: s.page.h, zones: s.page.zones.length, inEnt, nearest: Math.round(nearest), packs, enemies: s.enemies.length, exit: !!s.page.exit };
    });
    check('LEVEL: the first run page is a 2400x3000 page of zones with packs and an exit', start.gen === 2 && start.w === 2400 && start.h === 3000 && start.zones >= 5 && start.packs >= 3 && start.exit, JSON.stringify(start));
    check('LEVEL: the entrance zone is quiet (at most 3 stragglers, none within 180)', start.inEnt >= 0 && start.inEnt <= 3 && start.nearest > 180, JSON.stringify(start));
    const wayLen = await lp.evaluate(routeToExit);
    check('LEVEL: a walkable route leads from the entrance to the exit', wayLen !== null && wayLen > 10, String(wayLen));
    const log = [];
    let hatched0 = -1;
    for (let i = 0; i < 90 && wayLen; i++) {
      const r = await lp.evaluate(walkSecond);
      // the plan and the view cull are patched on real frames: wait for two of them, however busy the machine is
      await lp.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      Object.assign(r, await lp.evaluate(viewNow));
      r.hatchedAfter = r.hatched;
      if (hatched0 < 0) hatched0 = r.hatchedAfter;
      log.push(r);
      if (r.page !== 0 || r.turning) break;
      if (r.modal === 'skierowanie') {
        if (await pickCard(lp)) r.page = await lp.evaluate(() => window.__game.state().pageIndex);
        break;
      }
      if (r.modal || r.status !== 'running') {
        // a sheet the walk does not care for (a level, a law): put it away and walk on
        await lp.evaluate(() => {
          document.querySelector('.sheet:not(.hidden) .report.later, .pop-wrap button')?.click();
          const g = window.__game;
          if (g.state().status === 'paused' && !g.state().modal) g.resume();
        });
        await sleep(300);
      }
    }
    // a pack wakes as a group: dormant (nothing changed) the second before its nearest member came within DORMANT_RADIUS (900), every member ticking the second after
    let woke = null;
    let farAsleep = null;
    for (let i = 1; i + 1 < log.length && !woke; i++) {
      for (const [id, p] of Object.entries(log[i].packs)) {
        const was = log[i - 1].packs[id];
        const next = log[i + 1].packs[id];
        if (!was || !next || was.minD <= 900 || p.minD > 900) continue;
        if (was.changed === 0 && next.changed === next.n && next.n >= 2) {
          woke = { id, n: next.n, before: was, after: next, t: log[i].t };
          const far = Object.entries(log[i + 1].packs).find(([fid, f]) => fid !== id && f.minD > 1400);
          if (far) farAsleep = { id: far[0], ...far[1] };
        }
      }
    }
    check('LEVEL: a pack sleeps until the hero comes near, then wakes as a group', woke !== null, JSON.stringify(log.slice(0, 12).map((r) => r.packs)).slice(0, 900));
    check('LEVEL: a far pack is still dormant while the near one wakes', farAsleep !== null && farAsleep.changed === 0, JSON.stringify({ woke, farAsleep }));
    const last = log.at(-1) ?? {};
    const maxHatched = Math.max(...log.map((r) => r.hatchedAfter));
    check('LEVEL: the page plan is shown and colours the zones the hero walked into', log.some((r) => r.planShown) && hatched0 >= 1 && maxHatched >= hatched0 + 2, JSON.stringify({ hatched0, maxHatched }));
    check('LEVEL: figures off the view are culled, figures by the hero are drawn', log.some((r) => r.farHidden > 0) && log.every((r) => r.farShown === 0) && log.every((r) => r.nearHidden === 0 || !r.heroSeen), JSON.stringify(log.map((r) => [r.farHidden, r.farShown, r.nearShown, r.nearHidden, r.heroSeen])).slice(0, 900));
    check('LEVEL: the route reaches the exit and the page turns', last.page === 1 || last.turning === true, JSON.stringify(last).slice(0, 300));

    // an old-style bookmark (no `gen`, from the 1200x1600 pages) resumes at the entrance of the same page index on the new layout
    const bm = await lp.evaluate(() => {
      const g = window.__game;
      const b = { ticketNumber: 7, seed: 7302, pageIndex: 2, pageCount: 5, clockS: 321, heroId: 'pralka' };
      g.start(7302, { heroId: 'pralka', plan: { kind: 'campaign', planet: 0, priority: 'normalny', lawId: 'ciasteczka' }, pageCount: 5, resume: b });
      const s = g.state();
      return { idx: s.pageIndex, gen: s.page.gen, at: [Math.round(s.player.x), Math.round(s.player.y)], entry: [Math.round(s.page.entry.x), Math.round(s.page.entry.y)], time: Math.round(s.time), screen: g.screen() };
    });
    check('LEVEL: a bookmark without gen resumes at the entrance of its page on the page of zones', bm.idx === 2 && bm.gen === 2 && bm.at.join() === bm.entry.join() && bm.time === 321 && bm.screen === 'run', JSON.stringify(bm));
  } finally {
    await ctx.close();
  }
  console.log(`LEVEL leg: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

if (process.argv[1]?.endsWith('smoke-level.mjs') && process.argv[2]) {
  const { chromium } = await import('playwright-core');
  const { chromiumPath, launchArgs } = await import('./browser.mjs');
  const browser = await chromium.launch({ executablePath: chromiumPath(), args: launchArgs });
  const checks = [];
  const problems = [];
  const check = (name, ok, detail = '') => {
    checks.push({ name, ok });
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` -- ${detail}`}`);
  };
  await levelLeg({ browser, BASE: process.argv[2], UA: 'Mozilla/5.0 (iPhone)', check, problems, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
  await browser.close();
  for (const p of problems) console.log(' -', p);
  process.exit(checks.every((c) => c.ok) && problems.length === 0 ? 0 : 1);
}
