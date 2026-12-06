# Build 06 — Phase 3: Development

<!-- pipeline:nav -->
> **Build 06 — Leaderboard of participating members** · Phase 3 of 5 · in progress
> [← Design](2-design.md) · [State](0-build.md) · Review → · [All builds](../README.md)
<!-- /pipeline:nav -->

<!-- This document describes the build AS IT IS NOW. Rewrite sections when they change; do not
     append corrections below them. History goes in one place: the edit log at the end. -->

## Stack and tooling

Existing stack, binding: Node.js ES modules, Express, `pg`, discord.js (see `docs/project.md`). No
new dependency.

| Task | Command |
|---|---|
| test | `npm test` |
| register commands | `npm run register`, in a Heroku one-off console (this machine has no `.env`) |

## Features

| Feature | Requirements | Status |
|---|---|---|
| F1 — The leaderboard, private and shared | M1-M8, S1, C1 | in acceptance: code and unit tests done, waiting on push, `npm run register` and MC1-MC6 |

## Acceptance — requirement by requirement

| # | Requirement | Demonstrated by | Verdict |
|---|---|---|---|
| M1 | Every participant listed, nobody else | `leaderboard.test.js`: only-received-credits left out, resolved-only bettor kept, creator kept, listed once | Pass (unit); live check MC5 not yet run |
| M2 | On hand, staked in open bets, total | `leaderboard.test.js`: open stakes only, summed, starting balance with no row; line wording in `wording.test.js` | Pass (unit); live check MC2 not yet run |
| M3 | Highest total first, stable order | `leaderboard.test.js`: order, user-id tie order, same on reversed input | Pass (unit) |
| M4 | Reply visible only to the invoker | `handleLeaderboard` returns `ephemeral`; shown by MC2 | not yet run |
| M5 | Button posts publicly, numbers fresh | `handleLeaderboardShareButton` calls `loadLeaderboard` again; shown by MC3 | not yet run |
| M6 | No pings from the public post | `response.test.js`: `parse: []`; shown by MC4 | Pass (unit); live check MC4 not yet run |
| M7 | `/balances` removed, `/leaderboard` registered | `commands.test.js`, `npm test` green (246 pass); shown by MC1 | Pass (unit); register and MC1 not yet run |
| M8 | Empty text when nobody has played | `leaderboard.test.js` | Pass (unit only, by design) |
| S1 | Ties share a position: 1, 2, 2, 4 | `leaderboard.test.js` | Pass (unit) |
| C1 | Viewer's line marked on the private reply | `leaderboard.test.js`: only the viewer, none without one | Pass (unit); live check MC2 not yet run |

## Manual checks

All run after the push and `npm run register`; the design's *Manual checks* give the steps.

| # | Check | How | Result |
|---|---|---|---|
| MC1 | `/` offers `/leaderboard`, not `/balances`; not offered in a DM | The developer types `/` | not yet run |
| MC2 | Private reply, own line marked, figures match `/balance` and `/mybets` | The developer runs it | not yet run |
| MC3 | Share click posts publicly without the marker | The developer clicks; record what Discord shows above | not yet run |
| MC4 | No ping reached a named member | A named member confirms | not yet run |
| MC5 | Participant count equals line count; none without a `users` row | Two read-only `/debug sql` counts | not yet run |
| MC6 | `ms=` well below 3000 in the Heroku log | Read the log | not yet run |

## Feedback and triage

<!-- Every piece of feedback from acceptance testing, and where it went, in caveman rows.
     Actioned now (and how), deferred to the Won't-have list with a destination (W<n>), or a
     requirement changed (amended in 1-requirements.md, set back to proposed until the developer
     re-agrees it). Nothing is built because it was small and you were already there. -->

| Feedback | Decision | Where |
|---|---|---|

## How it works

Design: [2-design.md](2-design.md). Start reading at `src/features/betting/leaderboard.js`, which
holds every rule and no I/O.

- `getLeaderboardData` (`betting.js`) is the only SQL: three plain reads in one `REPEATABLE READ`
  transaction, so balances and stakes agree. `SUM` comes back from pg as a string, so it is
  converted to a number there.
- `loadLeaderboard` is the adapter both entry points share. The command passes the invoker as
  `viewerId`; the share button passes `null`, so the public post has no "you" marker. Both log one
  `[Betting] … action=leaderboard|shareLeaderboard participants= cut= ms=` line.
- A user id is compared by length then text, not as a number: Discord ids are too large for a
  safe JavaScript number.
- The message is cut by whole lines with `…and more`; it does not truncate mid-line.
- The version is stamped in `package.json` and `package-lock.json` (1.5.0-alpha).

No departure from the design.

## Known issues

None known. The live checks have not run yet.

## Edit log

- **2026-12-06** — F1 built: tests first, pure module, adapter, handlers, `/balances` retired, 1.5.0-alpha stamped.

## Evidence
