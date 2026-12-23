/**
 * When the save is written (DESIGN 4.1, save like Diablo 3). The character and the bookmark go to storage at every page
 * turn, on pause, on Zakończ (main calls `save()`), and when the app is hidden during a run. When the ticket ends,
 * `settleRun` files it in the Historia, writes the character one last time and tears the bookmark up.
 * The functions on the meta state are pure; `bindAutosave` is the only part that listens to anything.
 */
import type { Bus } from '../core/events';
import { bookmarkAllowed } from '../world/base';
import { mergeRulings, toRulings } from '../world/rulings';
import type { RunState } from '../world/run';
import { bookmarkOf } from './bookmark';
import { serializeCharacter } from './character';
import { recordRun } from './history';
import type { MetaState, RunOutcome } from './save';

/** The meta state with the character as the run has it now. The applicant of a daily ticket is nobody's character: the file stays as it was. */
export const withCharacter = (meta: MetaState, s: RunState): MetaState => (s.daily ? meta : { ...meta, character: serializeCharacter(s), ...(s.rulings ? { rulings: mergeRulings(toRulings(meta['rulings']), s.rulings) } : {}) });

/**
 * The meta state with a bookmark of the run as it stands. Only the run proper is bookmarked: in the base page of a
 * planet there is nothing to come back to, so the bookmark that is there (a ticket left unfinished) stays as it was.
 */
export const withBookmark = (meta: MetaState, s: RunState): MetaState => (bookmarkAllowed(s) && !s.daily ? { ...meta, bookmark: bookmarkOf(s) } : meta);

/** The meta state without a bookmark (the ticket ended). */
export function withoutBookmark(meta: MetaState): MetaState {
  const next = { ...meta };
  delete next.bookmark;
  return next;
}

/** A ticket that is over, won or lost for good: Historia entry, the character kept as it ended, no bookmark. */
export function settleRun(meta: MetaState, s: RunState, outcome: RunOutcome): MetaState {
  if (s.daily) return meta; // its score is entered elsewhere (world/daily.ts); no Historia, no character, the bookmark of the real ticket stays
  const filed = recordRun(meta, {
    number: s.ticket.number,
    planet: s.ticket.planet,
    clause: s.ticket.lawId,
    outcome,
    kills: s.kills,
    pages: s.pageIndex + 1,
    total: s.pageCount,
  });
  return withoutBookmark(withCharacter(filed, s));
}

/** A run can be written down only while it is alive: a dead player's state is not a place to resume from. */
export const savable = (s: RunState | null): s is RunState => s !== null && s.status !== 'dead' && s.player.hp > 0;

export interface AutosaveDeps {
  bus: Bus;
  getState(): RunState | null;
  getMeta(): MetaState;
  /** Take the new meta state and write it to storage (main.ts). */
  commit(next: MetaState): void;
  /** True while the run screen is up. */
  inRun(): boolean;
  /** Where `visibilitychange` comes from; the page's document by default. */
  doc?: Pick<Document, 'addEventListener' | 'removeEventListener' | 'hidden'> | null;
}

export interface Autosave {
  /** Write the character and the bookmark now. Returns false when there is no living run to write. */
  save(): boolean;
  unbind(): void;
}

/**
 * A Zgłoszenie shows its form six seconds before `run:ended` files it; in those seconds nothing is savable, so the
 * bookmark of the last page turn would survive a reload and the closed ticket could be resumed (Q2-102). The bookmark is
 * torn up the moment the death is decided. This listener must run after the hero layer's `player:died` (heroes/layer.ts,
 * registered by createGame before main binds the autosave): Pętla and Zawieszenie have respawned the player by then
 * (racja full) and keep their bookmark; only a Zgłoszenie (or a death with no hero layer) leaves racja at 0 or below.
 */
function tearUpOnZgloszenie(deps: AutosaveDeps): void {
  const s = deps.getState();
  if (!deps.inRun() || s === null || s.daily || s.player.hp > 0) return;
  const meta = deps.getMeta();
  if (meta.bookmark) deps.commit(withoutBookmark(meta));
}

export function bindAutosave(deps: AutosaveDeps): Autosave {
  const save = (): boolean => {
    const s = deps.getState();
    if (!deps.inRun() || !savable(s) || s.daily) return false;
    deps.commit(withBookmark(withCharacter(deps.getMeta(), s), s));
    if (bookmarkAllowed(s)) deps.bus.emit('run:bookmarked', { pageIndex: s.pageIndex });
    return true;
  };
  const offs = [
    deps.bus.on('page:entered', () => void save()),
    deps.bus.on('game:paused', (e) => {
      if (e.paused) save();
    }),
    deps.bus.on('player:died', () => tearUpOnZgloszenie(deps)),
  ];
  const doc = deps.doc === undefined ? (typeof document === 'undefined' ? null : document) : deps.doc;
  const onVisibility = (): void => {
    if (doc?.hidden) save();
  };
  doc?.addEventListener('visibilitychange', onVisibility);
  return {
    save,
    unbind() {
      for (const off of offs) off();
      doc?.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
