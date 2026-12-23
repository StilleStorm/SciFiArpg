/**
 * The rooms of a page of zones: each has its own flat floor cut from the sheet's colours, a bold floor print, and its name painted
 * across it in letters one can read from the door. The cells nobody may enter are cut out of the paper. So a page is a plan of
 * places, not one field, and the player knows a room again. Drawing only; everything comes from the page's own index and zones.
 */
import { LEVEL_COLS, LEVEL_ROWS } from '../balance/level';
import { t } from '../i18n';
import type { Page } from '../world/pages';
import type { Zone } from '../world/zones';
import type { Sheet } from './palette';
import { el, n2 } from './svg';

/** Room names per location in `world.room.<location>.<n>`. */
export const ROOM_NAMES = 8;
const NAME_SIZE = 50;
const LINE = 58;
/** A name longer than this breaks into two or three lines. */
const LINE_LEN = 13;

/** Words set into lines of about LINE_LEN letters. Pure. */
export function setLines(text: string, len = LINE_LEN): string[] {
  const out: string[] = [];
  for (const w of text.split(' ')) {
    const last = out[out.length - 1];
    if (last !== undefined && last.length + 1 + w.length <= len) out[out.length - 1] = `${last} ${w}`;
    else if (last !== undefined && / \S$/.test(last)) {
      // a one-letter word never ends a line (Polish typography): it goes down with the next one
      out[out.length - 1] = last.slice(0, -2);
      out.push(`${last.slice(-1)} ${w}`);
    } else out.push(w);
  }
  return out;
}

type Print = (x0: number, y0: number, x1: number, y1: number) => string;
const checker: Print = (x0, y0, x1, y1) => {
  const s = 80;
  let d = '';
  for (let j = 0, y = y0; y < y1; y += s, j++) for (let x = x0 + (j % 2) * s; x < x1; x += 2 * s) d += `M${n2(x)} ${n2(y)}H${n2(Math.min(x1, x + s))}V${n2(Math.min(y1, y + s))}H${n2(x)}Z`;
  return d;
};
const stripes: Print = (x0, y0, x1, y1) => {
  let d = '';
  for (let y = y0 + 30; y < y1; y += 96) d += `M${n2(x0)} ${n2(y)}H${n2(x1)}V${n2(Math.min(y1, y + 34))}H${n2(x0)}Z`;
  return d;
};
const planks: Print = (x0, y0, x1, y1) => {
  let d = '';
  for (let j = 0, x = x0 + 60; x < x1; x += 68, j++) {
    d += `M${n2(x)} ${n2(y0)}h4V${n2(y1)}h-4Z`;
    for (let y = y0 + ((j * 137) % 240); y < y1; y += 240) d += `M${n2(x - 64)} ${n2(y)}h64v4h-64Z`;
  }
  return d;
};
const dots: Print = (x0, y0, x1, y1) => {
  let d = '';
  for (let j = 0, y = y0 + 40; y < y1 - 10; y += 62, j++) for (let x = x0 + 40 + (j % 2) * 36; x < x1 - 10; x += 72) d += `M${n2(x - 8)} ${n2(y)}a8 8 0 1 0 16 0a8 8 0 1 0 -16 0`;
  return d;
};
const border: Print = (x0, y0, x1, y1) => {
  const a = 48;
  const b = 66;
  return `M${n2(x0 + a)} ${n2(y0 + a)}H${n2(x1 - a)}V${n2(y1 - a)}H${n2(x0 + a)}ZM${n2(x0 + b)} ${n2(y0 + b)}V${n2(y1 - b)}H${n2(x1 - b)}V${n2(y0 + b)}Z`;
};
const PRINTS: readonly Print[] = [border, checker, stripes, dots, planks];

/** The number of a room's name: no two rooms of a page share one, and another ticket (its seeds) starts elsewhere in the list. */
export const roomName = (page: Pick<Page, 'index' | 'obstacles'>, z: Pick<Zone, 'id'>): number => (z.id + page.index * 5 + (page.obstacles[0]?.seed ?? 0)) % ROOM_NAMES;

export function drawRooms(page: Page, sheet: Sheet): SVGGElement | null {
  if (page.gen < 2 || page.zones.length < 2) return null;
  const g = el('g', { class: 'rooms' });
  const cw = page.w / LEVEL_COLS;
  const ch = page.h / LEVEL_ROWS;
  const inUse = new Set(page.zones.map((z) => `${Math.floor((z.x + z.w / 2) / cw)}:${Math.floor((z.y + z.h / 2) / ch)}`));
  let shut = '';
  for (let r = 0; r < LEVEL_ROWS; r++) for (let c = 0; c < LEVEL_COLS; c++) if (!inUse.has(`${c}:${r}`)) shut += `M${n2(c * cw)} ${n2(r * ch)}h${n2(cw)}v${n2(ch)}h${n2(-cw)}Z`;
  if (shut) g.append(el('path', { d: shut, class: 'room-shut' }));
  for (const z of page.zones) {
    const [x0, y0, x1, y1] = [z.x, z.y, z.x + z.w, z.y + z.h];
    const k = z.id + page.index;
    const room = el('g', { class: 'room' });
    room.style.setProperty('--room', sheet.hues[k % 4] ?? sheet.hues[0]);
    room.append(el('path', { d: `M${n2(x0)} ${n2(y0)}H${n2(x1)}V${n2(y1)}H${n2(x0)}Z`, class: 'room-floor' }));
    room.append(el('path', { d: (PRINTS[k % PRINTS.length] ?? border)(x0, y0, x1, y1), class: 'room-print' }));
    if (page.location) {
      const lines = setLines(t(`world.room.${page.location}.${roomName(page, z)}`));
      const top = z.y + z.h / 2 - ((lines.length - 1) * LINE) / 2 + 150;
      const text = el('text', { class: 'room-name', 'text-anchor': 'middle', 'font-size': NAME_SIZE, style: 'font-family: var(--title)' });
      lines.forEach((l, i) => text.append(el('tspan', { x: n2(z.x + z.w / 2), y: n2(top + i * LINE) }, [l.toLocaleUpperCase('pl')])));
      room.append(text);
    }
    g.append(room);
  }
  return g;
}
