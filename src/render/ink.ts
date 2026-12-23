/**
 * Ink primitives. Everything on the page is drawn, struck out, blotted or stamped.
 * Call initInk(fxLayer) once; call tickTweens(dtMs) every rendered frame (render/tween.ts).
 * No gradients, glow or shadows here, and none may be added.
 */
import { createRng } from '../core/rng';
import { must } from '../core/util';
import { t } from '../i18n';
import { blobPoints, dotPath, el, n2, smoothClosed, wobblyLine } from './svg';
import { easeIn, easeOut, tween } from './tween';
import { tear } from './tear';
import { isWashPath } from './wash';
import { readableUnits } from './camera';
import { settle } from './quiet';

let fxLayer: SVGGElement | null = null;
const fx = (): SVGGElement => must(fxLayer, 'ink layer (call initInk first)');
const pen = createRng(0x51ce); // render-only randomness, never gameplay

export function initInk(layer: SVGGElement): void {
  fxLayer = layer;
  pageStamps.clear();
  blotPool.length = 0;
  blotNext = 0;
}

// ---------- drawIn / eraseOut ----------

const GEOM = 'path,line,circle,ellipse,rect,polyline,polygon';

interface Part {
  node: SVGGeometryElement;
  len: number;
  stroked: boolean;
  /** Paint, not a stroke: it fades with opacity instead of popping in or out (render/wash.ts). */
  wash: boolean;
}

function collect(root: Element): Part[] {
  const out: Part[] = [];
  root.querySelectorAll<SVGGeometryElement>(GEOM).forEach((node) => {
    const cs = getComputedStyle(node);
    const stroked = cs.stroke !== 'none' && cs.strokeWidth !== '0px';
    const filled = cs.fill !== 'none';
    if (!stroked && !filled) return;
    let len = 0;
    if (stroked) {
      try {
        len = node.getTotalLength();
      } catch {
        len = 100;
      }
    }
    out.push({ node, len, stroked, wash: isWashPath(node) });
  });
  return out;
}

function dashAnim(parts: Part[], ms: number, reverse: boolean, delay: number, done?: () => void): void {
  const n = parts.length;
  if (n === 0) {
    done?.();
    return;
  }
  const dur = Math.max(1, ms * 0.45);
  parts.forEach((part, i) => {
    const start = n > 1 ? (i / (n - 1)) * ms * 0.55 : 0;
    const { node, len } = part;
    const set = (p: number): void => {
      const shown = reverse ? 1 - p : p;
      if (part.wash) node.style.opacity = String(shown);
      else if (part.stroked) node.style.strokeDashoffset = String(len * (1 - shown));
      else node.style.visibility = shown > 0.6 ? 'visible' : 'hidden';
    };
    if (part.stroked) node.style.strokeDasharray = String(len);
    set(0);
    tween(dur, set, {
      delay: delay + start,
      ease: easeOut,
      done: () => {
        if (reverse) {
          node.style.visibility = 'hidden';
          if (i === n - 1) done?.();
        } else {
          node.style.strokeDasharray = '';
          node.style.strokeDashoffset = '';
          node.style.visibility = '';
          node.style.opacity = '';
        }
      },
    });
  });
  if (reverse) return;
  done && tween(1, () => undefined, { delay: delay + ms, done });
}

/** Draw all strokes of `g` in, one after another, over `ms` (200-400 recommended). */
export function drawIn(g: Element, ms: number): void {
  dashAnim(collect(g), ms, false, 0);
}

/** Reverse of drawIn: the strokes are rubbed out. Calls `done` when finished. */
export function eraseOut(g: Element, ms: number, delay = 0, done?: () => void): void {
  dashAnim(collect(g), ms, true, delay, done);
}

// ---------- strike ----------

/** A figure's box in world units. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The body alone: an enemy's bubbles and plates are not what is crossed out. */
function worldBox(g: SVGGElement): Box {
  const body = g.querySelector<SVGGElement>('[data-part="fig"]') ?? g;
  const bb = body.getBBox();
  const layer = (g.parentNode as SVGGElement | null)?.getCTM?.();
  const own = body.getCTM();
  const m = layer && own ? layer.inverse().multiply(own) : undefined;
  const corners: [number, number][] = [
    [bb.x, bb.y],
    [bb.x + bb.width, bb.y],
    [bb.x, bb.y + bb.height],
    [bb.x + bb.width, bb.y + bb.height],
  ];
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [x, y] of corners) {
    xs.push(m ? m.a * x + m.c * y + m.e : x);
    ys.push(m ? m.b * x + m.d * y + m.f : y);
  }
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function inkLine(d: string, cls: string): SVGPathElement {
  const p = el('path', { d, class: cls });
  p.style.stroke = 'var(--accent)';
  p.style.strokeWidth = '2.2';
  p.style.fill = 'none';
  return p;
}

/**
 * The editor's pen: two quick strokes across `g`, "skreslono" written beside it, then the
 * drawing is rubbed out and the marks fade. Removes `g` at the end. `g` must be out of the view map.
 */
/** The strike crosses the body, not the reach of its legs: at most this wide and high, about the middle. */
const STRIKE_MAX = 74;
function tighten(b: Box): Box {
  const cx = (b.x0 + b.x1) / 2;
  const cy = (b.y0 + b.y1) / 2;
  const hw = Math.min(b.x1 - b.x0, STRIKE_MAX) / 2;
  const hh = Math.min(b.y1 - b.y0, STRIKE_MAX) / 2;
  return { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
}

export function strike(g: SVGGElement, under = false): Box {
  const box = tighten(worldBox(g));
  const { x0, y0, x1, y1 } = box;
  const w = x1 - x0;
  const h = y1 - y0;
  const a = inkLine(wobblyLine(pen, x0 - 4, y0 + h * 0.12, x1 + 4, y1 - h * 0.18, 5, 1.6), 'strike');
  const b = inkLine(wobblyLine(pen, x1 + 4, y0 + h * 0.28, x0 - 4, y1 - h * 0.04, 5, 1.6), 'strike');
  const word = el('text', { class: 't-struck', x: n2(x1 - w * 0.2), y: n2(y0 - 3), transform: `rotate(-7 ${n2(x1)} ${n2(y0)})` }, [t('ui.ink.struck')]);
  word.style.opacity = '0';
  // the word is written over an elite or a boss; a whole crowd of it would be noise
  const group = el('g', {}, g.querySelector('[data-part="boss-plate"], [data-part="caption"]') ? [a, b, word] : [a, b]);
  if (under && g.parentNode) g.after(group);
  else fx().append(group);
  const la = a.getTotalLength();
  const lb = b.getTotalLength();
  a.style.strokeDasharray = String(la);
  b.style.strokeDasharray = String(lb);
  a.style.strokeDashoffset = String(la);
  b.style.strokeDashoffset = String(lb);
  tween(90, (p) => (a.style.strokeDashoffset = String(la * (1 - p))), { ease: easeOut });
  tween(90, (p) => (b.style.strokeDashoffset = String(lb * (1 - p))), { ease: easeOut, delay: 90 });
  tween(120, (p) => (word.style.opacity = String(p)), { delay: 190 });
  // crossed out, then torn: the paper gives way along the pen
  const big = g.querySelector('[data-part="boss-plate"]') !== null;
  tween(1, () => undefined, {
    delay: 230,
    done: () => {
      if (g.parentNode && !tear(g, box, pen, big)) eraseOut(g, 380, 0, () => g.remove());
    },
  });
  tween(
    420,
    (p) => (group.style.opacity = String(1 - p)),
    { delay: 560, done: () => group.remove() },
  );
  return box;
}

/**
 * The two strokes of an earlier strike drawn again at once over `box`, held `holdMs`, then faded: an elite oddzwaniajacy
 * comes back after its strike has dried, so the return is inked over the strike (STORY 8.11) and not on an empty spot.
 */
export function restrike(box: Box, holdMs = 900): void {
  const { x0, y0, x1, y1 } = box;
  const w = x1 - x0;
  const h = y1 - y0;
  const a = inkLine(wobblyLine(pen, x0 - 4, y0 + h * 0.12, x1 + 4, y1 - h * 0.18, 5, 1.6), 'strike');
  const b = inkLine(wobblyLine(pen, x1 + 4, y0 + h * 0.28, x0 - 4, y1 - h * 0.04, 5, 1.6), 'strike');
  const word = el('text', { class: 't-struck', x: n2(x1 - w * 0.2), y: n2(y0 - 3), transform: `rotate(-7 ${n2(x1)} ${n2(y0)})` }, [t('ui.ink.struck')]);
  const group = el('g', { class: 'restrike' }, [a, b, word]);
  fx().append(group);
  tween(420, (p) => (group.style.opacity = String(1 - p)), { delay: holdMs, done: () => group.remove() });
}

// ---------- blot ----------

const BLOT_MAX = 20;
/** Ink share of a blot's fill (%): as it lands, at full ink, and once dried into the paper. */
const BLOT_WET = 45;
const BLOT_DRIED = 22;
/** A blot stays black this long after it darkened, then dries over BLOT_DRY_MS (DESIGN 3.2: a hit leaves a blot that dries). */
const BLOT_HOLD_MS = 500;
const BLOT_DRY_MS = 1800;
/** A blot this big (a crit, an edge, a kiosk's splash) does not stay as a stain: after it has dried it fades off the page (S28). */
export const BLOT_LARGE = 8;
/** A large blot is off the paper about 4 s after the hit (L1 B7): it dries faster, then fades at once. */
const BLOT_LARGE_DRY_MS = 1200;
const BLOT_GONE_HOLD_MS = 200;
const BLOT_GONE_MS = 1300;
interface BlotSlot {
  node: SVGPathElement;
  cancel: () => void;
}
const blotPool: BlotSlot[] = [];
let blotNext = 0;
/**
 * Where a blot goes once it starts to dry: a group in the #page layer, under the figures and the pickups (L1 R15: a dried stain
 * never sits on a gwiazdka). Null until the first page is drawn; the blot then dries where it landed, on the fx layer.
 */
let driedLayer: SVGGElement | null = null;

/**
 * A new page (or the base) is on the paper: every blot of the old one goes, and the dried blots of this page will soak into
 * `layer` (render/obstacles.ts `drawPage` calls this; L1 B7: no blot lingers from a fight on a quiet page).
 */
export function clearBlots(layer: SVGGElement | null): void {
  for (const slot of blotPool) {
    slot.cancel();
    slot.cancel = () => undefined;
    slot.node.remove();
  }
  blotNext = 0;
  driedLayer = layer;
}

/** An ink blob at (x, y), `size` = radius in units. It darkens over 300 ms, then dries to a pale stain that stays. Pooled: max 20. */
export function blot(x: number, y: number, size: number, crit = false): void {
  let slot = blotPool[blotNext];
  if (!slot) {
    const node = el('path', {});
    node.style.stroke = 'none';
    slot = { node, cancel: () => undefined };
    blotPool.push(slot);
    fx().append(node);
  }
  blotNext = (blotNext + 1) % BLOT_MAX;
  slot.cancel();
  const { node } = slot;
  fx().append(node); // newest blot on top while it is wet
  let d = smoothClosed(blobPoints(pen, 0, 0, size, 9, 0.32));
  if (crit) {
    const dots = pen.int(3, 5);
    for (let i = 0; i < dots; i++) {
      const a = pen.range(0, Math.PI * 2);
      const dist = size * pen.range(1.5, 2.4);
      d += dotPath(Math.cos(a) * dist, Math.sin(a) * dist, size * pen.range(0.12, 0.26));
    }
  }
  node.setAttribute('d', d);
  node.style.opacity = '';
  node.setAttribute('transform', `translate(${n2(x)} ${n2(y)})`);
  let shade = -1;
  const mix = (pct: number): void => {
    const step = Math.round(pct / 13) * 13; // in a few steps: a drying blot must not have the floor painted again every frame
    if (step === shade) return;
    shade = step;
    node.style.fill = `color-mix(in srgb, var(--ink) ${Math.min(100, step)}%, var(--paper))`;
  };
  mix(BLOT_WET);
  const large = size >= BLOT_LARGE;
  // wet: it darkens to full ink in 300 ms; then it dries into the paper (under the figures) to a pale stain that no longer reads as a hit
  const s = slot;
  const cancelWet = tween(300, (p) => mix(BLOT_WET + (100 - BLOT_WET) * p), {
    done: () => {
      let soaked = false;
      s.cancel = tween(
        large ? BLOT_LARGE_DRY_MS : BLOT_DRY_MS,
        (p) => {
          if (!soaked) {
            soaked = true;
            if (driedLayer?.isConnected) driedLayer.append(node);
          }
          mix(100 - (100 - BLOT_DRIED) * p);
        },
        {
          delay: BLOT_HOLD_MS,
          done: () => {
            if (large) s.cancel = tween(BLOT_GONE_MS, (q) => (node.style.opacity = String(1 - q)), { delay: BLOT_GONE_HOLD_MS, done: () => node.remove() });
          },
        },
      );
    },
  });
  slot.cancel = cancelWet;
}

// ---------- stamp ----------

export interface StampOptions {
  /** Where to put it; default is the fx layer. */
  parent?: SVGElement;
  /** ms before it fades away; Infinity keeps it. Default 2400. */
  ttl?: number;
  rotation?: number;
  fontSize?: number;
}

/** Stamps on the page (the fx layer) that have not faded yet; claim bubbles keep quiet while any is there (render/bubbleFocus). */
const pageStamps = new Set<SVGGElement>();

/** How many stamps are on the page right now (from the slam until the fade ends). Sheets' own stamps do not count. */
export function stampsOnPage(): number {
  return pageStamps.size;
}

/** The frame of a stamp of `text` at `size` (units, before rotation). */
export function stampSize(text: string, size = 17): { w: number; h: number } {
  return { w: text.length * (size * 1.06 + 2) + 30, h: size + 24 };
}

/** A stamp is slammed at a slant of up to this many degrees either way. */
export const STAMP_TILT_DEG = 7;

/** The stamps lying under a screen rectangle give way (the riposte has the floor): they fade at once. */
export function hushStamps(r: { left: number; right: number; top: number; bottom: number }): void {
  for (const place of pageStamps) {
    const b = place.getBoundingClientRect();
    if (b.right < r.left || b.left > r.right || b.bottom < r.top || b.top > r.bottom) continue;
    pageStamps.delete(place);
    tween(160, (p) => (place.style.opacity = String(1 - p)), { done: () => place.remove() });
  }
}

/** A red rubber stamp slammed onto (x, y): scale 1.4 -> 1 in 120 ms, rough coverage via a mask. */
export function stamp(text: string, x: number, y: number, opts: StampOptions = {}): SVGGElement {
  const parent = opts.parent ?? fx();
  const size = opts.fontSize ?? 17;
  const label = text.toLocaleUpperCase('pl');
  const { w, h } = stampSize(text, size);
  const rot = opts.rotation ?? pen.range(-STAMP_TILT_DEG, STAMP_TILT_DEG);
  const grain = pen.range(0, 360);
  const place = el('g', {});
  const masked = el('g', { transform: `rotate(${n2(grain)})` });
  const content = el('g', { transform: `rotate(${n2(-grain)})` });
  const frame = el('g', { class: 'stamp-frame' });
  for (const [inset, sw] of [[0, 2.6], [5, 1.1]] as const) {
    const r = el('rect', { x: n2(-w / 2 + inset), y: n2(-h / 2 + inset), width: n2(w - inset * 2), height: n2(h - inset * 2) });
    r.style.stroke = 'var(--accent)';
    r.style.strokeWidth = String(sw);
    r.style.fill = 'none';
    frame.append(r);
  }
  const label_ = el('text', { class: 't-stamp', x: 0, y: n2(size * 0.34), 'font-size': size, 'letter-spacing': 2 }, [label]);
  content.append(frame, label_);
  masked.append(content);
  masked.setAttribute('mask', 'url(#stamp-mask)');
  place.append(masked);
  parent.append(place);
  const onPage = opts.parent === undefined;
  if (onPage) pageStamps.add(place);
  const set = (s: number): void => place.setAttribute('transform', `translate(${n2(x)} ${n2(y)}) rotate(${n2(rot)}) scale(${n2(s)})`);
  set(1.4);
  tween(120, (p) => set(1.4 - 0.4 * p), { ease: easeIn });
  const ttl = opts.ttl ?? 2400;
  if (Number.isFinite(ttl)) {
    tween(400, (p) => (place.style.opacity = String(1 - p)), {
      delay: 120 + ttl,
      done: () => {
        place.remove();
        pageStamps.delete(place);
      },
    });
  }
  return place;
}

// ---------- small marks ----------

/** A short marginal note (italic) that fades. Used for "margines". */
export function marginNote(text: string, x: number, y: number, rotation = 0, ttl = 1600): void {
  const size = readableUnits(11, 12);
  const h = size * 1.4;
  ({ x, y } = settle(x, y - h * 0.3, text.length * size * 0.44 + 8, h));
  y += h * 0.3;
  const note = el('text', { class: 't-note', x: n2(x), y: n2(y), transform: `rotate(${n2(rotation)} ${n2(x)} ${n2(y)})`, 'text-anchor': 'middle' }, [text]);
  note.style.fontSize = `${size}px`; // at least 12 css px at the zoom now (landscape shows a unit smaller)
  note.style.opacity = '0';
  fx().append(note);
  tween(180, (p) => (note.style.opacity = String(p)));
  tween(500, (p) => (note.style.opacity = String(1 - p)), { delay: 180 + ttl, done: () => note.remove() });
}

/** The small ink "x" left where the finger tapped. Drawn in, then rubbed out. */
export function tapMark(x: number, y: number): void {
  const g = el('g', { transform: `translate(${n2(x)} ${n2(y)}) rotate(${n2(pen.range(-12, 12))})` });
  g.append(el('path', { d: 'M-5.5-5.5L5.5 5.5' }), el('path', { d: 'M5.5-5.5L-5.5 5.5' }));
  fx().append(g);
  drawIn(g, 140);
  eraseOut(g, 380, 450, () => g.remove());
}
