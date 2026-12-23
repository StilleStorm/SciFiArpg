/**
 * The Asystent: the ticket system's assistant, who writes the footnotes (DESIGN 9.3).
 * Sober, exact, and about 1 in 8 confidently wrong; a later note corrects it by number.
 *
 * `createNarrator` is the pure core (rng + a `say` function that returns the footnote number).
 * `bindAsystent` connects it to the bus. Templates live in i18n/pl/narration.json as
 * `<key>.ok[]`, `<key>.bad[]`, `<key>.fix[]` (bad[i] is corrected by fix[i]).
 */
import type { Bus } from '../core/events';
import { createRng, type Rng } from '../core/rng';
import { t, type Params } from '../i18n';
import narrationJson from '../i18n/pl/narration.json';
import { arrivalKey } from '../world/base';
import { bindOnramp } from './onramp';
import { enemyInfo } from '../world/enemyInfo';
import { isRetired } from '../enemies/anomalia/state';
import type { RunState } from '../world/run';

export const WRONG_CHANCE = 1 / 8;
export const CORRECTION_DELAY_S: readonly [number, number] = [10, 20];
export const IDLE_S = 40;
/** Notes of these kinds are dropped when another note was spoken less than LOW_GAP_S ago. */
const LOW_PRIORITY = new Set(['pickup', 'edge', 'law_noise']);
const LOW_GAP_S = 2;

type Pool = { ok?: string[]; bad?: string[]; fix?: string[] };
const POOLS = narrationJson as Record<string, Pool>;

export function hasNote(key: string): boolean {
  return (POOLS[key]?.ok?.length ?? 0) > 0;
}

export function poolSize(key: string, kind: 'ok' | 'bad' | 'fix'): number {
  return POOLS[key]?.[kind]?.length ?? 0;
}

interface Pending {
  at: number;
  key: string;
  index: number;
  ref: number;
  params: Params;
}

export interface Narrator {
  /** Speak a note for `key`; may be wrong. Returns the footnote number, or 0 if nothing was said. */
  note(key: string, params?: Params): number;
  /** Advance the narration clock (seconds). Speaks due corrections. */
  tick(dt: number): void;
  readonly time: number;
  /** Corrections that are scheduled but not spoken yet. */
  readonly pending: number;
}

/** Numbers that are plausibly off by a little: the wrong notes use them. */
function nearby(rng: Rng, n: number, min = 1): number {
  const delta = rng.int(1, 3);
  return rng.chance(0.5) || n - delta < min ? n + delta : n - delta;
}

export function createNarrator(rng: Rng, say: (text: string, correction?: boolean) => number): Narrator {
  let time = 0;
  let lastSay = -100;
  const pending: Pending[] = [];

  const speak = (text: string, correction = false): number => {
    lastSay = time;
    return say(text, correction);
  };

  return {
    note(key, params = {}) {
      const pool = POOLS[key];
      const oks = pool?.ok?.length ?? 0;
      if (!pool || oks === 0) return 0;
      if (LOW_PRIORITY.has(key) && time - lastSay < LOW_GAP_S) return 0;
      const bads = pool.bad?.length ?? 0;
      const wrong = bads > 0 && rng.chance(WRONG_CHANCE);
      const p: Params = { ...params };
      if (typeof p['n'] === 'number') p['wrong'] = nearby(rng, p['n']);
      if (typeof p['page'] === 'number') p['wrong'] = nearby(rng, p['page']);
      if (typeof p['level'] === 'number') p['wrong'] = nearby(rng, p['level'], 2);
      if (wrong) {
        const index = rng.int(0, bads - 1);
        const n = speak(t(`narration.${key}.bad.${index}`, p));
        pending.push({ at: time + rng.range(CORRECTION_DELAY_S[0], CORRECTION_DELAY_S[1]), key, index, ref: n, params: p });
        return n;
      }
      const index = rng.int(0, oks - 1);
      return speak(t(`narration.${key}.ok.${index}`, p));
    },
    tick(dt) {
      time += dt;
      for (let i = pending.length - 1; i >= 0; i--) {
        const c = pending[i];
        if (!c || time < c.at) continue;
        pending.splice(i, 1);
        speak(t(`narration.${c.key}.fix.${c.index}`, { ...c.params, ref: c.ref }), true);
      }
    },
    get time() {
      return time;
    },
    get pending() {
      return pending.length;
    },
  };
}

export interface AsystentDeps {
  /** Show a footnote and return its number (ui/footnotes.ts). `correction` marks the Asystent's correction of an earlier note. */
  say(text: string, correction?: boolean): number;
  getState(): RunState | null;
  /** The first rules are taught by ui/lesson.ts: their notes are spared. */
  taught?(): boolean;
  /** True while the file has no Historia entry: the on-ramp notes (narration/onramp.ts) are written. Absent = never. */
  firstTicket?(): boolean;
  /** The steering in force, for the on-ramp's walk note. */
  steering?(): 'joystick' | 'tap';
}

export interface Asystent {
  /** Advance by simulated seconds while the base page or a run is going (not while a sheet or a form holds it). */
  tick(dt: number): void;
}

/** The ticket the notes belong to: one numbering and one narrator per ticket, from its base page to its end. */
const ticketKey = (seed: number, number: number): string => `${seed}:${number}`;

/**
 * Wire the Asystent to the bus. One narrator (seeded from the planet) per ticket: it starts on `base:entered` for a ticket
 * it has not narrated yet, and goes on through the exit into the run, so the footnote numbers and the pending corrections
 * carry over. The base of a held run (the tunnel) and the base after Zakończ belong to the same ticket and keep it. A run
 * that starts without a base page (`run:started` with no base before it, the test hook) gets a fresh narrator.
 * The arrival note of the place (`screens.base.arrival.*`) is written once per ticket, on its first base page.
 * In the base the idle note is the base's own (`idle_base`): nothing there is waiting to be crossed out.
 */
export function bindAsystent(bus: Bus, deps: AsystentDeps): Asystent {
  let narrator = createNarrator(createRng(1), deps.say);
  let key = '';
  let fromBase = false;
  let idle = 0;
  const families = new Set<string>();
  const onramp = bindOnramp(bus, { say: (text) => deps.say(text), getState: deps.getState, firstTicket: () => deps.firstTicket?.() ?? false, taught: () => deps.taught?.() ?? false, steering: () => deps.steering?.() ?? 'joystick', desk: () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches });

  const fresh = (seed: number, k: string): void => {
    narrator = createNarrator(createRng(seed).fork('narration'), deps.say);
    key = k;
    idle = 0;
    families.clear();
  };

  bus.on('base:entered', (e) => {
    const k = ticketKey(e.seed, e.number);
    fromBase = true;
    idle = 0;
    if (k === key) return; // the same ticket again (the tunnel's base, the base after Zakończ): the notes run on
    fresh(e.seed, k);
    deps.say(t(arrivalKey(e.seed, e.layout)));
  });
  bus.on('run:started', (e) => {
    const s = deps.getState();
    const k = ticketKey(e.seed, s?.ticket.number ?? 0);
    if (!fromBase || k !== key) fresh(e.seed, k);
    fromBase = false;
    idle = 0;
    families.clear();
    narrator.note('start', { number: s?.ticket.number ?? 0 });
    if (s) {
      narrator.note('clause', { name: t(`laws.${s.ticket.lawId}.name`), short: t(`laws.${s.ticket.lawId}.short`) });
    }
  });
  bus.on('station:opened', () => {
    idle = 0;
  });
  bus.on('enemy:died', (e) => {
    idle = 0;
    const live = deps.getState();
    if ((live && isRetired(live, e.id)) || e.callsBack) return; // a body the Anomalia left is not a first kill (Q2-306)
    const info = enemyInfo(e.id);
    const family = e.family ?? info?.family ?? 'other';
    if (families.has(family)) return;
    families.add(family);
    const n = 4400 + e.id;
    narrator.note(hasNote(`kill_${family}`) ? `kill_${family}` : 'kill_other', { n });
  });
  bus.on('pickup:taken', (e) => narrator.note('pickup', { n: e.number }));
  bus.on('page:edge', () => narrator.note('edge'));
  bus.on('page:entered', (e) => {
    if (e.index > 0) narrator.note('page', { page: e.index + 1, total: e.count });
  });
  bus.on('player:levelup', (e) => narrator.note('levelup', { level: e.level }));
  bus.on('player:died', () => narrator.note('death'));
  bus.on('law:trigger', (e) => narrator.note(`law_${e.kind.replace(/[:-]/g, '_')}`));

  return {
    tick(dt) {
      narrator.tick(dt);
      onramp.tick(dt);
      idle += dt;
      if (idle >= IDLE_S) {
        idle = -IDLE_S; // then at most one idle note per 80 s
        narrator.note(deps.getState()?.phase === 'base' ? 'idle_base' : 'idle');
      }
    },
  };
}
