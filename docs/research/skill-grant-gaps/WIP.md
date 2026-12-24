# Skill-grant gaps (#690): unfinished, stopped 2026-12-23

The researcher was stopped to save usage before writing the report. **No `skill-grant-gaps.md` exists yet.** This folder holds the work so far, so a later session can finish it.

## State

- `solve.py`: #689's solver, extended with hand-authored grants, aliases and Animist apparitions. `hand-grants.json` lists the text-only skill grants added by hand. `aliases.json` holds the background and Lore name aliases. `compare.py` and `summarise.py` compare and summarise runs.
- `wip/scripts/`: scratch helpers (scan of Foundry text for skill grants, classification, tracing). They read Foundry pf2e at commit 909e0d0 from a scratchpad clone, so the paths need fixing before a rerun.
- `wip/out/gaps.txt` and `gaps.json`: inventory scan of text-only skill grants in the boundary (not yet a reviewed table).
- `wip/out/run.log` and `results.json`: last full run over all 287 exports. `run-dc.log` and `results-deity-choice.json`: the same run with deity skills as a choice (`deity-choice.json`).

## Last run, compared with #689

| Result | #689 | This run |
| --- | ---: | ---: |
| Unique | 4 | 4 |
| Ambiguous | 201 | 211 |
| Unfinished | 60 | 68 |
| Impossible | 16 | 2 |
| Unmodelled | 6 | 2 |

- Still impossible: `142926-wizard20` (old export, unusable) and `generated/champion-05` (one Religion rank unexplained, probably the deity's skill).
- Unmodelled: `pathbuilder-exports/lithrei-woeborn`, `pathbuilder-exports/taraan-skyseeker` (reason not recorded).
- All 4 Animists now solve, with apparitions modelled.

## Left to do

1. Check why the unfinished count rose from 60 to 68 (new grants may now over-supply picks), and why the two probe characters are unmodelled.
2. Look at `champion-05`, and confirm the deity-choice variant.
3. Turn `gaps.txt` into the reviewed inventory table (source, grant, level, data shape, partial coverage).
4. Write `docs/research/skill-grant-gaps.md` per the ticket, and post the answer on #690.
