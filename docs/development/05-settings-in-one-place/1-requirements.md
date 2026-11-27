# Build 05 — Phase 1: Requirements

<!-- pipeline:nav -->
> **Build 05 — Message values in one place** · Phase 1 of 5 · signed off
> [State](0-build.md) · [Design →](2-design.md) · [All builds](../README.md)
<!-- /pipeline:nav -->

## The problem

Some values the bot's messages talk about are written in more than one place. The starting
credits, 1000, is a constant in `src/config.js`, a literal in `messages.json` ("Everyone has
the default balance (1000 credits)"), a literal in the `/balances` command description, and a
default in `migrate.js`. The beg limit (10) and the donate amounts (1, 50, 100) are constants
inside `betting/handlers.js`. The pin threshold's default (3) is in `pinboard/data.js`. Changing
a value means finding every copy, and a message that states a number can quietly go out of step
with the code that uses it. Build 03 moved every message's wording to `messages.json` and left
this as W4, then W5.

The developer chose the smaller reading: values stay in code and change with a commit and a
push. There is no database setting and no settings command.

### Why this build, and why now

Wording is now in one file, so the numbers that wording mentions are the next thing to gather.
It also carries the forced pin heading (W7) and forcepin's description (W10), both wording, and
W6, the betting checks never seen live, which use the values this build gathers.

## Scope

### Must have

| # | Requirement | Accepted by | Agreed |
|---|---|---|---|
| M1 | The starting credits, beg limit and donate amounts each live in one named constant in one file. No other code or message holds its own copy of the number | The developer reads the file and a search for the old literals in `src/` finds none outside tests | 2026-11-27 |
| M2 | `balances.empty` shows the starting credits through a placeholder, not the literal 1000. A wording test proves it reads the same as before | The developer reads the message; `npm test` passes | 2026-11-27 |
| M3 | A forced pin's heading shows its real 📌 count, singular or plural by count, as a natural pin's does (W7) | The developer sees a forced pin's heading with a count above 1, or the unit test if the live check is not run | 2026-11-27 |
| M4 | No behaviour changes: balances, `/beg`, the donate buttons and the pin threshold act as before. Existing pins and rows are untouched | `npm test` passes; the developer runs `/beg` and the donate buttons once | 2026-11-27 |

### Should have

| # | Requirement | Accepted by | Agreed |
|---|---|---|---|
| S1 | `/pinboard forcepin`'s description no longer says "(for testing)" and names bringing back a taken-down pin (W10). The commands are registered again so Discord shows it | The developer sees the new description in Discord | 2026-11-27 |
| S2 | The betting checks never run live are run: Next across a resolve, "too rich to beg", the no-winners and no-refunds announcements (W6), on throwaway predictions | Each recorded with a real verdict in acceptance | 2026-11-27 |
| S3 | The `migrate.js` default for new users' balance and the constant cannot drift apart unnoticed: a test fails if they differ | `npm test` fails when one is changed | 2026-11-27 |

### Could have

| # | Requirement | Accepted by | Agreed |
|---|---|---|---|
| C1 | The `/balances` command description reads the starting credits from the constant, so "excludes default 1000" cannot go stale. This is a slash command definition, which stays in code | The developer reads `commands.js` | 2026-11-27 |
| C2 | A donate button press whose amount is not one of the donate amounts is refused with a generic reply and logged, and moves no credits. The buttons the bot shows act as before (added 2026-11-27, design P3) | `npm test` covers the check; the developer reads the handler | 2026-11-27 |

### Won't have — in this build

| # | Deferred | Where it goes |
|---|---|---|
| W1 | Settings an admin changes at run time, with a command and a database table | Not planned. The developer chose values in code |
| W2 | The pin threshold shown in a message. No message mentions it today, and `pinboard_config` already stores it | Not planned. Nothing to change until a message needs it |
| W3 | The six older admin checks logging their denials through `denyNonAdmin` (build 04's W8) | Build 06 |
| W4 | A unit test that forcepin writes `forced`, moving `handleForcePin` out of `handlers.js` (build 04's W9) | Build 06 |
| W5 | A forcepin on a message already on the board posting a second copy (build 04's W11) | Build 06 |
| W6 | Limiting who can take a pin down to `ADMIN_IDS`; deletions the worker missed (build 04's W3, W4) | Not planned, unchanged |
| W7 | The two debug list limits (10 and 5) and the predictions page size (5) moving beside the others | A later build, if wanted. They show in no message |
| W8 | A unit test of the donate refusal, with `handleDonateButton`'s data calls passed in (review I1) | Build 06, with W4 |
| W9 | Three build-03 betting checks, waived as S2: Next across a resolve, no winners, no refunds. "Too rich to beg" was seen in review's FA1 (review I2) | Run when a build next changes the code they cover |

## Decisions taken in this phase

- **W5 means one place in code, not run-time settings** (2026-11-27, the developer). Changing a
  value is still a commit and a push. No migration.
- **Standard build**, with W7 and W10 from build 04 and W6 from build 03 carried in.
- **Priorities agreed:** gathering the values and W7 are Musts, W10 and W6 are Shoulds.
- **Build 06** holds forcepin and admin-denial work (W8, W9, W11 of build 04).
- **The donate amount check is a Could here** (2026-11-27, the developer, at design), not a
  Won't-have for build 06. It refuses only amounts no button offers, so M4 still holds.

## Research for the design phase

| # | Question | What it settles |
|---|---|---|
| R1 | Which file holds the values: `src/config.js` throws without env vars, so a handler's test cannot import it. Does a new plain constants file work better? | Where M1's constants live |
| R2 | Can `migrate.js`, which runs outside the bot, import the same constant? | Whether M1 covers the database default, and S3 |
| R3 | How does `forcedHeading` take a count and keep singular and plural, as `heading` does with `one` and `other`? | M3's catalog and fixture change |
| R4 | The reference fixture `wording-cb1f8a5.json` pins every message's wording. Does the `balances.empty` change need it to change? | M2 |
| R5 | What does registering the commands again involve, and is it safe on the live bot? | S1 |

## Edit log

<!-- When this document changed and what changed, newest last, one caveman line each:
     - **YYYY-MM-DD** — what changed, why if not obvious.
     check requires at least one dated entry before sign-off. -->

- **2026-11-27** — requirements drafted from build 04's candidates; W5 read as values in code.
- **2026-11-27** — developer signed off requirements: M1-M4, S1-S3, C1 agreed as drafted. S3 kept, and who registers the commands (R5) is left to design.
- **2026-11-27** — C2 added at design (P3): donate button checks its amount. Developer chose Could over W8.
- **2026-11-27** — review: W8 (donate handler test) and W9 (S2's checks, still not run) added.
