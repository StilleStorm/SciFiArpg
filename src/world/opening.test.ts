import { describe, expect, it } from 'vitest';
import { PAD_TYPE } from '../combat/dispute';
import { instanceOf } from '../combat/instance';
import { createBus } from '../core/events';
import { castSkill } from '../heroes/skills';
import { availableEntries } from '../progression/update';
import { emptyCharacter, serializeCharacter, toCharacter } from '../save/character';
import { createCharacter } from '../save/roster';
import { defaultMeta } from '../save/save';
import { createSim } from '../systems/step';
import { standsOf } from './base';
import { newCampaign } from './campaign';
import { errandOf } from './errand';
import { FEATURES, isOpen, padOpen, toOpened, type Feature } from './features';
import { dueNow, fitClaims, newStands, OPEN_GAP_S, openedAtStart, SECOND_KILLS, THIRD_KILLS, tickOpening, visitStand } from './opening';
import { createRun, type RunOptions, type RunState } from './run';

const file = (opened: Feature[] = [], closed: number[] = []) => ({ ...emptyCharacter('pralka'), opened, campaign: { ...newCampaign(), closed, current: closed.length } });
const start = (opened: Feature[] = [], closed: number[] = [], extra: RunOptions = {}): RunState => createRun(5, { office: true, character: file(opened, closed), heroId: 'pralka', plan: { kind: 'campaign', planet: closed.length, priority: 'normalny', lawId: 'parzystosc' }, ...extra });
const typeOf = (slot: 0 | 1 | 2) => PAD_TYPE[slot];

describe('a new file is shown the game one thing at a time', () => {
  it('has everything open where no list is kept: a bare state, an older file, the ticket of the day', () => {
    const bare = createRun(5, { office: true });
    expect(bare.opened).toBeUndefined();
    for (const f of FEATURES) expect(isOpen(bare, f)).toBe(true);
    const old = toCharacter({ ...emptyCharacter('pralka') });
    expect(old?.opened).toBeUndefined();
    expect(createRun(5, { character: file(), daily: { key: '2026-12-23' } }).opened).toBeUndefined();
  });

  it('begins with one argument: the other pads do nothing, and nobody argues in a way that has no answer', () => {
    const s = start();
    const sim = createSim(createBus());
    expect([0, 1, 2].map((i) => padOpen(s, i as 0 | 1 | 2))).toEqual([true, false, false]);
    expect(castSkill(s, createBus(), 1)).toBe(false);
    for (let i = 0; i < 30; i++) sim.step(s, 1 / 60);
    expect(s.enemies.length).toBeGreaterThan(3);
    for (const e of s.enemies) if (e.claim && e.claim.struck !== true) expect(e.claim.type).toBe('mechaniczny');
    expect(availableEntries(s).some((e) => /^skill([2-9]|1\d)$/.test(e.id))).toBe(false);
  });

  it('grants the second argument after a few answers, the third on the second page, never both at once', () => {
    const s = start();
    const bus = createBus();
    const got: Feature[] = [];
    bus.on('feature:opened', (e) => got.push(e.feature));
    s.kills = SECOND_KILLS;
    s.time = OPEN_GAP_S - 1;
    tickOpening(s, bus, typeOf);
    expect(got).toEqual([]);
    s.time = OPEN_GAP_S;
    tickOpening(s, bus, typeOf);
    expect(got).toEqual(['skill2']);
    s.kills = THIRD_KILLS;
    s.pageIndex = 1;
    s.time += 1;
    tickOpening(s, bus, typeOf);
    tickOpening(s, bus, typeOf);
    expect(got).toEqual(['skill2', 'plan']);
    s.time += OPEN_GAP_S;
    tickOpening(s, bus, typeOf);
    expect(got).toEqual(['skill2', 'plan', 'skill3']);
  });

  it('has the three arguments by the last page however few were struck out', () => {
    const s = start();
    s.pageIndex = s.pageCount - 1;
    s.time = 100;
    expect(dueNow(s)).toContain('skill2');
    s.opened = ['skill2', 'plan'];
    expect(dueNow(s)).toContain('skill3');
  });

  it('gives a new argument somebody to say it to: some of those far away take up its type, those near keep theirs', () => {
    const s = start();
    const sim = createSim(createBus());
    for (let i = 0; i < 5; i++) sim.step(s, 1 / 60);
    const near = s.enemies[0];
    if (!near) throw new Error('nobody on the page');
    near.x = s.player.x + 60;
    near.y = s.player.y;
    const was = near.claim?.textKey;
    fitClaims(s, new Set(['mechaniczny', 'regulaminowy']), 'regulaminowy');
    expect(s.enemies.some((e) => e.claim?.type === 'regulaminowy')).toBe(true);
    expect(near.claim?.textKey).toBe(was);
  });

  it('opens the courts only from the second planet, with the first long row', () => {
    const s = start();
    s.dispute = { streak: 4, best: 4, until: 99, total: 4 };
    expect(instanceOf(s)).toBe(0);
    expect(dueNow(s)).not.toContain('instance');
    const later = start([], [0]);
    later.dispute = { streak: 4, best: 4, until: 99, total: 4 };
    expect(dueNow(later)).toContain('instance');
    later.opened = [...(later.opened ?? []), 'instance'];
    expect(instanceOf(later)).toBe(1);
  });

  it('keeps the rooms and the corners plain at first', () => {
    expect(start().routing).toBeUndefined();
    expect(start().pages.some((p) => (p.devices ?? []).length > 0)).toBe(false);
    expect(start([], [0]).pages.some((p) => (p.devices ?? []).length > 0)).toBe(true);
    expect(start([], [0, 1]).routing).toBe(true);
  });
});

describe('the base opens its stands in time', () => {
  const base = (opened: Feature[], closed: number[], character: Partial<ReturnType<typeof file>> = {}): RunState => start(opened, closed, { phase: 'base', character: { ...file(opened, closed), ...character } });

  it('has the clerk and the way out on the first visit; the rest are lots with nothing to tap', () => {
    const s = base([], []);
    expect(standsOf(s)).toEqual(['urzednik']);
    expect(s.page.base?.stations.map((x) => x.id)).toEqual(['urzednik']);
    expect(s.page.base?.shut?.length).toBe(5);
    expect(errandOf(s)).toEqual({ to: 'go', key: 'screens.base.errand.first' });
  });

  it('opens the kiosk and the desk after the first ticket, marks them until looked at, and says which first', () => {
    const s = base([], [0]);
    expect(standsOf(s)).toEqual(['biurko', 'kiosk', 'urzednik']);
    expect(s.unseen).toEqual(['kiosk', 'biurko']);
    expect(errandOf(s).to).toBe('kiosk');
    visitStand(s, 'kiosk');
    expect(errandOf(s).to).toBe('biurko');
    visitStand(s, 'biurko');
    expect(errandOf(s).to).toBe('go');
  });

  it('a stand opened stays open and is announced once', () => {
    const s = base([], [0]);
    s.unseen = [];
    const again = createRun(6, { phase: 'base', character: serializeCharacter(s), heroId: 'pralka' });
    expect(again.unseen).toEqual([]);
    expect(standsOf(again)).toEqual(['biurko', 'kiosk', 'urzednik']);
  });

  it('puts up the paczkomat when there is something in it, whatever the number of tickets', () => {
    expect(openedAtStart([], { closed: 0, level: 1, parcels: true })).toEqual(['paczkomat']);
    expect(openedAtStart([], { closed: 3, level: 9 })).toEqual(FEATURES.filter((f) => f !== 'tunnel' && f !== 'instance'));
    expect(newStands(['kiosk'], ['kiosk', 'biurko', 'plan'])).toEqual(['biurko']);
  });
});

describe('what was opened is kept on the file', () => {
  it('goes through the save and reads leniently', () => {
    const s = start(['skill2', 'bag'], []);
    const c = toCharacter(JSON.parse(JSON.stringify(serializeCharacter(s))));
    expect(c?.opened).toEqual(['skill2', 'bag']);
    expect(toOpened(['bag', 'nothing', 4])).toEqual(['bag']);
    expect(toOpened('bag')).toBeUndefined();
  });

  it('a new file is staged only when asked for, and not beside a file that has the whole game', () => {
    const first = createCharacter(defaultMeta(), 'pralka', '', true);
    if (!first.ok) throw new Error('refused');
    expect(first.meta.character?.opened).toEqual([]);
    const plain = createCharacter(defaultMeta(), 'pralka');
    if (!plain.ok) throw new Error('refused');
    expect(plain.meta.character?.opened).toBeUndefined();
    const second = createCharacter(plain.meta, 'kartograf', '', true);
    if (!second.ok) throw new Error('refused');
    expect(second.meta.character?.opened).toBeUndefined();
  });
});
