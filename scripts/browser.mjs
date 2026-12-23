// Shared by shot.mjs and icons.mjs: find the bundled Chromium. Never downloads anything.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function chromiumPath() {
  const fromEnv = process.env.PLAYWRIGHT_CHROMIUM;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  const candidates = [join(root, 'chromium')];
  if (existsSync(root)) {
    for (const dir of readdirSync(root).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse()) {
      candidates.push(join(root, dir, 'chrome-linux', 'chrome'));
    }
  }
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error(`No Chromium found under ${root}; set PLAYWRIGHT_CHROMIUM`);
  return found;
}

export const launchArgs = ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'];

/** At the folded corner the game asks where the case goes: wait for the cards, take one, wait for the next page. False when nothing was asked. */
export async function pickCard(page, nth = 0) {
  const card = page.locator('.ch-card').nth(nth);
  const asked = await card.waitFor({ state: 'visible', timeout: 2500 }).then(() => true, () => false);
  if (!asked) return false;
  await page.waitForTimeout(600); // the cards ignore the first moment, so that a blow is never taken for a choice
  const from = await page.evaluate(() => window.__game.state()?.pageIndex);
  await card.click({ timeout: 3000 });
  await page.waitForFunction((k) => (window.__game.state()?.pageIndex ?? -1) > k && !window.__game.state().turning, from, { timeout: 8000 }).catch(() => undefined);
  return true;
}
