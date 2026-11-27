# Build 05 — Phase 3: Development

<!-- pipeline:nav -->
> **Build 05 — Message values in one place** · Phase 3 of 5 · awaiting sign-off
> [← Design](2-design.md) · [State](0-build.md) · Review → · [All builds](../README.md)
<!-- /pipeline:nav -->

<!-- This document describes the build AS IT IS NOW. Rewrite sections when they change; do not
     append corrections below them. History goes in one place: the edit log at the end. -->

## Stack and tooling

Existing stack, fixed by `docs/project.md`: Node.js ES modules, discord.js v14, Express,
PostgreSQL. No dependency added. Version 1.4.1-alpha is stamped in `package.json` and
`package-lock.json`.

| Task | Command |
|---|---|
| test | `npm test` |

## Features

The plan is [2-design.md](2-design.md)'s, in its order.

| Feature | Requirements | Status |
|---|---|---|
| F1 — A forced pin shows its count | M3 | accepted |
| F2 — Credit values in one place | M1, M2, M4, S3, C1, C2 | coded, tests green, committed; MC3 waived (see Manual checks) |
| F3 — Forcepin's description, and the betting checks never run live | S1, S2 | S1 coded, tests green, committed; in acceptance after the developer's push and register. S2 waived as Pass with a limit |

## Acceptance — requirement by requirement

<!-- The build is accepted against this table, so it grows during the cycles, not at the end.
     Every Must needs a real verdict before sign-off; check fails on blanks and "not yet run".
     Shoulds and Coulds belong here too when built. Demonstrated by: the command, screen or test
     that shows it. -->

| # | Requirement | Demonstrated by | Verdict |
|---|---|---|---|
| M1 | One named constant per value, in one file, no other copy | `creditRules.js`; a search of `src/`, `betting.js`, `migrate.js` and `messages.json` for 1000 finds only that file (the other hits are millisecond conversions) | Pass |
| M2 | `balances.empty` shows the starting credits through a placeholder | `wording.test.js` renders the old text at 1000 and a new one at 250; `checkMessages.test.js` covers `emptyValues` | Pass |
| M3 | Forced pin heading shows its count | Unit tests for the heading, `countPinReactions` and the worker edit; MC1 live | Pass |
| M4 | No behaviour changes | All 215 earlier tests pass unchanged apart from the wording-fixture shapes; the `migrate.js` SQL renders the same text. The live `/beg` and donate run was waived (MC3) | Pass with a limit: tests only, not run live |
| S1 | Forcepin's description has no "(for testing)" and names bringing back a pin | `commands.test.js`; MC4 live | Pass |
| S2 | Betting checks never run live | Waived by the developer | Pass with a limit: unit-tested, never seen live |
| S3 | `migrate.js` default cannot drift from the constant | `creditRules.test.js` reads `migrate.js` and fails on a numeric balance default | Pass |
| C1 | `/balances` description reads the constant | `creditRules.test.js`; the `/beg` description reads the beg limit too | Pass |
| C2 | A donate press with a non-offered amount is refused and logged | `isDonateAmount` unit test; the guard in `buttons.js`; the refusal cannot be produced from Discord's buttons, so not run live | Pass with a limit: unit test and reading only |

## Manual checks

<!-- For code behind a seam that cannot be unit tested. The agent runs every command; the
     developer does only what needs a person -- an in-game action, a look at a screen -- and
     reports what they see. Record real results, never "should pass". -->

| # | Check | How | Result |
|---|---|---|---|
| MC1 | Forcepin heading shows the 📌 count | Developer forcepins a throwaway message | Pass (developer's word, 2026-11-27) |
| MC4 | Register run shows no error; Discord shows forcepin's new description | Developer pushed and ran `npm run register` in a Heroku one-off console | Pass (developer's word, 2026-11-27) |
| MC3 | `/balances`, `/beg`, donate buttons act as before | Waived by the developer as low risk: constants moved, covered by `creditRules.test.js` and the wording tests; C2's refusal cannot be produced from Discord's buttons | Pass (tests only, not run live) |
| MC2 | Another 📌 updates a forced pin's count | Waived by the developer as low risk: the worker path is unchanged and `helpers.test.js` covers a forced pin at 2 | Pass (unit test only, not run live) |

## Feedback and triage

<!-- Every piece of feedback from acceptance testing, and where it went, in caveman rows.
     Actioned now (and how), deferred to the Won't-have list with a destination (W<n>), or a
     requirement changed (amended in 1-requirements.md, set back to proposed until the developer
     re-agrees it). Nothing is built because it was small and you were already there. -->

| Feedback | Decision | Where |
|---|---|---|

## How it works

Start at `src/features/betting/creditRules.js`: three values and `isDonateAmount`, with no
imports so `migrate.js` and tests load it without environment config. A list message can carry
`emptyValues`, so `balances` can name the starting balance in its empty text without the header
declaring it. A forced pin's heading is a plural on `{count}`; `handleForcePin` takes the count
from `countPinReactions` in `pinRules.js`. Departures from the design: the `/beg` description
reads `BEG_BALANCE_LIMIT` too, which the design did not list, and the S3 test matches only
balance defaults, because `migrate.js` has other numeric defaults. See [2-design.md](2-design.md).

<!-- The learning material: the shape of the build, the subtle parts, the parts that look wrong
     but are deliberate, and where to start reading. Link to 2-design.md rather than repeating
     it; record here where the build departed from the design, and why. -->

## Known issues

- At forcepin Discord's count can read one higher than the worker's, when the author pinned
  their own message. The next reaction change corrects it (design P1).
- The database default for `users.balance` changes only when `migrate.js` is run. Nothing reads
  that default today (design P2).

<!-- What is known to be wrong now, and whether it blocks acceptance. -->

## Edit log

- **2026-11-27** — development started; F1 coded test-first, version 1.4.1-alpha stamped.
- **2026-11-27** — developer: run manual checks only where there is risk; low risk passes on tests. MC2 waived.
- **2026-11-27** — developer: MC1 passed; S2 (MC5) waived as Pass with a limit, unit-tested and never seen live.
- **2026-11-27** — F2, F3 coded; acceptance table filled; MC3 waived, MC4 passed.

## Evidence
