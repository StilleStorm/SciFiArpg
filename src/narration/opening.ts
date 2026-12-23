/** The notes on what has just been opened to a new file (world/opening.ts). The two arguments are introduced by ui/lesson.ts, the potwierdzenia by the on-ramp. */
import type { Bus } from '../core/events';
import { t } from '../i18n';
import type { Feature } from '../world/features';

const NOTED: readonly Feature[] = ['bag', 'plan', 'tunnel', 'instance'];

export function bindOpening(bus: Bus, say: (text: string) => void): void {
  bus.on('feature:opened', (e) => {
    if (NOTED.includes(e.feature)) say(t(`narration.opening.${e.feature}`));
  });
}
