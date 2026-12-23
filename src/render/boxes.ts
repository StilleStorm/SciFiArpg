/**
 * Where a drawing of the figures' or the ink's layer lies on the page. The browser lays those drawings out only when it shows them
 * itself; on the easel (render/easel) it does not, so the easel is asked, and the browser is the fallback.
 */
import { addBox, isBox, noBox, type Box } from './easel/geom';

export type { Box };

let source: ((node: Element) => Box | null) | null = null;
let letters: CanvasRenderingContext2D | null | undefined;

export function setBoxSource(fn: ((node: Element) => Box | null) | null): void {
  source = fn;
}

/** The box of `node` in page units (what is filled and written, without the pen's width), or null while it is on no page. */
export function pageBox(node: SVGGraphicsElement): Box | null {
  const known = source?.(node);
  if (known) return known;
  if (source) return null;
  const layer = node.closest<SVGGElement>('#under, #world, #fx')?.getCTM();
  const own = node.getCTM();
  if (!layer || !own) return null;
  const bb = node.getBBox();
  const m = layer.inverse().multiply(own);
  const out = noBox();
  addBox(out, { x0: bb.x, y0: bb.y, x1: bb.x + bb.width, y1: bb.y + bb.height }, [m.a, m.b, m.c, m.d, m.e, m.f]);
  return isBox(out) ? out : null;
}

/** How wide the words of `node` are set, units of the drawing; 0 while they are on no page. */
export function wordsWidth(node: SVGTextElement): number {
  if (!source) {
    try {
      return node.getComputedTextLength();
    } catch {
      return 0;
    }
  }
  if (!node.isConnected) return 0;
  letters ??= document.createElement('canvas').getContext('2d');
  if (!letters) return 0;
  const c = getComputedStyle(node);
  letters.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
  if ('letterSpacing' in letters) letters.letterSpacing = c.letterSpacing === 'normal' ? '0px' : c.letterSpacing;
  return letters.measureText(node.textContent ?? '').width;
}
