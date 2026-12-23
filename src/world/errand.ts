/**
 * "Teraz" (DESIGN 4.1): the one thing worth doing in the base now, so that nobody has to work the street out. A stand that has just been
 * opened comes first, then what waits to be fetched or paid, then the way out. Pure.
 */
import { type TappableStation } from './base';
import { isOpen } from './features';
import { isReady } from './quests';
import type { RunState } from './run';

export interface Errand {
  /** The stand to go to, or the way out. */
  to: TappableStation | 'go';
  /** i18n key of the sentence. */
  key: string;
  vars?: Record<string, number>;
}

/** Parcels that lie at the base's paczkomat. */
export const parcelsHere = (s: Pick<RunState, 'player'>): number => (s.player.awizos ?? []).filter((a) => a.page === 0).length;
/** Side tickets that are done and wait to be reported. */
export const readyTickets = (s: Pick<RunState, 'quests'>): number => {
  const q = s.quests;
  return q ? q.active.filter((a) => isReady(q, a.id)).length : 0;
};

export function errandOf(s: RunState): Errand {
  const fresh = s.unseen?.[0];
  if (fresh) return { to: fresh, key: `screens.base.errand.open.${fresh}` };
  const ready = readyTickets(s);
  if (ready > 0 && isOpen(s, 'tablica')) return { to: 'tablica', key: 'screens.base.errand.ready', vars: { count: ready } };
  const parcels = parcelsHere(s);
  if (parcels > 0 && isOpen(s, 'paczkomat')) return { to: 'paczkomat', key: 'screens.base.errand.parcels', vars: { count: parcels } };
  if (s.pageIndex > 0) return { to: 'go', key: 'screens.base.errand.resume', vars: { page: s.pageIndex + 1 } };
  return { to: 'go', key: (s.campaign?.closed.length ?? 0) === 0 ? 'screens.base.errand.first' : 'screens.base.errand.go' };
}
