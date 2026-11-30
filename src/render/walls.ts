/**
 * The zone borders of a generation-2 page (world/levelPage.ts `Page.walls`) drawn as continuous runs of what the location is built
 * of: shelving, racks, partitions, fences, rock, parcels; binders on a generic sheet. A run is paper-filled under an ink contour
 * (it hides the page print), shaded by a hatched strip on its south or east face, stands on a broken ground line, and ends in a
 * hatched post where a door is; the threshold is a dashed double line across the door. Drawing only: the blocking circles are the
 * wall obstacles'. A run is cut into pieces of at most CHUNK units, each one group of a few paths, so the static culling grid
 * (render/staticCull.ts) can hide what is off the view; every wobble is keyed on the place along the border, so pieces join exactly.
 */
import { DOOR_W } from '../balance/level';
import type { WallRun } from '../world/zones';
import { dotPath, el, n2 } from './svg';

const CHUNK = 400;
const STEP = 26;
/** Prop pens (ART 2.1): contour, detail; the post of a door a little heavier, still under every figure. */
const CONTOUR = 1.5;
const DETAIL = 1.25;
const POST = 1.8;
const POST_W = 16;
const SHADE = 7;

/** 0..1 from an integer. */
function hash(n: number): number {
  let x = Math.imul(n | 0, 0x9e3779b1) ^ 0x85ebca6b;
  x ^= x >>> 15;
  x = Math.imul(x, 0x2c1b3c6d);
  x ^= x >>> 12;
  return ((x >>> 0) % 10007) / 10007;
}

type Pt = readonly [number, number];

/** One piece [u0, u1] of `run`. */
function piece(run: WallRun, u0: number, u1: number): SVGGElement {
  const h = run.half;
  const horizontal = run.axis === 'h';
  const P = (u: number, v: number): string => (horizontal ? `${n2(u)} ${n2(run.at + v)}` : `${n2(run.at + v)} ${n2(u)}`);
  const rnd = (k: number, salt: number): number => hash(run.seed + Math.round(k) * 7 + salt * 1013);
  const amp = run.style === 'skala' ? 7 : 0.9;
  const first = u0 <= run.t0 + 0.5;
  const last = u1 >= run.t1 - 0.5;
  // the two long edges: knots every STEP along the border, each moved a little by where it is
  const knots: number[] = [u0];
  for (let k = Math.ceil((u0 + 1) / STEP) * STEP; k < u1 - 1; k += STEP) knots.push(k);
  knots.push(u1);
  const top: Pt[] = knots.map((u) => [u, -h + (rnd(u, 1) - 0.5) * 2 * amp]);
  const bottom: Pt[] = knots.map((u) => [u, h + (rnd(u, 2) - 0.5) * 2 * amp]);
  const line = (pts: readonly Pt[]): string => pts.map(([u, v], i) => `${i === 0 ? 'M' : 'L'}${P(u, v)}`).join('');
  const seg = (ua: number, va: number, ub: number, vb: number): string => `M${P(ua, va)}L${P(ub, vb)}`;
  const rect = (ua: number, va: number, ub: number, vb: number): string => `M${P(ua, va)}L${P(ub, va)}L${P(ub, vb)}L${P(ua, vb)}Z`;
  const dot = (u: number, v: number, r: number): string => (horizontal ? dotPath(u, run.at + v, r) : dotPath(run.at + v, u, r));

  const g = el('g', { 'data-wall': run.style });
  const body = el('path', { d: `${line([...top, ...[...bottom].reverse()])}Z` });
  body.style.fill = 'var(--paper)';
  body.style.stroke = 'none';
  const shade = el('path', { d: `${line([...bottom.map(([u, v]): Pt => [u, v - SHADE]), ...[...bottom].reverse()])}Z`, fill: 'url(#hatch)', stroke: 'none' });
  let contour = line(top) + line(bottom);
  if (first && !run.jamb0) contour += seg(u0, top[0]?.[1] ?? -h, u0, bottom[0]?.[1] ?? h);
  if (last && !run.jamb1) contour += seg(u1, top[top.length - 1]?.[1] ?? -h, u1, bottom[bottom.length - 1]?.[1] ?? h);

  // what the wall is made of: marks at places that depend only on the place along the border
  let d = '';
  let ink = '';
  const each = (pitch: number, f: (u: number, k: number) => void): void => {
    for (let k = Math.ceil((u0 + 5) / pitch); k * pitch < u1 - 5; k++) f(k * pitch, k);
  };
  const fits = (u: number): boolean => u > u0 && u < u1;
  const lo = u0 + 3;
  const hi = u1 - 3;
  switch (run.style) {
    case 'akta':
      // binders on a shelf: spines, a label on some, a finger hole on others
      each(17, (u, k) => {
        if (rnd(k, 3) < 0.14) return;
        d += seg(u, -h + 2, u, h - SHADE - 1);
        if (rnd(k, 4) > 0.62 && fits(u + 13)) d += rect(u + 4, -h * 0.55, u + 12, -h * 0.05);
        else if (rnd(k, 5) < 0.3 && fits(u + 12)) d += dot(u + 8.5, h * 0.25, 2.2).replace(/Z$/, '');
      });
      break;
    case 'regal':
      // shelving: uprights, a shelf, boxes standing on it
      d += seg(lo, -1, hi, -1);
      each(64, (u, k) => {
        d += seg(u, -h + 2, u, h - SHADE - 1) + seg(u + 4, -h + 2, u + 4, h - SHADE - 1);
        const a = u + 10 + rnd(k, 3) * 12;
        const w = 16 + rnd(k, 4) * 14;
        if (fits(a + w + 2)) d += rect(a, -h + 5, a + w, -1);
        const b = u + 30 + rnd(k, 5) * 8;
        if (rnd(k, 6) > 0.4 && fits(b + 24)) d += rect(b, 3, b + 20, h - SHADE - 2);
      });
      break;
    case 'rack':
      // server racks: a unit every pitch, vents, a lamp
      each(44, (u, k) => {
        d += seg(u, -h + 2, u, h - SHADE - 1);
        if (!fits(u + 38)) return;
        for (const v of [-0.5, -0.2, 0.1]) d += seg(u + 8, h * v, u + 28, h * v);
        if (rnd(k, 3) > 0.35) ink += dot(u + 35, -h * 0.5, 1.8);
      });
      break;
    case 'scianka':
      // office partitions: panels between posts, a top rail, a sheet pinned to some
      d += seg(lo, -h + 6, hi, -h + 6);
      each(96, (u, k) => {
        d += seg(u - 3, -h + 1, u - 3, h - 1) + seg(u + 3, -h + 1, u + 3, h - 1);
        if (rnd(k, 3) > 0.45 && fits(u + 52)) d += rect(u + 30, -h * 0.3, u + 46, h * 0.3) + seg(u + 33, -h * 0.05, u + 43, -h * 0.05);
      });
      break;
    case 'plot':
      // a board fence: boards, two rails, a nail now and then
      d += seg(lo, -h * 0.45, hi, -h * 0.45) + seg(lo, h * 0.2, hi, h * 0.2);
      each(15, (u, k) => {
        d += seg(u, -h + 2, u, h - SHADE - 1);
        if (k % 4 === 0) ink += dot(u + 7, -h * 0.45, 1.3);
      });
      break;
    case 'skala':
      // rock: cracks from the upper edge, a pebble by the foot
      each(58, (u, k) => {
        const a = u + rnd(k, 3) * 20;
        if (!fits(a + 14)) return;
        d += `M${P(a, -h + 6)}L${P(a + 8, -h * 0.3)}L${P(a + 3, h * 0.15)}`;
        if (rnd(k, 4) > 0.5) d += `M${P(a + 8, -h * 0.3)}L${P(a + 20, -h * 0.1)}`;
        if (rnd(k, 5) > 0.6) d += dot(a + 12, h + 13, 3).replace(/Z$/, '');
      });
      break;
    case 'mur':
      // a tenement's wall: a cornice, windows in a row or two
      d += seg(lo, -h + 5, hi, -h + 5);
      each(42, (u, k) => {
        if (!fits(u + 26)) return;
        if (rnd(k, 3) > 0.12) d += rect(u + 10, -h * 0.6, u + 24, -h * 0.08) + seg(u + 17, -h * 0.6, u + 17, -h * 0.08);
        if (h > 26 && rnd(k, 4) > 0.3) d += rect(u + 10, h * 0.08, u + 24, h - SHADE - 3);
      });
      break;
    case 'paczki':
      // parcels side by side: a tape across each, a label on some
      each(54, (u, k) => {
        d += seg(u, -h + 2, u, h - SHADE - 1);
        if (!fits(u + 48)) return;
        const m = u + 24 + rnd(k, 3) * 8;
        d += seg(m, -h + 2, m, h - SHADE - 1) + seg(m + 5, -h + 2, m + 5, h - SHADE - 1);
        if (rnd(k, 4) > 0.4) d += rect(u + 6, -h * 0.5, u + 19, -h * 0.05);
      });
      break;
  }
  // the ground line under the south (east) face: strokes with gaps, a tick now and then
  const gv = h + 6;
  each(92, (u, k) => {
    const a = Math.max(u0 - (first ? 5 : 0), u - 40);
    const b = Math.min(u1 + (last ? 9 : 0), u + 40 + rnd(k, 8) * 6);
    d += seg(a, gv + (rnd(k, 6) - 0.5) * 1.6, b, gv + (rnd(k, 7) - 0.5) * 1.6);
    if (rnd(k, 9) > 0.5) d += seg(u + 10, gv + 4, u + 4, gv + 9);
  });
  // a rare drop of ink on the wall (the blot is an accent now, never the wall)
  const mid = (run.t0 + run.t1) / 2;
  if (run.t1 - run.t0 > 240 && rnd(0, 10) < 0.22 && mid >= u0 && mid < u1) ink += dot(mid, -h * 0.15, 5.5) + dot(mid + 9, h * 0.2, 1.8) + dot(mid - 7, -h * 0.5, 1.2);

  g.append(body, shade, el('path', { d: contour, 'stroke-width': CONTOUR }));
  if (d) g.append(el('path', { d, 'stroke-width': DETAIL }));
  if (ink) {
    const dots = el('path', { d: ink });
    dots.style.fill = 'var(--ink)';
    dots.style.stroke = 'none';
    g.append(dots);
  }
  // the posts of the door, and the threshold from the first of them across the way through
  const post = (ua: number): void => {
    const under = el('path', { d: rect(ua, -h - 7, ua + POST_W, h + 7) });
    under.style.fill = 'var(--paper)';
    under.style.stroke = 'none';
    g.append(under, el('path', { d: rect(ua, -h - 7, ua + POST_W, h + 7), fill: 'url(#hatch)', 'stroke-width': POST }));
  };
  if (first && run.jamb0) post(u0);
  if (last && run.jamb1) {
    post(u1 - POST_W);
    const far = u1 + DOOR_W + 48;
    g.append(el('path', { d: seg(u1 + 6, -5, far - 6, -5) + seg(u1 + 6, 5, far - 6, 5), 'stroke-width': DETAIL, 'stroke-dasharray': '13 9' }));
  }
  return g;
}

/** The groups of every run of the page, the vertical ones first (a horizontal run closes over their ends). */
export function drawWalls(runs: readonly WallRun[]): SVGGElement[] {
  const out: SVGGElement[] = [];
  for (const run of [...runs].sort((a, b) => (a.axis === b.axis ? 0 : a.axis === 'v' ? -1 : 1))) {
    const n = Math.max(1, Math.ceil((run.t1 - run.t0) / CHUNK));
    const len = (run.t1 - run.t0) / n;
    for (let i = 0; i < n; i++) out.push(piece(run, run.t0 + i * len, i === n - 1 ? run.t1 : run.t0 + (i + 1) * len));
  }
  return out;
}
