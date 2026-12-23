import { describe, expect, it } from 'vitest';
import { riposte } from '../combat/dispute';
import { createBus } from '../core/events';
import { BOSSES } from '../enemies/bosses';
import { makeEnemy } from '../enemies/make';
import { replyTo } from '../render/dispute';
import { withCharacter } from '../save/autosave';
import { defaultMeta } from '../save/save';
import { answered, chapterDone, CHAPTER_STARS, CHAPTERS, cite, mergeRulings, rankOf, type Rulings, RULINGS_ALL, toRulings } from './rulings';
import { createRun } from './run';

describe('Zbiór orzeczeń', () => {
  it('holds every claim once, each with a riposte and the type its owner argues in', () => {
    const keys = CHAPTERS.flatMap((c) => c.claims.map((x) => x.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(RULINGS_ALL);
    for (const key of keys) expect(replyTo(key), key).not.toBe('');
    const bench = CHAPTERS.find((c) => c.id === 'sklad');
    for (const [id, def] of Object.entries(BOSSES)) expect(bench?.claims.find((x) => x.key.endsWith(`.${id}`))?.type, id).toBe(def.claimType);
  });

  it('a claim rises by the times it is cited, and weighs what the book held before the answer', () => {
    expect([0, 1, 4, 5, 14, 15, 99].map(rankOf)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    const r: Rulings = {};
    const key = CHAPTERS[0]?.claims[0]?.key ?? '';
    expect(cite(r, key)).toEqual({ weight: 1, raised: 1 });
    for (let i = 0; i < 3; i++) expect(cite(r, key)).toEqual({ weight: 1 });
    expect(cite(r, key)).toEqual({ weight: 1, raised: 2 });
    expect(cite(r, key).weight).toBeGreaterThan(1);
    expect(cite(r, 'enemies.claim.nobody')).toEqual({ weight: 1 });
    expect(answered(r)).toBe(1);
  });

  it('the last blank of a chapter pays, once', () => {
    const c = CHAPTERS[1];
    if (!c) throw new Error('no chapter');
    const book: Rulings = Object.fromEntries(c.claims.slice(1).map((x) => [x.key, 2]));
    const s = createRun(4, { rulings: book });
    const bus = createBus();
    const e = makeEnemy(900, s.player.x + 60, s.player.y, 7, 'powiadomienia');
    const first = c.claims[0];
    if (!first) throw new Error('no claim');
    const say = (): void => {
      e.hp = e.hpMax = 1e6;
      e.claim = { textKey: first.key, type: first.type };
      riposte(s, bus, e, first.type);
    };
    s.enemies.push(e);
    const purse = s.player.gwiazdki;
    say();
    expect(chapterDone(s.rulings ?? {}, c)).toBe(true);
    expect(s.player.gwiazdki).toBe(purse + CHAPTER_STARS);
    say();
    expect(s.player.gwiazdki).toBe(purse + CHAPTER_STARS);
    expect(book[first.key]).toBeUndefined(); // the run argues with its own copy
  });

  it('is saved with the character, never loses an entry, and a daily ticket neither uses nor writes it', () => {
    const [a, b] = CHAPTERS[0]?.claims ?? [];
    if (!a || !b) throw new Error('no claims');
    expect(mergeRulings({ [a.key]: 3 }, { [a.key]: 1, [b.key]: 2 })).toEqual({ [a.key]: 3, [b.key]: 2 });
    expect(toRulings({ [a.key]: 2.7, [b.key]: -1, other: 4 })).toEqual({ [a.key]: 2 });
    expect(toRulings('x')).toEqual({});
    const meta = { ...defaultMeta(), rulings: { [a.key]: 3 } };
    const s = createRun(4, { rulings: { [b.key]: 1 } });
    expect(withCharacter(meta, s)['rulings']).toEqual({ [a.key]: 3, [b.key]: 1 });
    expect(createRun(4, { rulings: { [b.key]: 1 }, daily: { key: '2026-12-24' } }).rulings).toBeUndefined();
  });
});
