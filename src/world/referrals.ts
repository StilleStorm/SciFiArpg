/**
 * Skierowania (DESIGN 4 "Skierowania"): at the corner of a page the applicant chooses which department the case goes through. Three cards,
 * each a promise and its price; the next page is made to match. The rolls come from the ticket's seed, so a daily ticket offers the
 * same cards to everybody.
 */
import type { Bus } from '../core/events';
import { spawnElite, spawnSpot } from '../enemies/spawn';
import { t } from '../i18n';
import { dropGuaranteed } from '../systems/loot';
import { HELD_CAP } from '../systems/recovery';
import { grantSeal, SEAL_IDS } from './content';
import { placeDevices } from './devices';
import { placeMeeting } from './meeting';
import { placeContent, type Page } from './pages';
import type { RunState } from './run';
import { flood, reached } from './zones';

export const REFERRAL_IDS = ['stolowka', 'skrot', 'zaopatrzenie', 'szkolenie', 'tajna', 'kasa', 'narada', 'kontrola', 'zaleglosci'] as const;
export type ReferralId = (typeof REFERRAL_IDS)[number];

export interface ReferralDef {
  /** 0 a breather, 1 a gain with a price, 2 trouble worth having. */
  risk: 0 | 1 | 2;
  /** Factor on the number of enemies. */
  crowd: number;
  /** Factors on what a kill gives. */
  xp?: number;
  loot?: number;
  /** May lead to the boss's page. */
  boss?: true;
}

export const REFERRALS: Record<ReferralId, ReferralDef> = {
  stolowka: { risk: 0, crowd: 1, boss: true },
  skrot: { risk: 0, crowd: 0.5 },
  zaopatrzenie: { risk: 0, crowd: 1, boss: true },
  szkolenie: { risk: 1, crowd: 1.2, boss: true },
  tajna: { risk: 1, crowd: 1.3 },
  kasa: { risk: 1, crowd: 1 },
  narada: { risk: 2, crowd: 0.85 },
  kontrola: { risk: 2, crowd: 1 },
  zaleglosci: { risk: 2, crowd: 1.6, xp: 1.6, loot: 1.6 },
};
/** kasa: gwiazdki a kill pays, and the share of racja the fee takes. */
export const KASA_STARS = 2;
export const KASA_FEE = 0.2;
/** szkolenie: how long the two stamps hold, seconds. */
export const TRAINING_S = 90;

export interface Referral {
  id: ReferralId;
  /** The page it is for. */
  page: number;
  /** kontrola: enemies that carry something certain. */
  carry?: number[];
  done?: true;
}

export interface Offer {
  to: number;
  ids: ReferralId[];
}

/** The referral that holds on the page the run is on. */
export const referralOf = (s: Pick<RunState, 'referral' | 'pageIndex'>): Referral | null => (s.referral && s.referral.page === s.pageIndex ? s.referral : null);
export const crowdMul = (s: RunState): number => REFERRALS[referralOf(s)?.id ?? 'stolowka'].crowd;
export const referralXp = (s: RunState): number => { const r = referralOf(s); return r ? (REFERRALS[r.id].xp ?? 1) : 1; };
export const referralLoot = (s: RunState): number => { const r = referralOf(s); return r ? (REFERRALS[r.id].loot ?? 1) : 1; };

/** One card of each risk, never the one chosen last while another is left; before the boss, the ones that help there. */
export function offerFor(s: Pick<RunState, 'rng' | 'pageCount' | 'referral' | 'pages'>, to: number): ReferralId[] {
  const r = s.rng.fork(`skierowanie ${to}`);
  if (to >= s.pageCount - 1) return REFERRAL_IDS.filter((id) => REFERRALS[id].boss);
  return ([0, 1, 2] as const).map((risk) => {
    const page = s.pages[to];
    // a page whose rooms cannot hold the table is not promised a narada (the same roll lays it when the card is chosen)
    const seats = page !== undefined && !page.meeting && placeMeeting(s.rng.fork(`wydzial ${to}`), { ...page });
    const all = REFERRAL_IDS.filter((id) => REFERRALS[id].risk === risk && (id !== 'narada' || seats));
    const rest = all.filter((id) => id !== s.referral?.id);
    return r.pick(rest.length > 0 ? rest : all);
  });
}

/** Ask at the corner. False when the ticket goes straight on (no routing on this run). */
export function askReferral(s: RunState, bus: Bus, to: number): boolean {
  if (!s.routing || s.plan?.kind === 'final' || to >= s.pageCount || s.offer) return false;
  s.offer = { to, ids: offerFor(s, to) };
  s.modal = 'skierowanie';
  s.player.target = null;
  bus.emit('referral:ask');
  return true;
}

function teczki(s: RunState, page: Page, want: number): void {
  const r = s.rng.fork(`teczki ${page.index}`);
  const solid = page.obstacles.flatMap((o) => o.colliders);
  const can = flood(solid, page.w, page.h, page.inset, page.entry);
  const list = (page.content ??= []);
  for (let i = 0, id = page.index * 100 + 40; i < 8 && want > 0; i++) {
    const more = placeContent(r, { index: page.index, last: true, obstacles: page.obstacles, entry: page.entry, exit: page.exit, w: page.w, h: page.h, zones: page.zones.filter((z) => z.order > 0 || z.kind === 'side'), reach: (p) => reached(can, p) });
    for (const c of more) {
      if (c.kind !== 'teczka' || want <= 0 || list.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 120)) continue;
      list.push({ ...c, id: id++ });
      want--;
    }
  }
}

/** The card is chosen: the next page is made ready and the sheet turns. */
export function pickReferral(s: RunState, bus: Bus, id: ReferralId): boolean {
  const o = s.offer;
  const page = o ? s.pages[o.to] : undefined;
  if (s.modal !== 'skierowanie' || !o || !page || !o.ids.includes(id)) return false;
  const p = s.player;
  s.referral = { id, page: o.to };
  const r = s.rng.fork(`wydzial ${o.to}`);
  switch (id) {
    case 'stolowka':
      p.hp = p.hpMax;
      if ((p.potwierdzenia ?? 0) < HELD_CAP) p.potwierdzenia = (p.potwierdzenia ?? 0) + 1;
      page.content = (page.content ?? []).filter((c) => c.kind !== 'teczka' || c.key === true);
      break;
    case 'zaopatrzenie':
      placeDevices(r, page, 4);
      page.content = (page.content ?? []).filter((c) => c.kind !== 'teczka' || c.key === true);
      break;
    case 'tajna':
      teczki(s, page, 3);
      break;
    case 'narada':
      placeMeeting(r, page);
      break;
    case 'kasa':
      p.hp = Math.max(1, p.hp - p.hpMax * KASA_FEE);
      break;
    default:
      break;
  }
  delete s.offer;
  s.modal = null;
  bus.emit('referral:picked', { id, to: o.to });
  s.turning = true;
  bus.emit('page:turn', { from: s.pageIndex, to: o.to });
  return true;
}

/** Once the page is entered and filled: what the department adds to it. */
export function settleReferral(s: RunState, bus: Bus): void {
  const ref = referralOf(s);
  if (!ref || ref.done) return;
  ref.done = true;
  bus.emit('footnote', { text: t(`world.referral.${ref.id}.note`) });
  if (ref.id === 'szkolenie') {
    const r = s.rng.fork(`pieczecie ${s.pageIndex}`);
    const a = r.pick(SEAL_IDS);
    const b = r.pick(SEAL_IDS.filter((x) => x !== a));
    for (const seal of [a, b]) {
      const buff = grantSeal(s, bus, seal);
      buff.remaining = TRAINING_S;
      buff.total = TRAINING_S;
    }
  }
  if (ref.id === 'kontrola') {
    ref.carry = [];
    for (let i = 0; i < 2; i++) {
      const at = spawnSpot(s, 500, 160);
      const e = at ? spawnElite(s, s.ticket.family, at, undefined, { pack: false }) : null;
      if (e) ref.carry.push(e.id);
    }
  }
}

/** What a kill gives under the referral: the certain thing an inspector carried, the gwiazdki of the cash desk. */
export function bindReferrals(bus: Bus, getState: () => RunState | null): () => void {
  return bus.on('enemy:died', (e) => {
    const s = getState();
    const ref = s ? referralOf(s) : null;
    if (!s || !ref || e.callsBack) return;
    if (ref.id === 'kasa') s.player.gwiazdki += KASA_STARS;
    if (ref.carry?.includes(e.id)) dropGuaranteed(s, e.x, e.y, 'nietypowy');
  });
}
