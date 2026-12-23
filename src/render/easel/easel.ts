/**
 * The easel (ARCHITECTURE, "The easel"): what moves on the page is still drawn as SVG by the figures' own code, but the browser does not
 * show those drawings. The easel keeps an account of them, paints each one once per pose on a small sheet of its own, and in every frame
 * only lays the sheets where they belong, on one canvas. A figure that walks costs one copied picture, not forty strokes.
 *
 * Nothing here knows the game: it reads elements, their transforms and their style, and hears of changes from a MutationObserver.
 */
import { addBox, isBox, mul, noBox, parseTransform, pathBox, SAME, type Box, type Mat } from './geom';
import { createLooks, INKING, sameHand, splitStyle, type Hand, type Ink, type Look } from './look';

/** What the camera shows: the top-left corner in world units, and device pixels per unit. */
export interface EaselView {
  x: number;
  y: number;
  k: number;
}

export interface Easel {
  readonly el: HTMLCanvasElement;
  /** Fit the canvas to the window (`w` x `h` css px) at `density` device pixels per css px. */
  resize(w: number, h: number, density: number): void;
  readonly density: number;
  /** Lay the picture for this view. Does nothing when neither the drawings nor the view changed. */
  paint(view: EaselView): void;
  /** Lay the last view again with every drawing as it stands now, also those that wait for their next pose. */
  settle(): void;
  /** The box of a drawing in the units of its layer (what is filled and written, without the width of the pen). */
  boxOf(node: Element): Box | null;
  /** Day turned to night, or the letters arrived: everything is inked anew. */
  restyle(): void;
  /** Of the last frame; `sheets` are the pictures kept, `kept` their size in millions of pixels (4 MB each). */
  readonly stats: { roots: number; sheets: number; kept: number; painted: number; laid: number; direct: number };
}

type Kind = 'g' | 'shape' | 'text' | 'none';

interface Shape {
  path: Path2D;
  box: Box;
}

interface Item {
  readonly el: SVGElement;
  readonly kind: Kind;
  readonly up: Item | null;
  root: Root;
  /** Key of its looks, for the pieces inside. */
  id: number;
  look: Look;
  hand: Hand | null;
  rest: string;
  /** `opacity` and `stroke-dashoffset` when written as attributes. */
  attrAlpha: number | null;
  attrDashAt: number | null;
  m: Mat | null;
  kids: Item[] | null;
  shape: Shape | null;
  /** Dashes counted along `pathLength`: how many units one of them is. */
  unit: number;
  words: Words | null;
}

interface Words {
  s: string;
  x: number;
  y: number;
  width: number;
}

interface Root {
  item: Item;
  /** Everything of the transform but the place: it is painted into the sheet. */
  turn: Mat;
  x: number;
  y: number;
  sheet: Sheet | null;
  /** The sheet no longer shows the drawing. */
  stale: boolean;
  /** Frames in a row in which the drawing changed. */
  hot: number;
  /** Frame at which the sheet was painted last. */
  at: number;
  leaves: number;
  box: Box;
  boxed: boolean;
}

interface Sheet {
  el: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The root's own point on the sheet, device px. */
  ox: number;
  oy: number;
  w: number;
  h: number;
  k: number;
}

interface Layer {
  el: SVGGElement;
  item: Item;
  roots: Root[];
  stale: boolean;
}

/** A drawing of this many pieces or fewer is painted straight on the canvas: a sheet of its own would cost more than it saves. */
const FEW = 4;
/** A drawing that changes in every frame is painted anew at most every this many frames (about twenty poses a second): cut-outs move so. */
const POSE_FRAMES = 3;
/** Blank edge of a sheet, device px. */
const EDGE = 2;
/** Sheets are cut in steps of this many device px, so that a raised arm does not need a new one. */
const STEP = 64;
/** Spare sheets kept for the next figure. */
const SPARE = 24;

const KINDS: Record<string, Kind> = { g: 'g', a: 'g', svg: 'g', path: 'shape', circle: 'shape', ellipse: 'shape', rect: 'shape', line: 'shape', polyline: 'shape', polygon: 'shape', text: 'text' };
const GEOMETRY = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'points', 'pathLength']);
const num = (el: Element, a: string): number => {
  const v = el.getAttribute(a);
  return v === null ? 0 : parseFloat(v) || 0;
};
const numOrNull = (el: Element, a: string): number | null => {
  const v = el.getAttribute(a);
  if (v === null) return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

export function createEasel(layers: readonly SVGGElement[]): Easel {
  const el = document.createElement('canvas');
  el.id = 'easel';
  el.setAttribute('aria-hidden', 'true');
  const main = el.getContext('2d');
  if (!main) throw new Error('no 2d context');
  const looks = createLooks();
  const items = new WeakMap<Node, Item>();
  const shapes = new Map<string, Shape>();
  const spare: Sheet[] = [];
  const stats = { roots: 0, sheets: 0, kept: 0, painted: 0, laid: 0, direct: 0 };
  let density = 1;
  let frame = 0;
  let changed = true;
  let last: EaselView = { x: NaN, y: NaN, k: NaN };

  // ---------- the account of the drawings ----------

  const blank = {} as Look;

  const shapeOf = (node: SVGElement): Shape | null => {
    let d: string;
    switch (node.tagName) {
      case 'path':
        d = node.getAttribute('d') ?? '';
        break;
      case 'line':
        d = `M${num(node, 'x1')} ${num(node, 'y1')}L${num(node, 'x2')} ${num(node, 'y2')}`;
        break;
      case 'polyline':
      case 'polygon':
        d = `M${node.getAttribute('points') ?? ''}${node.tagName === 'polygon' ? 'Z' : ''}`;
        break;
      case 'rect': {
        const [x, y, w, h] = [num(node, 'x'), num(node, 'y'), num(node, 'width'), num(node, 'height')];
        if (w <= 0 || h <= 0) return null;
        const r = Math.min(num(node, 'rx') || num(node, 'ry'), w / 2, h / 2);
        d = r > 0 ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`;
        break;
      }
      default: {
        const rx = node.tagName === 'circle' ? num(node, 'r') : num(node, 'rx');
        const ry = node.tagName === 'circle' ? rx : num(node, 'ry');
        if (rx <= 0 || ry <= 0) return null;
        const [cx, cy] = [num(node, 'cx'), num(node, 'cy')];
        d = `M${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}Z`;
      }
    }
    if (d === '') return null;
    let s = shapes.get(d);
    if (!s) {
      if (shapes.size > 6000) shapes.clear();
      s = { path: new Path2D(d), box: pathBox(d) };
      shapes.set(d, s);
    }
    return s;
  };

  const measure = document.createElement('canvas').getContext('2d');
  const wordsOf = (it: Item): Words => {
    const s = (it.el.textContent ?? '').replace(/\s+/g, ' ').trim();
    let width = s.length * it.look.size * 0.5;
    if (measure) {
      pen(measure, it.look);
      width = measure.measureText(s).width;
    }
    return { s, x: num(it.el, 'x'), y: num(it.el, 'y'), width };
  };
  function pen(ctx: CanvasRenderingContext2D, l: Look): void {
    ctx.font = l.font;
    ctx.textAlign = l.align === 'middle' ? 'center' : l.align;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${l.spacing}px`;
  }

  function ink(it: Item): void {
    if (it.look !== blank && !it.el.isConnected) return; // taken off the page since: it keeps the look it had
    const css = it.el.getAttribute('style') ?? '';
    const { rest, hand } = splitStyle(css, it.kind === 'g');
    const k = looks.of(it.el, it.up ? it.up.id : -1 - layers.indexOf(it.el as SVGGElement), rest, hand !== null);
    it.id = k.id;
    it.look = k.look;
    it.hand = hand;
    it.rest = rest;
  }
  function read(it: Item): void {
    ink(it);
    it.m = parseTransform(it.el.getAttribute('transform'));
    it.attrAlpha = numOrNull(it.el, 'opacity');
    it.attrDashAt = numOrNull(it.el, 'stroke-dashoffset');
    shapeUp(it);
  }
  function shapeUp(it: Item): void {
    if (it.kind === 'shape') {
      it.shape = shapeOf(it.el);
      const along = numOrNull(it.el, 'pathLength');
      it.unit = 1;
      if (along !== null && along > 0) {
        try {
          it.unit = (it.el as SVGGeometryElement).getTotalLength() / along;
        } catch {
          it.unit = 1;
        }
      }
    } else if (it.kind === 'text') it.words = wordsOf(it);
  }

  function account(node: SVGElement, up: Item | null, root: Root | null): Item {
    const kind = KINDS[node.tagName] ?? 'none';
    const it: Item = { el: node, kind, up, root: root as unknown as Root, id: 0, look: blank, hand: null, rest: '', attrAlpha: null, attrDashAt: null, m: null, kids: null, shape: null, unit: 1, words: null };
    items.set(node, it);
    if (kind === 'none') return it;
    read(it);
    if (kind === 'g') adopt(it);
    return it;
  }
  /** The pieces of a group, those known already kept as they are. */
  function adopt(it: Item): void {
    const kids: Item[] = [];
    for (let n = it.el.firstElementChild; n; n = n.nextElementSibling) {
      if (KINDS[n.tagName] === undefined) continue;
      const known = items.get(n);
      kids.push(known && known.up === it ? known : account(n as SVGElement, it, it.root));
    }
    it.kids = kids;
    for (const k of kids) setRoot(k, it.root);
  }
  function setRoot(it: Item, root: Root): void {
    if (it.root === root) return;
    it.root = root;
    if (it.kids) for (const k of it.kids) setRoot(k, root);
  }
  /** The surroundings changed (a class, a colour on the group): the piece and everything in it is inked again. */
  function reink(it: Item): void {
    if (it.kind === 'none') return;
    const was = it.id;
    ink(it);
    if (it.kind === 'text') it.words = wordsOf(it);
    if (it.kids && it.id !== was) for (const k of it.kids) reink(k);
  }

  const place = (root: Root): boolean => {
    const m = root.item.m ?? SAME;
    const t = root.turn;
    root.x = m[4];
    root.y = m[5];
    if (t[0] === m[0] && t[1] === m[1] && t[2] === m[2] && t[3] === m[3]) return false;
    root.turn = [m[0], m[1], m[2], m[3], 0, 0];
    return true;
  };
  const leavesOf = (it: Item): number => (it.kids ? it.kids.reduce((n, k) => n + leavesOf(k), 0) : it.kind === 'text' ? FEW + 1 : 1);
  const touch = (root: Root): void => {
    root.stale = true;
    root.boxed = false;
    changed = true;
  };

  const book: Layer[] = layers.map((g) => {
    const item: Item = { el: g, kind: 'g', up: null, root: undefined as unknown as Root, id: 0, look: blank, hand: null, rest: '', attrAlpha: null, attrDashAt: null, m: null, kids: null, shape: null, unit: 1, words: null };
    return { el: g, item, roots: [], stale: true };
  });
  function rootsOf(layer: Layer): void {
    layer.stale = false;
    if (layer.item.id === 0) ink(layer.item);
    const old = new Set(layer.roots);
    const roots: Root[] = [];
    for (let n = layer.el.firstElementChild; n; n = n.nextElementSibling) {
      if (KINDS[n.tagName] === undefined) continue;
      const known = items.get(n);
      let root = known && known.up === layer.item ? known.root : null;
      if (root && root.item === known) old.delete(root);
      else {
        const item = account(n as SVGElement, layer.item, null);
        root = { item, turn: SAME, x: 0, y: 0, sheet: null, stale: true, hot: 0, at: -1, leaves: 0, box: noBox(), boxed: false };
        setRoot(item, root);
        place(root);
        root.leaves = leavesOf(item);
      }
      roots.push(root);
    }
    for (const gone of old) drop(gone);
    layer.roots = roots;
    changed = true;
  }

  /** Everything of a layer is inked again. */
  function inkAll(layer: Layer): void {
    const all = (it: Item): void => {
      if (it.kind === 'none') return;
      ink(it);
      if (it.kind === 'text') it.words = wordsOf(it);
      for (const k of it.kids ?? []) all(k);
    };
    ink(layer.item);
    for (const r of layer.roots) {
      all(r.item);
      touch(r);
    }
  }

  const seen = new MutationObserver((list) => hear(list));
  for (const g of layers) seen.observe(g, { subtree: true, childList: true, attributes: true, characterData: true });
  function hear(list: readonly MutationRecord[]): void {
    for (const r of list) {
      const layer = book.find((l) => l.el === r.target);
      if (layer) {
        layer.stale = true;
        if (r.type === 'attributes' && layer.item.id !== 0 && INKING.has(r.attributeName ?? '')) inkAll(layer);
        changed = true;
        continue;
      }
      let it = items.get(r.target);
      for (let n = r.target.parentNode; !it && n; n = n.parentNode) it = items.get(n);
      if (!it || it.kind === 'none' || !it.root || !it.el.isConnected) continue; // off the page by now: nobody will see it
      const root = it.root;
      if (r.type === 'childList') {
        if (it.kind === 'g') {
          adopt(it);
          root.leaves = leavesOf(root.item);
        } else if (it.kind === 'text') it.words = wordsOf(it);
        touch(root);
      } else if (r.type === 'characterData') {
        if (it.kind === 'text') it.words = wordsOf(it);
        touch(root);
      } else {
        const a = r.attributeName ?? '';
        if (it.el !== r.target) continue; // a piece the easel does not paint by itself (a tspan's name)
        if (a === 'transform') {
          it.m = parseTransform(it.el.getAttribute('transform'));
          if (it === root.item) {
            if (place(root)) touch(root);
            changed = true;
          } else touch(root);
        } else if (a === 'style') {
          const s = splitStyle(it.el.getAttribute('style') ?? '', it.kind === 'g');
          if (s.rest !== it.rest) {
            reink(it);
            touch(root);
          } else if (!sameHand(s.hand, it.hand)) {
            // a root that only fades is the same picture, laid thinner
            const fades = it === root.item && it.kind === 'g' && s.hand?.shown === it.hand?.shown;
            it.hand = s.hand;
            changed = true;
            if (!fades) touch(root);
          }
        } else if (GEOMETRY.has(a)) {
          shapeUp(it);
          touch(root);
        } else if (a === 'opacity') {
          it.attrAlpha = numOrNull(it.el, a);
          touch(root);
        } else if (a === 'stroke-dashoffset') {
          it.attrDashAt = numOrNull(it.el, a);
          touch(root);
        } else if (INKING.has(a)) {
          reink(it);
          touch(root);
        }
      }
    }
  }
  function catchUp(): void {
    hear(seen.takeRecords());
    for (const l of book) if (l.stale) rootsOf(l);
    const more = seen.takeRecords(); // the easel's own questions to the style sheet
    if (more.length > 0) hear(more);
  }

  // ---------- boxes ----------

  const alphaOf = (it: Item): number => it.hand?.alpha ?? it.attrAlpha ?? it.look.alpha;
  const isShown = (it: Item): boolean => it.kind !== 'none' && (it.hand?.shown ?? it.look.shown);
  const isSeen = (it: Item): boolean => it.hand?.visible ?? it.look.visible;
  /** Adds the box of `it`, whose parent stands at `m`, to `to`; with the pen's width when `inked`. */
  function grow(to: Box, it: Item, m: Mat, inked: boolean): void {
    if (!isShown(it) || (inked && alphaOf(it) <= 0)) return;
    const mm = it.m ? mul(m, it.m) : m;
    if (it.kids) {
      for (const k of it.kids) grow(to, k, mm, inked);
      return;
    }
    if (inked && !isSeen(it)) return;
    const l = it.look;
    const w = inked && l.stroke !== null ? ((it.hand?.width ?? l.width) / 2) * (l.join === 'miter' ? 2 : 1.1) : 0;
    if (it.shape) addBox(to, it.shape.box, mm, w);
    else if (it.words) {
      const { x, y, width } = it.words;
      const x0 = l.align === 'middle' ? x - width / 2 : l.align === 'end' ? x - width : x;
      addBox(to, { x0, y0: y - l.size, x1: x0 + width, y1: y + l.size * 0.3 }, mm, w);
    }
  }

  // ---------- painting ----------

  const tiles = new Map<string, CanvasPattern | null>();
  /** A hatch as a tile of its own, drawn large and laid small, so that it stays sharp. */
  function hatch(id: string): CanvasPattern | null {
    const known = tiles.get(id);
    if (known !== undefined) return known;
    const def = document.getElementById(id);
    let out: CanvasPattern | null = null;
    if (def) {
      const [w, h] = [num(def, 'width'), num(def, 'height')];
      const fine = Math.max(1, Math.round(density * 6));
      const tile = document.createElement('canvas');
      tile.width = Math.max(1, Math.round(w * fine));
      tile.height = Math.max(1, Math.round(h * fine));
      const c = tile.getContext('2d');
      if (c && w > 0 && h > 0) {
        c.setTransform(tile.width / w, 0, 0, tile.height / h, 0, 0);
        for (const n of def.children) {
          const s = shapeOf(n as SVGElement);
          if (!s) continue;
          const cs = getComputedStyle(n);
          if (cs.fill !== 'none' && n.tagName !== 'line') {
            c.fillStyle = cs.fill;
            c.fill(s.path);
          }
          if (cs.stroke !== 'none') {
            c.strokeStyle = cs.stroke;
            c.lineWidth = parseFloat(cs.strokeWidth) || 1;
            c.stroke(s.path);
          }
        }
        out = main?.createPattern(tile, 'repeat') ?? null;
        const t = parseTransform(def.getAttribute('patternTransform')) ?? SAME;
        out?.setTransform(new DOMMatrix([...t]).scale(w / tile.width, h / tile.height));
      }
    }
    tiles.set(id, out);
    return out;
  }
  const inkStyle = (i: Ink): string | CanvasPattern | null => (i === null || typeof i === 'string' ? i : hatch(i.pattern));

  /** The uneven ink of a stamp (`#stamp-mask`): the grain of index.html painted once into the alpha of a picture. */
  let grain: HTMLImageElement | null = null;
  let grainAsked = false;
  function askGrain(): void {
    if (grainAsked) return;
    grainAsked = true;
    const f = document.getElementById('stamp-grain');
    const turb = f?.querySelector('feTurbulence')?.outerHTML;
    const values = f?.querySelector('feColorMatrix')?.getAttribute('values')?.trim().split(/\s+/).slice(0, 5).join(' ');
    if (!turb || !values) return;
    const img = new Image();
    img.onload = () => {
      grain = img;
      for (const l of book) for (const r of l.roots) if (r.item.kids?.some((k) => k.look.mask !== null)) touch(r);
    };
    const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="-260 -260 520 520"><filter id="g" filterUnits="userSpaceOnUse" x="-260" y="-260" width="520" height="520" color-interpolation-filters="sRGB">${turb}<feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${values}"/></filter><rect x="-260" y="-260" width="520" height="520" filter="url(#g)"/></svg>`;
    img.src = `data:image/svg+xml,${encodeURIComponent(doc)}`;
  }

  /** Clean sheets for a group that fades or is masked as one thing, one per depth. */
  const scraps: CanvasRenderingContext2D[] = [];
  let deep = 0;
  function apart(ctx: CanvasRenderingContext2D, it: Item, mm: Mat, alpha: number): void {
    const [w, h] = [ctx.canvas.width, ctx.canvas.height];
    let c = scraps[deep];
    if (!c) {
      const made = document.createElement('canvas').getContext('2d');
      if (!made) return;
      c = made;
      scraps[deep] = c;
    }
    if (c.canvas.width < w || c.canvas.height < h) {
      c.canvas.width = Math.max(w, c.canvas.width);
      c.canvas.height = Math.max(h, c.canvas.height);
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    deep++;
    inside(c, it, mm, 1);
    deep--;
    if (it.look.mask !== null) {
      askGrain();
      if (grain) {
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'destination-in';
        c.setTransform(...mm);
        c.drawImage(grain, -260, -260, 520, 520);
        c.globalCompositeOperation = 'source-over';
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(c.canvas, 0, 0, w, h, 0, 0, w, h);
  }
  function inside(ctx: CanvasRenderingContext2D, it: Item, mm: Mat, alpha: number): void {
    const clip = it.look.clip === null ? null : document.getElementById(it.look.clip)?.firstElementChild;
    const cut = clip ? shapeOf(clip as SVGElement) : null;
    if (cut) {
      ctx.save();
      ctx.setTransform(...mm);
      ctx.clip(cut.path);
    }
    for (const k of it.kids ?? []) draw(ctx, k, mm, alpha);
    if (cut) ctx.restore();
  }
  /** Paint `it`, whose parent stands at `m` (device px), `alpha` thick. */
  function draw(ctx: CanvasRenderingContext2D, it: Item, m: Mat, alpha: number, whole = false): void {
    if (!isShown(it)) return;
    const own = whole ? 1 : alphaOf(it);
    if (own * alpha <= 0.004) return;
    const mm = it.m && !whole ? mul(m, it.m) : m;
    const l = it.look;
    if (it.kids) {
      if (l.mask !== null || own < 1) apart(ctx, it, mm, alpha * own);
      else inside(ctx, it, mm, alpha);
      return;
    }
    if (!isSeen(it)) return;
    const fill = inkStyle(l.fill);
    const stroke = inkStyle(l.stroke);
    let width = it.hand?.width ?? l.width;
    if (fill === null && (stroke === null || width <= 0)) return;
    ctx.setTransform(mm[0], mm[1], mm[2], mm[3], mm[4], mm[5]);
    const a = alpha * own;
    if (it.shape) {
      const path = it.shape.path;
      const contour = (): void => {
        if (stroke === null || width <= 0) return;
        if (l.fixed) width /= Math.sqrt(Math.abs(mm[0] * mm[3] - mm[1] * mm[2])) / (last.k || 1) || 1;
        ctx.globalAlpha = a * l.strokeAlpha;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.lineCap = l.cap;
        ctx.lineJoin = l.join;
        ctx.miterLimit = l.miter;
        const dash = it.hand?.dash ?? l.dash;
        if (dash && dash.length > 0) {
          ctx.setLineDash(it.unit === 1 ? dash : dash.map((v) => v * it.unit));
          ctx.lineDashOffset = (it.hand?.dashAt ?? it.attrDashAt ?? l.dashAt) * it.unit;
          ctx.stroke(path);
          ctx.setLineDash([]);
        } else ctx.stroke(path);
      };
      if (l.under) contour();
      if (fill !== null) {
        ctx.globalAlpha = a * l.fillAlpha;
        ctx.fillStyle = fill;
        ctx.fill(path);
      }
      if (!l.under) contour();
    } else if (it.words && it.words.s !== '') {
      const { s, x, y } = it.words;
      pen(ctx, l);
      const outline = (): void => {
        if (stroke === null || width <= 0) return;
        ctx.globalAlpha = a * l.strokeAlpha;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.lineCap = l.cap;
        ctx.lineJoin = l.join;
        ctx.strokeText(s, x, y);
      };
      if (l.under) outline();
      if (fill !== null) {
        ctx.globalAlpha = a * l.fillAlpha;
        ctx.fillStyle = fill;
        ctx.fillText(s, x, y);
      }
      if (!l.under) outline();
    }
  }

  // ---------- sheets ----------

  function drop(root: Root): void {
    if (root.sheet) {
      if (spare.length < SPARE) spare.push(root.sheet);
      root.sheet = null;
    }
  }
  const cutTo = (px: number): number => Math.ceil(px / STEP) * STEP;
  function sheetFor(root: Root, w: number, h: number): Sheet | null {
    const now = root.sheet;
    if (now && now.el.width >= w && now.el.height >= h) return now;
    drop(root);
    const [cw, ch] = [cutTo(w), cutTo(h)];
    const i = spare.findIndex((s) => s.el.width >= w && s.el.height >= h && s.el.width * s.el.height <= cw * ch * 2);
    const found = i >= 0 ? spare.splice(i, 1)[0] : undefined;
    if (found) {
      root.sheet = found;
      return found;
    }
    const c = spare.length >= SPARE ? (spare.shift()?.el ?? document.createElement('canvas')) : document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    root.sheet = { el: c, ctx, ox: 0, oy: 0, w: 0, h: 0, k: 0 };
    return root.sheet;
  }
  const boxUp = (root: Root): void => {
    if (root.boxed) return;
    root.boxed = true;
    root.box = noBox();
    const it = root.item;
    const m = it.m;
    it.m = null;
    const hand = it.hand;
    if (hand?.alpha === 0) it.hand = null; // a faded drawing keeps its place
    grow(root.box, it, root.turn, true);
    it.m = m;
    it.hand = hand;
  };
  /** Paint the drawing on its own sheet, `k` device px to the unit. */
  function pose(root: Root, k: number): boolean {
    const b = root.box;
    const ox = Math.ceil(-b.x0 * k) + EDGE;
    const oy = Math.ceil(-b.y0 * k) + EDGE;
    const w = ox + Math.ceil(b.x1 * k) + EDGE;
    const h = oy + Math.ceil(b.y1 * k) + EDGE;
    if (w <= 0 || h <= 0) return false;
    const s = sheetFor(root, w, h);
    if (!s) return false;
    s.ctx.setTransform(1, 0, 0, 1, 0, 0);
    s.ctx.globalAlpha = 1;
    s.ctx.clearRect(0, 0, s.el.width, s.el.height);
    const t = root.turn;
    draw(s.ctx, root.item, [t[0] * k, t[1] * k, t[2] * k, t[3] * k, ox, oy], 1, true);
    Object.assign(s, { ox, oy, w, h, k });
    root.stale = false;
    root.at = frame;
    stats.painted++;
    return true;
  }

  function lay(ctx: CanvasRenderingContext2D, root: Root, v: EaselView, W: number, H: number): void {
    const it = root.item;
    if (!isShown(it)) return;
    const alpha = alphaOf(it);
    root.hot = root.stale ? root.hot + 1 : 0;
    if (alpha <= 0.004) return;
    boxUp(root);
    const b = root.box;
    if (!isBox(b)) return;
    const [X, Y] = [(root.x - v.x) * v.k, (root.y - v.y) * v.k];
    if (X + b.x1 * v.k < 0 || Y + b.y1 * v.k < 0 || X + b.x0 * v.k > W || Y + b.y0 * v.k > H) return;
    const big = (b.x1 - b.x0) * (b.y1 - b.y0) * v.k * v.k > W * H * 0.35;
    const single = alpha < 1 || it.look.mask !== null;
    if ((root.leaves <= FEW && !single) || (big && root.hot > 0)) {
      const t = root.turn;
      const m: Mat = [t[0] * v.k, t[1] * v.k, t[2] * v.k, t[3] * v.k, X, Y];
      if (single) apart(ctx, it, m, alpha);
      else draw(ctx, it, m, 1, true);
      stats.direct++;
      return;
    }
    const s = root.sheet;
    if (!s || s.k !== v.k || (root.stale && (root.hot < POSE_FRAMES || frame - root.at >= POSE_FRAMES))) {
      if (!pose(root, v.k)) return;
    }
    const sheet = root.sheet;
    if (!sheet) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sheet.el, 0, 0, sheet.w, sheet.h, Math.round(X) - sheet.ox, Math.round(Y) - sheet.oy, sheet.w, sheet.h);
    stats.laid++;
  }

  return {
    el,
    stats,
    get density() {
      return density;
    },
    resize(w, h, d) {
      density = d;
      el.width = Math.max(1, Math.round(w * d));
      el.height = Math.max(1, Math.round(h * d));
      tiles.clear();
      changed = true;
    },
    paint(v) {
      frame++;
      catchUp();
      const pending = book.some((l) => l.roots.some((r) => r.stale));
      if (!changed && !pending && v.x === last.x && v.y === last.y && v.k === last.k) return;
      changed = false;
      last = { ...v };
      Object.assign(stats, { painted: 0, laid: 0, direct: 0, roots: 0, sheets: spare.length, kept: spare.reduce((n, s) => n + (s.el.width * s.el.height) / 1e6, 0) });
      main.setTransform(1, 0, 0, 1, 0, 0);
      main.globalAlpha = 1;
      main.clearRect(0, 0, el.width, el.height);
      for (const l of book) {
        stats.roots += l.roots.length;
        for (const r of l.roots) {
          lay(main, r, v, el.width, el.height);
          if (!r.sheet) continue;
          stats.sheets++;
          stats.kept += (r.sheet.el.width * r.sheet.el.height) / 1e6;
        }
      }
    },
    settle() {
      catchUp();
      for (const l of book) {
        for (const r of l.roots) {
          if (r.stale) drop(r);
          r.hot = 0;
        }
      }
      changed = true;
      this.paint(last);
    },
    boxOf(node) {
      catchUp();
      const it = items.get(node);
      if (!it || it.kind === 'none') return null;
      let m: Mat = SAME;
      for (let p = it.up; p; p = p.up) if (p.m) m = mul(p.m, m);
      const b = noBox();
      grow(b, it, m, false);
      return isBox(b) ? b : null;
    },
    restyle() {
      looks.clear();
      tiles.clear();
      for (const l of book) inkAll(l);
    },
  };
}
