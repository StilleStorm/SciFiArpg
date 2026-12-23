/**
 * Office devices and the narada on the page (world/devices.ts, world/meeting.ts): thick-contoured cut-outs with a dashed place to stand
 * and a plate that says what they do, and what is seen while they work. The rules own the state; this file only draws it.
 */
import type { Bus } from '../core/events';
import { t } from '../i18n';
import { DEVICE, devicesOf, type Device, type DeviceId } from '../world/devices';
import { MEETING, type Meeting } from '../world/meeting';
import type { Page } from '../world/pages';
import type { RunState } from '../world/run';
import { replyBox } from './bubbleFocus';
import { readableUnits, type Camera } from './camera';
import { overlaps } from './keepOut';
import { createRng } from '../core/rng';
import { el, n2, wobblyCircle } from './svg';
import { easeIn, easeOut, tween } from './tween';

type Shape = readonly [d: string, fill: string];
const rect = (x0: number, y0: number, x1: number, y1: number): string => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
const DARK = '#38424a';

/** A cut-out: the cream edge round every shape, then the shapes with their contour, then fine lines. */
function cutout(shapes: readonly Shape[], lines = '', thin = ''): SVGGElement {
  const rim = el('g', { class: 'dv-rim' }, shapes.map(([d]) => el('path', { d })));
  const g = el('g', { class: 'dv-body' }, [rim, ...shapes.map(([d, fill]) => el('path', { d, style: `fill: ${fill}` }))]);
  if (lines) g.append(el('path', { d: lines, 'stroke-width': 3 }));
  if (thin) g.append(el('path', { d: thin, 'stroke-width': 1.8 }));
  return g;
}

const SPINES = ['#d8c9a0', '#7f98a6', '#8fa67c', '#a58bb0', '#c79a7c', '#e3d3a6'] as const;
/** The shelf, standing on (0, 0); it is turned about that point when it falls. */
function shelf(seed: number): SVGGElement {
  const r = createRng(seed);
  const files: Shape[] = [];
  for (const y of [-92, -52, -12]) {
    let x = -39;
    while (x < 34) {
      const w = r.int(8, 15);
      const h = r.int(22, 31);
      if (x + w > 40) break;
      files.push([rect(x, y - h, x + w, y), r.pick(SPINES)]);
      x += w;
    }
  }
  return cutout([[rect(-47, -130, 47, 4), '#a8794f'], [rect(-40, -124, 40, -92), DARK], [rect(-40, -84, 40, -52), DARK], [rect(-40, -44, 40, -12), DARK], ...files], '', 'M-47 -8H47M-30 4V10M30 4V10');
}

function art(kind: DeviceId, seed: number): SVGGElement {
  switch (kind) {
    case 'regal':
      return shelf(seed);
    case 'numerkomat': {
      const g = cutout(
        [[rect(-7, -46, 7, 0), '#6d7689'], ['M-24 0H24L18 -9H-18Z', '#6d7689'], [rect(-36, -112, 36, -44), '#9aa3cc'], [rect(-27, -103, 27, -78), DARK], ['M-13 -58H13V-26L7 -31L0 -25L-7 -31L-13 -26Z', '#fbf4e1']],
        '',
        'M-20 -66H20M-8 -46H8M-8 -40H4M29 -96h.1M29 -88h.1',
      );
      g.append(el('text', { x: 0, y: -84, 'text-anchor': 'middle', 'font-size': 19, class: 'dv-digits' }, [String((seed % 89) + 11).padStart(3, '0')]));
      return g;
    }
    case 'ksero':
      return cutout(
        [[rect(-52, -56, 46, 2), '#e6ddca'], [rect(-52, -56, 46, -40), '#6fa79f'], ['M-54 -58L-46 -92L42 -92L46 -58Z', '#e6ddca'], ['M46 -36L78 -42V-34L46 -26Z', '#fbf4e1'], [rect(-40, -28, 12, -8), '#cbbfa6']],
        'M-34 -18H6',
        'M22 -48h16M22 -52h.1M28 -52h.1M-46 -48h40M24 -20h12M24 -13h12',
      );
    case 'niszczarka':
      return cutout(
        [['M-34 -58H34L28 2H-28Z', '#7d8f96'], [rect(-20, -44, 20, -10), '#fbf4e1'], ['M-42 -80H42V-56H-42Z', DARK], ['M-20 -74V-112L-13 -108L-6 -113L1 -108L8 -113L15 -108L20 -112V-74Z', '#fbf4e1']],
        'M-30 -70H30',
        'M-14 -44L-10 -10M-6 -44L-8 -10M2 -44L6 -10M10 -44L8 -10M16 -44L15 -10M-12 -100H12M-12 -94H8M-12 -88H12',
      );
    case 'poczta':
      return cutout(
        [[rect(-17, -128, 17, -40), '#c2a06f'], ['M-24 -128H24V-116H-24Z', '#8f7650'], ['M-30 -44H30V4H-30Z', '#c2a06f'], ['M0 -36A17 17 0 1 0 .01 -36Z', DARK], ['M-24 -62H24V-52H-24Z', '#8f7650']],
        '',
        'M-10 -104V-72M-7 -19L0 -26L7 -19M0 -26V-10M25 -38h.1M-25 -38h.1M25 -2h.1M-25 -2h.1',
      );
  }
}

/** The black plate under a thing: its name, and what it is good for. */
export function plate(name: string, hint: string, y: number): SVGGElement {
  const a = readableUnits(12, 11);
  const b = readableUnits(13, 12.5);
  const w = Math.max(name.length * a * 0.62, hint.length * b * 0.4) + 18;
  const h = a + b + 13;
  return el('g', { class: 'dv-plate', transform: `translate(0 ${n2(y)})` }, [
    el('rect', { x: n2(-w / 2), y: 0, width: n2(w), height: n2(h) }),
    el('text', { x: 0, y: n2(a + 3), 'text-anchor': 'middle', 'font-size': n2(a), class: 'dv-name' }, [name.toLocaleUpperCase('pl')]),
    el('text', { x: 0, y: n2(a + b + 5), 'text-anchor': 'middle', 'font-size': n2(b), class: 'dv-hint' }, [hint]),
  ]);
}

const stand = (rx = 64, ry = 25): SVGEllipseElement => el('ellipse', { cx: 0, cy: 0, rx, ry, class: 'dv-stand' });

/** One device where it stands (both ends of a tube). */
export function drawDevice(d: Device): SVGGElement {
  const g = el('g', { class: `device ${d.state}`, 'data-device': d.id, 'data-kind': d.kind });
  const spots = d.to ? [d, d.to] : [d];
  for (const at of spots) {
    const one = el('g', { transform: `translate(${n2(at.x)} ${n2(at.y)})` });
    const fallen = d.kind === 'regal' && d.state === 'used' && d.dir;
    if (d.state !== 'used') one.append(stand());
    else if (!fallen) one.append(el('ellipse', { cx: 0, cy: 0, rx: 56, ry: 20, class: 'dv-shade' }));
    const body = art(d.kind, d.seed);
    if (fallen && d.dir) body.setAttribute('transform', `rotate(${n2((Math.atan2(d.dir.y, d.dir.x) * 180) / Math.PI + 90)}) scale(1.28 1.75)`);
    one.append(body);
    if (d.state !== 'used') one.append(plate(t(`world.device.${d.kind}.name`), t(`world.device.${d.kind}.hint`), 12));
    g.append(one);
  }
  return g;
}

// ---------- the narada ----------

const CHAIR = 'M-15 -9H15V13H-15Z';
export function drawMeeting(m: Meeting): SVGGElement {
  const r = createRng(m.seed);
  const g = el('g', { class: `meeting ${m.phase}`, 'data-meeting': '1', transform: `translate(${n2(m.x)} ${n2(m.y)})` });
  const ring = wobblyCircle(r, 0, 0, m.r, 40, 0.006);
  if (m.phase === 'idle') g.append(el('path', { d: ring, class: 'mt-line' }));
  if (m.phase === 'on') g.append(el('path', { d: ring, class: 'mt-tape edge' }), el('path', { d: ring, class: 'mt-tape' }), el('path', { d: ring, class: 'mt-tape red' }));
  const seats = 7;
  for (let i = 0; i < seats; i++) {
    const a = ((i + 0.5) / seats) * Math.PI * 2;
    const c = cutout([[CHAIR, i % 2 ? '#7f98a6' : '#a58bb0']], '', 'M-15 -3H15');
    c.setAttribute('transform', `translate(${n2(Math.cos(a) * (MEETING.tableR + 24))} ${n2(Math.sin(a) * (MEETING.tableR * 0.62 + 26))}) rotate(${n2((a * 180) / Math.PI + 90 + r.range(-14, 14))})`);
    g.append(c);
  }
  const T = MEETING.tableR;
  const table = cutout(
    [[`M${-T} 0A${T} ${n2(T * 0.62)} 0 1 1 ${T} 0A${T} ${n2(T * 0.62)} 0 1 1 ${-T} 0Z`, '#a8794f'], ['M-44 -14L-22 -18L-18 8L-40 12Z', '#fbf4e1'], ['M16 -20L38 -15L32 11L10 6Z', '#fbf4e1'], ['M-10 12L14 10L16 30L-8 32Z', '#fbf4e1']],
    '',
    'M-39 -8L-25 -11M-37 -1L-24 -4M20 -13L32 -10M18 -6L30 -3M-5 18L10 17M-4 24L6 23',
  );
  // the carafe that stands on every table of this kind
  table.append(...[['M-6 -34H6L9 -12H-9Z', '#9fc6cf'], ['M-4 -42H4V-34H-4Z', '#fbf4e1']].map(([d, f]) => el('path', { d: d ?? '', style: `fill: ${f}` })));
  g.append(table);
  if (m.phase === 'idle') g.append(plate(t('world.meeting.name'), t('world.meeting.hint'), T * 0.62 + 44));
  if (m.phase === 'done') g.append(plate(t('world.meeting.name'), t('world.meeting.over'), T * 0.62 + 44));
  return g;
}

/** Everything of this file that belongs on a page. */
export function officeOf(page: Page): SVGGElement[] {
  return [...(page.meeting ? [drawMeeting(page.meeting)] : []), ...devicesOf(page).map(drawDevice)];
}

// ---------- at work ----------

/** From this near the plate under a device is read, units. */
const PLATE_NEAR = 300;

export function bindDevices(bus: Bus, deps: { layer: () => SVGGElement; camera: Camera; getState: () => RunState | null }): { frame(): void } {
  const page = (): Element | null => document.querySelector('#page [data-page-ink]');
  const redraw = (d: Device): void => {
    const old = document.querySelector(`#page [data-device="${d.id}"]`);
    const fresh = drawDevice(d);
    if (old) old.replaceWith(fresh);
    else page()?.append(fresh);
  };
  const redrawMeeting = (): void => {
    const m = deps.getState()?.page.meeting;
    const old = document.querySelector('#page [data-meeting]');
    if (!m) return;
    const fresh = drawMeeting(m);
    if (old) old.replaceWith(fresh);
    else page()?.append(fresh);
  };
  const find = (id: number): Device | undefined => {
    const s = deps.getState();
    return s ? devicesOf(s.page).find((d) => d.id === id) : undefined;
  };
  const tags = new Map<number, SVGGElement>();
  let numbers = 17;

  bus.on('device:changed', (e) => {
    const d = find(e.id);
    if (d) redraw(d);
  });
  bus.on('device:used', (e) => {
    const d = find(e.id);
    if (!d) return;
    const layer = deps.layer();
    if (d.kind === 'regal' && d.dir) {
      // it goes over like a paper puppet: about its foot, stretching as it comes down, and lies over whoever was there
      const turn = (Math.atan2(d.dir.y, d.dir.x) * 180) / Math.PI + 90;
      const way = turn > 180 ? turn - 360 : turn;
      const g = el('g', { class: 'device-fx' }, [shelf(d.seed)]);
      document.querySelector(`#page [data-device="${d.id}"]`)?.setAttribute('visibility', 'hidden');
      layer.append(g);
      tween(DEVICE.regalFall * 1000, (p) => g.setAttribute('transform', `translate(${n2(d.x)} ${n2(d.y)}) rotate(${n2(way * p)}) scale(${n2(1 + 0.28 * p)} ${n2(1 + 0.75 * p)})`), {
        ease: easeIn,
        done: () => {
          for (const k of [1, 2]) {
            const w = el('path', { d: `M${-60 * k} 0L${-92 * k} -${8 * k}M${60 * k} 0L${92 * k} -${8 * k}`, class: 'dv-thud' });
            w.setAttribute('transform', `translate(${n2(d.x + (d.dir?.x ?? 0) * 200)} ${n2(d.y + (d.dir?.y ?? 0) * 200)}) rotate(${n2(way)})`);
            layer.append(w);
            tween(240, (p) => (w.style.opacity = String(1 - p)), { delay: 60 * k, done: () => w.remove() });
          }
          tween(260, (p) => (g.style.opacity = String(1 - p)), { delay: 420, done: () => g.remove() });
        },
      });
    } else if (d.kind === 'ksero') {
      const bar = el('path', { d: rect(-6, -96, 6, -56), class: 'dv-light' });
      const g = el('g', { transform: `translate(${n2(d.x)} ${n2(d.y)})` }, [bar]);
      layer.append(g);
      tween(700, (p) => bar.setAttribute('transform', `translate(${n2(-46 + 84 * (p < 0.5 ? p * 2 : 2 - p * 2))} 0)`), { done: () => g.remove() });
    } else if (d.kind === 'niszczarka') {
      const g = el('g', { class: 'dv-whirl', transform: `translate(${n2(d.x)} ${n2(d.y - 20)})` });
      const arms = [DEVICE.shredR, DEVICE.shredR * 0.7, DEVICE.shredR * 0.42].map((r) => el('circle', { r: n2(r), class: 'dv-arm' }));
      g.append(...arms);
      layer.append(g);
      const box = document.querySelector<SVGGElement>(`#page [data-device="${d.id}"] .dv-body`);
      tween(DEVICE.shredS * 1000, (p) => {
        arms.forEach((a, i) => a.setAttribute('transform', `rotate(${n2(p * 520 * (1 + i * 0.6))}) scale(${n2(1 - ((p * 3 + i * 0.33) % 1) * 0.5)})`));
        box?.setAttribute('transform', `translate(${n2(Math.sin(p * 260) * 2.4)} ${n2(Math.cos(p * 310) * 1.8)})`);
      }, { done: () => g.remove() });
    } else if (d.kind === 'numerkomat' && d.line) {
      const size = readableUnits(17, 14);
      for (const q of d.line) {
        const n = String(numbers++ % 1000);
        const w = n.length * size * 0.62 + 16;
        const g = el('g', { class: 'dv-ticket' }, [
          el('path', { d: `M${n2(-w / 2)} ${n2(-size * 1.6)}H${n2(w / 2)}V0L${n2(w / 4)} -5L0 0L${n2(-w / 4)} -5L${n2(-w / 2)} 0Z` }),
          el('text', { x: 0, y: n2(-size * 0.5), 'text-anchor': 'middle', 'font-size': n2(size) }, [n]),
        ]);
        layer.append(g);
        tags.get(q.id)?.remove();
        tags.set(q.id, g);
        tween(1, () => undefined, { delay: DEVICE.lineS * 1000, done: () => {
          g.remove();
          if (tags.get(q.id) === g) tags.delete(q.id);
        } });
      }
    }
    if (d.kind !== 'poczta') bus.emit('stamp', { text: t(`world.device.${d.kind}.stamp`), x: d.x, y: d.y - 150 });
  });
  bus.on('device:posted', (e) => {
    deps.camera.snap(e.x2, e.y2);
    const g = el('g', { class: 'dv-capsule' }, [el('path', { d: 'M-22 -11H22A11 11 0 0 1 22 11H-22A11 11 0 0 1 -22 -11Z' }), el('path', { d: 'M-8 -11V11M8 -11V11' })]);
    deps.layer().append(g);
    tween(320, (p) => g.setAttribute('transform', `translate(${n2(e.x2)} ${n2(e.y2 - 210 + 170 * p)}) rotate(90) scale(${n2(1 - p * 0.3)})`), { ease: easeOut, done: () => g.remove() });
  });
  bus.on('meeting:opened', (e) => {
    redrawMeeting();
    const ring = el('circle', { cx: n2(e.x), cy: n2(e.y), r: n2(e.r), class: 'mt-close' });
    deps.layer().append(ring);
    tween(360, (p) => ring.setAttribute('r', n2(e.r * (1.5 - 0.5 * p))), { ease: easeOut, done: () => ring.remove() });
  });
  bus.on('meeting:closed', redrawMeeting);
  bus.on('meeting:drawn', redrawMeeting);
  bus.on('page:turn', () => {
    for (const g of tags.values()) g.remove();
    tags.clear();
  });

  /** The plate of a device is read by whoever stands near it; it goes quiet from afar and under a riposte. */
  const plates = (s: RunState): void => {
    const say = replyBox();
    for (const d of devicesOf(s.page)) {
      const g = document.querySelector(`#page [data-device="${d.id}"]`);
      if (!g) continue;
      (d.to ? [d, d.to] : [d]).forEach((at, i) => {
        const far = Math.hypot(at.x - s.player.x, at.y - s.player.y) > PLATE_NEAR;
        const under = say !== null && overlaps(say, { x0: at.x - 75, y0: at.y + 8, x1: at.x + 75, y1: at.y + 54 });
        g.children[i]?.querySelector('.dv-plate')?.classList.toggle('quiet', far || under);
      });
    }
  };

  return {
    frame() {
      const s = deps.getState();
      if (s?.phase === 'run') plates(s);
      if (!s || tags.size === 0) return;
      for (const [id, g] of tags) {
        const e = s.enemies.find((x) => x.id === id);
        if (!e) {
          g.remove();
          tags.delete(id);
        } else g.setAttribute('transform', `translate(${n2(e.x)} ${n2(e.y - e.r - 26)}) rotate(-4)`);
      }
    },
  };
}
