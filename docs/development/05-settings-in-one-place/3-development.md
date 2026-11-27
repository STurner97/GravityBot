# Build 05 — Phase 3: Development

<!-- pipeline:nav -->
> **Build 05 — Message values in one place** · Phase 3 of 5 · signed off
> [← Design](2-design.md) · [State](0-build.md) · [Review →](4-review.md) · [All builds](../README.md)
<!-- /pipeline:nav -->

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
| F1 — A forced pin shows its count | M3 | Accepted: MC1 live |
| F2 — Credit values in one place | M1, M2, M4, S3, C1, C2 | Accepted on tests and reading; MC3 waived |
| F3 — Forcepin's description, and the betting checks never run live | S1, S2 | Accepted: S1 live (MC4); S2 waived (MC5) |

## Acceptance — requirement by requirement

| # | Requirement | Demonstrated by | Verdict |
|---|---|---|---|
| M1 | One named constant per value, in one file, no other copy | `creditRules.js`; a search of `src/`, `betting.js`, `migrate.js` and `messages.json` for 1000 finds only that file (the other hits are millisecond conversions) | Pass |
| M2 | `balances.empty` shows the starting credits through a placeholder | `wording.test.js` renders the old text at 1000 and a new one at 250; `checkMessages.test.js` covers `emptyValues` | Pass |
| M3 | Forced pin heading shows its count | Unit tests for the heading, `countPinReactions` and the worker edit; MC1 live | Pass |
| M4 | No behaviour changes | All 215 earlier tests pass unchanged apart from the wording-fixture shapes; the `migrate.js` SQL renders the same text. The live `/beg` and donate run was waived (MC3) | Pass with a limit: tests only, not run live |
| S1 | Forcepin's description has no "(for testing)" and names bringing back a pin | `commands.test.js`; MC4 live | Pass |
| S2 | Betting checks never run live | Waived by the developer (MC5) | Pass with a limit: unit-tested, never seen live |
| S3 | `migrate.js` default cannot drift from the constant | `creditRules.test.js` reads `migrate.js` and fails on a numeric balance default | Pass |
| C1 | `/balances` description reads the constant | `creditRules.test.js`; the `/beg` description reads the beg limit too | Pass |
| C2 | A donate press with a non-offered amount is refused and logged | `isDonateAmount` unit test; the guard in `buttons.js`; the refusal cannot be produced from Discord's buttons, so not run live | Pass with a limit: unit test and reading only |

## Manual checks

The developer chose to run only the checks with risk; the rest pass on their tests.

| # | Check | How | Result |
|---|---|---|---|
| MC1 | Forcepin heading shows the 📌 count | Developer forcepins a throwaway message | Pass (developer's word, 2026-11-27) |
| MC2 | Another 📌 updates a forced pin's count | Waived by the developer as low risk: the worker path is unchanged and `helpers.test.js` covers a forced pin at 2 | Pass (unit test only, not run live) |
| MC3 | `/balances`, `/beg`, donate buttons act as before | Waived by the developer as low risk: constants moved, covered by `creditRules.test.js` and the wording tests; C2's refusal cannot be produced from Discord's buttons | Pass (tests only, not run live) |
| MC4 | Register run shows no error; Discord shows forcepin's new description | Developer pushed and ran `npm run register` in a Heroku one-off console | Pass (developer's word, 2026-11-27) |
| MC5 | The build-03 betting checks on throwaway predictions (S2) | Waived by the developer: the code they cover did not change in this build | Not run; S2 Pass with a limit |

## Feedback and triage

| Feedback | Decision | Where |
|---|---|---|
| Run manual checks only where risk; low risk passes on tests | Actioned: MC2, MC3, MC5 waived, MC1 and MC4 run | Manual checks above |

## How it works

Start at `src/features/betting/creditRules.js`: three values and `isDonateAmount`, with no
imports so `migrate.js` and tests load it without environment config. A list message can carry
`emptyValues`, so `balances` can name the starting balance in its empty text without the header
declaring it. A forced pin's heading is a plural on `{count}`; `handleForcePin` takes the count
from `countPinReactions` in `pinRules.js`. Departures from the design: the `/beg` description
reads `BEG_BALANCE_LIMIT` too, which the design did not list, and the S3 test matches only
balance defaults, because `migrate.js` has other numeric defaults. See [2-design.md](2-design.md).

`migrate.js` writes the constant into its SQL text with a template literal. That looks like the
interpolation CLAUDE.md forbids, but PostgreSQL cannot take a column default as a `$1`
parameter, the value is ours rather than a user's, and a test keeps it a whole number (design
R2).

## Known issues

- At forcepin Discord's count can read one higher than the worker's, when the author pinned
  their own message. The next reaction change corrects it (design P1).
- The database default for `users.balance` changes only when `migrate.js` is run. Nothing reads
  that default today (design P2).

## Edit log

- **2026-11-27** — development started; F1 coded test-first, version 1.4.1-alpha stamped.
- **2026-11-27** — developer: run manual checks only where there is risk; low risk passes on tests. MC2 waived.
- **2026-11-27** — developer: MC1 passed; S2 (MC5) waived as Pass with a limit, unit-tested and never seen live.
- **2026-11-27** — F2, F3 coded; acceptance table filled; MC3 waived, MC4 passed.
- **2026-11-27** — review: statuses to accepted, MC5 row and feedback row added, template prompts removed, checks in id order.

## Evidence
