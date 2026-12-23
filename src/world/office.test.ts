import { describe, expect, it } from 'vitest';
import { createBus, type GameEvents } from '../core/events';
import { spawnWave } from '../enemies/spawn';
import { createSim } from '../systems/step';
import { DEVICE, DEVICE_IDS, devicesOf, shelfWay, underShelf, useDevice, type Device, type DeviceId } from './devices';
import { MEETING, rollPrizes, takePrize } from './meeting';
import { askReferral, offerFor, pickReferral, REFERRAL_IDS, REFERRALS } from './referrals';
import { createRun, type RunState } from './run';

const PLAN = { kind: 'campaign', planet: 1, priority: 'normalny', lawId: 'czas-wsteczny' } as const;
const DT = 1 / 60;

function make(seed = 5): { s: RunState; bus: ReturnType<typeof createBus>; seen: (keyof GameEvents)[] } {
  const s = createRun(seed, { heroId: 'pralka', plan: PLAN, office: true });
  s.populate = false;
  s.enemies.length = 0;
  s.page.obstacles.length = 0;
  s.page.devices = [];
  delete s.page.meeting;
  s.player.x = s.page.w / 2;
  s.player.y = s.page.h / 2;
  s.player.hp = s.player.hpMax = 5000;
  const bus = createBus();
  const seen: (keyof GameEvents)[] = [];
  for (const k of ['device:used', 'device:changed', 'device:posted', 'meeting:opened', 'meeting:point', 'meeting:closed', 'prize:offered', 'referral:ask', 'page:turn'] as const) bus.on(k, () => seen.push(k));
  return { s, bus, seen };
}
const put = (s: RunState, kind: DeviceId, dx: number, dy: number): Device => {
  const d: Device = { id: 900 + devicesOf(s.page).length, kind, x: s.player.x + dx, y: s.player.y + dy, seed: 1, state: 'ready', t: 0 };
  (s.page.devices ??= []).push(d);
  return d;
};
const foe = (s: RunState, dx: number, dy: number) => {
  const e = spawnWave(s, 'urzadzenia', 1, { x: s.player.x + dx, y: s.player.y + dy }, { minRadius: 0, maxRadius: 40, minPlayer: 0, pack: false })[0];
  if (!e) throw new Error('no enemy');
  e.x = s.player.x + dx;
  e.y = s.player.y + dy;
  return e;
};
const run = (s: RunState, bus: ReturnType<typeof createBus>, seconds: number): void => {
  const sim = createSim(bus);
  for (let i = 0; i < Math.round(seconds * 60); i++) sim.step(s, DT);
};

describe('office devices', () => {
  it('stand on every page of an office run, the same for the same seed, and not at all without the office', () => {
    const a = createRun(31, { plan: PLAN, office: true });
    const b = createRun(31, { plan: PLAN, office: true });
    expect(a.pages.map((p) => p.devices)).toEqual(b.pages.map((p) => p.devices));
    expect(a.pages.every((p) => devicesOf(p).length > 0)).toBe(true);
    expect(createRun(31, { plan: PLAN }).pages.every((p) => p.devices === undefined && p.meeting === undefined)).toBe(true);
    for (const p of a.pages) for (const d of devicesOf(p)) expect(p.obstacles.flatMap((o) => o.colliders).every((c) => Math.hypot(c.x - d.x, c.y - d.y) >= c.r + DEVICE.r)).toBe(true);
  });

  it('wait until there is somebody to work on', () => {
    for (const kind of DEVICE_IDS.filter((k) => k !== 'poczta')) {
      const { s, bus } = make();
      expect(useDevice(s, bus, put(s, kind, 40, 0)), kind).toBe(false);
    }
  });

  it('a shelf falls away from the hero, over the enemies behind it', () => {
    const { s, bus, seen } = make();
    const d = put(s, 'regal', 60, 0);
    const near = foe(s, 200, 10);
    const aside = foe(s, 60, 400);
    const full = near.hp;
    run(s, bus, DEVICE.regalFall + 0.1);
    expect(d.state).toBe('used');
    expect((d.dir?.x ?? 0) > 0.9).toBe(true);
    expect(near.hp).toBeLessThan(full * 0.5);
    expect(aside.hp).toBe(aside.hpMax);
    expect(seen).toContain('device:changed');
    expect(underShelf({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 120, y: 30 })).toBe(true);
    expect(underShelf({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: -40, y: 0 })).toBe(false);
    // the only enemy stands on the hero's own side: the shelf would fall on both, so it stays up
    expect(shelfWay({ x: s.player.x + 60, y: s.player.y }, s.player, [foe(s, -120, 0)])).toBeNull();
  });

  it('the number dispenser stands them in one line and holds them there', () => {
    const { s, bus } = make();
    const list = [foe(s, 200, -90), foe(s, 230, 60), foe(s, 260, -20), foe(s, 190, 120)];
    const d = put(s, 'numerkomat', 40, 0);
    run(s, bus, 0.8);
    expect(d.line?.length).toBe(4);
    const dir = d.dir ?? { x: 0, y: 0 };
    for (const e of list) expect(Math.abs((e.y - d.y) * dir.x - (e.x - d.x) * dir.y)).toBeLessThan(40);
    expect(list.every((e) => e.statuses.some((x) => x.kind === 'zablokowany'))).toBe(true);
  });

  it('the copier gives two copies that end, the shredder draws in and bites', () => {
    const { s, bus } = make();
    foe(s, 260, 0);
    put(s, 'ksero', 30, 0);
    run(s, bus, 0.1);
    expect(s.summons.filter((m) => m.variant === 'copy').length).toBe(DEVICE.copies);
    const two = make();
    const e = foe(two.s, 240, 0);
    e.speed = 0;
    e.hp = e.hpMax = 1e6;
    put(two.s, 'niszczarka', 40, 0);
    run(two.s, two.bus, 2);
    expect(Math.hypot(e.x - two.s.player.x - 40, e.y - two.s.player.y)).toBeLessThan(120);
    expect(e.hp).toBeLessThan(e.hpMax * 0.9);
  });

  it('the post carries the hero to the other end and back only after a step away', () => {
    const { s, bus, seen } = make();
    const d = put(s, 'poczta', 0, 0);
    d.to = { x: s.player.x + 400, y: s.player.y - 100 };
    const from = s.player.x;
    run(s, bus, 1);
    expect(seen.filter((k) => k === 'device:posted').length).toBe(1);
    expect(s.player.x).toBeGreaterThan(from + 350);
    s.player.x -= 160;
    run(s, bus, 0.1);
    expect(d.state).toBe('ready');
    s.player.x = d.to.x;
    s.player.y = d.to.y;
    run(s, bus, 0.1);
    expect(seen.filter((k) => k === 'device:posted').length).toBe(2);
    expect(Math.abs(s.player.x - from)).toBeLessThan(20);
  });
});

describe('narada', () => {
  it('goes through its agenda, keeps the hero in, and grants one of three', () => {
    const { s, bus, seen } = make();
    s.page.meeting = { x: s.player.x, y: s.player.y - 80, r: MEETING.r, seed: 2, phase: 'idle', point: 0, wait: 0, t: 0, ids: [] };
    const m = s.page.meeting;
    run(s, bus, 0.1);
    expect(m.phase).toBe('on');
    s.player.x += 900;
    run(s, bus, 0.05);
    expect(Math.hypot(s.player.x - m.x, s.player.y - m.y)).toBeLessThanOrEqual(m.r);
    const sim = createSim(bus);
    for (let i = 0; i < 60 * 20 && !s.modal; i++) {
      if (m.wait <= 0) s.enemies.length = 0;
      sim.step(s, DT);
    }
    expect(seen.filter((k) => k === 'meeting:point').length).toBe(3);
    expect(s.modal).toBe('nagroda');
    expect(new Set(s.prize?.map((it) => it.slot)).size).toBe(3);
    const got = s.prize?.[1];
    expect(takePrize(s, bus, 7)).toBe(false);
    expect(takePrize(s, bus, 1)).toBe(true);
    expect(s.modal).toBeNull();
    expect(s.pickups.at(-1)?.item).toBe(got);
  });

  it('offers something rare in the middle', () => {
    const s = createRun(3, { plan: PLAN });
    for (let i = 0; i < 20; i++) expect(rollPrizes(s.rngs.loot, 6)[1]?.tier).toBe('rzadki');
  });
});

describe('referrals', () => {
  it('offer one card of each risk, the same for the same seed, and only what helps before the boss', () => {
    for (let seed = 1; seed < 30; seed++) {
      const s = createRun(seed, { plan: PLAN, office: true });
      const ids = offerFor(s, 1);
      expect(ids.map((id) => REFERRALS[id].risk)).toEqual([0, 1, 2]);
      expect(offerFor(createRun(seed, { plan: PLAN, office: true }), 1)).toEqual(ids);
      const last = offerFor(s, s.pageCount - 1);
      expect(last.length).toBe(3);
      expect(last.every((id) => REFERRALS[id].boss)).toBe(true);
    }
  });

  it('a narada is only promised where the table will stand', () => {
    let promised = 0;
    for (let seed = 1; seed < 80; seed++) {
      const { s, bus } = ((): ReturnType<typeof make> => {
        const s = createRun(seed, { plan: PLAN, office: true });
        return { s, bus: createBus(), seen: [] };
      })();
      askReferral(s, bus, 1);
      if (!s.offer?.ids.includes('narada')) continue;
      promised++;
      pickReferral(s, bus, 'narada');
      expect(s.pages[1]?.meeting, String(seed)).toBeDefined();
    }
    expect(promised).toBeGreaterThan(3);
  });

  it('turn the page only once a card is taken, and pay for it', () => {
    for (const id of REFERRAL_IDS) {
      const { s, bus, seen } = make();
      expect(askReferral(s, bus, 1)).toBe(true);
      expect(s.modal).toBe('skierowanie');
      expect(seen).not.toContain('page:turn');
      if (s.offer) s.offer.ids = [id];
      const devices = devicesOf(s.pages[1] ?? s.page).length;
      const files = (s.pages[1]?.content ?? []).filter((c) => c.kind === 'teczka').length;
      s.player.hp = 2500;
      expect(pickReferral(s, bus, id), id).toBe(true);
      expect(seen).toContain('page:turn');
      expect(s.offer).toBeUndefined();
      if (id === 'stolowka') expect(s.player.hp).toBe(5000);
      if (id === 'kasa') expect(s.player.hp).toBe(1500);
      if (id === 'zaopatrzenie') expect(devicesOf(s.pages[1] ?? s.page).length).toBeGreaterThan(devices);
      if (id === 'tajna') expect((s.pages[1]?.content ?? []).filter((c) => c.kind === 'teczka').length).toBeGreaterThan(files);
    }
  });
});
