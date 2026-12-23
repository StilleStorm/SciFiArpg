// Shared by the milestone scripts: walk the player to the exit of the current page as a player does, with a tap on the folded corner:
// the hero finds the way round walls, props and the pneumatic post on their own (src/world/route.ts), the game runs on for real (60 Hz steps).
// A tap that came to its end is given again a second later (at the corner a law may keep the hero waiting for a code), until time runs out. A law may print a sheet (the code of
// Weryfikacja dwuetapowa) or the corner its referral cards: the walk stops then, the caller settles it and calls again.
// Self-contained on purpose: Playwright serializes the function source into the page (`page.evaluate(pathWalk, seconds)`).
export function pathWalk(maxSeconds) {
  const h = window.__game;
  const s = h.state();
  const e = s.page.exit;
  if (!e) return { turned: false, page: s.pageIndex, steps: 0, reason: 'no exit' };
  const from = s.pageIndex;
  let steps = 0;
  let taps = 0;
  let idle = 60;
  while (steps < Math.round(maxSeconds * 60) && s.pageIndex === from && !s.turning && !s.modal) {
    s.enemies.length = 0;
    if (!s.player.target && ++idle > 60) {
      idle = 0;
      taps++;
      s.player.target = { x: e.x, y: e.y };
    }
    h.advance(1 / 60);
    steps++;
  }
  const turned = s.pageIndex !== from || s.turning;
  const reason = turned || s.modal ? null : 'out of time';
  return { turned, page: s.pageIndex, steps, taps, reason, at: [Math.round(s.player.x), Math.round(s.player.y)], exit: [e.x, e.y], phase: s.phase, status: s.status, modal: s.modal ?? null, susp: !!s.player.suspended, hp: s.player.hp };
}
