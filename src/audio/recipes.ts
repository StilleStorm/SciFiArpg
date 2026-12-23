/**
 * Sound recipes as data (DESIGN 14.3). A recipe is a list of layers; `sfx.ts` builds the nodes per call.
 *
 * Layer kinds
 *   noise  white noise through a bandpass (`bandpass` or `freq`, Q = `q`), optional lp/hp
 *   click  the same, but the envelope is clamped to a few ms: a pen snap, a key, a staple
 *   pluck  a Karplus-Strong string at `freq` that rings for `decay` seconds (60 dB)
 *   thump  a sine with a falling pitch, saturated so it has harmonics: the body of a hit
 *   sine   a telephone-band sine. The one raw tone allowed (hold beep); nothing else may use it.
 * `pitchDrop` moves the pitch or the filter centre: end = start * (1 - pitchDrop), negative rises.
 * `repeat` + `spread` turn a layer into a train of grains over `spread` seconds (scribbles, debris, dots).
 * `role` says what the layer is for; combat recipes must have a `body` (60-140 Hz thump or low pluck, 80-200 ms).
 */
import { TRIMS } from './levels';

export type LayerKind = 'noise' | 'click' | 'pluck' | 'thump' | 'sine';
export type LayerRole = 'transient' | 'body' | 'sub' | 'tail';

export interface Layer {
  kind: LayerKind;
  freq: number;
  bandpass?: number;
  q?: number;
  lp?: number;
  hp?: number;
  attack: number;
  decay: number;
  gain: number;
  pitchDrop?: number;
  delay?: number;
  repeat?: number;
  spread?: number;
  role?: LayerRole;
  /** Pluck excitation brightness (Hz). */
  bright?: number;
}

export interface Recipe {
  layers: Layer[];
  /** A weighted combat sound: needs a body layer. */
  combat?: boolean;
  /** Seconds before the same sound may play again (stops a swarm from becoming a buzz). */
  minGap?: number;
  /** Lower number is dropped first when too many voices play. */
  priority?: number;
  /** Level calibration: multiplies the whole recipe so its peak lands on the target of the sound (npm run render-audio). */
  trim?: number;
}

type L = Layer;

const click = (freq: number, gain: number, o: Partial<L> = {}): L => ({
  kind: 'click', freq, bandpass: freq, q: 0.9, attack: 0.0004, decay: 0.004, gain, role: 'transient', ...o,
});
const noise = (freq: number, decay: number, gain: number, o: Partial<L> = {}): L => ({
  kind: 'noise', freq, bandpass: freq, q: 1.2, attack: 0.002, decay, gain, role: 'transient', ...o,
});
const thump = (freq: number, decay: number, gain: number, o: Partial<L> = {}): L => ({
  kind: 'thump', freq, attack: 0.002, decay, gain, pitchDrop: 0.4, role: 'body', ...o,
});
const pluck = (freq: number, decay: number, gain: number, o: Partial<L> = {}): L => ({
  kind: 'pluck', freq, attack: 0.001, decay, gain, role: 'tail', ...o,
});
const sine = (freq: number, decay: number, gain: number, o: Partial<L> = {}): L => ({
  kind: 'sine', freq, bandpass: freq, q: 0.7, attack: 0.004, decay, gain, role: 'transient', ...o,
});

const combat = (layers: L[], minGap = 0.03, priority = 5): Recipe => ({ layers, combat: true, minGap, priority });
const light = (layers: L[], minGap = 0.05, priority = 2): Recipe => ({ layers, minGap, priority });

export const RECIPES = {
  // ---------- paper, forms, the document (A only; dry and light) ----------
  /** One typewriter key per footnote. */
  footnote: light([
    click(3900, 0.42),
    noise(1250, 0.03, 0.3, { q: 2, delay: 0.002 }),
    thump(170, 0.035, 0.22, { pitchDrop: 0.2, role: 'tail' }),
  ], 0.09, 1),
  /** A correction: the bell, then the carriage return. */
  correction: light([
    pluck(2093, 0.65, 0.3, { bright: 9000 }),
    noise(1500, 0.15, 0.3, { q: 2, pitchDrop: -1.2, delay: 0.12, attack: 0.004 }),
    click(2200, 0.35, { delay: 0.27 }),
  ], 0.3, 2),
  /** Rubber stamp: thud, rubber, a tiny paper slap. */
  stamp: light([
    thump(72, 0.13, 0.7, { pitchDrop: 0.35 }),
    noise(650, 0.05, 0.34, { q: 1 }),
    noise(5200, 0.03, 0.14, { q: 1.4, delay: 0.05, role: 'tail' }),
  ], 0.1, 3),
  paperSlide: light([noise(2600, 0.16, 0.2, { q: 0.8, attack: 0.045, pitchDrop: 0.45, role: 'tail' })], 0.1, 1),
  scratches3: light([
    noise(4300, 0.03, 0.26, { q: 2.2 }),
    noise(4700, 0.03, 0.24, { q: 2.2, delay: 0.055 }),
    noise(4100, 0.035, 0.26, { q: 2.2, delay: 0.115 }),
  ], 0.12, 1),
  /** A loot card sketched into the margin: a slide, then the three scratches. */
  cardDrawn: light([
    noise(2600, 0.16, 0.18, { q: 0.8, attack: 0.045, pitchDrop: 0.45, role: 'tail' }),
    noise(4300, 0.03, 0.24, { q: 2.2, delay: 0.09 }),
    noise(4700, 0.03, 0.22, { q: 2.2, delay: 0.145 }),
    noise(4100, 0.035, 0.24, { q: 2.2, delay: 0.205 }),
    thump(150, 0.05, 0.2, { delay: 0.2, pitchDrop: 0.2, role: 'tail' }),
  ], 0.08, 1),
  inventoryOpen: light([
    noise(2200, 0.18, 0.2, { q: 0.8, attack: 0.05, pitchDrop: 0.5, role: 'tail' }),
    thump(120, 0.05, 0.16, { delay: 0.14, pitchDrop: 0.2, role: 'tail' }),
  ], 0.15, 2),
  inventoryClose: light([
    noise(1500, 0.13, 0.18, { q: 0.8, attack: 0.03, pitchDrop: -0.6, role: 'tail' }),
    thump(120, 0.04, 0.14, { delay: 0.1, pitchDrop: 0.2, role: 'tail' }),
  ], 0.15, 2),
  /** A sheet lifted and laid down: two noise sweeps, about 400 ms. */
  pageTurn: light([
    noise(600, 0.2, 0.9, { q: 0.9, attack: 0.08, pitchDrop: -3, role: 'tail' }),
    noise(2800, 0.2, 0.9, { q: 0.9, attack: 0.02, pitchDrop: 0.8, delay: 0.2, role: 'tail' }),
    thump(88, 0.07, 0.3, { delay: 0.37, pitchDrop: 0.25 }),
  ], 0.5, 3),
  /** The paper ends: a dull bump. */
  pageEdge: light([
    noise(450, 0.1, 0.4, { q: 0.7, attack: 0.004 }),
    thump(95, 0.08, 0.5, { pitchDrop: 0.3 }),
  ], 0.4, 2),
  /** Bot hours: the one telephone-band sine. */
  holdBeep: light([sine(1040, 0.2, 0.2)], 1, 3),
  /** The line is picked up by a bot: two clicks and the beep. */
  botOn: light([
    click(1800, 0.4),
    click(1300, 0.3, { delay: 0.05 }),
    sine(1040, 0.16, 0.2, { delay: 0.14 }),
    thump(110, 0.06, 0.3, { role: 'tail' }),
  ], 1, 3),
  /** The consultant is back. */
  consultantOn: light([
    click(2600, 0.4),
    pluck(1760, 0.3, 0.18, { delay: 0.03, bright: 6000 }),
    thump(110, 0.06, 0.3, { role: 'tail' }),
  ], 1, 3),
  /** Time begins to run backwards: a tape flipped over. */
  reverseStart: light([
    noise(2600, 0.5, 0.3, { q: 1.4, attack: 0.03, pitchDrop: 0.85 }),
    { ...click(3200, 0.3, { delay: 0, decay: 0.006 }), repeat: 18, spread: 0.45 },
    thump(70, 0.16, 0.5, { delay: 0.45 }),
  ], 2, 3),
  crumple: light([
    { ...noise(3000, 0.012, 0.28, { q: 0.9 }), repeat: 12, spread: 0.2 },
    thump(140, 0.05, 0.2, { role: 'tail' }),
  ], 0.5, 1),
  pickup: light([
    noise(2800, 0.07, 0.3, { q: 1, attack: 0.01 }),
    click(4200, 0.3, { delay: 0.05 }),
    thump(140, 0.06, 0.34, { pitchDrop: 0.25 }),
  ], 0.08, 3),
  strikeThrough: light([
    noise(4200, 0.05, 0.3, { q: 1.6 }),
    noise(4600, 0.05, 0.28, { q: 1.6, delay: 0.065 }),
  ], 0.1, 1),

  // ---------- combat: transient + body + tail ----------
  hit: combat([
    click(4800, 0.55),
    noise(3600, 0.045, 0.5, { q: 1.4, pitchDrop: 0.35 }),
    thump(108, 0.14, 0.95, { pitchDrop: 0.42 }),
    { ...noise(2400, 0.014, 0.17, { q: 0.8, delay: 0.03, role: 'tail' }), repeat: 6, spread: 0.12 },
  ], 0.03, 5),
  crit: combat([
    click(4400, 0.6),
    noise(3300, 0.09, 0.55, { q: 1.2, pitchDrop: 0.5 }),
    thump(102, 0.18, 1.0, { pitchDrop: 0.45 }),
    thump(50, 0.26, 0.75, { delay: 0.004, pitchDrop: 0.15, role: 'sub' }),
    thump(240, 0.07, 0.4, { delay: 0.035, pitchDrop: 0.55, role: 'transient' }),
    { ...click(3000, 0.32, { delay: 0.06, decay: 0.008, role: 'tail' }), repeat: 8, spread: 0.28 },
  ], 0.05, 6),
  kill: combat([
    click(4200, 0.55),
    noise(3200, 0.06, 0.55, { q: 1.2, pitchDrop: 0.4 }),
    thump(96, 0.13, 1.0, { pitchDrop: 0.4 }),
    thump(52, 0.1, 0.55, { delay: 0.004, pitchDrop: 0.1, role: 'sub' }),
    click(3600, 0.6, { delay: 0.12 }),
    noise(2800, 0.08, 0.6, { q: 1.2, pitchDrop: 0.5, delay: 0.12 }),
    thump(76, 0.18, 1.0, { delay: 0.12, pitchDrop: 0.4 }),
    thump(48, 0.25, 0.6, { delay: 0.125, pitchDrop: 0.1, role: 'sub' }),
    { ...noise(5200, 0.016, 0.24, { q: 2.5, delay: 0.24, role: 'tail' }), repeat: 16, spread: 0.38 },
  ], 0.06, 7),
  /** A paper tear with a low body. */
  playerHurt: combat([
    click(2600, 0.5),
    noise(1700, 0.2, 0.36, { q: 0.7, attack: 0.01 }),
    { ...noise(2900, 0.014, 0.28, { q: 0.7, role: 'tail' }), repeat: 18, spread: 0.22 },
    thump(80, 0.17, 0.95, { pitchDrop: 0.35 }),
    noise(180, 0.22, 0.28, { q: 1, role: 'tail' }),
  ], 0.1, 8),
  /** The same tear with a faint hiss bed (racja is low). */
  playerHurtLow: combat([
    click(2600, 0.5),
    noise(1700, 0.2, 0.36, { q: 0.7, attack: 0.01 }),
    { ...noise(2900, 0.014, 0.28, { q: 0.7, role: 'tail' }), repeat: 18, spread: 0.22 },
    thump(80, 0.17, 0.95, { pitchDrop: 0.35 }),
    noise(180, 0.22, 0.28, { q: 1, role: 'tail' }),
    noise(7000, 0.75, 0.07, { q: 0.5, attack: 0.06, delay: 0.05, role: 'tail' }),
  ], 0.1, 8),
  bossPhase: combat([
    click(2800, 0.7),
    noise(1800, 0.05, 0.5, { q: 1.4 }),
    noise(900, 0.03, 0.3, { q: 1, delay: 0.07 }),
    thump(80, 0.2, 1.0, { pitchDrop: 0.2 }),
    thump(45, 0.4, 0.4, { delay: 0.01, pitchDrop: 0.1, role: 'sub' }),
    noise(900, 0.3, 0.12, { q: 1, delay: 0.06, role: 'tail' }),
  ], 0.5, 9),
  /** A notification climbed a tier: a stamp and a dry pluck. */
  escalate: combat([
    thump(85, 0.11, 0.7),
    noise(600, 0.04, 0.3, { q: 1 }),
    pluck(1480, 0.08, 0.3, { delay: 0.02, bright: 7000 }),
  ], 0.15, 4),

  // ---------- hero skills (five each; the first three in DESIGN 14.3, the fourth and fifth of DESIGN 10.1) ----------
  /** Pralka: drum spin. */
  pralkaSpin: combat([
    click(3000, 0.4),
    thump(95, 0.09, 0.8),
    thump(92, 0.09, 0.7, { delay: 0.06 }),
    thump(90, 0.09, 0.6, { delay: 0.12 }),
    thump(88, 0.12, 0.55, { delay: 0.18 }),
    noise(500, 0.4, 0.3, { q: 1.2, attack: 0.05, pitchDrop: -1.2, role: 'tail' }),
  ], 0.2, 7),
  /** Pralka: foam hiss. */
  pralkaFoam: combat([
    click(2400, 0.3),
    thump(78, 0.16, 0.8, { pitchDrop: 0.3 }),
    noise(5500, 0.55, 0.28, { q: 0.5, attack: 0.06, role: 'tail' }),
    { ...click(1800, 0.22, { decay: 0.014, role: 'tail' }), repeat: 10, spread: 0.4, delay: 0.05 },
  ], 0.2, 7),
  /** Pralka: a dragged box. */
  pralkaDrag: combat([
    click(1800, 0.4),
    thump(62, 0.2, 0.95, { pitchDrop: 0.2 }),
    noise(260, 0.32, 0.5, { q: 1.2, attack: 0.01, pitchDrop: 0.5, role: 'tail' }),
    thump(110, 0.05, 0.35, { delay: 0.08, role: 'tail' }),
    thump(105, 0.05, 0.3, { delay: 0.16, role: 'tail' }),
    noise(900, 0.28, 0.2, { q: 1, delay: 0.04, role: 'tail' }),
  ], 0.2, 7),
  /** Pralka: Otwarcie bębna, a latch click, a hollow thump from the drum, wet laundry sloshing out. */
  pralkaDrum: combat([
    click(2800, 0.5),
    click(1900, 0.4, { delay: 0.03 }),
    thump(84, 0.16, 0.9, { delay: 0.03, pitchDrop: 0.3 }),
    noise(320, 0.12, 0.35, { q: 5, delay: 0.03, role: 'tail' }),
    noise(700, 0.45, 0.3, { q: 0.8, attack: 0.07, pitchDrop: 0.6, delay: 0.08, role: 'tail' }),
    { ...click(1500, 0.22, { q: 2, decay: 0.012, role: 'tail' }), repeat: 9, spread: 0.45, delay: 0.14 },
  ], 0.25, 7),
  /** Pralka: Wniosek o osobowość, the form stamped, a short paper slide, a pencil section sign. */
  pralkaPersona: combat([
    click(3000, 0.4),
    thump(72, 0.13, 0.85, { pitchDrop: 0.35 }),
    noise(650, 0.05, 0.34, { q: 1 }),
    noise(2600, 0.2, 0.22, { q: 0.8, attack: 0.05, pitchDrop: 0.45, delay: 0.1, role: 'tail' }),
    noise(4300, 0.03, 0.22, { q: 2.2, delay: 0.3, role: 'tail' }),
    noise(4600, 0.03, 0.2, { q: 2.2, delay: 0.35, role: 'tail' }),
  ], 0.25, 7),
  /** Pralka (S19), Płukanie: a splash on the page, a handful of drops. */
  pralkaRinse: combat([
    click(2600, 0.35),
    thump(88, 0.1, 0.8, { pitchDrop: 0.35 }),
    noise(3400, 0.32, 0.32, { q: 0.6, attack: 0.03, delay: 0.02, role: 'tail' }),
    { ...click(1900, 0.2, { q: 2, decay: 0.01, role: 'tail' }), repeat: 7, spread: 0.3, delay: 0.1 },
  ], 0.25, 7),
  /** Pralka (S19), Program 90: the drum heats, a long hiss of steam. */
  pralkaSteam: combat([
    click(2200, 0.3),
    thump(72, 0.16, 0.85, { pitchDrop: 0.3 }),
    noise(6200, 0.65, 0.3, { q: 0.5, attack: 0.14, delay: 0.03, role: 'tail' }),
    noise(1700, 0.5, 0.22, { q: 0.7, attack: 0.1, pitchDrop: -0.5, delay: 0.05, role: 'tail' }),
  ], 0.3, 7),
  /** Pralka (S19), Tryb oszczędny: a relay drops, the hum goes lower. */
  pralkaEco: combat([
    click(1500, 0.3),
    thump(78, 0.18, 1.0, { pitchDrop: 0.3 }),
    thump(64, 0.2, 0.7, { delay: 0.05, pitchDrop: 0.2 }),
    noise(300, 0.32, 0.12, { q: 2, attack: 0.02, delay: 0.03, role: 'tail' }),
  ], 0.3, 7),
  /** Pralka (S19), Zmiana programu: the dial clicks round three notches. */
  pralkaSwitch: combat([
    click(3200, 0.45),
    thump(100, 0.1, 0.8, { delay: 0.01 }),
    click(2600, 0.35, { delay: 0.06 }),
    click(3600, 0.35, { delay: 0.12 }),
    noise(900, 0.14, 0.25, { q: 3, delay: 0.12, role: 'tail' }),
  ], 0.25, 7),
  /** Pralka (S19), Odpompowanie: a plunger pulled out of a puddle, the gurgle of the drain. */
  pralkaPump: combat([
    click(1700, 0.4),
    thump(66, 0.2, 0.9, { pitchDrop: 0.5 }),
    noise(240, 0.5, 0.42, { q: 1.5, attack: 0.05, pitchDrop: 0.6, delay: 0.04, role: 'tail' }),
    { ...click(1200, 0.2, { q: 2, decay: 0.012, role: 'tail' }), repeat: 8, spread: 0.4, delay: 0.1 },
  ], 0.3, 7),
  /** Konsultant: a hold-beep stab. */
  konsBeep: combat([
    click(2200, 0.4),
    thump(100, 0.11, 0.85),
    sine(1040, 0.08, 0.2),
    sine(1040, 0.08, 0.2, { delay: 0.1 }),
  ], 0.2, 7),
  /** Konsultant: a redirect zip. */
  konsRedirect: combat([
    thump(92, 0.12, 0.85),
    noise(700, 0.17, 0.45, { q: 1.5, attack: 0.005, pitchDrop: -4 }),
    { ...click(3000, 0.2, { decay: 0.006, role: 'tail' }), repeat: 8, spread: 0.2, delay: 0.04 },
  ], 0.2, 7),
  /** Konsultant: a headset click. */
  konsHeadset: combat([
    click(2600, 0.6),
    click(2300, 0.5, { delay: 0.045 }),
    pluck(120, 0.12, 0.9, { role: 'body', bright: 700 }),
    thump(100, 0.1, 0.5, { delay: 0.045 }),
    noise(1400, 0.1, 0.18, { q: 1, delay: 0.05, role: 'tail' }),
  ], 0.2, 7),
  /** Konsultant: Numer sprawy, two handset key chirps, then the case dropped into a drawer. */
  konsCase: combat([
    click(2400, 0.4),
    pluck(1650, 0.07, 0.3, { delay: 0.005, bright: 7000 }),
    pluck(2090, 0.07, 0.28, { delay: 0.08, bright: 7000 }),
    thump(78, 0.15, 0.95, { delay: 0.17, pitchDrop: 0.3 }),
    noise(500, 0.06, 0.35, { q: 1, delay: 0.17 }),
    noise(2400, 0.16, 0.2, { q: 0.8, attack: 0.03, pitchDrop: 0.4, delay: 0.2, role: 'tail' }),
  ], 0.2, 7),
  /** Konsultant: Rozłączenie, a short tone cut dead, the receiver dropped and bouncing once. */
  konsHangup: combat([
    pluck(1040, 0.09, 0.3, { bright: 4000, role: 'transient' }),
    click(3200, 0.6, { delay: 0.1 }),
    thump(110, 0.12, 0.9, { delay: 0.12, pitchDrop: 0.2 }),
    { ...noise(1800, 0.012, 0.28, { q: 3, role: 'tail' }), repeat: 6, spread: 0.16, delay: 0.12 },
    thump(130, 0.05, 0.3, { delay: 0.26, role: 'tail' }),
    click(2200, 0.3, { delay: 0.26 }),
  ], 0.2, 7),
  // ---------- Konsultant, skills 6 to 10 (S19) ----------
  /** Konsultant: Zgłoszenie przyjęte, a ticket flicked off the pad, stamped on the target, and the second one a beat later. */
  konsTicket: combat([
    noise(3400, 0.05, 0.3, { q: 1.4, attack: 0.004 }),
    click(2600, 0.45),
    thump(96, 0.12, 0.9, { pitchDrop: 0.3 }),
    click(2000, 0.35, { delay: 0.09 }),
    thump(112, 0.08, 0.5, { delay: 0.09, pitchDrop: 0.2 }),
    noise(1800, 0.06, 0.2, { q: 1.2, delay: 0.11, role: 'tail' }),
  ], 0.15, 7),
  /** Konsultant: Formularz kontaktowy, a form laid down flat and ruled with a pen. */
  konsForm: combat([
    noise(2400, 0.14, 0.3, { q: 0.8, attack: 0.04, pitchDrop: 0.4 }),
    thump(84, 0.14, 0.9, { delay: 0.1, pitchDrop: 0.3 }),
    noise(700, 0.05, 0.3, { q: 1, delay: 0.1 }),
    { ...click(4200, 0.25, { decay: 0.01, role: 'tail' }), repeat: 7, spread: 0.25, delay: 0.16 },
  ], 0.3, 7),
  /** Konsultant: Muzyka w słuchawce, a low pluck and three plucked notes of the hold tune. */
  konsMusic: combat([
    thump(100, 0.14, 0.9, { pitchDrop: 0.2 }),
    click(2400, 0.3),
    pluck(880, 0.25, 0.22, { delay: 0.03, bright: 5000 }),
    pluck(1108, 0.25, 0.2, { delay: 0.12, bright: 5000 }),
    pluck(1318, 0.3, 0.2, { delay: 0.22, bright: 5000 }),
    noise(1400, 0.2, 0.12, { q: 1, delay: 0.05, role: 'tail' }),
  ], 0.4, 7),
  /** Konsultant: Przerwa techniczna, a chair scraped back and set down. */
  konsBreak: combat([
    click(3000, 0.4),
    thump(88, 0.13, 0.9, { pitchDrop: 0.3 }),
    noise(500, 0.18, 0.4, { q: 1.6, attack: 0.01, pitchDrop: -1.2, delay: 0.02 }),
    thump(120, 0.1, 0.6, { delay: 0.17, pitchDrop: 0.2 }),
    click(1800, 0.35, { delay: 0.17 }),
    noise(2200, 0.12, 0.18, { q: 0.8, delay: 0.2, role: 'tail' }),
  ], 0.3, 7),
  /** Konsultant: Oddzwonimy, a handset put down and the first trill of its bell. */
  konsCallback: combat([
    click(2400, 0.4),
    thump(100, 0.14, 0.9, { pitchDrop: 0.25 }),
    { ...pluck(1480, 0.05, 0.25, { bright: 6000, role: 'transient' }), repeat: 6, spread: 0.3, delay: 0.04 },
    noise(1700, 0.08, 0.2, { q: 3, delay: 0.2, role: 'tail' }),
  ], 0.3, 7),
  /** Petlowiec: two overlapping remarks. */
  petlRemarks: combat([
    click(2400, 0.3),
    thump(85, 0.14, 0.8),
    noise(520, 0.09, 0.32, { q: 5, attack: 0.012, role: 'tail' }),
    noise(880, 0.09, 0.3, { q: 5, attack: 0.012, delay: 0.1, role: 'tail' }),
    noise(640, 0.1, 0.3, { q: 5, attack: 0.012, delay: 0.19, role: 'tail' }),
    noise(640, 0.09, 0.22, { q: 5, attack: 0.012, delay: 0.05, role: 'tail' }),
    noise(1100, 0.09, 0.22, { q: 5, attack: 0.012, delay: 0.14, role: 'tail' }),
    noise(760, 0.1, 0.22, { q: 5, attack: 0.012, delay: 0.24, role: 'tail' }),
  ], 0.2, 7),
  /** Petlowiec: a tape splice. */
  petlSplice: combat([
    click(3000, 0.7),
    noise(1500, 0.02, 0.4, { q: 1.5 }),
    thump(90, 0.14, 0.85, { delay: 0.045 }),
    noise(2400, 0.12, 0.3, { q: 1.2, pitchDrop: 0.7, delay: 0.045, role: 'tail' }),
    click(2000, 0.35, { delay: 0.17 }),
  ], 0.2, 7),
  /** Petlowiec: a loop rewind. */
  petlRewind: combat([
    noise(3200, 0.4, 0.4, { q: 2, attack: 0.01, pitchDrop: 0.9 }),
    { ...click(2800, 0.3, { decay: 0.006, role: 'tail' }), repeat: 22, spread: 0.36 },
    thump(70, 0.18, 1.0, { delay: 0.32, pitchDrop: 0.3 }),
    thump(48, 0.25, 0.55, { delay: 0.325, pitchDrop: 0.1, role: 'sub' }),
  ], 0.25, 7),
  /** Petlowiec: Już to było, a tape rewind grain climbing, a splice click, the same thump said twice. */
  petlDejaVu: combat([
    noise(1400, 0.3, 0.35, { q: 2, attack: 0.01, pitchDrop: -1.4 }),
    { ...click(3600, 0.3, { decay: 0.006, role: 'tail' }), repeat: 16, spread: 0.28 },
    click(2200, 0.6, { delay: 0.3 }),
    noise(1500, 0.02, 0.35, { q: 1.5, delay: 0.3 }),
    thump(88, 0.14, 0.9, { delay: 0.32 }),
    thump(88, 0.1, 0.45, { delay: 0.45, role: 'tail' }),
    noise(2400, 0.1, 0.22, { q: 1.2, pitchDrop: 0.7, delay: 0.45, role: 'tail' }),
  ], 0.25, 7),
  /** Petlowiec: Odłożony start, a timer ticking faster, then a soft landing. */
  petlLaunch: combat([
    { ...click(2600, 0.3, { q: 2, decay: 0.006 }), repeat: 5, spread: 0.4 },
    { ...click(2900, 0.32, { q: 2, decay: 0.006 }), repeat: 6, spread: 0.18, delay: 0.42 },
    thump(66, 0.19, 0.95, { delay: 0.64, attack: 0.012, pitchDrop: 0.2 }),
    thump(46, 0.3, 0.5, { delay: 0.645, attack: 0.012, pitchDrop: 0.1, role: 'sub' }),
    noise(300, 0.2, 0.3, { q: 1, delay: 0.64, role: 'tail' }),
    { ...noise(2000, 0.012, 0.2, { q: 0.8, role: 'tail' }), repeat: 6, spread: 0.15, delay: 0.68 },
  ], 0.3, 7),
  /** Petlowiec: Uwaga na marginesie, a pen scribbling a remark beside the text, the nib lifted. */
  petlNote: combat([
    click(2600, 0.35),
    thump(96, 0.12, 0.85, { pitchDrop: 0.3 }),
    { ...noise(2200, 0.03, 0.2, { q: 3, role: 'tail' }), repeat: 5, spread: 0.14, delay: 0.03 },
    noise(1700, 0.08, 0.2, { q: 4, pitchDrop: 0.4, delay: 0.18, role: 'tail' }),
  ], 0.2, 7),
  /** Petlowiec: Powtórzenie, the same ruled line drawn twice, the second fainter. */
  petlLine: combat([
    click(2800, 0.4),
    thump(88, 0.13, 0.85, { pitchDrop: 0.3 }),
    noise(3000, 0.16, 0.3, { q: 1.5, pitchDrop: 0.5, delay: 0.02, role: 'tail' }),
    click(2800, 0.3, { delay: 0.2 }),
    thump(88, 0.1, 0.4, { delay: 0.2, pitchDrop: 0.3 }),
    noise(3000, 0.16, 0.18, { q: 1.5, pitchDrop: 0.5, delay: 0.22, role: 'tail' }),
  ], 0.2, 7),
  /** Petlowiec: Paradoks, a clock ticking in the circle, the beat coming back half a second late. */
  petlClock: combat([
    click(2400, 0.4),
    thump(76, 0.16, 0.9, { pitchDrop: 0.25 }),
    { ...click(3200, 0.28, { q: 3, decay: 0.006, role: 'tail' }), repeat: 6, spread: 0.45, delay: 0.1 },
    thump(76, 0.12, 0.45, { delay: 0.5, pitchDrop: 0.25, role: 'tail' }),
    noise(1500, 0.14, 0.18, { q: 2, delay: 0.5, role: 'tail' }),
  ], 0.25, 7),
  /** Petlowiec: Opóźnienie, the breath held (a sweep rising) and the blow set down late. */
  petlDelay: combat([
    click(2000, 0.3),
    thump(80, 0.15, 0.8, { pitchDrop: 0.3 }),
    noise(900, 0.4, 0.3, { q: 1.5, attack: 0.1, pitchDrop: -1.2, delay: 0.02, role: 'tail' }),
    thump(62, 0.2, 0.55, { delay: 0.45, pitchDrop: 0.3, role: 'tail' }),
  ], 0.3, 7),
  /** Petlowiec: Zamiana miejsc, two sweeps crossing in opposite directions, a click at each end. */
  petlSwap: combat([
    click(2400, 0.4),
    thump(92, 0.13, 0.85, { pitchDrop: 0.3 }),
    noise(2000, 0.22, 0.3, { q: 1.5, pitchDrop: 0.6, delay: 0.02, role: 'tail' }),
    noise(2000, 0.22, 0.3, { q: 1.5, pitchDrop: -0.6, delay: 0.02, role: 'tail' }),
    click(2900, 0.35, { delay: 0.22 }),
    thump(92, 0.1, 0.4, { delay: 0.22, pitchDrop: 0.3 }),
  ], 0.25, 7),
  /** Pętlowiec, Cofnięcie zgłoszenia: the tape run back, the last lines wound in, WYCOFANO stamped. */
  petlUltRewind: combat([
    click(2800, 0.5),
    thump(98, 0.17, 0.9, { pitchDrop: 0.3 }),
    thump(50, 0.3, 0.6, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    noise(3200, 0.5, 0.4, { q: 2, attack: 0.02, pitchDrop: 0.9, delay: 0.04, role: 'tail' }),
    { ...click(3000, 0.3, { decay: 0.006, role: 'tail' }), repeat: 26, spread: 0.5, delay: 0.1 },
    click(2300, 0.5, { delay: 0.82 }),
    thump(74, 0.2, 1.0, { delay: 0.82, pitchDrop: 0.25 }),
    noise(1400, 0.18, 0.3, { q: 0.8, delay: 0.84, role: 'tail' }),
  ], 1.2, 9),
  /** Pętlowiec, Przedwczesny powrót: the capsule falling in a whistle, landing before it left, PRZYBYŁ PRZED WYJAZDEM. */
  petlUltArrival: combat([
    click(2600, 0.5),
    thump(100, 0.17, 0.9, { pitchDrop: 0.3 }),
    thump(50, 0.3, 0.6, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    noise(2600, 0.5, 0.35, { q: 4, attack: 0.05, pitchDrop: 0.85, delay: 0.04, role: 'tail' }),
    thump(66, 0.22, 1.0, { delay: 0.5, pitchDrop: 0.2 }),
    thump(44, 0.35, 0.6, { delay: 0.505, pitchDrop: 0.1, role: 'sub' }),
    noise(300, 0.25, 0.35, { q: 1, delay: 0.5, role: 'tail' }),
    click(2300, 0.5, { delay: 0.9 }),
    thump(74, 0.2, 1.0, { delay: 0.9, pitchDrop: 0.25 }),
  ], 1.2, 9),
  /** Kartograf: theodolite click-shot. */
  kartoClick: combat([
    click(3200, 0.7),
    click(2100, 0.5, { delay: 0.035 }),
    noise(5200, 0.08, 0.3, { q: 1.2, delay: 0.035 }),
    thump(100, 0.12, 0.9, { delay: 0.035 }),
    pluck(1800, 0.25, 0.14, { delay: 0.04, bright: 8000 }),
  ], 0.2, 7),
  /** Kartograf: dashed area hum. */
  kartoHum: combat([
    click(2400, 0.35),
    thump(70, 0.16, 0.8, { pitchDrop: 0.25 }),
    noise(120, 0.1, 0.55, { q: 4, attack: 0.012, role: 'body' }),
    noise(120, 0.1, 0.5, { q: 4, attack: 0.012, delay: 0.14, role: 'body' }),
    noise(120, 0.1, 0.45, { q: 4, attack: 0.012, delay: 0.28, role: 'body' }),
    noise(380, 0.1, 0.2, { q: 5, attack: 0.012, delay: 0.0, role: 'tail' }),
    noise(380, 0.1, 0.18, { q: 5, attack: 0.012, delay: 0.14, role: 'tail' }),
    noise(380, 0.1, 0.16, { q: 5, attack: 0.012, delay: 0.28, role: 'tail' }),
  ], 0.25, 7),
  /** Kartograf: a pin pulled. */
  kartoPin: combat([
    click(3000, 0.5),
    pluck(2600, 0.2, 0.22, { delay: 0.005, bright: 9000 }),
    noise(3800, 0.07, 0.4, { q: 1.2, pitchDrop: 0.5, delay: 0.01 }),
    thump(110, 0.1, 0.85, { delay: 0.03 }),
  ], 0.2, 7),

  /** Kartograf: Skala 1:1, a ruler snap, then a long steady filtered hiss of the survey line. */
  kartoScale: combat([
    click(3400, 0.7),
    click(1800, 0.45, { delay: 0.012 }),
    thump(100, 0.12, 0.9, { delay: 0.012 }),
    noise(2800, 0.6, 0.3, { q: 8, attack: 0.03, delay: 0.03, role: 'tail' }),
    noise(5400, 0.5, 0.12, { q: 6, attack: 0.05, delay: 0.05, role: 'tail' }),
    { ...click(3000, 0.22, { decay: 0.006, role: 'tail' }), repeat: 20, spread: 0.5, delay: 0.06 },
  ], 0.3, 7),
  /** Kartograf: Legenda, a pencil scribble filling in the legend, then the pin. */
  kartoLegend: combat([
    click(2000, 0.35),
    { ...noise(4300, 0.014, 0.3, { q: 2.2, role: 'tail' }), repeat: 14, spread: 0.4, delay: 0.03 },
    click(3000, 0.5, { delay: 0.44 }),
    pluck(2600, 0.2, 0.22, { delay: 0.445, bright: 9000 }),
    thump(108, 0.1, 0.85, { delay: 0.45 }),
    noise(3800, 0.07, 0.35, { q: 1.2, pitchDrop: 0.5, delay: 0.45, role: 'tail' }),
  ], 0.25, 7),
  // ---------- Kartograf, skills 6 to 10 and ultimates 2 and 3 (S20) ----------
  /** Kartograf: Pomiar, a sight clicked in and a tape pulled out to the mark, three ticks. */
  kartoMeasure: combat([
    click(3400, 0.55),
    noise(4800, 0.1, 0.25, { q: 2, attack: 0.01, pitchDrop: 0.4, delay: 0.01 }),
    thump(104, 0.12, 0.9, { delay: 0.03, pitchDrop: 0.25 }),
    { ...click(3000, 0.22, { decay: 0.006, role: 'tail' }), repeat: 3, spread: 0.12, delay: 0.05 },
    pluck(2200, 0.2, 0.16, { delay: 0.04, bright: 8000 }),
  ], 0.2, 7),
  /** Kartograf: Przekroj, five ruler flicks fanned one after another. */
  kartoSection: combat([
    click(2800, 0.5),
    thump(92, 0.12, 0.85, { pitchDrop: 0.3 }),
    { ...noise(4200, 0.03, 0.3, { q: 1.6, attack: 0.004 }), repeat: 5, spread: 0.18, delay: 0.015 },
    { ...click(2400, 0.32, { decay: 0.006, role: 'tail' }), repeat: 5, spread: 0.18, delay: 0.03 },
    noise(1600, 0.1, 0.18, { q: 1, delay: 0.2, role: 'tail' }),
  ], 0.25, 7),
  /** Kartograf: Granica, two border posts driven in and a rule drawn between them. */
  kartoBorder: combat([
    click(2200, 0.5),
    thump(78, 0.16, 0.95, { pitchDrop: 0.25 }),
    thump(66, 0.14, 0.7, { delay: 0.09, pitchDrop: 0.25 }),
    noise(2600, 0.2, 0.28, { q: 1.4, attack: 0.02, delay: 0.02, role: 'tail' }),
    click(3000, 0.35, { delay: 0.1 }),
  ], 0.3, 7),
  /** Kartograf: Punkt odniesienia, a benchmark knocked into the ground and a level tapped on it. */
  kartoBench: combat([
    click(3000, 0.5),
    thump(70, 0.15, 0.95, { pitchDrop: 0.25 }),
    pluck(1560, 0.35, 0.24, { delay: 0.05, bright: 7000 }),
    pluck(1560, 0.2, 0.12, { delay: 0.14, bright: 7000 }),
    noise(3600, 0.05, 0.25, { q: 1.2, delay: 0.01, role: 'tail' }),
  ], 0.25, 7),
  /** Kartograf: Roza wiatrow, a compass needle spun and settled, a low gust. */
  kartoRose: combat([
    click(2400, 0.4),
    thump(84, 0.15, 0.85, { pitchDrop: 0.3 }),
    noise(700, 0.4, 0.4, { q: 1.4, attack: 0.08, pitchDrop: 0.5, delay: 0.02, role: 'body' }),
    { ...click(3200, 0.25, { decay: 0.006, role: 'tail' }), repeat: 8, spread: 0.3, delay: 0.04 },
    pluck(1760, 0.3, 0.2, { delay: 0.36, bright: 8000 }),
  ], 0.4, 7),
  /** Kartograf, Skreslenie z mapy: a red pen dragged across the sheet, twice, then NIE ISTNIEJE. */
  kartoStrike: combat([
    click(2400, 0.5),
    thump(98, 0.16, 0.9, { pitchDrop: 0.3 }),
    thump(50, 0.3, 0.6, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    noise(3400, 0.22, 0.4, { q: 1, attack: 0.01, pitchDrop: 0.5, delay: 0.03, role: 'tail' }),
    noise(2800, 0.22, 0.4, { q: 1, attack: 0.01, pitchDrop: -0.4, delay: 0.26, role: 'tail' }),
    click(2300, 0.55, { delay: 0.7 }),
    thump(72, 0.2, 1.0, { delay: 0.7, pitchDrop: 0.25 }),
    noise(1300, 0.18, 0.3, { q: 0.8, delay: 0.72, role: 'tail' }),
  ], 1.2, 9),
  /** Kartograf, Pomiar kontrolny: three survey lines struck in turn and met, POMIAR ZGODNY. */
  kartoSurvey: combat([
    click(2800, 0.5),
    thump(100, 0.15, 0.9, { pitchDrop: 0.3 }),
    thump(52, 0.3, 0.6, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    click(3600, 0.35, { delay: 0.1 }),
    click(3000, 0.35, { delay: 0.22 }),
    click(2500, 0.35, { delay: 0.34 }),
    noise(4600, 0.4, 0.28, { q: 1.6, attack: 0.05, pitchDrop: 0.6, delay: 0.05, role: 'tail' }),
    pluck(2000, 0.5, 0.2, { delay: 0.62, bright: 9000 }),
    click(2300, 0.55, { delay: 0.7 }),
    thump(76, 0.2, 1.0, { delay: 0.7, pitchDrop: 0.25 }),
  ], 1.2, 9),
  /** Nalesnik: the auto-attack, the disc slapped down on the other side. */
  nalesSlap: combat([
    click(2600, 0.5),
    noise(1500, 0.05, 0.5, { q: 1.1 }),
    thump(96, 0.12, 0.9, { pitchDrop: 0.3 }),
    noise(3800, 0.05, 0.3, { q: 1.2, delay: 0.03, role: 'tail' }),
  ], 0.1, 5),
  /** Nalesnik: Orbita, a rolling rumble with body, a few revolutions going by. */
  nalesOrbita: combat([
    click(1900, 0.4),
    thump(88, 0.14, 0.85),
    noise(100, 0.55, 0.7, { q: 2.2, attack: 0.04, role: 'body' }),
    { ...thump(74, 0.09, 0.5, { pitchDrop: 0.15, delay: 0.06 }), repeat: 7, spread: 0.42 },
    noise(1100, 0.45, 0.18, { q: 0.8, attack: 0.08, role: 'tail' }),
  ], 0.25, 7),
  /** Nalesnik: Grawitacja, a slow noise swell falling inward and landing on a sub thud. */
  nalesGravity: combat([
    click(1200, 0.3),
    noise(2400, 0.9, 0.35, { q: 0.8, attack: 0.6, pitchDrop: 0.8, role: 'tail' }),
    noise(110, 0.9, 0.5, { q: 3, attack: 0.6, role: 'body' }),
    thump(62, 0.2, 0.95, { delay: 0.72, pitchDrop: 0.2 }),
    thump(46, 0.4, 0.6, { delay: 0.72, pitchDrop: 0.1, role: 'sub' }),
  ], 0.3, 7),
  /** Nalesnik: Wniosek o status, a flag planted with a thud, paper fluttering after it. */
  nalesFlag: combat([
    click(2200, 0.5),
    thump(92, 0.16, 1.0, { pitchDrop: 0.3 }),
    thump(52, 0.2, 0.6, { delay: 0.004, pitchDrop: 0.1, role: 'sub' }),
    noise(1800, 0.25, 0.3, { q: 0.7, attack: 0.04, delay: 0.05, role: 'tail' }),
    { ...noise(3600, 0.012, 0.3, { q: 1.2, role: 'tail' }), repeat: 14, spread: 0.3, delay: 0.06 },
  ], 0.25, 7),

  /** Nalesnik: Pływy, a slow water swell with a low body, the ring runs out, the water draws back. */
  nalesTide: combat([
    click(1400, 0.3),
    noise(500, 0.45, 0.35, { q: 0.7, attack: 0.3, pitchDrop: -1, role: 'tail' }),
    noise(110, 0.6, 0.45, { q: 3, attack: 0.3, role: 'body' }),
    thump(70, 0.18, 0.95, { delay: 0.32, pitchDrop: 0.25 }),
    noise(1400, 0.4, 0.28, { q: 0.8, attack: 0.02, pitchDrop: 0.6, delay: 0.38, role: 'tail' }),
    { ...click(1700, 0.2, { q: 2, decay: 0.012, role: 'tail' }), repeat: 8, spread: 0.3, delay: 0.4 },
  ], 0.3, 7),
  /** Nalesnik: Księżyc, a low pluck with a long ring, a faint high click. */
  nalesMoon: combat([
    click(5200, 0.2),
    pluck(90, 0.2, 0.9, { role: 'body', bright: 600 }),
    thump(78, 0.12, 0.6, { pitchDrop: 0.2 }),
    pluck(180, 0.9, 0.35, { delay: 0.005, bright: 900, role: 'tail' }),
    pluck(270, 0.6, 0.15, { delay: 0.01, bright: 1200, role: 'tail' }),
  ], 0.3, 7),
  /** Nalesnik: Krawedz, a short roll on the rim, a click at the touch. */
  nalesEdge: combat([
    click(2100, 0.45),
    noise(120, 0.2, 0.6, { q: 2.4, attack: 0.03, role: 'body' }),
    thump(92, 0.1, 0.8, { delay: 0.16, pitchDrop: 0.25 }),
    { ...thump(80, 0.06, 0.4, { pitchDrop: 0.15, delay: 0.02 }), repeat: 3, spread: 0.45 },
    noise(2600, 0.1, 0.22, { q: 1.2, attack: 0.01, delay: 0.17, role: 'tail' }),
  ], 0.2, 7),
  /** Nalesnik: Pierscien, gravel turning in a band round him, small stones. */
  nalesRing: combat([
    click(1500, 0.3),
    noise(130, 0.7, 0.5, { q: 2.8, attack: 0.15, role: 'body' }),
    thump(66, 0.16, 0.8, { delay: 0.02, pitchDrop: 0.2 }),
    { ...click(2600, 0.22, { q: 2, decay: 0.01, role: 'tail' }), repeat: 11, spread: 0.55, delay: 0.05 },
    noise(900, 0.6, 0.2, { q: 0.8, attack: 0.2, pitchDrop: 0.4, delay: 0.05, role: 'tail' }),
  ], 0.3, 7),
  /** Nalesnik: Zaokraglenie, a soft swell to a round thud. */
  nalesRound: combat([
    click(1300, 0.25),
    noise(140, 0.5, 0.5, { q: 2, attack: 0.3, role: 'body' }),
    noise(700, 0.4, 0.2, { q: 0.8, attack: 0.28, pitchDrop: -0.6, role: 'tail' }),
    thump(72, 0.18, 0.9, { delay: 0.28, pitchDrop: 0.2 }),
    thump(52, 0.3, 0.5, { delay: 0.28, pitchDrop: 0.1, role: 'sub' }),
  ], 0.3, 7),
  /** Nalesnik: Upadek na powierzchnie, a hop, a flat landing, the ink slap. */
  nalesFall: combat([
    click(2400, 0.4),
    noise(1800, 0.18, 0.2, { q: 0.9, attack: 0.02, pitchDrop: 0.7, role: 'tail' }),
    noise(110, 0.3, 0.45, { q: 2.6, attack: 0.04, role: 'body' }),
    thump(66, 0.2, 1.0, { delay: 0.18, pitchDrop: 0.3 }),
    thump(44, 0.4, 0.7, { delay: 0.18, pitchDrop: 0.1, role: 'sub' }),
    noise(3200, 0.07, 0.3, { q: 1.2, delay: 0.19, role: 'tail' }),
  ], 0.3, 7),
  /** Nalesnik: Zmiana orbity, a long roll that curves, then a small settle. */
  nalesSwerve: combat([
    click(1700, 0.35),
    noise(100, 0.5, 0.65, { q: 2.2, attack: 0.05, role: 'body' }),
    noise(900, 0.45, 0.2, { q: 0.8, attack: 0.1, pitchDrop: -0.8, role: 'tail' }),
    { ...thump(76, 0.08, 0.5, { pitchDrop: 0.15, delay: 0.04 }), repeat: 6, spread: 0.36 },
    thump(60, 0.15, 0.8, { delay: 0.42, pitchDrop: 0.2 }),
  ], 0.3, 7),

  // ---------- ultimates (DESIGN 10.2): one per hero, longer and heavier than a skill, each ending in the stamp ----------
  /** Pralka, Pełny cykl: the drum spins up, everything is pulled in, CYKL ZAKOŃCZONY thudded down at the end. */
  pralkaUlt: combat([
    click(3000, 0.45),
    thump(92, 0.18, 0.95, { pitchDrop: 0.3 }),
    thump(48, 0.35, 0.7, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    noise(110, 0.7, 0.55, { q: 2.5, attack: 0.25, role: 'body' }),
    noise(600, 0.65, 0.38, { q: 1, attack: 0.3, pitchDrop: -1.4, delay: 0.04, role: 'tail' }),
    { ...thump(86, 0.1, 0.55, { pitchDrop: 0.15, delay: 0.1 }), repeat: 8, spread: 0.55 },
    click(2400, 0.5, { delay: 0.74 }),
    thump(70, 0.2, 1.0, { delay: 0.74, pitchDrop: 0.25 }),
    noise(2600, 0.2, 0.3, { q: 0.8, attack: 0.02, delay: 0.76, role: 'tail' }),
  ], 1.2, 9),
  /** Pralka, Uznanie osobowości: the application is typed, then OSOBA is stamped on her form. */
  pralkaPersonUlt: combat([
    click(3000, 0.45),
    thump(84, 0.18, 0.95, { pitchDrop: 0.3 }),
    thump(46, 0.35, 0.7, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    noise(520, 0.6, 0.45, { q: 1.5, attack: 0.2, delay: 0.04, role: 'tail' }),
    pluck(220, 0.6, 0.28, { delay: 0.1, bright: 900, role: 'tail' }),
    { ...click(3800, 0.25, { decay: 0.008, role: 'tail' }), repeat: 11, spread: 0.45, delay: 0.18 },
    click(2400, 0.5, { delay: 0.7 }),
    thump(68, 0.2, 1.0, { delay: 0.7, pitchDrop: 0.25 }),
    noise(2600, 0.2, 0.3, { q: 0.8, attack: 0.02, delay: 0.72, role: 'tail' }),
  ], 1.2, 9),
  /** Pralka, Reklamacja: a stack of forms stamped one after another, then REKLAMACJA PRZYJĘTA. */
  pralkaClaimUlt: combat([
    click(2800, 0.5),
    thump(90, 0.17, 0.95, { pitchDrop: 0.3 }),
    thump(50, 0.32, 0.65, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    { ...thump(78, 0.09, 0.5, { pitchDrop: 0.2, delay: 0.1 }), repeat: 6, spread: 0.45 },
    noise(1400, 0.5, 0.35, { q: 1, attack: 0.15, pitchDrop: -0.8, delay: 0.1, role: 'tail' }),
    { ...click(2200, 0.3, { decay: 0.01, role: 'tail' }), repeat: 9, spread: 0.5, delay: 0.12 },
    click(2200, 0.55, { delay: 0.76 }),
    thump(66, 0.2, 1.0, { delay: 0.76, pitchDrop: 0.25 }),
    noise(2400, 0.2, 0.3, { q: 0.8, attack: 0.02, delay: 0.78, role: 'tail' }),
  ], 1.2, 9),
  /** Konsultant, Przekazanie do działu: a handset lifted, a transfer click, PRZEKAZANO stamped on the form. */
  konsUlt: combat([
    click(2600, 0.55),
    pluck(1040, 0.08, 0.3, { delay: 0.01, bright: 4000, role: 'transient' }),
    thump(104, 0.16, 0.95, { delay: 0.02, pitchDrop: 0.3 }),
    thump(52, 0.3, 0.65, { delay: 0.02, pitchDrop: 0.1, role: 'sub' }),
    noise(800, 0.35, 0.4, { q: 1.5, attack: 0.02, pitchDrop: -3, delay: 0.1, role: 'tail' }),
    { ...click(3200, 0.25, { decay: 0.008, role: 'tail' }), repeat: 9, spread: 0.45, delay: 0.14 },
    click(2200, 0.55, { delay: 0.62 }),
    thump(80, 0.2, 1.0, { delay: 0.64, pitchDrop: 0.25 }),
    noise(1500, 0.18, 0.32, { q: 0.8, delay: 0.66, role: 'tail' }),
  ], 1.2, 9),
  /** Konsultant, Koniec kolejki: the calls dropped one by one, then ROZŁĄCZONO stamped. */
  konsUltQueue: combat([
    click(2800, 0.5),
    thump(100, 0.16, 0.95, { pitchDrop: 0.3 }),
    thump(50, 0.3, 0.65, { delay: 0.02, pitchDrop: 0.1, role: 'sub' }),
    { ...click(2000, 0.3, { decay: 0.01, role: 'tail' }), repeat: 8, spread: 0.5, delay: 0.1 },
    { ...thump(90, 0.08, 0.4, { pitchDrop: 0.2 }), repeat: 5, spread: 0.45, delay: 0.1 },
    noise(900, 0.4, 0.35, { q: 1.5, attack: 0.05, pitchDrop: 0.6, delay: 0.1, role: 'tail' }),
    click(2200, 0.55, { delay: 0.7 }),
    thump(78, 0.2, 1.0, { delay: 0.7, pitchDrop: 0.25 }),
    noise(1500, 0.18, 0.3, { q: 0.8, delay: 0.72, role: 'tail' }),
  ], 1.2, 9),
  /** Konsultant, Ankieta: the form laid, five boxes ticked, OCENIONO stamped. */
  konsUltSurvey: combat([
    click(2600, 0.5),
    thump(96, 0.17, 0.95, { pitchDrop: 0.3 }),
    thump(48, 0.3, 0.65, { delay: 0.02, pitchDrop: 0.1, role: 'sub' }),
    noise(2400, 0.2, 0.3, { q: 0.8, attack: 0.06, pitchDrop: 0.4, delay: 0.05, role: 'tail' }),
    { ...click(3600, 0.3, { decay: 0.008, role: 'tail' }), repeat: 5, spread: 0.4, delay: 0.25 },
    click(2300, 0.55, { delay: 0.78 }),
    thump(74, 0.2, 1.0, { delay: 0.8, pitchDrop: 0.25 }),
    noise(1300, 0.18, 0.3, { q: 0.8, delay: 0.82, role: 'tail' }),
  ], 1.2, 9),
  /** Pętlowiec, Zebranie wszystkich pętli: four arrivals one on another, five attendance ticks, OBECNI. */
  petlUlt: combat([
    click(2800, 0.5),
    thump(98, 0.17, 0.9, { pitchDrop: 0.3 }),
    thump(50, 0.3, 0.6, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    thump(94, 0.12, 0.6, { delay: 0.11, pitchDrop: 0.3 }),
    thump(90, 0.12, 0.55, { delay: 0.22, pitchDrop: 0.3 }),
    thump(86, 0.12, 0.5, { delay: 0.33, pitchDrop: 0.3 }),
    noise(1600, 0.3, 0.3, { q: 0.8, attack: 0.1, pitchDrop: 0.7, delay: 0.05, role: 'tail' }),
    { ...click(3600, 0.32, { q: 3, decay: 0.01, role: 'tail' }), repeat: 5, spread: 0.3, delay: 0.5 },
    click(2300, 0.5, { delay: 0.85 }),
    thump(74, 0.2, 1.0, { delay: 0.85, pitchDrop: 0.25 }),
  ], 1.2, 9),
  /** Kartograf, Mapa ostateczna: the ruler dragged across the sheet, the scale bar ticked off, ZATWIERDZONO DO DRUKU. */
  kartoUlt: combat([
    click(2200, 0.4),
    thump(108, 0.15, 0.9, { pitchDrop: 0.3 }),
    thump(54, 0.3, 0.6, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    noise(4000, 0.5, 0.3, { q: 1.4, attack: 0.04, pitchDrop: 0.5, delay: 0.04, role: 'tail' }),
    noise(120, 0.6, 0.4, { q: 3, attack: 0.1, role: 'body' }),
    { ...click(3400, 0.3, { q: 3, decay: 0.008, role: 'tail' }), repeat: 12, spread: 0.5, delay: 0.1 },
    click(2800, 0.5, { delay: 0.68 }),
    pluck(2600, 0.2, 0.2, { delay: 0.68, bright: 9000 }),
    thump(78, 0.2, 1.0, { delay: 0.69, pitchDrop: 0.25 }),
  ], 1.2, 9),
  /** Nalesnik, Decyzja Komisji: a committee gavel, a dwarf planet settling on the form, PLANETA KARŁOWATA. */
  nalesUlt: combat([
    click(2000, 0.5),
    thump(86, 0.2, 1.0, { pitchDrop: 0.3 }),
    thump(46, 0.45, 0.8, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    pluck(90, 0.2, 0.6, { delay: 0.01, bright: 600, role: 'body' }),
    pluck(180, 1.0, 0.3, { delay: 0.015, bright: 900, role: 'tail' }),
    noise(300, 0.5, 0.35, { q: 0.8, attack: 0.3, pitchDrop: 0.6, delay: 0.1, role: 'tail' }),
    click(2200, 0.5, { delay: 0.55 }),
    thump(68, 0.2, 1.0, { delay: 0.55, pitchDrop: 0.25 }),
    thump(44, 0.4, 0.7, { delay: 0.552, pitchDrop: 0.1, role: 'sub' }),
    { ...noise(3600, 0.012, 0.28, { q: 1.2, role: 'tail' }), repeat: 8, spread: 0.3, delay: 0.58 },
  ], 1.2, 9),

  /** Nalesnik, Zderzenie: a long heavy roll through the crowd, the crater, UDERZENIE. */
  nalesCollide: combat([
    click(1900, 0.5),
    thump(82, 0.2, 1.0, { pitchDrop: 0.3 }),
    thump(46, 0.4, 0.7, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    noise(100, 0.55, 0.7, { q: 2, attack: 0.04, delay: 0.02, role: 'body' }),
    { ...thump(70, 0.08, 0.5, { pitchDrop: 0.15, delay: 0.1 }), repeat: 6, spread: 0.45 },
    noise(1000, 0.5, 0.3, { q: 0.8, attack: 0.1, pitchDrop: 0.5, delay: 0.1, role: 'tail' }),
    click(2200, 0.55, { delay: 0.7 }),
    thump(62, 0.22, 1.0, { delay: 0.7, pitchDrop: 0.25 }),
    noise(2400, 0.15, 0.3, { q: 0.9, delay: 0.72, role: 'tail' }),
  ], 1.2, 9),
  /** Nalesnik, Pelnia: three plucked moons ringing in turn, widening, PELNIA. */
  nalesFull: combat([
    click(2200, 0.5),
    thump(84, 0.18, 0.95, { pitchDrop: 0.3 }),
    thump(46, 0.4, 0.7, { delay: 0.002, pitchDrop: 0.1, role: 'sub' }),
    pluck(90, 0.25, 0.6, { delay: 0.01, bright: 600, role: 'body' }),
    pluck(180, 0.9, 0.3, { delay: 0.12, bright: 900, role: 'tail' }),
    pluck(135, 0.9, 0.3, { delay: 0.26, bright: 900, role: 'tail' }),
    pluck(270, 0.8, 0.25, { delay: 0.4, bright: 1200, role: 'tail' }),
    noise(300, 0.55, 0.3, { q: 0.8, attack: 0.3, pitchDrop: -0.5, delay: 0.1, role: 'tail' }),
    click(2300, 0.5, { delay: 0.7 }),
    thump(66, 0.2, 1.0, { delay: 0.7, pitchDrop: 0.25 }),
    thump(44, 0.4, 0.7, { delay: 0.702, pitchDrop: 0.1, role: 'sub' }),
  ], 1.2, 9),

  // ---------- flavours: laid over hit / crit / kill by the enemy family ----------
  /** Devices clank: inharmonic metal. */
  flavDevice: light([
    noise(1150, 0.12, 0.3, { q: 14, role: 'tail' }),
    noise(1750, 0.09, 0.22, { q: 16, delay: 0.004, role: 'tail' }),
    noise(2630, 0.07, 0.16, { q: 18, delay: 0.008, role: 'tail' }),
    click(5200, 0.25),
  ], 0.04, 4),
  /** Notifications ping, dry and damped: never a chat-app bell. */
  flavNotice: light([
    pluck(1480, 0.075, 0.38, { bright: 7500 }),
    pluck(2210, 0.05, 0.16, { delay: 0.012, bright: 7500 }),
  ], 0.04, 4),
  /** An attack that found nothing: a sheet swished through the air, a dry flick, no body. */
  enemyMiss: light([
    noise(2200, 0.09, 0.3, { q: 0.8, attack: 0.025, pitchDrop: 0.55 }),
    click(3100, 0.18, { delay: 0.05, decay: 0.006, role: 'tail' }),
  ], 0.12, 1),
  /** An off-topic remark: a margin mark scratched, then a dry low tick (a damped pluck, never a chat-app ping). */
  offTopic: light([
    click(3300, 0.34),
    noise(1900, 0.07, 0.3, { q: 1.4, delay: 0.01, pitchDrop: 0.3 }),
    pluck(520, 0.09, 0.3, { delay: 0.03, bright: 2400 }),
    thump(150, 0.07, 0.24, { delay: 0.03, pitchDrop: 0.25, role: 'tail' }),
  ], 0.12, 2),
  /** Gwiazdki: a five-stroke star scribbled quickly, then one small dry tap. */
  starsPickup: light([
    { ...click(4600, 0.26, { q: 2, decay: 0.007 }), repeat: 5, spread: 0.12 },
    pluck(1960, 0.06, 0.26, { delay: 0.13, bright: 6500 }),
    thump(130, 0.05, 0.22, { delay: 0.13, pitchDrop: 0.2, role: 'tail' }),
  ], 0.05, 2),
  /** A named elite is entered in the register: a typewriter key, a rubber stamp, a ruler rapped once. */
  eliteNamed: combat([
    click(3900, 0.5),
    noise(1250, 0.04, 0.34, { q: 2, delay: 0.002 }),
    thump(84, 0.15, 0.85, { delay: 0.09, pitchDrop: 0.35 }),
    noise(650, 0.05, 0.3, { delay: 0.09, q: 1 }),
    pluck(330, 0.12, 0.3, { delay: 0.15, bright: 2800 }),
  ], 0.3, 6),
  /** A named elite falls: three strokes with weight, the register struck through (a long scribble tail). */
  eliteSlain: combat([
    click(4000, 0.55),
    noise(3000, 0.07, 0.55, { q: 1.2, pitchDrop: 0.45 }),
    thump(92, 0.15, 1.0, { pitchDrop: 0.4 }),
    thump(50, 0.12, 0.55, { delay: 0.004, pitchDrop: 0.1, role: 'sub' }),
    thump(78, 0.17, 1.0, { delay: 0.14, pitchDrop: 0.4 }),
    noise(2600, 0.08, 0.5, { q: 1.2, delay: 0.14, pitchDrop: 0.5 }),
    thump(62, 0.2, 1.0, { delay: 0.28, pitchDrop: 0.35 }),
    thump(46, 0.3, 0.6, { delay: 0.284, pitchDrop: 0.1, role: 'sub' }),
    noise(700, 0.06, 0.4, { delay: 0.28, q: 1 }),
    { ...noise(5000, 0.016, 0.24, { q: 2.5, delay: 0.34, role: 'tail' }), repeat: 20, spread: 0.45 },
  ], 0.2, 8),
  /** Generated beasts: dotted lines, granular ticks. */
  flavBeast: light([
    { ...click(3400, 0.34, { q: 3, decay: 0.006, role: 'tail' }), repeat: 10, spread: 0.13 },
    { ...click(1300, 0.2, { q: 3, decay: 0.008, role: 'tail' }), repeat: 5, spread: 0.1, delay: 0.02 },
  ], 0.04, 4),
  // ---------- office devices, the narada, the instances ----------
  /** A shelf goes over: the creak while it tips, the board on the floor, then the files after it. */
  shelfFall: combat([
    { ...noise(420, 0.05, 0.3, { q: 7, pitchDrop: -0.3, attack: 0.01 }), repeat: 4, spread: 0.26 },
    noise(1500, 0.06, 0.6, { q: 0.8, delay: 0.38 }),
    thump(66, 0.2, 1.1, { delay: 0.38, pitchDrop: 0.4 }),
    thump(44, 0.3, 0.7, { delay: 0.385, pitchDrop: 0.1, role: 'sub' }),
    { ...noise(2400, 0.03, 0.34, { q: 1.4, delay: 0.42, role: 'tail' }), repeat: 11, spread: 0.36 },
  ], 0.3, 8),
  /** The number dispenser: paper torn off, and the one-tone bell every queue knows. */
  queueBell: light([
    noise(3400, 0.05, 0.3, { q: 1.4, attack: 0.01 }),
    pluck(784, 0.5, 0.42, { delay: 0.09, bright: 5200 }),
    pluck(622, 0.7, 0.36, { delay: 0.3, bright: 4600 }),
  ], 0.3, 6),
  /** The copier: the lamp travels there and back, a sheet comes out. */
  copier: light([
    noise(520, 0.34, 0.26, { q: 3, attack: 0.09, pitchDrop: -0.7, role: 'tail' }),
    noise(900, 0.3, 0.22, { q: 3, attack: 0.05, pitchDrop: 0.5, delay: 0.36, role: 'tail' }),
    click(2300, 0.4, { delay: 0.7 }),
    noise(2700, 0.12, 0.26, { q: 0.9, attack: 0.02, pitchDrop: 0.4, delay: 0.7 }),
  ], 0.3, 6),
  /** The shredder: a motor of grains that bites, and strips falling out of it. */
  shredder: combat([
    click(2100, 0.4),
    thump(74, 0.18, 0.8, { pitchDrop: 0.2 }),
    { ...noise(240, 0.04, 0.5, { q: 2.4, role: 'body' }), repeat: 34, spread: 1.1 },
    { ...noise(3100, 0.022, 0.3, { q: 2, role: 'tail', delay: 0.05 }), repeat: 40, spread: 1.3 },
  ], 0.4, 7),
  /** The pneumatic post: a cough of air, the capsule in the pipe, the flap. */
  tubePost: light([
    noise(700, 0.24, 0.42, { q: 1.1, attack: 0.02, pitchDrop: -1.6 }),
    { ...click(1500, 0.24, { q: 3, decay: 0.008, role: 'tail' }), repeat: 5, spread: 0.2, delay: 0.05 },
    thump(120, 0.09, 0.5, { delay: 0.27, pitchDrop: 0.3 }),
    click(2600, 0.36, { delay: 0.28 }),
  ], 0.2, 6),
  /** A point of the agenda: the chair raps the table once. */
  gavel: light([
    click(1700, 0.42),
    thump(118, 0.1, 0.75, { pitchDrop: 0.25 }),
    pluck(196, 0.12, 0.3, { bright: 1800 }),
  ], 0.15, 6),
  /** The case goes up an instance: two raps and a bell over them. `rate` rises with the court. */
  instanceUp: light([
    thump(110, 0.09, 0.6, { pitchDrop: 0.2 }),
    thump(140, 0.09, 0.7, { pitchDrop: 0.2, delay: 0.1 }),
    pluck(587, 0.6, 0.4, { delay: 0.1, bright: 5200 }),
    pluck(880, 0.7, 0.3, { delay: 0.17, bright: 6000 }),
  ], 0.2, 6),
  /** Sent back for reconsideration: the same bell let down, and a page thrown on the pile. */
  sentBack: light([
    pluck(440, 0.3, 0.34, { bright: 2600, pitchDrop: 0.2 }),
    noise(900, 0.12, 0.3, { q: 1, delay: 0.08, pitchDrop: 0.4 }),
    thump(96, 0.09, 0.5, { delay: 0.1, pitchDrop: 0.3 }),
  ], 0.2, 5),
} satisfies Record<string, Recipe>;

// Level calibration (levels.ts) is applied here so the recipes above stay readable.
for (const [name, trim] of Object.entries(TRIMS)) {
  const r = (RECIPES as Record<string, Recipe>)[name];
  if (r) r.trim = trim;
}

export type SfxName = keyof typeof RECIPES;
export const SFX_NAMES = Object.keys(RECIPES) as SfxName[];

export const FAMILY_FLAVOUR = {
  urzadzenia: 'flavDevice',
  powiadomienia: 'flavNotice',
  wygenerowane: 'flavBeast',
} as const satisfies Record<string, SfxName>;

/** Total length of a recipe in seconds. */
export function recipeLength(r: Recipe): number {
  let end = 0;
  for (const l of r.layers) {
    const grains = l.repeat ? (l.spread ?? 0) : 0;
    end = Math.max(end, (l.delay ?? 0) + grains + l.attack + l.decay);
  }
  return end;
}

/** The layers that make the body: a thump or a low pluck between 60 and 140 Hz that lasts 80-200 ms. */
export function bodyLayers(r: Recipe): Layer[] {
  return r.layers.filter(
    (l) =>
      l.role === 'body' &&
      ((l.kind === 'thump' || l.kind === 'pluck') && l.freq >= 60 && l.freq <= 140 && l.decay >= 0.08 && l.decay <= 0.2 ||
        (l.kind === 'noise' && l.freq >= 60 && l.freq <= 140)),
  );
}

/** Problems with a recipe, as text; empty when it follows DESIGN 14. */
export function validateRecipe(name: string, r: Recipe): string[] {
  const bad: string[] = [];
  if (r.layers.length === 0) bad.push(`${name}: no layers`);
  if (r.combat) {
    if (bodyLayers(r).length === 0) bad.push(`${name}: combat sound without a body layer`);
    if (!r.layers.some((l) => l.role === 'transient')) bad.push(`${name}: no transient`);
  }
  for (const l of r.layers) {
    if (l.kind === 'sine' && name !== 'holdBeep' && name !== 'konsBeep' && name !== 'botOn') bad.push(`${name}: raw sine outside the hold beep`);
    if (!(l.decay > 0) || l.attack < 0 || l.gain <= 0 || l.gain > 1.2) bad.push(`${name}: bad envelope or gain`);
    if (l.kind === 'sine' && (l.freq < 300 || l.freq > 3400)) bad.push(`${name}: sine outside the telephone band`);
  }
  return bad;
}
