import { describe, expect, it } from 'vitest';
import type { Enemy } from '../entities';
import { rtOf } from '../enemies/runtime';
import type { RunState } from '../world/run';
import { DORMANT_RADIUS, isDormant, tickDormancy, withAwake } from './dormancy';

type S = Pick<RunState, 'page' | 'player' | 'enemies' | 'time'>;
let next = 1;
const foe = (x: number, y: number, extra: Partial<Enemy> = {}): Enemy => ({ id: next++, x, y, hp: 10, hpMax: 10, ...extra }) as unknown as Enemy;
const state = (enemies: Enemy[], px = 0, py = 0): S => ({ page: {} as RunState['page'], player: { x: px, y: py } as RunState['player'], enemies, time: 0 });

describe('dormancy', () => {
  it('sleeps far enemies and keeps near ones awake', () => {
    const near = foe(300, 0);
    const far = foe(DORMANT_RADIUS + 200, 0);
    const s = state([near, far]);
    tickDormancy(s);
    expect(isDormant(near)).toBe(false);
    expect(isDormant(far)).toBe(true);
  });

  it('wakes by distance', () => {
    const far = foe(2000, 0);
    const s = state([far]);
    tickDormancy(s);
    expect(isDormant(far)).toBe(true);
    s.player.x = 1200;
    tickDormancy(s);
    expect(isDormant(far)).toBe(false);
  });

  it('wakes by a hit, and does not fall asleep right after one', () => {
    const far = foe(2000, 0);
    const s = state([far]);
    tickDormancy(s);
    far.hp -= 3;
    tickDormancy(s);
    expect(isDormant(far)).toBe(false);
    s.time = 2;
    tickDormancy(s);
    expect(isDormant(far)).toBe(false);
  });

  it('a pack of a page of zones (Enemy.pack) wakes together, however spread', () => {
    const a = foe(3000, 0, { pack: 7 });
    const b = foe(3000, 900, { pack: 7 });
    const other = foe(3000, 300, { pack: 8 });
    const s = state([a, b, other]);
    tickDormancy(s);
    a.hp -= 1;
    tickDormancy(s);
    expect(isDormant(b)).toBe(false);
    expect(isDormant(other)).toBe(true);
  });

  it('a woken enemy wakes its pack and its neighbours', () => {
    const lead = foe(3000, 0);
    const minion = foe(3600, 0);
    rtOf(minion).packOf = lead.id;
    const loner = foe(1000, 1000);
    const buddy = foe(1150, 1100);
    const stranger = foe(1600, 1600);
    const s = state([lead, minion, loner, buddy, stranger]);
    tickDormancy(s);
    expect([lead, minion, loner, buddy, stranger].every(isDormant)).toBe(true);
    lead.hp -= 1;
    tickDormancy(s);
    expect(isDormant(lead)).toBe(false);
    expect(isDormant(minion)).toBe(false);
    loner.hp -= 1;
    tickDormancy(s);
    expect(isDormant(loner)).toBe(false);
    expect(isDormant(buddy)).toBe(false);
    expect(isDormant(stranger)).toBe(true);
  });

  it('bosses and the gate elite are never dormant', () => {
    const boss = foe(5000, 0, { boss: true });
    const gateElite = foe(5000, 100);
    const s = state([boss, gateElite]);
    s.page = { gate: { kind: 'elite', eliteId: gateElite.id } } as unknown as RunState['page'];
    tickDormancy(s);
    expect(isDormant(boss)).toBe(false);
    expect(isDormant(gateElite)).toBe(false);
  });

  it('withAwake hides the sleepers and keeps the order, removals and additions', () => {
    const a = foe(0, 0);
    const b = foe(4000, 0);
    const c = foe(10, 0);
    const s = state([a, b, c]);
    tickDormancy(s);
    const added = foe(20, 0);
    withAwake(s, () => {
      expect(s.enemies).toEqual([a, c]);
      s.enemies.splice(0, 1);
      s.enemies.push(added);
    });
    expect(s.enemies).toEqual([b, c, added]);
  });
});
