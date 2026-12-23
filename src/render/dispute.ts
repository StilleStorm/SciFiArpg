/**
 * The dispute on the page (DESIGN 5.2): the hero's written riposte in a black balloon beside him, a line from it to the refuted
 * enemy, the ghost of a side-step and the small notes that go with it. One balloon at a time: the newest answer is the one to read.
 */
import type { DamageType } from '../combat/damage';
import type { Bus } from '../core/events';
import { createRng } from '../core/rng';
import { known, t } from '../i18n';
import type { RunState } from '../world/run';
import { readableUnits, freeViewRect, keepOutBlocks, type Camera } from './camera';
import { wrapClaim } from './enemyFigures';
import { marginNote } from './ink';
import { avoidBoxes } from './keepOut';
import { drawBalloon } from './balloon';
import { ARG_CLASS } from './palette';
import { el, n2, wobblyLine } from './svg';
import { easeOut, tween } from './tween';
import type { Views } from './view';

/** A balloon stays this long, ms, longer for a long line. */
const HOLD_MS = 1900;
const HOLD_PER_CHAR = 26;
/** Above the hero's feet point: where the balloon's tail ends; below: when the opponent stands above. */
const HEAD = 66;
const FEET = 46;
const pick = createRng(0xd15b);

/** The key of the hero's riposte to a claim: `enemies.claim.x.y` -> `enemies.reply.x.y`. */
export const replyKey = (claimKey: string): string => claimKey.replace('enemies.claim.', 'enemies.reply.');
/** The riposte to a claim, or '' for a claim nobody wrote an answer to. */
export function replyTo(claimKey: string): string {
  const key = replyKey(claimKey);
  return known(key) ? t(key) : '';
}

interface Balloon {
  g: SVGGElement;
  w: number;
  h: number;
  below: boolean;
  cancel: () => void;
}

export function bindDispute(bus: Bus, deps: { layer: () => SVGGElement; camera: Camera; views: Views; getState: () => RunState | null }): { frame(): void } {
  let now: Balloon | null = null;
  const drop = (): void => {
    now?.cancel();
    now?.g.remove();
    now = null;
  };
  /** The balloon's foot point beside the hero, and how far it had to give way to stay on the screen. */
  const spot = (b: Pick<Balloon, 'w' | 'h'>, below: boolean, p: { x: number; y: number }): { x: number; y: number; off: number } => {
    const y1 = below ? p.y + FEET + 10 + b.h : p.y - HEAD - 10;
    const at = { x0: p.x - b.w / 2, y0: y1 - b.h, x1: p.x + b.w / 2, y1 };
    const v = freeViewRect(deps.camera);
    const [dx, dy] = avoidBoxes(at, { x0: v.x0 + 8, y0: v.y0 + 8, x1: v.x1 - 8, y1: v.y1 - 8 }, keepOutBlocks(deps.camera, 4));
    return { x: p.x + dx, y: y1 + dy, off: Math.abs(dy) };
  };
  const place = (b: Balloon, s: RunState): void => {
    const at = spot(b, b.below, s.player);
    b.g.setAttribute('transform', `translate(${n2(at.x)} ${n2(at.y)})`);
  };
  const say = (claim: string, text: string, type: DamageType, away: boolean, s: RunState): void => {
    drop();
    const size = readableUnits(19, 17);
    const draw = (side: boolean): ReturnType<typeof drawBalloon> => drawBalloon({ lines: wrapClaim(text, 24), over: claim, size, type, voice: 'riposte', tail: side ? 'up' : 'down', rng: pick.fork(text) });
    // on the side away from the opponent, unless the edge of the screen would push it over the hero
    let below = away;
    let { g, w, h } = draw(below);
    if (spot({ w, h }, below, s.player).off > spot({ w, h }, !below, s.player).off + 12) {
      below = !below;
      ({ g, w, h } = draw(below));
    }
    const inner = g.firstElementChild;
    const stopIn = tween(110, (p) => inner?.setAttribute('transform', `scale(${n2(0.7 + 0.3 * p)})`), { ease: easeOut });
    const stopOut = tween(220, (p) => (g.style.opacity = String(1 - p)), {
      delay: HOLD_MS + text.length * HOLD_PER_CHAR,
      done: () => {
        g.remove();
        if (now?.g === g) now = null;
      },
    });
    now = { g, w, h, below, cancel: () => { stopIn(); stopOut(); } };
    place(now, s);
    deps.layer().append(g);
  };

  bus.on('dispute:answer', (e) => {
    const s = deps.getState();
    if (!s) return;
    const text = replyTo(e.textKey);
    if (text) say(t(e.textKey), text, e.type, e.y < s.player.y - 14, s);
    // the pen goes from the hero to the refuted: who was answered is seen at once
    const p = s.player;
    const d = wobblyLine(pick, p.x, p.y - 20, e.x, e.y - 14, 4, 2.4);
    const line = el('path', { d, class: `answer-line ${ARG_CLASS[e.type]}`, 'stroke-width': 9 });
    deps.layer().append(line);
    tween(260, (q) => (line.style.strokeWidth = String(9 * (1 - q))), { delay: 60, done: () => line.remove() });
    const ring = el('circle', { cx: n2(e.x), cy: n2(e.y - 10), r: e.r, class: `answer-ring ${ARG_CLASS[e.type]}`, 'stroke-width': 10 });
    deps.layer().append(ring);
    tween(300, (q) => {
      ring.setAttribute('r', n2(e.r + 12 + 40 * q));
      ring.style.strokeWidth = String(10 * (1 - q));
    }, { ease: easeOut, done: () => ring.remove() });
  });
  bus.on('instance:echo', (e) => {
    // the answer is heard round the room: one thick ring of paper runs out to where it reaches
    const ring = el('circle', { cx: n2(e.x), cy: n2(e.y), r: 30, class: 'echo-ring', 'stroke-width': 13 });
    deps.layer().append(ring);
    tween(300, (q) => {
      ring.setAttribute('r', n2(30 + (e.r - 30) * q));
      ring.style.strokeWidth = String(13 * (1 - q));
    }, { ease: easeOut, done: () => ring.remove() });
  });
  bus.on('dispute:miss', (e) => {
    const s = deps.getState();
    if (s) marginNote(t(`combat.dispute.miss.${e.type}.${pick.int(0, 4)}`), s.player.x, s.player.y - 78, pick.range(-3, 3), 1500);
  });
  bus.on('player:dodge', () => {
    const s = deps.getState();
    const g = s ? deps.views.get(s.player.id) : undefined;
    if (!g) return;
    // two paper cut-outs of the hero stay behind for a moment
    for (const [delay, o] of [[0, 0.55], [55, 0.35]] as const) {
      let ghost: SVGGElement | null = null;
      tween(240, (p) => {
        if (!ghost) {
          ghost = g.cloneNode(true) as SVGGElement;
          ghost.removeAttribute('data-id');
          ghost.classList.add('ghost-step');
          g.parentNode?.insertBefore(ghost, g);
        }
        ghost.style.opacity = String(o * (1 - p));
      }, { delay, done: () => ghost?.remove() });
    }
  });
  bus.on('player:dodged', (e) => marginNote(t(`combat.dispute.dodge.${pick.int(0, 5)}`), e.x, e.y - 74, pick.range(-4, 4), 900));
  // the last third of racja is remarked upon, once per page and not again until it has been regained
  let lowSaid = false;
  bus.on('player:hit', () => {
    const p = deps.getState()?.player;
    if (!p || p.hp <= 0) return;
    if (p.hp >= p.hpMax * 0.5) lowSaid = false;
    if (lowSaid || p.hp >= p.hpMax * 0.3) return;
    lowSaid = true;
    marginNote(t(`combat.dispute.low.${pick.int(0, 3)}`), p.x, p.y + FEET + 26, pick.range(-2, 2), 2600);
  });
  bus.on('page:turn', () => (lowSaid = false));
  bus.on('page:turn', drop);
  bus.on('player:died', drop);

  return {
    frame() {
      const s = deps.getState();
      if (!now || !s) return;
      place(now, s);
      // the reply lies over the strokes and stamps it causes
      const l = now.g.parentNode;
      if (l && l.lastChild !== now.g) l.append(now.g);
    },
  };
}
