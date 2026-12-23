/**
 * The cover as a poster (DESIGN 3.6): a planet of flat paper, the applicant and one device after another, arguing. Every few seconds
 * a claim is made, answered and struck, so the rule of the game is on the first page before a word of instruction.
 */
import type { DamageType } from '../combat/damage';
import { createRng } from '../core/rng';
import { makeEnemy } from '../enemies/make';
import type { FamilyId } from '../enemies/families';
import { DEFAULT_HERO_ID } from '../heroes/registry';
import { t } from '../i18n';
import { drawBalloon } from '../render/balloon';
import { replyKey } from '../render/dispute';
import { enemyBuilder, wrapClaim } from '../render/enemyFigures';
import { buildHeroFigure } from '../render/heroFigures';
import { el, n2, wobblyLine } from '../render/svg';
import { easeOut, tween } from '../render/tween';

const EXCHANGES: readonly { family: FamilyId; claim: string; type: DamageType; seed: number }[] = [
  { family: 'powiadomienia', claim: 'thinkingOfYou', type: 'egzystencjalny', seed: 5 },
  { family: 'urzadzenia', claim: 'warranty', type: 'regulaminowy', seed: 1957 },
  { family: 'wygenerowane', claim: 'fiveLegs', type: 'mechaniczny', seed: 12 },
  { family: 'urzadzenia', claim: 'cogito', type: 'egzystencjalny', seed: 44 },
  { family: 'powiadomienia', claim: 'storage', type: 'mechaniczny', seed: 23 },
];

interface Stage {
  w: number;
  h: number;
  horizon: number;
  hero: [number, number, number];
  foe: [number, number, number];
  text: number;
  /** Where the riposte sits, middle of its bottom edge, and the wrap of both voices. */
  reply: [number, number];
  chars: number;
}
const WIDE: Stage = { w: 1440, h: 810, horizon: 520, hero: [800, 600, 3.7], foe: [1225, 620, 3.4], text: 34, reply: [850, 418], chars: 22 };
const TALL: Stage = { w: 700, h: 1500, horizon: 880, hero: [205, 1030, 2.9], foe: [515, 1050, 2.8], text: 38, reply: [300, 760], chars: 22 };

/** How far down the sky the moon hangs. */
const SUN_Y = 0.36;

export function createCoverScene(): { el: SVGSVGElement; start(): void; stop(): void } {
  const svg = el('svg', { class: 'cover-scene', preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' });
  let stops: (() => void)[] = [];
  let run = 0;

  const build = (): { st: Stage; cast: SVGGElement; talk: SVGGElement } => {
    const st = window.innerWidth > window.innerHeight ? WIDE : TALL;
    svg.setAttribute('viewBox', `0 0 ${st.w} ${st.h}`);
    const { w, h, horizon: y } = st;
    const flat = (d: string, fill: string): SVGPathElement => el('path', { d, style: `fill: ${fill}` });
    const cast = el('g', {});
    const talk = el('g', {});
    const [hx, hy, hk] = st.hero;
    const hero = buildHeroFigure(DEFAULT_HERO_ID, {});
    const sun = el('circle', { cx: n2(w * 0.87), cy: n2(y * SUN_Y), r: n2(w > h ? 110 : 90), style: 'fill: var(--egz)' });
    // the moon is on the list of phenomena to be explained: numbered, like everything here
    const tag = el('text', { x: n2(w * 0.87), y: n2(y * SUN_Y + 10), 'text-anchor': 'middle', class: 't-plate', 'font-size': 28 }, [t('ui.title.moon')]);
    const r = createRng(48213);
    const tufts = Array.from({ length: 16 }, () => {
      const x = r.range(w > h ? 480 : 20, w - 20);
      const ty = r.range(y + 60, w > h ? h - 20 : y + 280);
      return `M${n2(x)} ${n2(ty)}l-7 -13M${n2(x + 4)} ${n2(ty)}v-17M${n2(x + 8)} ${n2(ty)}l7 -12`;
    }).join('');
    svg.replaceChildren(
      flat(`M0 0H${w}V${h}H0Z`, 'var(--cover-sky)'),
      sun,
      tag,
      flat(`M0 ${y - 40}Q${w * 0.2} ${y - 170} ${w * 0.42} ${y - 50}T${w} ${y - 90}V${h}H0Z`, 'var(--cover-hill)'),
      flat(`M0 ${y + 30}Q${w * 0.3} ${y - 50} ${w * 0.62} ${y + 10}T${w} ${y - 10}V${h}H0Z`, 'var(--cover-ground)'),
      el('path', { d: tufts, 'stroke-width': 4 }),
      cast,
      el('g', { transform: `translate(${hx} ${hy}) scale(${hk})` }, [hero]),
      talk,
    );
    return { st, cast, talk };
  };

  const later = (ms: number, f: () => void): void => {
    stops.push(tween(1, () => undefined, { delay: ms, done: f }));
  };
  const halt = (): void => {
    for (const s of stops) s();
    stops = [];
  };

  const play = (scene: ReturnType<typeof build>, i: number): void => {
    const ex = EXCHANGES[i % EXCHANGES.length];
    if (!ex) return;
    stops = [];
    const { st, cast, talk } = scene;
    const [fx, fy, fk] = st.foe;
    const foe = makeEnemy(0, 0, 0, ex.seed, ex.family);
    foe.claim = { textKey: `enemies.claim.${ex.family}.${ex.claim}`, type: ex.type };
    foe.facing = -1;
    const fig = enemyBuilder.create(foe);
    enemyBuilder.patch?.(foe, fig, 0);
    fig.querySelectorAll('.claim, .bubble').forEach((n) => n.remove());
    const holder = el('g', {}, [fig]);
    cast.replaceChildren(holder);
    talk.replaceChildren();
    const put = (dx: number, turn = 0): void => holder.setAttribute('transform', `translate(${n2(fx + dx)} ${fy}) scale(${n2(-fk)} ${n2(fk)}) rotate(${n2(turn)})`);
    stops.push(tween(420, (p) => put((1 - p) * 500), { ease: easeOut }));
    const rng = createRng(ex.seed);
    const key = `enemies.claim.${ex.family}.${ex.claim}`;
    const pop = (g: SVGGElement, x: number, y: number): void => {
      talk.append(g);
      stops.push(tween(130, (p) => g.setAttribute('transform', `translate(${n2(x)} ${n2(y)}) scale(${n2(0.7 + 0.3 * p)})`), { ease: easeOut }));
    };
    later(650, () => {
      const b = drawBalloon({ lines: wrapClaim(t(key), 16), size: st.text, type: ex.type, voice: 'claim-card', tail: 'down', rng });
      pop(b.g, Math.min(fx, st.w - b.w / 2 - 20), fy - 175);
      later(1500, () => {
        const a = drawBalloon({ lines: wrapClaim(t(replyKey(key)), st.chars), size: st.text, type: ex.type, voice: 'riposte', tail: 'down', tailX: -20, rng });
        pop(a.g, Math.max(st.reply[0], a.w / 2 + 24), st.reply[1]);
        later(1500, () => {
          const x = el('path', { class: 'cover-strike', d: wobblyLine(rng, -b.w / 2 - 14, -b.h * 0.3, b.w / 2 + 14, -b.h * 0.7, 5, 3) });
          b.g.append(x);
          stops.push(tween(500, (p) => put(p * p * 620, -24 * Math.min(1, p * 3)), { delay: 700 }));
          later(3000, () => play(scene, i + 1));
        });
      });
    });
  };

  const restart = (): void => {
    halt();
    play(build(), run++);
  };
  let on = false;
  let wide: boolean | null = null;
  window.addEventListener('resize', () => {
    const now = window.innerWidth > window.innerHeight;
    if (on && now !== wide) {
      wide = now;
      restart();
    }
  });
  return {
    el: svg,
    start() {
      on = true;
      wide = window.innerWidth > window.innerHeight;
      restart();
    },
    stop() {
      on = false;
      halt();
    },
  };
}
