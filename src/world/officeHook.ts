/** Test hook for devices, the narada and the referrals (window.__game.office). */
import type { Bus } from '../core/events';
import { devicesOf, useDevice, type Device, type DeviceId } from './devices';
import { MEETING } from './meeting';
import { askReferral, pickReferral, REFERRAL_IDS, type ReferralId } from './referrals';
import type { RunState } from './run';

export interface OfficeHook {
  devices(): { id: number; kind: DeviceId; x: number; y: number; state: Device['state'] }[];
  /** Stand a device `dx`, `dy` from the hero and draw it; returns its id. */
  put(kind: DeviceId, dx?: number, dy?: number): number | null;
  use(id: number): boolean;
  /** Lay the table of a narada `dx`, `dy` from the hero. */
  meeting(dx?: number, dy?: number): boolean;
  meetingState(): { phase: string; point: number; left: number } | null;
  /** Ask at the corner now; with `ids`, these cards. */
  ask(ids?: ReferralId[]): boolean;
  pick(id: ReferralId): boolean;
  readonly referrals: readonly ReferralId[];
}

export function createOfficeHook(getState: () => RunState | null, bus: Bus): OfficeHook {
  const live = (): RunState | null => {
    const s = getState();
    return s && s.phase === 'run' ? s : null;
  };
  return {
    referrals: REFERRAL_IDS,
    devices: () => {
      const s = live();
      return s ? devicesOf(s.page).map((d) => ({ id: d.id, kind: d.kind, x: d.x, y: d.y, state: d.state })) : [];
    },
    put(kind, dx = 150, dy = 0) {
      const s = live();
      if (!s) return null;
      const list = (s.page.devices ??= []);
      const d: Device = { id: s.pageIndex * 100 + 80 + list.length, kind, x: s.player.x + dx, y: s.player.y + dy, seed: 400 + list.length, state: 'ready', t: 0 };
      if (kind === 'poczta') d.to = { x: d.x + 500, y: d.y - 300 };
      list.push(d);
      bus.emit('device:changed', { id: d.id });
      return d.id;
    },
    use(id) {
      const s = live();
      const d = s ? devicesOf(s.page).find((x) => x.id === id) : undefined;
      return s && d ? useDevice(s, bus, d) : false;
    },
    meeting(dx = 0, dy = -140) {
      const s = live();
      if (!s) return false;
      s.page.meeting = { x: s.player.x + dx, y: s.player.y + dy, r: MEETING.r, seed: 9, phase: 'idle', point: 0, wait: 0, t: 0, ids: [] };
      bus.emit('meeting:drawn');
      return true;
    },
    meetingState() {
      const s = live();
      const m = s?.page.meeting;
      return s && m ? { phase: m.phase, point: m.point, left: s.enemies.filter((e) => m.ids.includes(e.id)).length } : null;
    },
    ask(ids) {
      const s = live();
      if (!s || !askReferral(s, bus, s.pageIndex + 1)) return false;
      if (ids && s.offer) {
        s.offer.ids = ids;
        bus.emit('referral:ask');
      }
      return true;
    },
    pick(id) {
      const s = live();
      return s ? pickReferral(s, bus, id) : false;
    },
  };
}
