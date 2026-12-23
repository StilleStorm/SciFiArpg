/** The geometry the easel needs of a drawing: transforms and boxes read from the same strings the drawing is made of. Pure. */

/** a, b, c, d, e, f as in SVG's `matrix()`. */
export type Mat = readonly [number, number, number, number, number, number];
export const SAME: Mat = [1, 0, 0, 1, 0, 0];

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** `m`, then `n` inside it. */
export function mul(m: Mat, n: Mat): Mat {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

const FN = /([a-zA-Z]+)\s*\(([^)]*)\)/g;
const NUM = /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;

/** An SVG `transform` list as one matrix; null when it changes nothing. */
export function parseTransform(s: string | null): Mat | null {
  if (!s) return null;
  let out: Mat | null = null;
  for (const f of s.matchAll(FN)) {
    const v = (f[2]?.match(NUM) ?? []).map(Number);
    const [a = 0, b = 0, c = 0, d = 0, e = 0, g = 0] = v;
    let m: Mat | null = null;
    switch (f[1]) {
      case 'translate':
        m = [1, 0, 0, 1, a, b];
        break;
      case 'scale':
        m = [a, 0, 0, v.length > 1 ? b : a, 0, 0];
        break;
      case 'rotate': {
        const r = (a * Math.PI) / 180;
        const [cos, sin] = [Math.cos(r), Math.sin(r)];
        m = [cos, sin, -sin, cos, v.length > 2 ? b - cos * b + sin * c : 0, v.length > 2 ? c - sin * b - cos * c : 0];
        break;
      }
      case 'skewX':
        m = [1, 0, Math.tan((a * Math.PI) / 180), 1, 0, 0];
        break;
      case 'skewY':
        m = [1, Math.tan((a * Math.PI) / 180), 0, 1, 0, 0];
        break;
      case 'matrix':
        m = [a, b, c, d, e, g];
        break;
    }
    if (m) out = out ? mul(out, m) : m;
  }
  return out;
}

export const noBox = (): Box => ({ x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
export const isBox = (b: Box): boolean => b.x1 >= b.x0 && b.y1 >= b.y0;

export function addPoint(b: Box, x: number, y: number): void {
  if (x < b.x0) b.x0 = x;
  if (x > b.x1) b.x1 = x;
  if (y < b.y0) b.y0 = y;
  if (y > b.y1) b.y1 = y;
}

/** `b` grown by `by`, seen through `m`, added to `to`. */
export function addBox(to: Box, b: Box, m: Mat, by = 0): void {
  if (!isBox(b)) return;
  for (const x of [b.x0 - by, b.x1 + by]) for (const y of [b.y0 - by, b.y1 + by]) addPoint(to, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
}

const SEG = /([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g;
/** Numbers of an arc: its two flags may be written without anything between them ("0 1010 0"). */
const ARC = /\s*,?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*,?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*,?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*,?\s*([01])\s*,?\s*([01])\s*,?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*,?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi;

/** Points along an arc, for its box (the end point is added by the caller). */
function addArc(b: Box, x0: number, y0: number, rx: number, ry: number, turn: number, large: boolean, sweep: boolean, x1: number, y1: number): void {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (rx === 0 || ry === 0 || (x0 === x1 && y0 === y1)) return;
  const f = (turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(f), Math.sin(f)];
  const [dx, dy] = [(x0 - x1) / 2, (y0 - y1) / 2];
  const [u, v] = [cos * dx + sin * dy, -sin * dx + cos * dy];
  const over = (u * u) / (rx * rx) + (v * v) / (ry * ry);
  if (over > 1) {
    rx *= Math.sqrt(over);
    ry *= Math.sqrt(over);
  }
  const den = rx * rx * v * v + ry * ry * u * u;
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den));
  const [cu, cv] = [(k * rx * v) / ry, (-k * ry * u) / rx];
  const [cx, cy] = [cos * cu - sin * cv + (x0 + x1) / 2, sin * cu + cos * cv + (y0 + y1) / 2];
  const a0 = Math.atan2((v - cv) / ry, (u - cu) / rx);
  let da = Math.atan2((-v - cv) / ry, (-u - cu) / rx) - a0;
  if (sweep && da < 0) da += 2 * Math.PI;
  if (!sweep && da > 0) da -= 2 * Math.PI;
  const n = Math.max(2, Math.ceil(Math.abs(da) / 0.3));
  for (let i = 1; i < n; i++) {
    const a = a0 + (da * i) / n;
    const [p, q] = [rx * Math.cos(a), ry * Math.sin(a)];
    addPoint(b, cx + cos * p - sin * q, cy + sin * p + cos * q);
  }
}

/** The box of path data. Curves count with their control points, so it may be a little larger than the drawing, never smaller. */
export function pathBox(d: string): Box {
  const b = noBox();
  let [x, y, sx, sy] = [0, 0, 0, 0];
  const at = (px: number, py: number): void => addPoint(b, px, py);
  for (const seg of d.matchAll(SEG)) {
    const c = seg[1] ?? 'Z';
    const rel = c >= 'a';
    const up = c.toUpperCase();
    const rest = seg[2] ?? '';
    if (up === 'Z') {
      [x, y] = [sx, sy];
      continue;
    }
    if (up === 'A') {
      for (const a of rest.matchAll(ARC)) {
        const ex = Number(a[6]) + (rel ? x : 0);
        const ey = Number(a[7]) + (rel ? y : 0);
        at(x, y);
        addArc(b, x, y, Number(a[1]), Number(a[2]), Number(a[3]), a[4] === '1', a[5] === '1', ex, ey);
        [x, y] = [ex, ey];
        at(x, y);
      }
      continue;
    }
    const v = (rest.match(NUM) ?? []).map(Number);
    const step = up === 'H' || up === 'V' ? 1 : up === 'C' ? 6 : up === 'S' || up === 'Q' ? 4 : 2;
    for (let i = 0; i + step <= v.length; i += step) {
      const [ox, oy] = rel ? [x, y] : [0, 0];
      if (up === 'H') x = ox + (v[i] ?? 0);
      else if (up === 'V') y = oy + (v[i] ?? 0);
      else {
        for (let j = 0; j < step - 2; j += 2) at(ox + (v[i + j] ?? 0), oy + (v[i + j + 1] ?? 0));
        x = ox + (v[i + step - 2] ?? 0);
        y = oy + (v[i + step - 1] ?? 0);
        if (up === 'M' && i === 0) [sx, sy] = [x, y];
      }
      at(x, y);
    }
  }
  return b;
}
