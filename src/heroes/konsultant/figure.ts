/** The Konsultant's drawing and his auto-attack animation: the throwing arm, the ticket, the lash of the headset cable. */
import { n2 } from '../../render/svg';
import { easeOut } from '../../render/tween';
import type { Summon, Zone } from '../../entities/types';
import { circlePath, hide, limbPath, setPart, type DriveCtx, type FigureDef, type HeroFigure } from '../figureKit';
import { clamp01, keyframes, LASH_BACK_MS, LASH_OUT_MS, neutralPose, smooth, THROW_DEG, type HeroPose } from '../poseKit';

/**
 * A telephone cord between two points: `turns` tight loops (a prolate cycloid of loop radius `r`) along the straight line,
 * sampled ten times a turn.
 */
function coil(x0: number, y0: number, x1: number, y1: number, turns: number, r: number): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const a = len / (turns * Math.PI * 2);
  let d = '';
  const n = turns * 10;
  for (let i = 0; i <= n; i++) {
    const th = (i / n) * turns * Math.PI * 2;
    const along = a * th - r * Math.sin(th) * 0.9;
    const across = r * (1 - Math.cos(th));
    d += `${i === 0 ? 'M' : 'L'}${n2(x0 + ux * along - uy * across)} ${n2(y0 + uy * along + ux * across)}`;
  }
  return d;
}

/** A trouser leg in two segments with a knee ring and a shoe (toe forward): hip, knee, ankle. */
const leg = (hx: number, kx: number, ax: number, toe: number): string => limbPath([hx, 4], [kx, 12], [ax, 18.6], 1.6, [toe, 2]);

/** a helpline consultant who left the queue, still wearing the headset and dragging the cable */
export const figureDef: FigureDef = {
  scale: 1.35,
  body: [
    circlePath(0, -25, 5.5), // head
    'M-5.5-26.2Q-4.6-31.2 0-31.2Q4.8-31.2 5.6-26Q2-28.6-1.5-27.6Q-4-27-5.5-26.2Z', // hair, combed to one side
    'M-6.9-26A7 7 0 0 1 6.9-26', // headband
    'M-9-28H-6.3V-22.4H-9ZM6.3-28H9V-22.4H6.3Z', // both ear cups
    'M-7.6-22.4Q-7.8-18.6-3.4-18.8', // boom
    'M-2.2-25.6h.01M2.2-25.6h.01', // eyes
    'M-10-15.4Q-10-17.6-7.6-17.6H7.6Q10-17.6 10-15.4L11 4H-11Z', // jacket, square in the shoulder
    'M-4.2-17.6L-2.6-12.4L-5.4-11.2L-0.3-5M4.2-17.6L2.6-12.4L5.4-11.2L0.3-5', // notched lapels
    'M-8.8-7.6H-3.6V-3.2H-8.8Z', // lanyard badge
    'M10-15.4Q13.6-12.6 14.2-7.4L12.6-1.6', // the arm that holds the cable
  ],
  detail: [
    `${circlePath(-2.2, -25.6, 1.6)}${circlePath(2.2, -25.6, 1.6)}M-0.6-25.6H0.6M-3.8-25.9L-5.6-26.6`, // spectacles
    'M-1.5-22Q0-21.2 1.6-22', // the smile the script asks for
    'M-7.6-27.4V-23M7.6-27.4V-23', // cushions of the cups
    'M-1.3-19.6V-17.6M1.3-19.6V-17.6', // neck
    'M-1-17.4H1L0.8-15.6L1.7-9L0-7.2L-1.7-9L-0.8-15.6Z', // tie
    'M-3.2-17.4Q-4.6-12.6-6.6-7.6M-1.6-17.2Q-3.4-12.2-5.6-7.6', // lanyard
    'M-8-6.4h1.8v2.2h-1.8ZM-5.4-6.2H-4.2M-5.4-4.8H-4.4', // badge photo and its two lines
    `${circlePath(0.7, -3.6, 0.7)}${circlePath(0.7, -0.6, 0.7)}${circlePath(0.7, 2.2, 0.7)}`, // three buttons
    'M-9.6-1.4H-5.2L-5.4 0.4H-9.4ZM5.2-1.4H9.6L9.8 0.4H5.4Z', // two pocket flaps
    'M4.6-12.6H8.4M5.4-12.6V-15M6.8-12.6V-15.6', // breast pocket and two pens
    'M12.6-3.6L15-4.2', // cuff
    'M-11 4L-10.6 0.6M11 4L10.6 0.6', // side vents
  ],
  hatch: [
    'M-1.6-15.6L0-7.4L1.6-15.6Z', // tie
    'M6.4-17.6H7.6Q10-17.6 10-15.4L11 4H7.6Z', // the shaded side of the jacket
    'M-4.2-17.6L-2.6-12.4L-5.4-11.2L-0.3-5L-7.4-15.6Z', // the far lapel
    'M-5.5-26.2Q-4.6-31.2 0-31.2Q4.8-31.2 5.6-26Q2-28.6-1.5-27.6Q-4-27-5.5-26.2Z', // hair
  ],
  circles: [
    [-2.6, -18.8, 1.1], // microphone
    [12.6, -0.6, 1.3], // hand
  ],
  parts: {
    // the throwing arm, and the ticket in its hand (it leaves the hand in the throw)
    arm: { body: ['M-10-15.4Q-14-12-15.4-7.4L-14.2-1.6', circlePath(-14, -0.4, 1.3)], detail: ['M-15.4-3.4L-12.8-4'] },
    ticket: {
      body: ['M-21.4-6.4L-12-8.4L-9.8 4L-19.2 6Z'],
      detail: ['M-19.6-3.6L-13.2-5M-19.2-1.4L-12.8-2.8M-18.8 0.8L-15.4 0.1', 'M-20.8-5.2h.01M-17.6-6h.01', 'M-14.8 2.6l2-.4v1.6l-2 .4Z'], // typed lines, perforation, the number box
    },
    // the headset cable: from the boom down the chest to the hand, and its loose end, coiled, with the plug (the lash in the attack)
    cable: {
      body: ['M-3.4-18.8Q8-14.4 6.6-7.6Q5.6-2.4 12.6-1'],
      tail: [`M12.6-1Q14.4 0.6 14.6 2.6${coil(14.6, 2.6, 19, 14, 6, 1.5).replace(/^M[^L]*/, '')}L20.6 16`, 'M19.6 16h3.4v3h-3.4ZM23 16.8h1.6M23 18.2h1.6'],
    },
  },
  legHatch: true,
  legs: [
    [leg(-5, -5.4, -6.4, 4), leg(5, 5.8, 7.4, 4.4)],
    [leg(-5, -3, -4, 4.2), leg(5, 8, 9.6, 4.2)],
  ],
};

/** Where the arm turns, in figure units. */
const PIVOT = { arm: [-9, -15.6] } as const;

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  const p = clamp01(t / 160);
  pose.arm = keyframes(p, [[0, 0], [0.15, 30], [0.4, -THROW_DEG], [1, 0]]);
  // the ticket leaves the hand and comes back once the cable has snapped home
  pose.ticketOut = t >= 24 && t < LASH_OUT_MS + LASH_BACK_MS - 5;
  pose.lash = t <= 0 ? 0 : t < LASH_OUT_MS ? easeOut(t / LASH_OUT_MS) : t < LASH_OUT_MS + LASH_BACK_MS ? 1 - smooth((t - LASH_OUT_MS) / LASH_BACK_MS) : 0;
  pose.card = t >= LASH_OUT_MS && t < LASH_OUT_MS + LASH_BACK_MS - 10;
  return pose;
}

function drive({ e, p, pose, a, t, side, fx }: DriveCtx): void {
  const tf = `rotate(${n2(pose.arm * side)} ${PIVOT.arm[0]} ${PIVOT.arm[1]})`;
  setPart(p, 'arm', p.named.arm, tf);
  setPart(p, 'ticket', p.named.ticket, tf);
  const ticket = p.named.ticket;
  if (ticket) hide(ticket, pose.ticketOut);
  // the loose end of the cable is the lash while it is out
  if (p.tail) hide(p.tail, pose.lash > 0);
  // the hand: (12.6, -1) in the figure's frame, mirrored with the way it faces
  const hand = { x: (e.x ?? a.x) + (e.facing ?? 1) * 12.6 * p.scale, y: (e.y ?? a.y) - p.scale };
  fx.driveLash(a, pose, t, hand);
}

const f1 = (v: number): string => String(Math.round(v * 10) / 10);

/**
 * The things his skills leave on the page (S19), as strokes. A Formularz kontaktowy: the dotted rim of its area and a ruled form in the
 * middle (a heading rule, three lines, a checkbox). Muzyka w sluchawce: the dotted rim and three arcs of a stave round him, with two notes.
 * A recording on the floor (passive 9): a speech bubble with its tail.
 */
export function zoneParts(z: Zone): readonly string[] | null {
  const r = z.r;
  if (z.variant === 'formularz') {
    const w = r * 0.62;
    const h = r * 0.5;
    return [
      `~${circlePath(0, 0, r)}`,
      `M${f1(-w)} ${f1(-h)}H${f1(w)}V${f1(h)}H${f1(-w)}Z`,
      `M${f1(-w)} ${f1(-h * 0.45)}H${f1(w)}`,
      `M${f1(-w * 0.8)} ${f1(h * 0.05)}H${f1(w * 0.8)}M${f1(-w * 0.8)} ${f1(h * 0.42)}H${f1(w * 0.3)}`,
      `M${f1(w * 0.45)} ${f1(h * 0.28)}h${f1(w * 0.3)}v${f1(h * 0.3)}h${f1(-w * 0.3)}Z`,
    ];
  }
  if (z.variant === 'stave') {
    const arc = (k: number, from: number, to: number): string => {
      const rr = r * k;
      const a0 = (from * Math.PI) / 180;
      const a1 = (to * Math.PI) / 180;
      return `M${f1(Math.cos(a0) * rr)} ${f1(Math.sin(a0) * rr)}A${f1(rr)} ${f1(rr)} 0 0 1 ${f1(Math.cos(a1) * rr)} ${f1(Math.sin(a1) * rr)}`;
    };
    const note = (a: number, k: number): string => {
      const x = Math.cos((a * Math.PI) / 180) * r * k;
      const y = Math.sin((a * Math.PI) / 180) * r * k;
      return `M${f1(x - 3)} ${f1(y)}a3 2.2 0 1 0 6 0a3 2.2 0 1 0-6 0M${f1(x + 3)} ${f1(y)}V${f1(y - 11)}`;
    };
    return [`~${circlePath(0, 0, r)}`, arc(0.6, -150, 60), arc(0.68, -150, 60), arc(0.76, -150, 60), note(-70, 0.68), note(20, 0.68)];
  }
  if (z.variant === 'nagranie') return ['M-15-10H15V5H5L-1 12V5H-15Z', 'M-10-5H10M-10 0H4'];
  return null;
}

/** A chair (Przerwa techniczna) and a desk phone (Oddzwonimy), drawn about as high as the hero. */
export function summonParts(e: Summon): readonly string[] | null {
  if (e.variant === 'chair') return ['M-11-30V-1H11', 'M-11-1V17M11-1V17', 'M-11-17H9', 'M-14-1H14', '~M-16 20H16'];
  if (e.variant === 'phone') {
    return [
      'M-21 6V-1.5Q-21-12-9-12H9Q21-12 21-1.5V6H12V0Q12-4.5 7.5-4.5H-7.5Q-12-4.5-12 0V6Z',
      'M-24 9H24V18H-24Z',
      'M-9 9V18M9 9V18',
      '~M-15-19Q0-28 15-19',
      '~M-22-27Q0-40 22-27', // the bell, drawn from the first moment: it is going to ring
    ];
  }
  return null;
}

export const figure: HeroFigure = {
  def: figureDef,
  wash: { cx: 0, cy: -7, r: 20, seed: 0x4802 },
  hue: 'brick',
  attackMs: 230,
  pose,
  drive,
  zoneParts,
  summonParts,
};
