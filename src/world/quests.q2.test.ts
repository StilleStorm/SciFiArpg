/** Q2 bug hunt (world): side tickets. `it.fails` = a defect still present (fails on its own assertion). */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { acceptQuest, completeQuest, offersFor, proceduralOffer, questById, questsOf, toQuests } from './quests';
import { createRun, type RunState } from './run';
import './planets';

function finish(s: RunState, id: string): void {
  const q = questsOf(s);
  expect(acceptQuest(q, id)).toBe('ok');
  const a = q.active.find((x) => x.id === id);
  const def = questById(id);
  if (!a || !def) throw new Error(`no quest ${id}`);
  a.progress = def.n;
  a.stage = 1;
  expect(completeQuest(s, createBus(), id)).toBe(true);
}

describe('Q2 quests: a hand-written ticket is done once', () => {
  // Q2-205: `log` is capped at LOG_CAP (24) on completion and on load, and `offersFor` only hides a hand-written ticket whose id is
  // still in the log: 24 completions later it is pinned on the board again, with its reward (stars, a set piece on p5 / p8).
  it.fails('Q2-205 a hand-written ticket stays off the board after 24 more side tickets', () => {
    const s = createRun(21);
    finish(s, 'h:p1:a');
    const q = questsOf(s);
    expect(offersFor(0, q).map((d) => d.id)).not.toContain('h:p1:a');
    for (let i = 0; i < 24; i++) finish(s, proceduralOffer(1, q.done, 0).id); // procedural tickets of planet 2
    expect(offersFor(0, toQuests(JSON.parse(JSON.stringify(q)))).map((d) => d.id)).not.toContain('h:p1:a'); // actual: offered again
  });
});
