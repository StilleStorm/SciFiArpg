/**
 * The enemy builder: assembles the drawn parts of an enemy (enemies/assemble.ts) into one `<g>`, with legs that
 * swap by phase, a hand-drawn claim bubble above the head, status markers, the existence flicker of the
 * Wygenerowane, elite and boss captions, the captcha grid and the outline of Hipoteza.
 * `enemyBuilder` is the Builder for kind 'enemy'; `bindEnemyFx` turns enemy events into marks on the page.
 */
import { createRng } from '../core/rng';
import type { Bus } from '../core/events';
import type { Enemy } from '../entities/types';
import { ENEMY_SCALE, assemble, assembleBoss, layoutAssembly, type Assembly, type Layout } from '../enemies/assemble';
import { captionKeyOf, faceDrawing, faceHeroOf, facePartsOf, wearsOwnBody } from '../enemies/anomalia/state';
import { CONFIRM_R, GRID_CELL, SURVEY_CELLS, SURVEY_NEED_S, surveyCellCenter, GRID_NEED_S, CONFIRM_NEED_S, bossVariantArm, bossVariantGrid, bossVariantLine, gridCellCenter, POST_NEED_S, POST_R } from '../enemies/bosses';
import { bossBodyOf } from '../enemies/bossBody';
import { ANKIETA_STAR_YS, ankietaStar, ankietaStarsLost } from '../enemies/partsBosses';
import { ELITE_SCALE, eliteWord } from '../enemies/families';
import type { Gait } from '../enemies/partsBase';
import { box, circ, hatchRect, partHash, pl, poly, type Art, type PartText } from '../enemies/partsBase';
import { rtOf } from '../enemies/runtime';
import { t } from '../i18n';
import { ENEMY_ATTACK_MS, ENEMY_POSE, LEAN_DEG, LUNGE, REAL_POSE_MS, RECOIL_POSE, RECOIL_SHARE, attackAt, enemyAttackPose, enemyOffset, recoilAt, recoilLevel } from './attackFx';
import { bubbleBlocks, bubblePlaced, bubbleRect, bubbleShown, bubbleSoftBlocks } from './bubbleFocus';
import { avoidBoxesTiered, inflate, type Box } from './keepOut';
import { currentViewSize, readableUnits, viewZoom } from './camera';
import { drawIn, eraseOut, marginNote, stamp } from './ink';
import { syncStatusMarkers } from './statusMarkers';
import { ARG_CLASS, ARG_SIGN } from './palette';
import { el, n2, wobblyCircle } from './svg';
import { easeOut, tween } from './tween';
import { setDepth, type Builder } from './view';

const SPIN_S = 0.55;
const INK_FILL = 'fill: var(--ink); stroke: none';
/** The cut-out edge of a figure: a rim of bare paper round every silhouette, so it lifts off the ground whatever stands behind it. */
const RIM = 4.5;

/**
 * Line weights on the page, in world units after the figure's scale (DESIGN 3.2: 1.25-2.5). A boss's contour is the
 * heaviest line on the page, an elite's next, a common enemy's above the props'; detail is the thin pen everywhere.
 */
const PEN = {
  common: { line: 2.7, thin: 1.5 },
  elite: { line: 3.1, thin: 1.6 },
  boss: { line: 3.6, thin: 1.9 },
} as const;
type Pen = { line: number; thin: number };
/** An elite is drawn this much larger again than ELITE_SCALE says (drawing only: its radius is set in enemies/make.ts). */
const ELITE_PROMOTE = 1.17;

/**
 * The #hatch pattern lives in user space, so a figure drawn at twice the size would get hatching twice as coarse and
 * twice as heavy. A big figure gets its own copy of the pattern shrunk by its scale (one per tenth of scale, made once).
 */
function hatchUrl(sc: number): string {
  if (sc <= 1.45) return 'url(#hatch)';
  const k = Math.round(sc * 10);
  const id = `hatch-k${k}`;
  if (!document.getElementById(id)) {
    const base = document.getElementById('hatch');
    if (!base) return 'url(#hatch)';
    const copy = base.cloneNode(true) as SVGPatternElement;
    const f = 12 / k; // the common figure's scale (1.2) over this one's
    copy.id = id;
    copy.setAttribute('width', n2(4 * f));
    copy.setAttribute('height', n2(4 * f));
    const line = copy.querySelector('line');
    line?.setAttribute('y2', n2(4 * f));
    line?.setAttribute('stroke-width', n2(f));
    base.after(copy);
  }
  return `url(#${id})`;
}

/** Where each leg turns: `Layout.hips` when the layout gives one per leg, else the point its path starts from (every leg is drawn from the hip). */
function hipPivots(layout: Layout, legs: readonly string[]): { x: number; y: number }[] {
  const hips = (layout as Layout & { hips?: readonly number[] }).hips;
  return legs.map((d, i) => {
    if (hips && hips.length === legs.length) return { x: hips[i] ?? 0, y: 0 };
    const m = /^M\s*(-?[\d.]+)[\s,]*(-?[\d.]+)/.exec(d);
    return m ? { x: Number(m[1]), y: Number(m[2]) } : { x: 0, y: 0 };
  });
}

/** The held pose of a walk lasts this long, ms (ART 2.8): notices run, devices stalk, the generated drift, a boss treads. */
const POSE_MS = { powiadomienia: 80, urzadzenia: 120, wygenerowane: 140 } as const;
const BOSS_POSE_MS = 160;
/** Idle breath of an elite or a boss: eight held poses over 2 s. */
const BREATH = [1, 1.01, 1.02, 1.03, 1.03, 1.02, 1.01, 1];
/** Idle of a common figure: its head (or top part) ticks over four poses in 1.6 s. */
const TICK_DEG = [0, 4, 0, -4];
/** The collapse before the strike: two held poses. */
const COLLAPSE_MS = 120;

interface FigState {
  asm: Assembly;
  layout: Layout;
  sc: number;
  top: number;
  /** The bubble sits above this y (above the captcha grid for Weryfikacja). */
  bubbleTop: number;
  feet: number;
  hw: number;
  fig: SVGGElement;
  under: SVGGElement;
  over: SVGGElement;
  bubble: SVGGElement;
  markers: SVGGElement;
  legPaths: SVGPathElement[];
  /** The rig (ART 2.7): the torso group (body, parts, head and arm ride in it), the head and the tool arm with their own placing transforms. */
  torso: SVGGElement;
  headG: SVGGElement | null;
  headTf: string;
  armG: SVGGElement | null;
  armTf: string;
  /** Hip line in the figure's own units, the leg length, each leg's pivot, both drawn leg frames and the frame showing. */
  hipY: number;
  pivots: { x: number; y: number }[];
  legD: [string[], string[]];
  legFrame: 0 | 1;
  legTf: string[];
  gait: Gait;
  /** Ms per walk tick (half a pose for the drifting walk of the Wygenerowane), ms per idle pose, and the id's phase on both. */
  tickMs: number;
  drift: boolean;
  idleMs: number;
  breath: boolean;
  bounce: boolean;
  phaseMs: number;
  /** The pose indices last drawn: attributes are written only when one of them changes. */
  gaitTick: number;
  idleTick: number;
  atkPose: number;
  recLevel: number;
  /** What the walk, the idle and the recoil ask of the sub-groups (figure units unless said). */
  gBob: number;
  gLean: number;
  gX: number;
  gY: number;
  gArm: number;
  gHeadY: number;
  iBob: number;
  iSy: number;
  iHead: number;
  iHeadY: number;
  recX: number;
  recRot: number;
  recHead: number;
  torsoTf: string;
  headCur: string;
  armCur: string;
  /** A blow is raised now (the red ground is shown). */
  raised: boolean;
  /** The existence last drawn (-1: solid), and the depth rank last told to the layer. */
  exist: number;
  rank: number;
  tier: number;
  claimKey: string;
  claimStruck: boolean;
  bubbleK: number;
  lastSx: number;
  lastSy: number;
  /** The bubble is on the paper (class bubble-off hides it with opacity 0). */
  bubbleOn: boolean;
  /** The zoom transform the bubble carries (see bubbleTransform). */
  bubbleTf: string;
  /** The shift inward last given to the shown bubble; a hidden bubble keeps it while it fades. */
  bubbleSx: number;
  bubbleSy: number;
  /** The Spor comment bubble over the claim bubble (bosses), its key, whether it is struck, and whether it is being rubbed out. */
  comment: SVGGElement | null;
  commentKey: string;
  commentStruck: boolean;
  commentLeaving: boolean;
  phase: number;
  flip: number;
  spinning: boolean;
  /** The body's attack offset and tilt as last written to `fig` (units, degrees). */
  atkX: number;
  atkY: number;
  atkRot: number;
  progressSig: string;
  hiddenLeg: boolean;
  /** Planeta Nieistniejaca (finale phase 2): one arc per sector of the body, solid where measured; the mask last written. */
  partArcs: SVGPathElement[];
  partsMask: number;
  /** The Ankieta's face stars filled with ink for lost racja (one group of five paths), and how many are showing now. */
  lostStars: SVGGElement | null;
  starsLost: number;
  /** Konsultant's Numerek: the small handwritten numeral by the figure (0: none) and its node. */
  queueNo: number;
  queueText: SVGTextElement | null;
  /** Strokes the existence dashes break (legs, detail, heads, decorations, arms); the body contour is not among them. */
  dashPaths: SVGPathElement[];
  /** The body contour, and its offset thin copy drawn while the figure only partly exists (made on first need). */
  contour: SVGPathElement | null;
  ghost: SVGPathElement | null;
  /** Boss name plate and elite caption rules are sized to the typed width once the text is on the page. */
  plateTodo: boolean;
}

const states = new WeakMap<SVGGElement, FigState>();

/**
 * The colour of a figure is the type of the claim it stands on (render/palette.ts): the body is cut from that colour. A struck
 * claim leaves it bare paper, a figure with nothing more to say.
 */
function paintClaim(e: Enemy, g: SVGGElement): void {
  const c = e.claim;
  const cls = !c ? '' : c.struck === true ? 'arg-none' : ARG_CLASS[c.type];
  if (g.dataset['arg'] === cls) return;
  g.dataset['arg'] = cls;
  g.classList.remove(...Object.values(ARG_CLASS), 'arg-none');
  if (cls) g.classList.add(cls);
}

function assemblyOf(e: Enemy): Assembly {
  const hero = faceHeroOf(e); // the Anomalia in the hero's own face (phase 2 of the finale)
  const face = hero ? faceDrawing(hero, e.seed) : null;
  if (face) return face;
  return e.boss ? assembleBoss(bossBodyOf(e, e.family), e.seed) : assemble(e.seed, e.family, e.tier);
}

// ---------- parts to DOM ----------

/**
 * One part's drawing. Stroke widths are in the part's own units (`pen` / scale). Strokes that the existence dashes may
 * break go into `dash`; the body's contour (`solid`) never does, so a partly existing figure still has a whole silhouette.
 */
function addArt(
  parent: SVGGElement,
  art: Art,
  pen: Pen,
  sc: number,
  dash: SVGPathElement[],
  solid: boolean,
  washes: readonly SVGGElement[] | null = null,
  closePaper = false,
): SVGPathElement | null {
  // ART 2.4: paper, wash, hatch, contour, detail, ink dots. The paper keeps its full cover while the strokes fade (existence).
  // A body whose part gives no paper silhouette is covered by its own contour, filled.
  const paper = art.paper ?? (closePaper ? art.line : undefined);
  if (paper) parent.append(el('path', { d: paper, class: 'cut', 'stroke-width': n2((RIM * 2) / sc) }));
  if (washes) parent.append(...washes);
  if (art.hatch) parent.append(el('path', { d: art.hatch, fill: hatchUrl(sc), stroke: 'none' }));
  let contour: SVGPathElement | null = null;
  if (art.line) {
    contour = el('path', { d: art.line, 'stroke-width': n2(pen.line / sc) });
    parent.append(contour);
    if (!solid) dash.push(contour);
  }
  if (art.thin) {
    const thin = el('path', { d: art.thin, 'stroke-width': n2(pen.thin / sc) });
    parent.append(thin);
    dash.push(thin);
  }
  if (art.ink) parent.append(el('path', { d: art.ink, style: INK_FILL }));
  return contour;
}

const FONT: Record<PartText['font'], string> = {
  mono: "font-family: var(--mono); font-weight: 400",
  monoBold: "font-family: var(--mono); font-weight: 700",
  serif: "font-family: var(--serif); font-style: italic",
  title: "font-family: var(--title)",
};

function addText(parent: SVGGElement, p: PartText): void {
  const text = p.key !== undefined ? t(p.key) : (p.literal ?? '');
  const node = el('text', { x: n2(p.x), y: n2(p.y), 'font-size': n2(p.size), 'text-anchor': 'middle', style: `${FONT[p.font]}; fill: var(--ink); stroke: none` }, [text]);
  node.dataset['x'] = n2(p.x);
  node.dataset['rot'] = `rotate(${p.rot ?? 0} ${n2(p.x)} ${n2(p.y)})`;
  if (p.rot) node.setAttribute('transform', node.dataset['rot']);
  parent.append(node);
}

// ---------- the claim bubble ----------

/** Break a claim into lines of at most `max` characters, at spaces. */
export function wrapClaim(text: string, max = 15): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > max) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Bubble type: 16 units of italic Garamond, 17 units per line; readable at 1 unit = 1 css px (portrait on a phone). */
const BUBBLE_FONT = 18;
const BUBBLE_LINE = 19;
const CHAR_W = 8;
/** The round badge with the sign of the claim's type, on the bubble's left edge. */
const BADGE_R = 12;

export function bubbleBox(lines: string[]): { w: number; h: number } {
  return { w: Math.max(...lines.map((l) => l.length), 4) * CHAR_W + 16, h: lines.length * BUBBLE_LINE + 9 };
}

/**
 * The bubble is an annotation, so it keeps its css px size when the camera zooms out (landscape shows 520 units
 * tall, which would shrink 16 units to 12 px): it is scaled up about its tail by 1 / zoom, never below 1.
 */
function bubbleScale(): number {
  return Math.min(1.6, Math.max(1, 1 / viewZoom()));
}
function bubbleTransform(top: number, sx = 0, sy = 0): string {
  const k = bubbleScale();
  const shift = sx || sy ? `translate(${sx} ${sy})` : '';
  return k === 1 ? shift : `${shift} translate(0 ${n2(top)}) scale(${n2(k)}) translate(0 ${n2(-top)})`.trim();
}

/**
 * How far (whole units) the shown claim bubble must move to stay inside the visible rectangle (bubbleFocus.bubbleRect) and
 * off the pads and margin notes (bubbleFocus.bubbleBlocks):
 * it is shifted inward rather than clipped at the screen edge. The `over` group is never mirrored on the page (its flip
 * cancels the figure's), so the bubble's box is in page units about the enemy's position.
 */
function bubbleShift(e: Enemy, st: FigState): [number, number] {
  const view = bubbleRect();
  const box = st.bubble.dataset['box'] ?? st.comment?.dataset['box'];
  if (!view || !box) return [0, 0];
  const k = bubbleScale();
  const pv = st.bubbleTop;
  const M = 6;
  const pageBox = (b: string): Box => {
    const [x0 = 0, yt = 0, w = 0, h = 0] = b.split(' ').map(Number);
    return { x0: e.x + k * x0, x1: e.x + k * (x0 + w), y0: e.y + pv + k * (yt - pv), y1: e.y + pv + k * (yt + h + 8 - pv) };
  };
  let at = pageBox(box);
  // a boss's Spor comment moves with the claim bubble (same pivot, same shift): the pair is kept inside the view as one box,
  // so the comment, wider than the claim, is never cut by the screen edge
  const cbox = st.comment?.dataset['box'];
  if (cbox) {
    const c = pageBox(cbox);
    at = { x0: Math.min(at.x0, c.x0), y0: Math.min(at.y0, c.y0), x1: Math.max(at.x1, c.x1), y1: Math.max(at.y1, c.y1) };
  }
  const [dx, dy] = avoidBoxesTiered(at, inflate(view, -M), bubbleBlocks().map((b) => inflate(b, M)), bubbleSoftBlocks().map((b) => inflate(b, M)));
  bubblePlaced({ x0: at.x0 + dx, y0: at.y0 + dy, x1: at.x1 + dx, y1: at.y1 + dy });
  return [Math.round(dx), Math.round(dy)];
}

function buildBubble(e: Enemy, top: number): SVGGElement {
  if (!e.claim) return el('g', { class: 'bubble' });
  return bubbleOf(e, top, top, t(e.claim.textKey), e.claim.textKey, 15, 'bubble');
}

/** The boss's Spor comment: a second bubble stacked above the claim's, two lines at most (DESIGN 5.4). */
const COMMENT_MAX = 26;
const COMMENT_MAX_LANDSCAPE = 20;
function buildComment(e: Enemy, bubbleTop: number, key: string, params?: Record<string, string | number>): SVGGElement {
  const claim = e.claim ? bubbleBox(wrapClaim(t(e.claim.textKey))) : { w: 0, h: 0 };
  if (currentViewSize().w > currentViewSize().h) {
    // landscape shows only ~520 units of height: a stack of two bubbles would run off the top of the screen, so the comment
    // stands beside the claim at the same height, on the side away from the HUD form (right; left when left-handed, the form moves to the right), narrower
    const text = t(key, params);
    const w = bubbleBox(wrapClaim(text, COMMENT_MAX_LANDSCAPE)).w;
    const side = document.querySelector('.lefty') ? -1 : 1;
    return bubbleOf(e, bubbleTop, bubbleTop, text, key, COMMENT_MAX_LANDSCAPE, 'bubble comment', side * (claim.w / 2 + 8 + w / 2));
  }
  // the claim bubble's top edge, then 10 units for the comment's tail; both scale about the same tail point
  return bubbleOf(e, bubbleTop - 10 - claim.h, bubbleTop, t(key, params), key, COMMENT_MAX, 'bubble comment');
}

/** One speech bubble: a patch of clean paper with a tail at `top`, italic Garamond, scaled about `pivot` when the camera zooms out. */
function bubbleOf(e: Enemy, top: number, pivot: number, text: string, key: string, max: number, cls: string, dx = 0): SVGGElement {
  const g = el('g', { class: cls });
  const lines = wrapClaim(text, max);
  const { w, h } = bubbleBox(lines);
  const rng = createRng(e.seed ^ 0xb0b).fork(key);
  const j = (): number => rng.range(-0.9, 0.9);
  const yb = top - 10;
  const yt = yb - h;
  const x0 = dx - w / 2;
  const x1 = dx + w / 2;
  const r = 5;
  // the tail points at x = 0 (the figure's axis); a bubble set to one side keeps it on its nearest stretch of edge
  const ta = Math.min(Math.max(0, x0 + r + 6), x1 - r - 6);
  const tl = ta - 4;
  const tr = ta + 3;
  const d =
    `M${n2(x0 + r)} ${n2(yt + j())}L${n2(x1 - r)} ${n2(yt + j())}Q${n2(x1 + j())} ${n2(yt)} ${n2(x1)} ${n2(yt + r)}` +
    `L${n2(x1 + j())} ${n2(yb - r)}Q${n2(x1)} ${n2(yb)} ${n2(x1 - r)} ${n2(yb + j() * 0.5)}` +
    `L${n2(tr)} ${n2(yb)}L${n2(ta + 1.5 + j())} ${n2(yb + 8)}L${n2(tl)} ${n2(yb)}` +
    `L${n2(x0 + r)} ${n2(yb + j() * 0.5)}Q${n2(x0)} ${n2(yb)} ${n2(x0)} ${n2(yb - r)}L${n2(x0 + j())} ${n2(yt + r)}Q${n2(x0)} ${n2(yt)} ${n2(x0 + r)} ${n2(yt)}Z`;
  // the bubble is a patch of clean paper: another figure's strokes never cross the words
  g.append(el('path', { d, 'stroke-width': 2.2, fill: 'var(--sheet)' }));
  lines.forEach((line, i) => {
    const text = el(
      'text',
      {
        x: n2(dx),
        y: n2(yt + BUBBLE_LINE - 0.5 + i * BUBBLE_LINE),
        'text-anchor': 'middle',
        'font-size': BUBBLE_FONT,
        style: 'font-family: var(--serif); font-style: italic; fill: var(--ink); stroke: var(--paper); stroke-width: 3; stroke-linejoin: round; paint-order: stroke',
      },
      [line],
    );
    g.append(text);
  });
  // the badge: the sign of the claim's type on its colour (the figure's own, render/palette.ts), so the answer is read off the bubble
  if (cls === 'bubble' && e.claim) {
    const badge = el('g', { transform: `translate(${n2(x0 + 1)} ${n2(yt + 2)})` });
    badge.append(el('circle', { r: BADGE_R, class: 'arg-disc' }), el('path', { d: ARG_SIGN[e.claim.type], class: 'arg-sign' }));
    g.append(badge);
  }
  g.dataset['box'] = `${n2(x0)} ${n2(yt)} ${n2(w)} ${n2(h)}`;
  const tf = bubbleTransform(pivot);
  if (tf) g.setAttribute('transform', tf);
  return g;
}

/** Strike the bubble through, with a red stroke that draws itself. */
function strikeBubble(bubble: SVGGElement, animate: boolean): void {
  const [x0 = 0, yt = 0, w = 0, h = 0] = (bubble.dataset['box'] ?? '').split(' ').map(Number);
  if (w === 0) return;
  const y = yt + h * 0.5;
  const d = `M${n2(x0 - 3)} ${n2(y + 3)}L${n2(x0 + w + 3)} ${n2(y - 3)}`;
  const line = el('path', { d, class: 'strike' });
  line.style.stroke = 'var(--accent)';
  line.style.strokeWidth = '2.1';
  bubble.append(line);
  if (!animate) return;
  const len = line.getTotalLength();
  line.style.strokeDasharray = String(len);
  line.style.strokeDashoffset = String(len);
  tween(160, (p) => (line.style.strokeDashoffset = String(len * (1 - p))), { ease: easeOut });
}

// ---------- the figure ----------

/**
 * The caption under an elite: its affix adjective, or for a named elite the recorded name in two serif lines
 * (split after the comma: "Monit Zbiorczy," / "nieodebrany od 2019 r.").
 */
function eliteCaption(e: Enemy, asm: Assembly, feet: number): SVGTextElement[] {
  // A paper halo under the letters, so a neighbour's figure or bubble in a crowded pack does not eat the word.
  const style = `${FONT.serif}; fill: var(--ink); stroke: var(--sheet); stroke-width: 5; stroke-linejoin: round; paint-order: stroke`;
  const name = rtOf(e).named?.name;
  // the step a two-step claim stands at (dwuetapowy, STORY 8.11) is typed after the first line of the caption, so it reads even
  // while the claim bubble is hushed (a stamp on the page) or another enemy speaks instead
  const step = el('tspan', { 'data-part': 'step' }, [stepMark(e)]);
  if (!name || !e.elite) {
    const text = el('text', { x: 0, y: n2(feet + 21), 'text-anchor': 'middle', 'font-size': readableUnits(12, 12), 'data-part': 'caption', style }, [e.elite ? eliteWord(e.elite.affix, asm.body) : '']);
    text.append(step);
    return [text];
  }
  // a named elite: the name typed as a title on one line (Michroma, capitals, no comma), the rest of the record in the italic hand under it
  const cut = name.indexOf(', ');
  const lines = cut > 0 ? [name.slice(0, cut), name.slice(cut + 2)] : [name];
  const size = [readableUnits(11, 11), readableUnits(11)];
  const titleStyle = `${FONT.title}; fill: var(--ink); stroke: var(--sheet); stroke-width: 5; stroke-linejoin: round; paint-order: stroke`;
  const texts = lines.map((line, i) =>
    el(
      'text',
      { x: 0, y: n2(feet + 21 + i * ((size[1] ?? 11) + 4)), 'text-anchor': 'middle', 'font-size': size[i] ?? 11, 'data-part': 'named', ...(i === 0 ? { 'letter-spacing': 0.6 } : {}), style: i === 0 ? titleStyle : `${style}; font-style: italic` },
      [i === 0 ? line.toLocaleUpperCase('pl') : line],
    ),
  );
  texts[0]?.append(step);
  return texts;
}

/** The caption's step mark of a claim that needs more than one rebuttal: " 1/2" before the first, " 2/2" after it; empty otherwise. */
function stepMark(e: Enemy): string {
  const c = e.claim;
  if (!c || c.struck === true || c.of === undefined || c.of < 2) return '';
  return ` ${t('ui.hud.pages', { page: c.step ?? 1, total: c.of })}`;
}

/**
 * The one part of the planet 3 variant of Prototyp (STORY 8.3, attackRange 60): an extra arm out of the body's side that ends in a
 * stapler, jaw a little open, one staple on the paper beneath it. Ink and hatching, drawn over the figure; the body is untouched.
 */
function staplerArm(hw: number, y: number): SVGGElement {
  const g = el('g', { 'data-part': 'arm' });
  const x0 = hw * 0.85;
  g.append(
    el('path', { d: `M${n2(x0)} ${n2(y)}Q${n2(x0 + 12)} ${n2(y - 9)} ${n2(x0 + 24)} ${n2(y - 3)}L${n2(x0 + 40)} ${n2(y + 4)}`, 'stroke-width': 2 }),
    el('circle', { cx: n2(x0 + 24), cy: n2(y - 3), r: 2.4, 'stroke-width': 1.3 }),
  );
  const sx = x0 + 38;
  const sy = y + 4;
  // the stapler: a hatched base, the upper jaw on a hinge, the open mouth between them, one staple fallen out
  const base = el('path', { d: `M${n2(sx)} ${n2(sy)}h26v6h-26Z`, 'stroke-width': 1.5, fill: 'url(#hatch)' });
  const jaw = el('path', { d: `M${n2(sx)} ${n2(sy - 2)}l25 -9l1 6l-26 6Z`, 'stroke-width': 1.5 });
  jaw.style.fill = 'var(--paper)';
  g.append(base, jaw, el('path', { d: `M${n2(sx + 27)} ${n2(sy + 9)}h5v2h-5Z`, 'stroke-width': 1 }));
  return g;
}

/**
 * The one part of the planet 8 variant of Hipoteza (STORY 8.14, attackRange 60): a long arm out of the body's side with an elbow and a
 * cuff, ending in a hand of seven fingers fanned out, each bent once at the middle joint (the family's `hand` body, partsGenerated).
 * Ink and hatching, drawn over the figure; the body is untouched.
 */
function dlonArm(hw: number, y: number): SVGGElement {
  const g = el('g', { 'data-part': 'arm' });
  const x0 = hw * 0.85;
  const wx = x0 + 40;
  const wy = y + 6;
  g.append(
    el('path', { d: `M${n2(x0)} ${n2(y)}Q${n2(x0 + 10)} ${n2(y - 12)} ${n2(x0 + 22)} ${n2(y - 5)}Q${n2(x0 + 30)} ${n2(y)} ${n2(wx)} ${n2(wy)}`, 'stroke-width': 2 }),
    el('circle', { cx: n2(x0 + 22), cy: n2(y - 5), r: 2.4, 'stroke-width': 1.3 }),
  );
  const cuff = el('path', { d: `M${n2(wx + 2)} ${n2(wy - 5)}l5 -1l2 11l-5 1Z`, 'stroke-width': 1.3, fill: 'url(#hatch)' });
  g.append(cuff);
  const px = wx + 14;
  const py = wy - 1;
  // the hand is drawn a half again as large as the arm's scale, so the seven fingers can be counted on the beast's far side
  const hand = el('g', { transform: `translate(${n2(px)} ${n2(py)}) scale(1.6) translate(${n2(-px)} ${n2(-py)})` });
  g.append(hand);
  // seven fingers fanned over 150 degrees, the two outer ones shorter; a thick ink stroke with a paper stroke inside reads as an outlined finger
  for (let i = 0; i < 7; i++) {
    const a = ((-75 + i * 25) * Math.PI) / 180;
    const len = i === 0 || i === 6 ? 11 : i === 3 ? 15 : 13;
    const bend = a + (i % 2 === 0 ? 0.35 : -0.3);
    const j1x = px + Math.cos(a) * 6;
    const j1y = py + Math.sin(a) * 6;
    const j2x = px + Math.cos(a) * (len * 0.55 + 4);
    const j2y = py + Math.sin(a) * (len * 0.55 + 4);
    const tx = j2x + Math.cos(bend) * len * 0.5;
    const ty = j2y + Math.sin(bend) * len * 0.5;
    const d = `M${n2(j1x)} ${n2(j1y)}L${n2(j2x)} ${n2(j2y)}L${n2(tx)} ${n2(ty)}`;
    const outline = el('path', { d, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' });
    const inner = el('path', { d, 'stroke-width': 1.3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' });
    inner.style.stroke = 'var(--paper)';
    hand.append(outline, inner);
  }
  const palm = el('path', { d: `M${n2(px - 8)} ${n2(py - 6)}Q${n2(px - 4)} ${n2(py - 11)} ${n2(px + 3)} ${n2(py - 9)}Q${n2(px + 9)} ${n2(py - 4)} ${n2(px + 8)} ${n2(py + 3)}Q${n2(px + 3)} ${n2(py + 10)} ${n2(px - 4)} ${n2(py + 8)}Q${n2(px - 9)} ${n2(py + 3)} ${n2(px - 8)} ${n2(py - 6)}Z`, 'stroke-width': 1.6 });
  palm.style.fill = 'var(--paper)';
  hand.append(palm);
  return g;
}

/**
 * E7: what promotes an elite besides its size and pen. A pennant on a mast at the top of the body, or a seal hanging on a string
 * off its back; ink and hatching, chosen by a hash of the seed (no roll). Drawn in the figure's frame, so it moves and dashes with it.
 */
function eliteInsignia(e: Enemy, layout: Layout, pen: Pen, sc: number, dash: SVGPathElement[]): SVGGElement {
  const g = el('g', { 'data-part': 'insignia' });
  let art: Art;
  if (partHash(e.seed, 0xe117) % 2 === 0) {
    const a = layout.anchorAt('topL');
    const x = a.x - 2;
    const y = a.y;
    art = {
      line: pl(x + 1, y, x - 1.5, y - 21) + circ(x - 1.7, y - 22.4, 1.3) + poly(x - 1.3, y - 20, x + 11, y - 16.6, x - 0.8, y - 13),
      thin: pl(x + 3.4, y - 18.6, x + 3.6, y - 14.6) + pl(x - 3.2, y - 6, x + 1.8, y - 6.4),
      hatch: poly(x - 1.1, y - 19.6, x + 3.4, y - 18.4, x + 3.6, y - 14.6, x - 0.9, y - 13.6),
    };
  } else {
    const b = layout.anchorAt('back');
    const cx = b.x - 4;
    const cy = b.y + 15;
    let edge = '';
    for (let i = 0; i < 12; i++) {
      const r = i % 2 === 0 ? 4.6 : 3.9;
      const ang = (i / 12) * Math.PI * 2;
      edge += `${i === 0 ? 'M' : 'L'}${n2(cx + Math.cos(ang) * r)} ${n2(cy + Math.sin(ang) * r)}`;
    }
    art = {
      line: `M${n2(b.x)} ${n2(b.y)}Q${n2(b.x - 6)} ${n2(b.y + 5)} ${n2(cx)} ${n2(cy - 4.6)}` + edge + 'Z',
      thin: circ(cx, cy, 2.6) + pl(cx - 1.2, cy + 4.4, cx - 2.6, cy + 8.6) + pl(cx + 1.2, cy + 4.4, cx + 2.4, cy + 8.4),
      hatch: circ(cx, cy, 2.6),
    };
  }
  addArt(g, art, pen, sc, dash, false);
  return g;
}

/** E1: the ground a boss stands on: two wobbly strokes 1.4 times the body's width, short hatch ticks under them. Seeded from the boss. */
function groundLine(e: Enemy, bodyHalf: number, feet: number): SVGGElement {
  const rng = createRng(e.seed).fork('ground');
  const half = Math.max(30, bodyHalf * 1.4);
  const j = (): number => rng.range(-0.8, 0.8);
  const y = feet + 1;
  const line =
    `M${n2(-half)} ${n2(y + j())}Q${n2(-half * 0.35)} ${n2(y + 2.2 + j())} ${n2(half * 0.15)} ${n2(y + 0.6 + j())}T${n2(half)} ${n2(y + 1.2 + j())}` +
    `M${n2(-half * 0.78)} ${n2(y + 3.6 + j())}Q${n2(half * 0.05)} ${n2(y + 5 + j())} ${n2(half * 0.86)} ${n2(y + 3.4 + j())}`;
  let ticks = '';
  const n = rng.int(8, 10);
  for (let i = 0; i < n; i++) {
    const x = -half * 0.84 + (i * 1.68 * half) / (n - 1) + j();
    ticks += `M${n2(x)} ${n2(y + 5.6)}l${n2(-3.6 + j() * 0.5)} ${n2(5 + j())}`;
  }
  const g = el('g', { 'data-part': 'ground' });
  g.append(el('path', { d: line, 'stroke-width': 1.5 }), el('path', { d: ticks, 'stroke-width': 1.25 }));
  return g;
}

/** The elite's ruled double line under its feet, `half` wide each way. */
function eliteRule(half: number, feet = 0): string {
  return `M${n2(-half)} ${n2(feet + 4)}L${n2(half)} ${n2(feet + 3.6)}M${n2(-half + 2)} ${n2(feet + 7)}L${n2(half - 1)} ${n2(feet + 6.7)}`;
}

/** The longest typed width among `texts`, or 0 while the page has not laid them out yet. */
function typedWidth(texts: Iterable<SVGTextElement>): number {
  let w = 0;
  for (const tx of texts) {
    try {
      w = Math.max(w, tx.getComputedTextLength());
    } catch {
      return 0;
    }
  }
  return w;
}

/**
 * Once the name or caption is on the page, size its rules to the word: a boss's plate (a rule above and below, 6 units wider
 * than the name, clean paper between them so no floor drawing runs through the letters), an elite's double line under the feet.
 */
function sizePlates(g: SVGGElement, st: FigState): void {
  if (!g.isConnected) return;
  const plate = st.over.querySelector<SVGGElement>(':scope > [data-part="boss-plate"]');
  if (plate) {
    const names = Array.from(plate.querySelectorAll<SVGTextElement>('[data-part="boss-name"]'));
    const w = typedWidth(names);
    if (w <= 0) return;
    const size = Number(names[0]?.getAttribute('font-size') ?? '14');
    const y0 = Number(names[0]?.getAttribute('y') ?? '0') - size - 4;
    const y1 = Number(names[names.length - 1]?.getAttribute('y') ?? '0') + 5;
    const half = w / 2 + 6;
    plate.prepend(
      el('path', { d: `M${n2(-half)} ${n2(y0)}H${n2(half)}V${n2(y1)}H${n2(-half)}Z`, style: 'fill: var(--paper); stroke: none' }),
      el('path', { 'data-part': 'plate-rule', d: `M${n2(-half - 1)} ${n2(y0)}L${n2(half + 1)} ${n2(y0 - 0.3)}M${n2(-half - 1)} ${n2(y1 + 0.2)}L${n2(half + 1)} ${n2(y1)}`, 'stroke-width': 1.3 }),
    );
    st.plateTodo = false;
    return;
  }
  const rule = st.over.querySelector<SVGPathElement>(':scope > [data-part="elite-rule"]');
  if (rule) {
    const w = typedWidth(st.over.querySelectorAll<SVGTextElement>(':scope > [data-part="caption"], :scope > [data-part="named"]'));
    if (w <= 0) return;
    rule.setAttribute('d', eliteRule(Math.max(st.hw * 0.8, Math.min(w / 2 + 4, st.hw * 1.5)), st.feet));
  }
  st.plateTodo = false;
}

/** Height of the Planeta's name above its feet, in the figure's own units (faces/figures.ts: the shaded rim is 10..22 up). */
const PLANET_NAME_UP = 27;

function buildFigure(e: Enemy, g: SVGGElement): FigState {
  g.replaceChildren();
  const asm = assemblyOf(e);
  const layout = layoutAssembly(asm);
  const sc = asm.scale * ENEMY_SCALE * (e.elite ? ELITE_SCALE * ELITE_PROMOTE : 1);
  const H = asm.height * sc;
  const feet = Math.round(H * 0.48);
  const top = feet - H;
  const hw = Math.max((asm.width / 2) * sc, 14);
  const pen: Pen = e.boss ? PEN.boss : e.elite ? PEN.elite : PEN.common;
  const dashPaths: SVGPathElement[] = [];

  const under = el('g', { 'data-part': 'under' });
  // data-part "fig" is the body: the attack tell and strike move it, the stain and the bubble stay
  const fig = el('g', { 'data-part': 'fig', transform: `translate(0 ${feet}) scale(${n2(sc)})`, 'stroke-width': n2(pen.line / sc) });
  const over = el('g', { 'data-part': 'over' });
  const legD: [string[], string[]] = [layout.legs(0), layout.legs(1)];
  const legsG = el('g', { 'data-rig': 'legs', transform: layout.legTf });
  const legPaths: SVGPathElement[] = legD[0].map((d, i) => el('path', { 'data-leg': i, d }));
  legsG.append(...legPaths);
  dashPaths.push(...legPaths);
  // the torso group carries the body, its parts, the head and the arm: a lean or a squash takes them along
  const torso = el('g', { 'data-rig': 'torso' });
  fig.append(legsG, torso);
  const hipY = -asm.legLen;
  // only the legs of a common figure are broken by the existence dashes (a boss keeps its dashed detail)
  const detailDash: SVGPathElement[] = e.boss ? dashPaths : [];
  let contour: SVGPathElement | null = null;
  let headG: SVGGElement | null = null;
  let headTf = '';
  let armG: SVGGElement | null = null;
  let armTf = '';
  let topDeco: { g: SVGGElement; tf: string } | null = null;
  let decoIx = 0;
  for (const L of layout.layers) {
    const lg = el('g', { transform: L.tf });
    const isBody = L.role === 'body';
    const c = addArt(lg, L.art, pen, sc, detailDash, isBody, null, isBody);
    if (isBody) contour = c;
    for (const tx of L.texts) addText(lg, tx);
    const rear = L.role === 'arm' && L.tf.includes('scale(-1 1)');
    // the far arm hangs behind the body, whose paper covers its shoulder
    if (rear) torso.prepend(lg);
    else torso.append(lg);
    if (L.role === 'head' && !headG) {
      headG = lg;
      headTf = L.tf;
    } else if (L.role === 'arm' && !rear && !armG) {
      armG = lg;
      armTf = L.tf;
      lg.dataset['rig'] = 'arm';
    } else if (L.role === 'deco') {
      const anchor = asm.decos[decoIx++]?.anchor;
      if (!topDeco && (anchor === 'topL' || anchor === 'topR')) topDeco = { g: lg, tf: L.tf };
    }
  }
  // a figure without a head ticks its top part instead
  if (!headG && topDeco) {
    headG = topDeco.g;
    headTf = topDeco.tf;
  }
  if (headG) headG.dataset['rig'] = 'head';
  if (e.elite && !e.boss) torso.append(eliteInsignia(e, layout, pen, sc, detailDash));

  const boss = e.boss ? bossBodyOf(e, e.family) : null;
  let lostStars: SVGGElement | null = null;
  if (boss === 'ankieta' && layout.layers[0]) {
    // the five stars of the face fill with ink as racja is lost (syncLostStars); drawn in the body's own frame
    lostStars = el('g', { transform: layout.layers[0].tf, 'data-part': 'lost-stars' });
    for (const y of ANKIETA_STAR_YS) {
      const star = el('path', { d: ankietaStar(y), style: INK_FILL });
      star.style.display = 'none';
      lostStars.append(star);
    }
    torso.append(lostStars);
  }
  // the Planeta's measuring arcs are its tell: no stain under them, the outline and the arcs stay sharp on clean paper
  under.append(el('ellipse', { class: 'ground-shade', cx: 0, cy: n2(feet), rx: n2(hw * 1.15), ry: n2(Math.max(6, hw * 0.32)) }));
  if (boss && !facePartsOf(e)) under.append(groundLine(e, layout.bodyHw * sc, feet));
  if (boss === 'weryfikacja') buildGrid(under, e);
  if (boss === 'hipoteza' && !wearsOwnBody(e)) buildRing(under, e);

  const bubbleTop = boss === 'weryfikacja' ? Math.min(top, -GRID_CELL * 1.5 - 2) : top;
  const bubble = buildBubble(e, bubbleTop);
  const markers = el('g', { 'data-part': 'markers' });
  over.append(bubble, markers);
  let plateTodo = false;
  if (boss) {
    // E1: the boss's name typed large on a ruled plate under its feet (the rules are sized to the word once it is on the page);
    // the Planeta is a map: its name is written on it, above the shaded rim, like a map's title (under its feet it fell among the pads)
    const size = readableUnits(14, 14);
    const nameAt = boss === 'weryfikacja' ? GRID_CELL * 1.5 + 14 + size : facePartsOf(e) ? feet - PLANET_NAME_UP * sc : feet + 14 + size;
    // an Anomalia body's long name ("Asystent w wersji 0.9") stands in two short lines, so the reply cards and the pads cover half of it less
    const capWords = t(captionKeyOf(e) ?? `enemies.boss.${boss}.name`).toLocaleUpperCase('pl');
    const capLines = captionKeyOf(e) && !facePartsOf(e) ? wrapClaim(capWords, 14) : [capWords];
    const plate = el('g', { 'data-part': 'boss-plate' });
    capLines.forEach((line, i) => {
      const y = n2(nameAt + i * (size + 3));
      plate.append(
        el('text', { 'data-part': 'boss-name', 'data-y': y, x: 0, y, 'text-anchor': 'middle', 'font-size': size, 'letter-spacing': 2.4, style: `${FONT.title}; fill: var(--ink); stroke: none` }, [line]),
      );
    });
    over.append(plate);
    plateTodo = true;
    const variant = bossVariantLine(e);
    if (variant) {
      // the planet's variant of the boss (STORY 8.0): a line of its own under the plate, in the narration hand with a paper halo
      const nameY = nameAt + (capLines.length - 1) * (size + 3);
      const vs = readableUnits(11);
      over.append(
        el('text', { x: 0, y: n2(nameY + 6 + vs + 2), 'text-anchor': 'middle', 'font-size': vs, 'data-part': 'variant', style: `${FONT.serif}; fill: var(--ink); stroke: var(--paper); stroke-width: 3; stroke-linejoin: round; paint-order: stroke` }, [t(variant)]),
      );
    }
    if (bossVariantArm(e) === 'stapler') over.append(staplerArm(hw, feet - H * 0.42));
    if (bossVariantArm(e) === 'dlon') over.append(dlonArm(hw, feet - H * 0.42));
  } else if (e.elite) {
    // E7: a ruled double line under the feet, sized to the caption once it is typed (see sizePlates)
    over.append(el('path', { 'data-part': 'elite-rule', d: eliteRule(hw, feet), 'stroke-width': 1.3 }), ...eliteCaption(e, asm, feet));
    plateTodo = true;
  } else if (rtOf(e).packOf !== undefined) {
    // A pack minion: a short square bracket under the feet, the mark a clerk draws to group lines of one entry.
    const w = Math.min(hw * 0.7, 13);
    over.append(el('path', { 'data-part': 'pack', d: `M${n2(-w)} ${n2(feet + 2)}V${n2(feet + 6.5)}H${n2(w)}V${n2(feet + 2)}`, 'stroke-width': 1.3 }));
  }
  g.append(under, fig, over);
  const partArcs = facePartsOf(e) ? measuredArcs(g, e, hw) : [];
  const breath = e.boss === true || e.elite !== undefined;
  const bounce = !breath && e.family === 'powiadomienia';
  const drift = e.family === 'wygenerowane' && !e.boss;
  const poseMs = e.boss ? BOSS_POSE_MS : POSE_MS[e.family];
  setDepth(g, feet, 0);
  const st: FigState = {
    asm,
    layout,
    sc,
    top,
    bubbleTop,
    feet,
    hw,
    fig,
    under,
    over,
    bubble,
    markers,
    legPaths,
    torso,
    headG,
    headTf,
    armG,
    armTf,
    hipY,
    pivots: hipPivots(layout, legD[0]),
    legD,
    legFrame: 0,
    legTf: legPaths.map(() => ''),
    gait: layout.gait, // ART 2.7: resolved by the leg part (enemies/assemble.ts)
    tickMs: drift ? poseMs / 2 : poseMs,
    drift,
    idleMs: breath ? 250 : bounce ? 160 : 400,
    breath,
    bounce,
    phaseMs: (e.id * 137) % 2000,
    gaitTick: -1,
    idleTick: -1,
    atkPose: 0,
    recLevel: 0,
    gBob: 0,
    gLean: 0,
    gX: 0,
    gY: 0,
    gArm: 0,
    gHeadY: 0,
    iBob: 0,
    iSy: 1,
    iHead: 0,
    iHeadY: 0,
    recX: 0,
    recRot: 0,
    recHead: 0,
    torsoTf: '',
    headCur: headTf,
    armCur: armTf,
    raised: false,
    exist: -1,
    rank: 0,
    tier: e.tier,
    claimKey: e.claim?.textKey ?? '',
    claimStruck: e.claim?.struck === true,
    bubbleK: 0,
    lastSx: 0,
    lastSy: 0,
    bubbleOn: true,
    bubbleTf: bubbleTransform(bubbleTop),
    bubbleSx: 0,
    bubbleSy: 0,
    comment: null,
    commentKey: '',
    commentStruck: false,
    commentLeaving: false,
    phase: 0,
    flip: 1,
    spinning: false,
    atkX: 0,
    atkY: 0,
    atkRot: 0,
    progressSig: '',
    hiddenLeg: false,
    partArcs,
    partsMask: -1,
    lostStars,
    starsLost: 0,
    queueNo: 0,
    queueText: null,
    dashPaths,
    contour,
    ghost: null,
    plateTodo,
  };
  if (e.claim?.struck) strikeBubble(bubble, false);
  states.set(g, st);
  return st;
}

// ---------- the Spor comment (DESIGN 5.4) ----------

/** What the bus said about each boss's comment; the figure's patch turns it into a bubble (bindEnemyFx fills it). */
interface CommentCmd {
  key: string;
  /** What the comment's text interpolates (`spor:posted.params`). */
  params?: Record<string, string | number>;
  struck: boolean;
  closed: 'answered' | 'expired' | 'died' | null;
}
const comments = new Map<number, CommentCmd>();
/** A comment that was answered stays this long, struck through, before it is rubbed out (the reply strip stays as long). */
const ANSWERED_HOLD_MS = 600;
const ERASE_MS = 260;

function syncComment(e: Enemy, st: FigState): void {
  const c = comments.get(e.id);
  if (!c) {
    if (st.comment) {
      st.comment.remove();
      st.comment = null;
      st.commentLeaving = false;
    }
    return;
  }
  if (st.comment && st.commentKey !== c.key) {
    // a later comment replaces the one still up
    st.comment.remove();
    st.comment = null;
    st.commentLeaving = false;
  }
  if (!st.comment) {
    if (c.closed) {
      comments.delete(e.id);
      return;
    }
    st.comment = buildComment(e, st.bubbleTop, c.key, c.params);
    st.commentKey = c.key;
    st.commentStruck = false;
    st.commentLeaving = false;
    // the comment moves with the claim bubble (the same pivot, the same shift inward)
    if (st.bubbleTf) st.comment.setAttribute('transform', st.bubbleTf);
    else st.comment.removeAttribute('transform');
    st.over.append(st.comment);
    drawIn(st.comment, 240);
  }
  if (c.struck && !st.commentStruck) {
    st.commentStruck = true;
    strikeBubble(st.comment, true);
  }
  if (c.closed && !st.commentLeaving) {
    st.commentLeaving = true;
    const node = st.comment;
    const finish = (): void => {
      node.remove();
      if (st.comment === node) {
        st.comment = null;
        st.commentLeaving = false;
      }
      if (comments.get(e.id) === c) comments.delete(e.id);
    };
    if (c.closed === 'died') finish();
    else eraseOut(node, ERASE_MS, c.closed === 'answered' ? ANSWERED_HOLD_MS : 0, finish);
  }
}

// ---------- boss floor drawings ----------

const HYDRANT =
  'M-4 8L-4-4Q-4-9 0-9Q4-9 4-4L4 8M-5.5-9.6L5.5-9.6M-4-1L-8-1L-8 3L-4 3M4-1L8-1L8 3L4 3M-6.5 8L6.5 8M0-9L0-12';

/** A shopping cart from the side (planet 5's grid squares): a wire basket with its mesh, the handle, the frame; the wheels are circles. */
const CART = 'M-7-6L7-6L5 3L-5 3ZM-7-6L-9-9L-12-9M-3-6L-3 3M0-6L0 3M3-6L3 3M-6-1.5L6-1.5M-5 3L-3.6 7M5 3L3.6 7M-3.6 7L3.6 7';

function buildGrid(under: SVGGElement, e: Enemy): void {
  const grid = rtOf(e).grid;
  if (!grid) return;
  const koszyk = bossVariantGrid(e) === 'koszyk';
  const cell = el('g', { 'data-part': 'grid' });
  for (let i = 0; i < 9; i++) {
    const c = gridCellCenter(0, 0, i);
    const half = GRID_CELL / 2 - 3;
    const cg = el('g', { transform: `translate(${n2(c.x)} ${n2(c.y)})` });
    cg.append(el('path', { d: box(-half, -half, half, half, 1.6), 'stroke-width': 1.2 }));
    if (grid.cells.includes(i)) {
      if (koszyk) {
        const cart = el('g', { transform: 'translate(0 -2) scale(1.8)', 'data-part': 'koszyk' });
        cart.append(el('path', { d: CART, 'stroke-width': 1.1 }), el('path', { d: circ(-3.6, 8.6, 1.5) + circ(3.6, 8.6, 1.5), 'stroke-width': 0.9 }));
        cg.append(cart);
      }
      else cg.append(el('path', { d: HYDRANT, 'stroke-width': 1.5 }), el('path', { d: circ(0, 2.5, 1.1), style: INK_FILL }));
    } else if (i !== 4) {
      cg.append(el('path', { d: hatchRect(-half + 2, -half + 2, half - 2, half - 2, 3.4 + (i % 3), i % 2 === 0), 'stroke-width': 0.8 }));
    }
    cell.append(cg);
  }
  under.append(cell);
}

function buildRing(under: SVGGElement, e: Enemy): void {
  const rng = createRng(e.seed).fork('ring');
  const ring = el('path', { d: wobblyCircle(rng, 0, 4, CONFIRM_R, 14, 0.03), 'stroke-dasharray': '2 6', 'stroke-width': 1.4, 'data-part': 'ring' });
  under.append(ring);
}

/** A five-point star outline of outer radius `rad` centred on (0, 0). */
function starPath(rad: number): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? rad : rad * 0.42;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i === 0 ? 'M' : 'L'}${n2(Math.cos(a) * rr)} ${n2(Math.sin(a) * rr)}`;
  }
  return d + 'Z';
}

/** Ankieta's survey row (STORY 8.10): five squares in a line, the 1-star and the 5-star ones answerable. Centred on (0, 0); the patch places it. */
function buildSurvey(): SVGGElement {
  const row = el('g', { 'data-part': 'survey' });
  const half = GRID_CELL / 2 - 3;
  for (let i = 0; i < SURVEY_CELLS; i++) {
    const c = surveyCellCenter(0, 0, i);
    const cg = el('g', { transform: `translate(${n2(c.x)} ${n2(c.y)})` });
    cg.append(el('path', { d: box(-half, -half, half, half, 1.6), 'stroke-width': 1.2 }));
    if (i === 0 || i === SURVEY_CELLS - 1) {
      cg.append(el('path', { d: starPath(i === 0 ? 11 : 12), 'stroke-width': 1.3, ...(i === SURVEY_CELLS - 1 ? { style: INK_FILL } : {}) }));
      cg.append(el('text', { x: 0, y: n2(half - 4), 'text-anchor': 'middle', 'font-size': 11, style: `${FONT.mono}; fill: var(--ink); stroke: none` }, [String(i + 1)]));
    } else {
      cg.append(el('path', { d: hatchRect(-half + 2, -half + 2, half - 2, half - 2, 3.4 + (i % 3), i % 2 === 0), 'stroke-width': 0.8 }));
      cg.append(el('path', { d: starPath(5.5), 'stroke-width': 0.9, style: 'fill: var(--paper)' }));
    }
    row.append(cg);
  }
  return row;
}

/** Half the width of a boss name under the feet (ANKIETA in Michroma), units: the span tested against the survey row. */
const BOSS_NAME_HALF_W = 62;

/**
 * How far down a boss name at `nameY` (relative to the boss) must move so it clears a survey row centred at (`dx`, `dy`):
 * 0 when the two do not cross; else to just under the row. Pure.
 */
export function captionStepAside(nameY: number, dx: number, dy: number): number {
  const rowHalfW = (SURVEY_CELLS * GRID_CELL) / 2;
  const top = dy - GRID_CELL / 2;
  const bottom = dy + GRID_CELL / 2;
  // the caption's letters reach about 9 units above the baseline and 3 below
  const crosses = Math.abs(dx) < rowHalfW + BOSS_NAME_HALF_W && nameY + 3 > top && nameY - 9 < bottom;
  return crosses ? bottom + 12 - nameY : 0;
}

/** Place the survey row where the world has it, and trace the stand-on progress of the answerable square. */
function syncSurvey(e: Enemy, st: FigState): void {
  const sv = rtOf(e).survey;
  let row = st.under.querySelector<SVGGElement>(':scope > [data-part="survey"]');
  if (!sv?.on) {
    if (row) {
      row.remove();
      st.over.querySelector(':scope > [data-part="boss-plate"]')?.removeAttribute('transform');
    }
    return;
  }
  if (!row) {
    row = buildSurvey();
    st.under.append(row);
    drawIn(row, 280);
  }
  // the under group is mirrored with the figure; the row is a thing on the page, so it is placed in world terms and not mirrored
  const f = st.flip < 0 ? -1 : 1;
  row.setAttribute('transform', `translate(${n2(f * (sv.cx - e.x))} ${n2(sv.cy - e.y)}) scale(${f} 1)`);
  // the name under the feet must not lie over the squares the player reads: the plate steps below the row while they cross
  const plate = st.over.querySelector<SVGGElement>(':scope > [data-part="boss-plate"]');
  const cap = plate?.querySelector<SVGTextElement>('[data-part="boss-name"]');
  const y0 = Number(cap?.dataset['y'] ?? 'NaN');
  if (plate && Number.isFinite(y0)) {
    // the plate's top rule stands 18 units over the baseline (the step aside reckons with 9 for bare letters): 8 more
    const step = captionStepAside(y0, sv.cx - e.x, sv.cy - e.y);
    const dy = step ? step + 8 : 0;
    const tf = dy ? `translate(0 ${n2(dy)})` : '';
    if ((plate.getAttribute('transform') ?? '') !== tf) {
      if (tf) plate.setAttribute('transform', tf);
      else plate.removeAttribute('transform');
    }
  }
  const p = sv.at === 0 || sv.at === SURVEY_CELLS - 1 ? Math.min(1, sv.stand / SURVEY_NEED_S) : 0;
  const sig = `${sv.at}:${Math.round(p * 30)}`;
  if (row.dataset['sig'] === sig) return;
  row.dataset['sig'] = sig;
  row.querySelector(':scope > [data-part="sprog"]')?.remove();
  if (p <= 0) return;
  const q = surveyCellCenter(0, 0, sv.at);
  const h = GRID_CELL / 2 - 8;
  const ring = el('path', { d: `M${n2(q.x - h)} ${n2(q.y - h)}L${n2(q.x + h)} ${n2(q.y - h)}L${n2(q.x + h)} ${n2(q.y + h)}L${n2(q.x - h)} ${n2(q.y + h)}Z`, 'data-part': 'sprog', 'stroke-width': 2.4 });
  row.append(ring);
  const len = ring.getTotalLength();
  ring.style.strokeDasharray = String(len);
  ring.style.strokeDashoffset = String(len * (1 - p));
}

/**
 * Wizualizacja's observation posts (STORY 8.15), marked on the floor: a ruled circle of the post's radius with a cross-hair. The true post is
 * solid, the generated one dotted with its cross-hair off centre. Ink only, no lettering. Placed in world terms, like the survey row.
 */
function buildPosts(e: Enemy): SVGGElement {
  const g = el('g', { 'data-part': 'posts' });
  const posts = rtOf(e).obs?.posts ?? [];
  posts.forEach((q, i) => {
    const rng = createRng(e.seed).fork(`post${i}`);
    const c = el('g', { 'data-post': i });
    const off = q.generated ? 9 : 0;
    c.append(el('path', { d: wobblyCircle(rng, 0, 0, POST_R, 16, 0.025), 'stroke-width': q.generated ? 1.5 : 2.2, ...(q.generated ? { 'stroke-dasharray': '2 6' } : {}) }));
    c.append(el('path', { d: `M${n2(off - 14)} ${n2(-off * 0.6)}L${n2(off + 14)} ${n2(-off * 0.6)}M${n2(off)} ${n2(-off * 0.6 - 14)}L${n2(off)} ${n2(-off * 0.6 + 14)}`, 'stroke-width': 1.3 }));
    c.append(el('path', { d: `M${n2(off - 4)} ${n2(-off * 0.6)}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0`, 'stroke-width': 1 }));
    g.append(c);
  });
  return g;
}

/** Place the posts where the world has them and trace the stand-in progress of the post the player is in. */
function syncPosts(e: Enemy, st: FigState): void {
  const ob = rtOf(e).obs;
  let host = st.under.querySelector<SVGGElement>(':scope > [data-part="posts"]');
  const posts = ob?.posts ?? [];
  if (posts.length === 0) {
    host?.remove();
    return;
  }
  const sig = posts.map((q) => `${Math.round(q.x)},${Math.round(q.y)},${q.generated ? 1 : 0}`).join(';');
  if (host && host.dataset['posts'] !== sig) {
    host.remove();
    host = null;
  }
  if (!host) {
    host = buildPosts(e);
    host.dataset['posts'] = sig;
    st.under.append(host);
    drawIn(host, 280);
  }
  // the under group is mirrored with the figure; the posts are things on the page, so they are placed in world terms and not mirrored
  const f = st.flip < 0 ? -1 : 1;
  host.querySelectorAll<SVGGElement>(':scope > [data-post]').forEach((c, i) => {
    const q = posts[i];
    if (q) c.setAttribute('transform', `translate(${n2(f * (q.x - e.x))} ${n2(q.y - e.y)}) scale(${f} 1)`);
  });
  const p = ob && ob.at >= 0 ? Math.min(1, ob.stand / POST_NEED_S) : 0;
  const psig = `${ob?.at ?? -1}:${Math.round(p * 30)}`;
  if (host.dataset['sig'] === psig) return;
  host.dataset['sig'] = psig;
  host.querySelector(':scope > [data-part="pprog"]')?.remove();
  const q = ob && ob.at >= 0 ? posts[ob.at] : undefined;
  if (!ob || !q || p <= 0) return;
  const ring = el('path', { d: wobblyCircle(createRng(e.seed).fork('pring'), 0, 0, POST_R - 7, 16, 0.02), 'data-part': 'pprog', 'stroke-width': 2.6, transform: `translate(${n2(f * (q.x - e.x))} ${n2(q.y - e.y)}) scale(${f} 1)` });
  host.append(ring);
  const len = ring.getTotalLength();
  ring.style.strokeDasharray = String(len);
  ring.style.strokeDashoffset = String(len * (1 - p));
}

/** Progress of the captcha squares and of the confirmation, drawn once something has progressed. */
function syncBossProgress(e: Enemy, st: FigState): void {
  const rt = rtOf(e);
  const boss = bossBodyOf(e, e.family);
  let p = 0;
  if (boss === 'weryfikacja' && rt.grid) p = Math.min(1, rt.grid.time / GRID_NEED_S);
  else if (boss === 'hipoteza') p = rt.confirmed ? 1 : Math.min(1, rt.confirm / CONFIRM_NEED_S);
  const sig = String(Math.round(p * 40));
  if (sig === st.progressSig) return;
  st.progressSig = sig;
  let host = st.under.querySelector<SVGPathElement>(':scope > [data-part="progress"]');
  if (p <= 0) {
    host?.remove();
    return;
  }
  if (!host) {
    if (boss === 'hipoteza') host = el('path', { d: wobblyCircle(createRng(e.seed).fork('ring'), 0, 4, CONFIRM_R, 14, 0.03), 'data-part': 'progress', 'stroke-width': 2.4 });
    else {
      const grid = rt.grid;
      if (!grid) return;
      let d = '';
      for (const c of grid.cells) {
        const q = gridCellCenter(0, 0, c);
        const h = GRID_CELL / 2 - 8;
        d += `M${n2(q.x - h)} ${n2(q.y - h)}L${n2(q.x + h)} ${n2(q.y - h)}L${n2(q.x + h)} ${n2(q.y + h)}L${n2(q.x - h)} ${n2(q.y + h)}Z`;
      }
      host = el('path', { d, 'data-part': 'progress', 'stroke-width': 2.4 });
    }
    st.under.append(host);
  }
  const len = host.getTotalLength();
  host.style.strokeDasharray = String(len);
  host.style.strokeDashoffset = String(len * (1 - p));
}

// ---------- the rig: held poses (ART 2.8) ----------

function setLeg(st: FigState, i: number, tf: string): void {
  if (st.legTf[i] === tf) return;
  st.legTf[i] = tf;
  st.legPaths[i]?.setAttribute('transform', tf);
}

/** Show one of the two drawn leg frames (wheel spokes, tread teeth); only the paths that differ are written. */
function legFrame(st: FigState, frame: 0 | 1): void {
  if (st.legFrame === frame) return;
  const from = st.legD[st.legFrame];
  const to = st.legD[frame];
  st.legFrame = frame;
  for (let i = 0; i < to.length; i++) {
    const d = to[i];
    if (d !== undefined && d !== from[i]) st.legPaths[i]?.setAttribute('d', d);
  }
}

/**
 * One tick of the walk (`tick` < 0: standing). Legs turn about their hips or change frame; what the body, the arm and the
 * head do is left in the state for `writePose`.
 */
function applyGait(st: FigState, tick: number): void {
  const k = 1 / st.sc;
  st.gBob = 0;
  st.gLean = 0;
  st.gX = 0;
  st.gY = 0;
  st.gArm = 0;
  st.gHeadY = 0;
  if (tick < 0) {
    for (let i = 0; i < st.legPaths.length; i++) setLeg(st, i, '');
    legFrame(st, 0);
    return;
  }
  switch (st.gait) {
    case 'roll':
      // the spokes turn 45 degrees per pose (the two drawn frames), the trunk rocks, no bob
      legFrame(st, (tick & 1) as 0 | 1);
      st.gLean = tick & 1 ? 5 : -5;
      return;
    case 'crawl':
      legFrame(st, (tick & 1) as 0 | 1);
      st.gX = (tick & 1 ? 1.4 : -1.4) * k;
      st.gLean = tick & 1 ? 3 : -3;
      return;
    case 'pogo': {
      const contact = (tick & 1) === 0;
      const len = st.asm.legLen;
      // contact: the spring is pressed to 0.8 against the ground and the trunk sinks with it; pass: stretched, the figure in the air
      const tf = contact ? `translate(0 ${n2(len)}) scale(1 0.7) translate(0 ${n2(-len)})` : 'scale(1 1.2)';
      for (let i = 0; i < st.legPaths.length; i++) setLeg(st, i, tf);
      st.gY = contact ? 0.3 * len : 0;
      st.gBob = contact ? 0 : -11;
      st.gLean = contact ? 0 : 3;
      return;
    }
    default: {
      // stalk: contact A, pass A, contact B, pass B. The Wygenerowane drift: every other leg is half a pose late.
      for (let i = 0; i < st.legPaths.length; i++) {
        const p = (st.drift ? (tick - (i & 1)) >> 1 : tick) & 3;
        const s = i % 2 === 0 ? 1 : -1;
        const pv = st.pivots[i];
        let tf = '';
        if (pv && (p === 0 || p === 2)) tf = `rotate(${(p === 0 ? 30 : -30) * s} ${pv.x} ${pv.y})`;
        else if ((p === 1) === s < 0) tf = `translate(0 ${n2(-5 * k)})`; // the leg that passes is lifted
        setLeg(st, i, tf);
      }
      const p = (st.drift ? tick >> 1 : tick) & 3;
      const contact = (p & 1) === 0;
      st.gBob = contact ? 2 : -3;
      st.gLean = contact ? 8 : 4;
      st.gArm = p === 0 ? -22 : p === 2 ? 22 : 0;
      // the head repeats the bob one pose late
      st.gHeadY = (contact ? -2.5 : 2.5) * k;
    }
  }
}

/** One idle pose (`idle` < 0: walking). Elites and bosses breathe; a notice bounces in place; a common figure ticks its head. */
function applyIdle(st: FigState, idle: number): void {
  st.iBob = 0;
  st.iSy = 1;
  st.iHead = 0;
  st.iHeadY = 0;
  if (idle < 0) return;
  if (st.breath) {
    st.iSy = BREATH[idle & 7] ?? 1;
    st.iHeadY = ((-0.8 * ((BREATH[(idle + 7) & 7] ?? 1) - 1)) / 0.03) / st.sc;
  } else if (st.bounce) {
    st.iBob = idle & 1 ? -2 : 0;
    st.iHead = idle & 1 ? 3 : 0;
  } else st.iHead = TICK_DEG[idle & 3] ?? 0;
}

/** Write the torso, the head and the arm from the poses in the state; each attribute only when its text changed. */
function writePose(st: FigState): void {
  const a = ENEMY_POSE[st.atkPose] ?? { sx: 1, sy: 1, arm: 0 };
  const sy = a.sy * st.iSy;
  let tf = '';
  if (st.gX !== 0 || st.gY !== 0) tf += `translate(${n2(st.gX)} ${n2(st.gY)})`;
  if (st.gLean !== 0) tf += `rotate(${st.gLean} 0 ${n2(st.hipY)})`;
  if (a.sx !== 1 || sy !== 1) tf += `translate(0 ${n2(st.hipY)}) scale(${n2(a.sx)} ${n2(sy)}) translate(0 ${n2(-st.hipY)})`;
  if (tf !== st.torsoTf) {
    st.torsoTf = tf;
    st.torso.setAttribute('transform', tf);
  }
  if (st.headG) {
    const rot = st.iHead - st.recHead;
    const y = st.gHeadY + st.iHeadY;
    const h = st.headTf + (y !== 0 ? ` translate(0 ${n2(y)})` : '') + (rot !== 0 ? ` rotate(${n2(rot)})` : '');
    if (h !== st.headCur) {
      st.headCur = h;
      st.headG.setAttribute('transform', h);
    }
  }
  if (st.armG) {
    const rot = st.gArm + a.arm;
    const h = rot !== 0 ? `${st.armTf} rotate(${rot})` : st.armTf;
    if (h !== st.armCur) {
      st.armCur = h;
      st.armG.setAttribute('transform', h);
    }
  }
}

/**
 * A dead figure falls before the pen crosses it out (ART 2.8): two held poses over 120 ms on the render clock, then `done`
 * (the strike, drawn over the collapsed pose). The figure is out of the view map by now, so nothing else writes to it.
 */
export function collapseEnemy(g: SVGGElement, done: () => void): void {
  const st = states.get(g);
  if (!st) {
    done();
    return;
  }
  const side = Number(g.dataset['id'] ?? '0') % 2 === 0 ? 1 : -1;
  const pose = (k: number): void => {
    st.fig.setAttribute('transform', `translate(0 ${n2(st.feet + 4 * k)}) rotate(${n2(12 * k * side)}) scale(${n2(st.sc)})`);
    st.torso.setAttribute('transform', `rotate(${n2(6 * k * side)} 0 ${n2(st.hipY)})`);
    if (st.gait === 'stalk') {
      st.legPaths.forEach((p, i) => {
        const pv = st.pivots[i];
        if (pv) p.setAttribute('transform', `rotate(${n2((i % 2 === 0 ? 35 : -35) * k)} ${pv.x} ${pv.y})`);
      });
    }
    st.headG?.setAttribute('transform', `${st.headTf} rotate(${n2(-20 * k * side)})`);
    st.armG?.setAttribute('transform', `${st.armTf} rotate(${n2(50 * k)})`);
  };
  pose(0.5);
  tween(1, () => pose(1), { delay: COLLAPSE_MS / 2 });
  tween(1, () => undefined, { delay: COLLAPSE_MS, done });
}

// ---------- per frame ----------

/** The unreal part of a Wygenerowane: a thin copy of the body's contour, 2.5 units up and to the right, broken in short dashes. */
function ghostOf(st: FigState): SVGPathElement | null {
  const c = st.contour;
  const host = c?.parentElement;
  if (!c || !host) return null;
  const ghost = el('path', { d: c.getAttribute('d') ?? '', 'data-part': 'ghost', transform: `translate(${n2(2.2 / st.sc)} ${n2(-2.6 / st.sc)})`, 'stroke-width': n2(1.25 / st.sc) });
  host.insertBefore(ghost, c);
  return ghost;
}

function patchEnemy(e: Enemy, g: SVGGElement, timeMs: number): void {
  let st = states.get(g);
  if (!st) return;
  const rt = rtOf(e);
  paintClaim(e, g);
  if (st.tier !== e.tier) {
    // escalation: the whole contraption is drawn again, bigger
    st = buildFigure(e, g);
    drawIn(g, 320);
  }

  // upright parts stay readable when the figure faces left
  const flip = e.facing < 0 ? -1 : 1;
  if (flip !== st.flip) {
    st.flip = flip;
    const tf = flip < 0 ? 'scale(-1 1)' : '';
    st.over.setAttribute('transform', tf);
    st.under.setAttribute('transform', tf);
    // lettering drawn on the parts must not be mirrored with them
    st.fig.querySelectorAll<SVGTextElement>('text[data-x]').forEach((tx) => {
      const x = tx.dataset['x'] ?? '0';
      const rot = tx.dataset['rot'] ?? '';
      tx.setAttribute('transform', flip < 0 ? `translate(${x} 0) scale(-1 1) translate(-${x} 0) ${rot}` : rot);
    });
  }

  // held poses: a few integers per frame, attributes only when one of them changes
  let posed = false;
  const clock = timeMs + st.phaseMs;
  const moving = e.moving && rt.spin <= 0;
  const tick = moving ? Math.floor(clock / st.tickMs) : -1;
  if (tick !== st.gaitTick) {
    st.gaitTick = tick;
    applyGait(st, tick);
    posed = true;
  }
  const idle = moving ? -1 : Math.floor(clock / st.idleMs) & 7;
  if (idle !== st.idleTick) {
    st.idleTick = idle;
    applyIdle(st, idle);
    posed = true;
  }
  const missing = rt.limped || (e.boss === true && bossBodyOf(e, e.family) === 'prototyp' && rt.phase >= 2);
  if (missing !== st.hiddenLeg) {
    st.hiddenLeg = missing;
    const last = st.legPaths[st.legPaths.length - 1];
    if (last) last.style.display = missing ? 'none' : '';
  }

  // attack: lean back 6 and lunge 12 toward the target (ranged: a small recoil); the stain and the bubble stay put
  let ax = 0;
  let ay = 0;
  let arot = 0;
  let atkPose = 0;
  const live = attackAt(g, timeMs, ENEMY_ATTACK_MS);
  // a raised blow: it leans back with its arm up on a red patch of ground until the blow falls (systems/combat.ts WINDUP_S)
  const raised = e.windup !== undefined;
  if (raised !== st.raised) {
    st.raised = raised;
    g.classList.toggle('raising', raised);
  }
  if (raised) {
    ax = -12;
    ay = -4;
    arot = -15;
    atkPose = 1;
  } else if (live) {
    const off = enemyOffset(live.t, live.a.ranged);
    ax = live.a.ux * st.flip * off;
    ay = live.a.uy * off;
    arot = (off > 0 ? off / LUNGE : off / (LUNGE * 2)) * LEAN_DEG * live.a.ux * st.flip;
    atkPose = enemyAttackPose(live.t, live.a.ranged);
  }
  if (atkPose !== st.atkPose) {
    st.atkPose = atkPose;
    posed = true;
  }

  // a hit: the figure is thrown back from where it faces (it faces the hero) and comes home in two steps;
  // a Wygenerowane is first real for one pose (dashes off, full ink), then recoils
  const hit = recoilAt(g, timeMs);
  const real = e.existence !== undefined && hit.t >= 0 && hit.t < REAL_POSE_MS;
  const level = hit.t < 0 ? 0 : recoilLevel(e.existence !== undefined ? hit.t - REAL_POSE_MS : hit.t);
  if (level !== st.recLevel) {
    st.recLevel = level;
    const share = RECOIL_SHARE[level] ?? 0;
    const full = hit.crit ? RECOIL_POSE.crit : RECOIL_POSE.hit;
    st.recX = -full.back * share;
    st.recRot = -full.rot * share;
    st.recHead = full.head * share;
    posed = true;
  }
  if (posed) writePose(st);
  ax += st.recX;
  ay += st.gBob + st.iBob;
  arot += st.recRot;

  // spin (defect)
  if (rt.spin > 0) {
    st.spinning = true;
    const a = (rt.spinDir * 360 * (1 - rt.spin / SPIN_S)).toFixed(0);
    const mid = -(st.feet - st.top) * 0.5 + st.feet;
    st.fig.setAttribute('transform', `translate(${n2(ax)} ${n2(ay + mid)}) rotate(${a}) translate(0 ${n2(st.feet - mid)}) scale(${n2(st.sc)})`);
  } else if (st.spinning || ax !== st.atkX || ay !== st.atkY || arot !== st.atkRot) {
    st.spinning = false;
    st.atkX = ax;
    st.atkY = ay;
    st.atkRot = arot;
    st.fig.setAttribute('transform', `translate(${n2(ax)} ${n2(st.feet + ay)})${arot ? ` rotate(${n2(arot)})` : ''} scale(${n2(st.sc)})`);
  }

  // existence (E4, R1, ART 2.4): the body keeps its paper and its whole contour, so a pack reads as bodies; the legs are drawn
  // in broken strokes (not drawn in yet) and the ink is paler. No opacity on the group: the strokes and fills inherit theirs.
  if (e.existence !== undefined) {
    const x = real ? 2 : e.existence;
    if (x !== st.exist) {
      st.exist = x;
      if (real) {
        st.fig.removeAttribute('stroke-opacity');
        st.fig.removeAttribute('fill-opacity');
        for (const p of st.dashPaths) p.removeAttribute('stroke-dasharray');
        if (st.ghost) st.ghost.style.display = 'none';
      } else {
        const op = n2(0.8 + 0.2 * x);
        st.fig.setAttribute('stroke-opacity', op);
        st.fig.setAttribute('fill-opacity', op);
        const dotted = st.asm.dotted;
        // world units (the dashes are written in the figure's own units, so divided by its scale)
        const on = Math.max(6, 13 * (0.4 + 0.6 * x) * (1 - 0.35 * dotted));
        const off = Math.min(4.5, 1.2 + (1 - x) * 3.6 + dotted * 1.2);
        const sig = `${n2(on / st.sc)} ${n2(off / st.sc)}`;
        for (const p of st.dashPaths) p.setAttribute('stroke-dasharray', sig);
        // where the figure could also be: only an elite or a boss draws it (one on the screen; in a pack it is noise)
        if (!st.ghost && st.contour && (e.boss === true || e.elite !== undefined)) st.ghost = ghostOf(st);
        if (st.ghost) {
          st.ghost.style.display = '';
          st.ghost.setAttribute('stroke-dasharray', `${n2(2.5 / st.sc)} ${n2((2 + 4 * (1 - x)) / st.sc)}`);
          st.ghost.setAttribute('stroke-opacity', n2(0.35 + 0.45 * (1 - x)));
        }
      }
    }
  } else if (st.exist !== -1) {
    // a body that only borrowed an existence (elite niepotwierdzony) is solid again
    st.exist = -1;
    st.fig.removeAttribute('stroke-opacity');
    st.fig.removeAttribute('fill-opacity');
    for (const p of st.dashPaths) p.removeAttribute('stroke-dasharray');
    st.ghost?.remove();
    st.ghost = null;
  }
  if (st.plateTodo) sizePlates(g, st);

  // claim bubble
  const claimKey = e.claim?.textKey ?? '';
  const claimStruck = e.claim?.struck === true;
  if (claimKey !== st.claimKey || claimStruck !== st.claimStruck) {
    const keyChanged = claimKey !== st.claimKey;
    st.claimKey = claimKey;
    st.claimStruck = claimStruck;
    if (keyChanged) {
      const nb = buildBubble(e, st.bubbleTop);
      st.bubble.replaceWith(nb);
      st.bubble = nb;
      nb.classList.toggle('bubble-off', !st.bubbleOn);
      st.bubbleK = 0; // the new bubble carries the bare zoom transform: write the shifted one below
      drawIn(nb, 220);
      if (claimStruck) strikeBubble(nb, false);
    } else if (claimStruck) {
      strikeBubble(st.bubble, true);
    }
    const mark = st.over.querySelector('[data-part="step"]');
    if (mark) mark.textContent = stepMark(e);
  }

  const on = bubbleShown(e);
  if (on) [st.bubbleSx, st.bubbleSy] = bubbleShift(e, st);
  const k = bubbleScale();
  if (k !== st.bubbleK || st.bubbleSx !== st.lastSx || st.bubbleSy !== st.lastSy) {
    st.bubbleK = k;
    st.lastSx = st.bubbleSx;
    st.lastSy = st.bubbleSy;
    const tf = bubbleTransform(st.bubbleTop, st.bubbleSx, st.bubbleSy);
    st.bubbleTf = tf;
    if (tf) st.bubble.setAttribute('transform', tf);
    else st.bubble.removeAttribute('transform');
    if (st.comment) {
      if (tf) st.comment.setAttribute('transform', tf);
      else st.comment.removeAttribute('transform');
    }
  }
  if (e.boss) syncComment(e, st);

  if (on !== st.bubbleOn) {
    st.bubbleOn = on;
    st.bubble.classList.toggle('bubble-off', !on);
  }
  // a figure that speaks stands above the silent ones in the layer, so no body is drawn over its words (render/view.ts keeps the order)
  const rank = on && claimKey !== '' ? 1 : 0;
  if (rank !== st.rank) {
    st.rank = rank;
    setDepth(g, st.feet, rank);
  }

  syncStatusMarkers(st.markers, e.statuses, { hw: st.hw, top: st.top, feet: st.feet });
  if (e.boss && !wearsOwnBody(e)) syncBossProgress(e, st);
  if (e.boss && rt.survey) syncSurvey(e, st);
  if (st.lostStars) syncLostStars(e, st);
  if ((rt.queueNo ?? 0) !== st.queueNo) syncQueueNo(rt.queueNo ?? 0, st);
  if (e.boss && rt.obs) syncPosts(e, st);
  if (st.partArcs.length > 0) syncMeasured(e, st);
}

/** Numerek: the number the Konsultant gave this enemy, written small beside the figure like a clerk's queue number (it is written once, with the pen, not typed). */
function syncQueueNo(n: number, st: FigState): void {
  st.queueNo = n;
  if (n <= 0) {
    st.queueText?.remove();
    st.queueText = null;
    return;
  }
  if (!st.queueText) {
    const size = readableUnits(11, 12);
    st.queueText = el('text', { x: n2(st.hw + 3), y: n2(st.top + size + 2), 'font-size': size, 'data-part': 'queue-no', style: `${FONT.serif}; fill: var(--ink); stroke: var(--paper); stroke-width: 3; stroke-linejoin: round; paint-order: stroke` }, [String(n)]);
    st.over.append(st.queueText);
    drawIn(st.queueText, 200);
  } else {
    st.queueText.textContent = String(n);
  }
}

/** The Ankieta's face stars fill with lost racja, top first; the stars are touched only when the count changes. */
function syncLostStars(e: Enemy, st: FigState): void {
  const n = ankietaStarsLost(e.hp, e.hpMax);
  if (!st.lostStars || n === st.starsLost) return;
  st.starsLost = n;
  st.lostStars.dataset['lost'] = String(n);
  Array.from(st.lostStars.children).forEach((c, i) => ((c as SVGElement).style.display = i < n ? '' : 'none'));
}

// ---------- the measured sectors of Planeta Nieistniejaca (finale phase 2) ----------

/**
 * One arc per sector of the body, around it, in the surveyor's hand: dotted while the sector is unmeasured (a blow there does
 * nothing), solid with a tick once the laser has measured it. Sector k covers atan2 from -pi + (k-1) * 2pi/n (faces/planeta.ts
 * `partAt`); the group is not mirrored with the figure, so the arcs stay where the sectors are on the page.
 */
function measuredArcs(g: SVGGElement, e: Enemy, hw: number): SVGPathElement[] {
  const n = Math.max(1, (facePartsOf(e)?.length ?? 1) - 1);
  const r = Math.max(e.r, hw) + 6;
  const gap = 0.07;
  const grp = el('g', { 'data-part': 'measured', fill: 'none' });
  const arcs: SVGPathElement[] = [];
  for (let k = 0; k < n; k++) {
    const a0 = -Math.PI + (k * 2 * Math.PI) / n + gap;
    const a1 = -Math.PI + ((k + 1) * 2 * Math.PI) / n - gap;
    const am = (a0 + a1) / 2;
    const d =
      `M${n2(r * Math.cos(a0))} ${n2(r * Math.sin(a0))}A${n2(r)} ${n2(r)} 0 0 1 ${n2(r * Math.cos(a1))} ${n2(r * Math.sin(a1))}` +
      `M${n2((r - 4) * Math.cos(am))} ${n2((r - 4) * Math.sin(am))}L${n2((r + 4) * Math.cos(am))} ${n2((r + 4) * Math.sin(am))}`;
    const p = el('path', { d, 'stroke-width': 1, 'stroke-dasharray': '1.5 5' });
    arcs.push(p);
    grp.append(p);
  }
  g.append(grp);
  return arcs;
}

function syncMeasured(e: Enemy, st: FigState): void {
  const parts = facePartsOf(e);
  if (!parts) return;
  let mask = 0;
  for (let k = 1; k < parts.length; k++) if (parts[k]) mask |= 1 << (k - 1);
  if (mask === st.partsMask) return;
  st.partsMask = mask;
  st.partArcs.forEach((p, k) => {
    const real = (mask & (1 << k)) !== 0;
    p.setAttribute('stroke-width', real ? '2.6' : '1'); // measured: a firm surveyor's line, unmeasured: a dotted guess
    if (real) p.removeAttribute('stroke-dasharray');
    else p.setAttribute('stroke-dasharray', '1.5 5');
  });
}

export const enemyBuilder: Builder<Enemy> = {
  create(e) {
    const g = el('g', { class: `enemy fam-${e.family}` });
    buildFigure(e, g);
    return g;
  },
  patch: patchEnemy,
  drawInMs: 320,
};

// ---------- events to marks ----------

/** Half the width of "nie na temat" in the margin hand, units (a little over, so the note clears the outline). */
const OFF_TOPIC_HALF_W = 44;

/**
 * Where "nie na temat" goes: beside the figure, level with its middle, never on it (on a boss it hid the head and the bubble).
 * The side toward the middle of the view, so it is not cut at the edge. Read once per note from the figure's state, never per frame.
 */
function offTopicSpot(id: number, x: number, y: number): { x: number; y: number } {
  const g = document.querySelector<SVGGElement>(`[data-kind="enemy"][data-id="${id}"]`);
  const st = g ? states.get(g) : undefined;
  if (!st) return { x: x + 6, y: y - 34 };
  const vb = g?.ownerSVGElement?.viewBox.baseVal;
  const mid = vb && vb.width > 0 ? vb.x + vb.width / 2 : x;
  const side = x > mid ? -1 : 1;
  return { x: x + side * (st.hw + 10 + OFF_TOPIC_HALF_W), y: y + (st.top + st.feet) / 2 };
}

/** One "nie na temat" at a time: a crowd hit beside the point says it once. */
const OFF_TOPIC_EVERY_MS = 1400;
let lastOffTopic = -OFF_TOPIC_EVERY_MS;

/** Marginal notes and stamps that belong to enemies: "nie na temat", "ESKALACJA". Returns an unsubscribe. */
export function bindEnemyFx(bus: Bus): () => void {
  const rng = createRng(0xe4e);
  const offs = [
    bus.on('dispute:answer', () => (lastOffTopic = performance.now())), // one of them was answered: that is the news
    bus.on('enemy:offTopic', (ev) => {
      const now = performance.now();
      if (now - lastOffTopic < OFF_TOPIC_EVERY_MS) return;
      lastOffTopic = now;
      const at = offTopicSpot(ev.id, ev.x, ev.y);
      marginNote(t('combat.offTopic'), at.x, at.y, rng.range(-6, 4), 1100);
    }),
    bus.on('spor:posted', (ev) => comments.set(ev.id, { key: ev.commentKey, ...(ev.params ? { params: ev.params } : {}), struck: false, closed: null })),
    bus.on('spor:answered', (ev) => {
      const c = comments.get(ev.id);
      if (c && ev.right) c.struck = true;
    }),
    bus.on('spor:closed', (ev) => {
      const c = comments.get(ev.id);
      if (c) c.closed = ev.reason;
    }),
    bus.on('run:started', () => comments.clear()),
    bus.on('base:entered', () => comments.clear()),
    bus.on('enemy:escalated', (ev) => {
      stamp(t('combat.escalation'), ev.x, ev.y - 30, { fontSize: 10, ttl: 800, rotation: rng.range(-8, 8) });
    }),
  ];
  return () => offs.forEach((f) => f());
}

