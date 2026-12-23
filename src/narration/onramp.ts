/**
 * The on-ramp (S16): seven plain footnotes on the very first ticket of a new file, each said once and never wrong
 * (the Asystent's 1-in-8 mistakes would teach the wrong thing here): walk, attack, the claim and its pad, rebut, the dodge, update, the first potwierdzenie.
 * Text: `narration.onramp.*`. A file with a Historia entry is no longer new: nothing is said.
 */
import { ripostable } from '../combat/dispute';
import type { Bus } from '../core/events';
import { padType } from '../heroes/skills';
import { t } from '../i18n';
import type { RunState } from '../world/run';

export type OnrampStep = 'walk' | 'attack' | 'claim' | 'rebut' | 'dodge' | 'update' | 'potw';
export const ONRAMP_STEPS: readonly OnrampStep[] = ['walk', 'attack', 'claim', 'rebut', 'dodge', 'update', 'potw'];
/** The steps with a second wording for a desk: the three that are taught by ui/lesson.ts as well. */
const DESK_STEPS: readonly OnrampStep[] = ['walk', 'claim', 'dodge'];
/** Seconds of a first run without a step of the player before the walk note is written. */
export const WALK_AFTER_S = 4;
/** Distance (world units) the player must have moved from the spawn for the walk note to be spared. */
export const WALK_DIST = 60;

export interface OnrampDeps {
  say(text: string): number;
  getState(): RunState | null;
  /** True while the file has no Historia entry. */
  firstTicket(): boolean;
  /** The steering in force: the walk note says a hold-and-drag or a tap. Absent = joystick. */
  steering?(): 'joystick' | 'tap';
  /** A mouse and a keyboard are in use: the notes name the keys. */
  desk?(): boolean;
  /** Walking, the claim and the dodge are taught with the world held (ui/lesson.ts): the notes about them are spared. */
  taught?(): boolean;
}

export interface Onramp {
  tick(dt: number): void;
  /** Steps already said on this page load. */
  readonly said: readonly OnrampStep[];
}

export function bindOnramp(bus: Bus, deps: OnrampDeps): Onramp {
  const said = new Set<OnrampStep>();
  let runTime = 0;
  let origin: { x: number; y: number } | null = null;

  const speak = (step: OnrampStep): void => {
    if (said.has(step) || !deps.firstTicket()) return;
    said.add(step);
    if (deps.taught?.() === true && DESK_STEPS.includes(step)) return;
    const desk = deps.desk?.() === true && DESK_STEPS.includes(step);
    const key = desk ? `${step}Desk` : step === 'walk' && deps.steering?.() === 'tap' ? 'walkTap' : step;
    deps.say(t(`narration.onramp.${key}`));
  };

  bus.on('run:started', () => {
    runTime = 0;
    origin = null;
  });
  bus.on('attack:started', (e) => {
    if (e.attacker === 'player') speak('attack');
  });
  bus.on('enemy:rebutted', () => speak('rebut'));
  bus.on('update:ready', () => speak('update'));
  bus.on('recovery:taken', () => speak('potw'));

  /** The two rules of the fight are said when they are first needed: a claim in earshot, a blow being raised. */
  const watch = (): void => {
    if (said.has('claim') && said.has('dodge')) return;
    const s = deps.getState();
    if (!s || s.phase !== 'run' || s.status !== 'running') return;
    if (!said.has('claim') && ([0, 1, 2] as const).some((slot) => ripostable(s, slot, padType(s, slot)) !== null)) speak('claim');
    else if (said.has('claim') && said.has('rebut') && !said.has('dodge') && s.enemies.some((e) => e.windup !== undefined)) speak('dodge');
  };

  return {
    tick(dt) {
      watch();
      if (said.has('walk') || !deps.firstTicket()) return;
      const s = deps.getState();
      if (!s || s.phase !== 'run') return;
      origin ??= { x: s.player.x, y: s.player.y };
      runTime += dt;
      if (Math.hypot(s.player.x - origin.x, s.player.y - origin.y) >= WALK_DIST) {
        said.add('walk'); // the player found it unprompted
        return;
      }
      if (runTime >= WALK_AFTER_S) speak('walk');
    },
    get said() {
      return [...said];
    },
  };
}
