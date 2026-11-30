# Common header for quality-pass builders (2026-11-30)

Repo /home/claude/scifiarpg, branch work/look-upgrade-2026-11-30. Read CLAUDE.md, docs/DESIGN.md §3
(lines 135-220), your batch entry in reports/L-plan.md, then the findings your brief names in the
reports/L1-look-*.md files (each finding has PNG paths, source files and a concrete fix; open
the 2-4 PNGs that matter, not all).

Rules
- Stay inside DESIGN §3: ink line art, strokes 1.25-2.5 at 1x, fills only hatching/blots/paint,
  red only for stamps/strikes/Racja/corrections, three fonts, text >= 11 css px, taps >= 44 px.
  The anchor is Daniel Mróz: spindly, assembled, hatched, many small parts. The player asked for a
  visible upgrade of the look: be ambitious within your files, not timid.
- Visual changes only unless the brief says otherwise: no change to hit radii, speeds, damage,
  spawn or seeded rolls. If the contract snapshot or a seeded outcome moves, say exactly what and why.
- Own only the files your brief lists; other builders work in the same tree right now on other
  files. Need something elsewhere: typed stub + `// SEAM:` and list it. No new dependencies.
  No user-facing string literals in .ts (t()); avoid new strings; if one is needed, add the key
  and list it for the voice editor.
- Performance: entities keep one <g>; per frame only transforms/attributes. Keep path counts
  sane (a figure under ~60 path elements; prefer one multi-subpath `d` per stroke weight).
- Process: you run headless. Every shell command and sub-agent in the FOREGROUND (never
  background, never wait for notifications). 2 cores shared with two other builders: no
  `npm run smoke`, no `npm run check`; run `npx tsc --noEmit`, single test files
  (`npx vitest run <file>`), `npm run lint:rules`. The integrator runs the full gates.
- Screenshots: build your own bundle `npx vite build --outDir $SHOT_OUT` then run the shot
  scripts you need with your SHOT_PORT/SHOT_OUT/SHOT_DIR (read the script header for env names);
  open the PNGs and iterate until the drawing is good at phone size, both orientations and one
  night-edition frame if your work shows there. Other builders' half-done edits may break your
  build for a moment: retry once, do not fix their files.
- Do not commit. Report to the path in your brief: files changed; findings done / not done (ids);
  snapshot or seed impact; SEAMs; new i18n keys; the 4-6 PNG paths the look reviewer should open.
  Final reply: five lines.
