# L1 look review: common brief (quality pass 2026-11-30)

You are a senior art director reviewing Zgłoszenie. Read-only on the repo, except your one
report file. Read docs/DESIGN.md §3 (lines 135-220) first, and STATUS.md lines 240-246 (S28/S28b/S28c
leftovers) plus the "Open polish" sentence in the M1 line (line 175).

Screenshots: `shots/` holds 48 fresh PNGs from `npm run shot`. For other screens run the shot
scripts your group names. A bundle is prebuilt in `dist-look/` (do NOT rebuild, do not run
`npm run shot`). Run each script as:
`SHOT_PORT=<your port> SHOT_OUT=dist-look SHOT_DIR=shots-L1-<group> node scripts/shot-<x>.mjs`
(one script at a time, always your own port; read the script's header first: a few scripts
use other env names or ports, then pass those). A script that fails: note it in the report and move on.
Open at most ~35 PNGs in total (Read tool); choose the most player-facing ones, both orientations.
Phone sizes: portrait 390 px wide, landscape ~844x390. Also read the source that draws what you
criticise (src/render, src/ui, src/enemies/parts, src/heroes, src/style or *.css) so each fix names a file.

Judge two things:
1. Conformance to DESIGN §3.2/§3.3 (ban list, red only for stamps/strikes/Racja/corrections,
   three fonts, text >= 11 css px, tap targets >= 44 px).
2. Craft beyond conformance, the main point tonight: composition and balance of the screen,
   line-weight hierarchy (hero/enemies vs props vs paper), typographic rhythm and sizes, spacing and
   alignment, legibility at phone size, consistency between drawings (same hand? same detail
   density? Mróz-like hatching and small parts, or bare geometric primitives?), how a hit / kill /
   pickup reads in motion frames, what looks cheap, empty, programmer-drawn or unfinished.
   Be demanding: until now lower-ranking reviewers only checked the ban list.

Write `reports/L1-look-<group>.md`:
- Findings ranked by player impact (how often seen x how much better it gets). Each: id,
  title, PNG path(s), what is wrong, source file(s) (+ function/selector), a concrete fix a
  builder can execute without design decisions (sizes, stroke widths, what to draw), effort S/M/L,
  kind conformance|craft, and whether still-open STATUS items are confirmed true or gone.
- At most 15 findings; top 5 must be the ones that most change how the game looks to the player.
- A separate short section "Would need a DESIGN change" (parked for the player, not built).
- A list of shot scripts that failed or frames that could not be produced.
No praise, no summary of what is fine. Final message to the lead: at most five lines (report
path, the top three findings in one line each).
