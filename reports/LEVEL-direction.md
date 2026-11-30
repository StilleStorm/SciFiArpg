# LEVEL-direction: pages as small Diablo levels (2026-11-30 quality pass, lead's decision)

Player: "Possibly bigger levels; they tend to be pretty small. It should feel like playing a
mini Diablo 2 or 3 on each level." and "Levels are coded ... semi-random, procedural, but at
their current scale one cannot see that." So: generation, camera and pacing code; no new drawings.

## Decisions (numbers live in a new src/balance/level.ts)
1. **Page size.** Run pages grow from 1200x1600 to **2400x3000** world units (3.75x the area;
   the landscape view shows ~1125x520, portrait ~390x700, so a page is ~2x6 landscape screens).
   `Page.w/h` become the only source of size in run code (no PAGE_W/PAGE_H constants outside
   generation defaults). Unchanged at 1200x1600: the boss page (an arena), the finale page, the
   base, the tunnel. `LEVEL_GEN = 2`.
2. **Layout: zones on a route.** A page is 4-6 zones (rooms / yards / corridors, using the
   location's existing layout kind: rooms, corridors, rows, open) laid on a winding route from
   the entrance to the exit; the exit is in the last zone and never in the entrance's line of
   sight; 1-2 dead-end side zones hang off the route. The location's prop walls/rows make the
   zone borders with gaps (doors) at least 140 units wide; a flood fill must prove entrance ->
   exit and entrance -> every side zone are walkable for a body of radius 30 (regenerate the
   failing wall, never the seed). Existing prop sets, obstacles and location specs are reused,
   scaled in count with the area; landmark props mark zone centres so places are recognisable.
3. **Encounters are packs, not a scatter.** Zone 1 is quiet (0-3 stragglers). Each route zone
   holds 1-2 packs of 4-7 commons of the planet's family mix; side zones hold the points of
   interest: the elite pack (existing), a teczka cache guarded by a pack (existing teczki), the
   timed seals and page events (existing), the stop post where one is due (existing). Named
   elite and gate rules unchanged, placed in the last third. Page total ~2.2x today's enemy
   count (`LEVEL_DENSITY = 2.2`), pacing quiet -> fight -> reward -> fight -> exit.
4. **Dormancy and culling.** Enemies farther than 900 units from the player are dormant (no AI
   step, no claims, no bubbles) and wake by distance or by a hit; figures, props and blots
   outside the view + 200 units margin are not in the render tree (display none or detached;
   no per-frame rebuild). Awake enemies never exceed ~40 (packs wake by proximity), so the
   40-enemy frame time is no worse than now.
5. **Finding the way.** A small ink "plan strony" thumbnail in the HUD (the sheet outline, the
   visited zones hatched in, the hero as a dot, the exit's folded corner once seen within 500
   units; no text, no tap) and the existing exit note. Portrait and landscape, clear of pads.
6. **Economy of a bigger page** (so a ticket does not double its rewards): kill xp x0.6 and
   common-drop chance x0.65 on LEVEL_GEN 2 pages (`LEVEL_XP_MUL`, `LEVEL_DROP_MUL`); boss, elite,
   named and teczka rewards unchanged. Targets on Normalny, planet 1, bot: a page takes 2-3 min
   (was ~1), a ticket 12-18 min, win rate and deaths within +-10 points of before, level at the
   ticket's end within +1 of before. Tune only these multipliers and LEVEL_DENSITY.
7. **Saves and seeds.** Runs stay reproducible from the seed. A bookmark stores `gen`; a
   bookmark without it (old page layout) resumes at the entrance of the same page index on the
   new layout, nothing else lost. Stop-post bookmarks already start at a page entrance. The
   tunnel holds the live run and is unaffected. No SAVE_VERSION bump unless a stored shape must
   change; if so, with a migration and a test.
8. **Later (not tonight unless budget allows):** a stamp-station shrine (30 s boon, one of three)
   and a locked drawer whose key a marked enemy carries; both need drawings and Polish text.
