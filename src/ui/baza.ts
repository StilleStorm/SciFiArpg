import { t } from '../i18n';
import { describeMeta, downloadArchive, parseArchive, pickArchive } from '../save/export';
import type { MetaState } from '../save/save';
import { answered, RULINGS_ALL, toRulings } from '../world/rulings';
import { rosterStore } from './rosterStore';
import { h } from './dom';
import { openPopup, type Popup } from './popup';
import { createRulings } from './rulings';
import { createSheet, type Sheet } from './sheet';
import './base.css';

export interface BazaHandlers {
  /** "Nowe zgłoszenie": the ticket form opens as a sheet over the base. */
  onNewTicket(): void;
  /** "Wróć do zgłoszenia": back through the service tunnel into the held run (only offered while a run is held). */
  onReturn?(): void;
  /** An archive file was read and the player confirmed: this save replaces the stored one (main.ts saves and applies it). */
  onImport?(meta: MetaState): void;
  /** The sheet was closed with "Zamknij". */
  onClose(): void;
}

/** The ticket that waits on its page while the player is in the base (world/tunnel.ts, main.ts). */
export interface TunnelWait {
  number: number;
  /** 1-based page number. */
  page: number;
}

export interface Baza {
  /** The desk sheet over the base page: profile, the open quest note, "Nowe zgłoszenie" (the history is on the notice board). */
  open(meta: MetaState): void;
  close(): void;
  isOpen(): boolean;
  /** While a run is held the desk offers the return line and does not offer the bookmark (it is the same ticket); null clears it. */
  setTunnel(wait: TunnelWait | null): void;
}

/** The desk of the Asystent: the case file, resume line and the new ticket, as a sheet that scrolls in its own area (portrait and landscape). */
export function createBaza(root: HTMLElement, handlers: BazaHandlers): Baza {
  let sheet: Sheet | null = null;
  let waiting: TunnelWait | null = null;
  let current: MetaState | null = null;
  let confirm: Popup | null = null;
  const rulings = createRulings(root);

  const exportFile = (): void => {
    if (!current) return;
    sheet?.note(t(downloadArchive(current) ? 'screens.baza.exportDone' : 'screens.baza.exportFailed'));
  };
  const importFile = async (): Promise<void> => {
    const text = await pickArchive();
    if (text === null || !sheet) return;
    const res = parseArchive(text);
    if (!res.ok) {
      sheet.note(t(res.reason === 'newer' ? 'screens.baza.importNewer' : 'screens.baza.importBadFile'));
      return;
    }
    const info = describeMeta(res.meta);
    confirm?.close();
    confirm = openPopup(root, {
      title: t('screens.baza.importTitle'),
      body: [t('screens.baza.importBody', { hero: info.hero ? t(`screens.profile.${info.hero}`) : t('screens.baza.noHero'), level: info.level, tickets: info.tickets })],
      buttons: [
        {
          label: t('screens.baza.importConfirm'),
          onClick: () => {
            confirm?.close();
            handlers.onImport?.(res.meta);
            sheet?.note(t('screens.baza.importDone'));
          },
        },
        { label: t('screens.baza.importCancel'), quiet: true, onClick: () => confirm?.close() },
      ],
    });
  };
  const archiveLine = (label: string, note: string, id: string, onTap: () => void): HTMLElement => {
    const row = h('div', 'trow archive-row');
    const btn = h('button', 'link-btn', label);
    btn.type = 'button';
    btn.dataset['desk'] = id;
    btn.addEventListener('click', onTap);
    row.append(h('label', '', note), btn);
    return row;
  };

  const render = (meta: MetaState): void => {
    if (!sheet) return;
    current = meta;
    const scroll = sheet.scroll;
    scroll.replaceChildren();
    const heroName = meta.heroId ? t(`screens.profile.${meta.heroId}`) : t('screens.baza.noHero');

    const caseName = rosterStore().activeName();
    const file = h('div', 'trow');
    file.append(h('label', '', t('screens.baza.case')), h('span', 'tval', caseName ? t('screens.baza.caseNo', { name: caseName }) : t('screens.baza.noHero')));
    const profile = h('div', 'trow');
    profile.append(h('label', '', t('screens.baza.hero')), h('span', 'tval', heroName));
    const stars = h('div', 'trow');
    stars.append(h('label', '', t('screens.baza.gwiazdki')), h('span', 'tval', String(meta.character?.gwiazdki ?? 0)));

    const left = h('div', 'desk-col desk-col-a');
    const right = h('div', 'desk-col desk-col-b');
    if (waiting) {
      const back = h('button', 'resume-btn tunnel-return', t('screens.baza.tunnelReturn'));
      back.type = 'button';
      back.addEventListener('click', () => handlers.onReturn?.());
      const block = h('div', 'resume-line tunnel-line');
      block.append(h('p', 'tunnel-wait', t('screens.baza.tunnelWaiting', { number: waiting.number, page: waiting.page })), back, h('p', 'resume-note', t('screens.baza.tunnelNote')));
      left.append(block);
    }
    const mark = waiting ? undefined : meta.bookmark;
    if (mark) {
      // the unfinished ticket is the open quest: the exit of the base leads into it, no button needed (S11a)
      const block = h('div', 'resume-line open-line');
      block.append(h('p', 'tunnel-wait', t('screens.base.deskOpen', { number: mark.ticketNumber })), h('p', 'resume-note', t('screens.base.deskOpenNote', { planet: mark.planetName, page: mark.pageIndex + 1 })));
      left.append(block);
    }
    const archive = h('div', 'archive');
    archive.append(
      h('h3', 'archive-title', t('screens.baza.archive')),
      archiveLine(t('screens.baza.archiveExport'), t('screens.baza.archiveExportNote'), 'export', exportFile),
      archiveLine(t('screens.baza.archiveImport'), t('screens.baza.archiveImportNote'), 'import', () => void importFile()),
    );
    const book = toRulings(meta['rulings']);
    const law = h('button', 'desk-rulings');
    law.type = 'button';
    law.dataset['desk'] = 'rulings';
    const words = h('span');
    words.append(h('strong', '', t('rulings.title')), h('em', '', t('rulings.deskNote', { n: answered(book), all: RULINGS_ALL })));
    law.append(h('b', '', '§'), words);
    law.addEventListener('click', () => rulings.open(book));
    left.prepend(law);
    right.append(file, profile, stars);
    const desk = h('div', 'desk');
    desk.append(...(left.childElementCount > 0 ? [left, right] : [right]));
    desk.classList.toggle('two', left.childElementCount > 0);
    desk.append(archive);
    scroll.append(desk);

    // the action is pinned under the scrolling area, so a long desk never pushes it off the page
    sheet.el.querySelector('.desk-actions')?.remove();
    const actions = h('div', 'desk-actions');
    const fresh = h('button', 'start', t('screens.baza.newTicket'));
    fresh.type = 'button';
    fresh.addEventListener('click', () => {
      if (!mark) return handlers.onNewTicket();
      // dropping the open quest is asked first
      confirm?.close();
      confirm = openPopup(root, {
        title: t('screens.base.dropTitle'),
        body: [t('screens.base.dropBody', { number: mark.ticketNumber })],
        buttons: [
          {
            label: t('screens.base.dropConfirm'),
            onClick: () => {
              confirm?.close();
              handlers.onNewTicket();
            },
          },
          { label: t('screens.base.dropCancel'), quiet: true, onClick: () => confirm?.close() },
        ],
      });
    });
    actions.append(fresh);
    scroll.after(actions);
  };

  return {
    open(meta) {
      sheet?.remove();
      sheet = createSheet(root, { title: t('screens.base.deskTitle'), sub: t('screens.baza.agency'), onClose: handlers.onClose });
      sheet.el.classList.add('desk-sheet');
      sheet.note(t('screens.base.deskNote'));
      render(meta);
    },
    close() {
      confirm?.close();
      rulings.close();
      sheet?.remove();
      sheet = null;
    },
    isOpen: () => sheet !== null,
    setTunnel(wait) {
      waiting = wait;
    },
  };
}
