/**
 * How each piece of a drawing is inked. The style sheet stays the one source: a piece is asked for its computed style once, and every
 * other piece written the same way in the same surroundings takes the answer from the drawer. What the pen changes from frame to frame
 * (the length of a stroke being drawn, a fade) is read straight from the piece and never asks the browser for anything.
 */

export type Ink = string | { pattern: string } | null;

export interface Look {
  fill: Ink;
  stroke: Ink;
  width: number;
  cap: CanvasLineCap;
  join: CanvasLineJoin;
  miter: number;
  dash: number[] | null;
  dashAt: number;
  /** The contour is laid first and the paint over it (`paint-order: stroke`). */
  under: boolean;
  /** The pen keeps its width whatever the scale. */
  fixed: boolean;
  fillAlpha: number;
  strokeAlpha: number;
  alpha: number;
  shown: boolean;
  visible: boolean;
  clip: string | null;
  mask: string | null;
  size: number;
  font: string;
  spacing: number;
  align: 'start' | 'middle' | 'end';
}

/** What is changed in the frame, as written on the piece itself. */
export interface Hand {
  alpha: number | null;
  dash: number[] | null;
  dashAt: number | null;
  visible: boolean | null;
  shown: boolean | null;
  width: number | null;
}

const QUICK = new Set(['opacity', 'stroke-dasharray', 'stroke-dashoffset', 'visibility', 'display', 'stroke-width']);
const PLAIN = /^-?[\d.]+(?:e-?\d+)?(?:px)?$/;
const numbers = (s: string): number[] | null => {
  if (s === 'none' || s === '') return null;
  const v = s.split(/[\s,]+/).map(parseFloat);
  return v.every((n) => Number.isFinite(n)) && v.some((n) => n > 0) ? v : null;
};

/** On a group the hand holds only what is its own; what the pieces inside inherit says how they are inked. */
const OWN = new Set(['opacity', 'display']);

/** Pure: the `style` of a piece in two: what the hand changes, and the rest, which says how it is inked. */
export function splitStyle(css: string, group = false): { rest: string; hand: Hand | null } {
  if (css === '') return { rest: '', hand: null };
  let hand: Hand | null = null;
  let rest = '';
  for (const decl of css.split(';')) {
    const at = decl.indexOf(':');
    if (at < 0) continue;
    const name = decl.slice(0, at).trim();
    const value = decl.slice(at + 1).trim();
    if (!(group ? OWN : QUICK).has(name) || value.includes('var(') || ((name === 'opacity' || name === 'stroke-dashoffset' || name === 'stroke-width') && !PLAIN.test(value))) {
      rest += `${name}:${value};`;
      continue;
    }
    hand ??= { alpha: null, dash: null, dashAt: null, visible: null, shown: null, width: null };
    if (name === 'opacity') hand.alpha = Math.min(1, Math.max(0, parseFloat(value)));
    else if (name === 'stroke-dasharray') hand.dash = numbers(value) ?? [];
    else if (name === 'stroke-dashoffset') hand.dashAt = parseFloat(value);
    else if (name === 'stroke-width') hand.width = parseFloat(value);
    else if (name === 'visibility') hand.visible = value === 'visible';
    else hand.shown = value !== 'none';
  }
  return { rest, hand };
}

export const sameHand = (a: Hand | null, b: Hand | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.alpha === b.alpha &&
    a.dashAt === b.dashAt &&
    a.visible === b.visible &&
    a.shown === b.shown &&
    a.width === b.width &&
    (a.dash === b.dash || (a.dash !== null && b.dash !== null && a.dash.join() === b.dash.join())));

/**
 * The attributes that may ink a piece, besides `style` and `class`; the rest is geometry or a name. `opacity` and `stroke-dashoffset`
 * are not among them: they are changed from frame to frame, so the easel reads their number itself.
 */
const INKED = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'font-size', 'letter-spacing', 'text-anchor', 'clip-path', 'mask', 'pathLength', 'data-part', 'data-kind', 'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'font-style', 'font-weight', 'font-family', 'visibility', 'display'] as const;
export const INKING: ReadonlySet<string> = new Set<string>([...INKED, 'class', 'id']);

const URL_REF = /^url\(["']?#([^"')]+)["']?\)/;
const CLEAR = /^rgba\([^)]*,\s*0\)$|\/\s*0\)$|^transparent$/;
const inkOf = (s: string): Ink => {
  if (s === 'none' || CLEAR.test(s)) return null;
  const url = URL_REF.exec(s);
  return url?.[1] ? { pattern: url[1] } : s;
};
const refOf = (s: string): string | null => URL_REF.exec(s)?.[1] ?? null;

export interface LookKey {
  id: number;
  look: Look;
}
const DRAWER_MAX = 4000;

export interface Looks {
  /** How `el` is inked inside something whose key is `up` (0 for the layer itself). `rest` is its style without what the hand changes. */
  of(el: SVGElement, up: number, rest: string, hasHand: boolean): LookKey;
  /** The paper changed (day, night): everything is asked again. */
  clear(): void;
  readonly size: number;
}

export function createLooks(): Looks {
  const drawer = new Map<string, LookKey>();
  let serial = 1;

  function ask(el: SVGElement, rest: string, hasHand: boolean): Look {
    // what the hand holds is put aside while the sheet is asked, so that the answer is the sheet's
    const held = hasHand ? el.getAttribute('style') : null;
    if (held !== null) el.setAttribute('style', rest);
    const c = getComputedStyle(el);
    const spacing = parseFloat(c.letterSpacing);
    const look: Look = {
      fill: inkOf(c.fill),
      stroke: inkOf(c.stroke),
      width: parseFloat(c.strokeWidth) || 0,
      cap: c.strokeLinecap as CanvasLineCap,
      join: c.strokeLinejoin as CanvasLineJoin,
      miter: parseFloat(c.strokeMiterlimit) || 4,
      dash: numbers(c.strokeDasharray),
      dashAt: parseFloat(c.strokeDashoffset) || 0,
      under: c.paintOrder.startsWith('stroke'),
      fixed: c.vectorEffect === 'non-scaling-stroke',
      fillAlpha: parseFloat(c.fillOpacity),
      strokeAlpha: parseFloat(c.strokeOpacity),
      alpha: parseFloat(c.opacity),
      shown: c.display !== 'none',
      visible: c.visibility === 'visible',
      clip: refOf(c.clipPath),
      mask: refOf(c.mask || c.maskImage),
      size: parseFloat(c.fontSize) || 16,
      font: `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`,
      spacing: Number.isFinite(spacing) ? spacing : 0,
      align: c.textAnchor as Look['align'],
    };
    if (held !== null) el.setAttribute('style', held);
    return look;
  }

  return {
    of(el, up, rest, hasHand) {
      let key = `${up}|${el.tagName}|${el.getAttribute('class') ?? ''}|${rest}`;
      for (const a of INKED) {
        const v = el.getAttribute(a);
        if (v !== null) key += `|${a}=${v}`;
      }
      const known = drawer.get(key);
      if (known) return known;
      if (drawer.size > DRAWER_MAX) drawer.clear();
      const made: LookKey = { id: serial++, look: ask(el, rest, hasHand) };
      if (el.isConnected) drawer.set(key, made); // off the page the sheet answers nothing, and that is not to be remembered
      return made;
    },
    clear: () => drawer.clear(),
    get size() {
      return drawer.size;
    },
  };
}
