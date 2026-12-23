import { describe, expect, it } from 'vitest';
import { HEROES, heroById } from '../heroes/registry';
import type { DamageType } from '../combat/damage';
import { answerDart, burst, burstBehind, drops, heardRound, KIND_DRAW, SKILL_DRAW, ULT_DRAW, type CastArgs } from './castFx';
import { edgeOf, lengthOf, moveSign, nodesOf, placed, poseAt, type Pose } from './cutPaper';
import { ARG_SIGN } from './palette';

const TYPES: readonly DamageType[] = ['mechaniczny', 'regulaminowy', 'egzystencjalny'];
const ARGS: CastArgs = { r: 120, len: 180, type: 'mechaniczny' };
const drawings = (a: CastArgs): [string, readonly Pose[]][] => [
  ...Object.entries(SKILL_DRAW).map(([id, d]): [string, readonly Pose[]] => [id, d.draw(a)]),
  ...Object.entries(ULT_DRAW).map(([id, d]): [string, readonly Pose[]] => [`u:${id}`, d.draw({ ...a, r: 200 })]),
  ...Object.entries(KIND_DRAW).map(([id, d]): [string, readonly Pose[]] => [`kind:${id}`, d(a)]),
];
const pieces = (poses: readonly Pose[]): string[] => poses.flatMap((p) => [...(p.under ?? []), ...(p.over ?? [])].map(([, d]) => d));
/** The furthest a drawing gets from its middle, in units; bezier handles are left out by reading the end points only. */
function reach(poses: readonly Pose[]): number {
  let far = 0;
  for (const d of pieces(poses)) for (const m of d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) far = Math.max(far, Math.hypot(Number(m[1]), Number(m[2])));
  return far;
}

describe('the drawings of the casts', () => {
  it('draws every pad skill and every ultimate of every hero in its own way', () => {
    for (const h of HEROES) {
      // the capsule of Odlozony start is drawn by its zone while it falls and by the plain landing when it is down
      for (const sk of h.skills.slice(0, 5)) expect(sk.id === 'start' || SKILL_DRAW[sk.id] !== undefined, sk.id).toBe(true);
      for (const u of heroById(h.id).ultimates ?? []) expect(ULT_DRAW[u.id], u.id).toBeDefined();
    }
  });

  it('holds three to six poses in 0.25 to 0.5 s, in few and simple elements', () => {
    for (const type of TYPES)
      for (const [id, poses] of drawings({ ...ARGS, type })) {
        expect(poses.length, id).toBeGreaterThanOrEqual(3);
        expect(poses.length, id).toBeLessThanOrEqual(6);
        expect(lengthOf(poses), id).toBeGreaterThanOrEqual(250);
        if (id !== 'kind:puddle') expect(lengthOf(poses), id).toBeLessThanOrEqual(500); // a puddle lies there a while
        for (const p of poses) expect(p.ms, id).toBeGreaterThanOrEqual(50);
        expect(nodesOf(poses), id).toBeLessThanOrEqual(7);
        for (const d of pieces(poses)) expect((d.match(/[LCHV]/g) ?? []).length, id).toBeLessThanOrEqual(66);
      }
  });

  it('writes no broken numbers, whatever the reach', () => {
    for (const a of [ARGS, { ...ARGS, r: 0, len: 0 }, { ...ARGS, r: 14, len: 6 }, { ...ARGS, r: 260, len: 700 }])
      for (const [id, poses] of drawings(a)) for (const p of poses) for (const side of [p.under, p.over]) if (side) expect(edgeOf(side) + side.map((x) => x[1]).join(''), id).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('covers figures for 160 ms at most', () => {
    for (const [id, poses] of [...drawings(ARGS), ['burst', burst([{ x: 0, y: 0, r: 18 }], 'mechaniczny', false)] as const, ['answer', burst([{ x: 0, y: 0, r: 18 }], 'mechaniczny', true)] as const]) {
      const over = poses.filter((p) => p.over).reduce((n, p) => n + p.ms, 0);
      expect(over, id).toBeLessThanOrEqual(160);
    }
    expect(burstBehind([{ x: 0, y: 0, r: 18 }]).every((p) => !p.over)).toBe(true);
  });

  it('is as large as the area it stands for', () => {
    for (const id of ['wirowanie', 'grawitacja', 'plywy', 'wniosek', 'teren', 'osobowosc']) {
      const d = SKILL_DRAW[id];
      expect(d, id).toBeDefined();
      for (const r of [70, 130]) {
        const poses = d?.draw({ r, len: 0, type: 'mechaniczny' }) ?? [];
        const far = reach(id === 'wniosek' ? poses.slice(-2) : id === 'teren' ? poses.slice(0, 1) : poses); // the flag is taller than its area, the piece of map is put away beside it
        expect(far, `${id} ${r}`).toBeGreaterThanOrEqual(r * 0.95);
        expect(far, `${id} ${r}`).toBeLessThanOrEqual(r * 1.5);
      }
    }
    expect(reach(heardRound({ r: 200, len: 0, type: 'mechaniczny' }))).toBeCloseTo(200, -1);
    expect(reach(answerDart({ r: 0, len: 150, type: 'mechaniczny' }))).toBeLessThanOrEqual(180);
  });

  it('draws the same cast the same way', () => {
    expect(drawings(ARGS)).toEqual(drawings(ARGS));
  });

  it('merges any number of blows into the same few elements, and an answer is the bigger one', () => {
    const one = { x: 0, y: 0, r: 18 };
    const many = Array.from({ length: 8 }, (_, i) => ({ x: i * 40, y: 0, r: 18 }));
    expect(nodesOf(burst(many, 'mechaniczny', false))).toBe(nodesOf(burst([one], 'mechaniczny', false)));
    expect(nodesOf(drops(many))).toBe(nodesOf(drops([one])));
    expect(reach(burst([one], 'mechaniczny', true))).toBeGreaterThan(reach(burst([one], 'mechaniczny', false)) * 1.4);
  });
});

describe('the pose player', () => {
  const poses: readonly Pose[] = [{ ms: 50 }, { ms: 70 }, { ms: 80 }];
  it('holds each pose for its time and is over after the last', () => {
    expect([0, 49, 50, 119, 120, 199, 200].map((t) => poseAt(poses, t))).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });
  it('turns an aimed drawing and keeps it upright when it goes left', () => {
    expect(placed({ x: 10, y: 20 })).toBe('translate(10 20)');
    expect(placed({ x: 0, y: 0, a: 0 })).toBe('translate(0 0) rotate(0)');
    expect(placed({ x: 0, y: 0, a: Math.PI })).toBe('translate(0 0) rotate(180) scale(1 -1)');
  });
  it('moves and scales every sign without changing its shape', () => {
    for (const type of TYPES) {
      const d = ARG_SIGN[type];
      expect(moveSign(d, 0, 0, 1).replace(/[^A-Z]/gi, '')).toBe(d.replace(/[^A-Z]/gi, ''));
      expect(moveSign(d, 5, 5, 2)).not.toMatch(/NaN|undefined/);
    }
  });
});
