# Build 06 — Phase 1: Requirements

<!-- pipeline:nav -->
> **Build 06 — Leaderboard of participating members** · Phase 1 of 5 · signed off
> [State](0-build.md) · [Design →](2-design.md) · [All builds](../README.md)
<!-- /pipeline:nav -->

## The problem

The server has no way to see who is winning the betting game. The only list of everyone's
credits is `/balances`, and it answers that question badly in four ways:

- **It misleads.** Credits staked on an open prediction leave the `users.balance` column when
  the bet is placed and only come back at resolve or void. A member with 400 on hand and 300
  staked shows as 400, below someone with 500 and nothing staked. The more a member plays,
  the poorer they look.
- **Non-players clutter it.** It lists every `users` row whose balance is not the starting
  1000. A member who only received a donation, begged, or had `/changebalance` used on them
  appears beside the players, though they never bet.
- **Players at 1000 vanish.** It hides anyone at exactly the starting balance, including a
  player who bet and broke even, or has their whole stake out and back.
- **It is private and unranked.** The reply is visible only to the member who ran it and has
  no positions. The group wants standings to compete over and to show the channel.

Nothing in the bot today lets a member see their standing among the players, or show it to
the channel. `/balance` shows one member's on-hand credits, and `/mybets` shows only one's own
open bets.

The data to answer it already exists. Bet rows are never deleted when a prediction is resolved
or voided (only the `/debug` reset clears them), and creating a prediction always places the
creator's stake of at least 1. So whether a member has ever played is recorded, and so is every
credit still staked.

### Why this build, and why now

It is the developer's next idea for the bot. Build 05's review planned build 06 as a small
forcepin and admin-denial build. The developer chose the leaderboard for 06 instead, and that
work moves to build 07 unchanged (W6). Build 05 still waits on its publish sign-off; that is
finished separately and does not hold this build.

## Scope

### Must have

| # | Requirement | Accepted by | Agreed |
|---|---|---|---|
| M1 | `/leaderboard` lists every participating member: anyone who has ever placed a bet or created a prediction, on any prediction, whether it is open, resolved or voided. A member who has done neither does not appear, whatever their balance | Unit test over a fixture of members, players and non-players. The developer runs `/leaderboard` and sees the players they know of, and no one who has only received credits | 2026-12-06 |
| M2 | Each member's line shows their credits on hand, the credits they have staked on open predictions (those not yet resolved or voided), and the total of the two | Unit test of the figures. The developer compares their own line with their own `/balance` and `/mybets` | 2026-12-06 |
| M3 | Members are ordered by total, highest first, and numbered from 1. Members with equal totals are listed in an order that does not change from one run to the next | Unit test of the order. The developer sees the order on the live list | 2026-12-06 |
| M4 | The `/leaderboard` reply is visible only to the member who ran it | The developer runs it and Discord marks the reply "Only you can see this" | 2026-12-06 |
| M5 | The private reply carries a button that posts the leaderboard publicly in the same channel. The numbers are worked out again at the moment of the click, not copied from the private reply | The developer clicks the button in an allowed channel and the leaderboard appears publicly. Posts publicly | 2026-12-06 |
| M6 | No member named on a public leaderboard post receives a mention notification | A member listed on M5's post confirms no notification arrived | 2026-12-06 |
| M7 | `/balances` is removed: its command definition, handler, registration and message. The commands are registered again, so Discord offers `/leaderboard` and no longer offers `/balances` | `npm test` passes. The developer types `/` and sees `/leaderboard` offered and `/balances` gone | 2026-12-06 |
| M8 | When no member has ever played, the reply says so instead of showing an empty list | Unit test only: producing it live would mean clearing the live data | 2026-12-06 |

### Should have

| # | Requirement | Accepted by | Agreed |
|---|---|---|---|
| S1 | Members with equal totals share a position, and the next position skips accordingly: 1, 2, 2, 4 | Unit test with tied totals | 2026-12-06 |

### Could have

| # | Requirement | Accepted by | Agreed |
|---|---|---|---|
| C1 | On the private reply, the line of the member who ran it is marked as theirs | Unit test. The developer sees their own line marked | 2026-12-06 |

### Won't have — in this build

| # | Deferred | Where it goes |
|---|---|---|
| W1 | Paging, or a top-N cut-off, for a leaderboard longer than one Discord message. Under 20 members have ever played; one message holds about 35 lines, or 26 at the longest possible (amended 2026-12-06) | A later build, when participants approach 26 |
| W2 | Sharing the exact snapshot the member saw privately | Dropped: the developer chose fresh numbers at the click (M5) |
| W3 | A `public` option on the command | Dropped: the button is the way to share (M5) |
| W4 | Profit and loss, win rates, or standings over time | Not planned |
| W5 | Any change to `/balance` (one member's on-hand credits) or `/mybets` | Not planned: both stay as they are |
| W6 | Build 05's W3 (older admin denials logged through `denyNonAdmin`), W4 and W8 (forcepin and donate handlers made testable), and W5 (forcepin posting a second copy of a pin) | Build 07, small, as build 05's review planned it for 06 |
| W7 | Build 05's W9: three build-03 betting checks never run live (Next across a resolve, no winners, no refunds) | Unchanged: run when a build next changes resolve or void. This build only reads bets |
| W8 | One combined figure without the split, or a list of each open bet under each member | Dropped: the developer chose on-hand, in open bets, and total (M2) |
| W9 | Hiding members who have left the Discord server (formerly S2). It needs a member lookup on every use, and either a Developer Portal setting or a request per participant | A later build, not yet scheduled |
| W10 | Stopping the bot's other public replies (`/balance @user`, donations, bets placed, resolve and void announcements) from pinging the members they name | Dropped: those pings are wanted |

## Decisions taken in this phase

All on 2026-12-06, by the developer:

- **Build 06, standard.** The forcepin and admin-denial build planned for 06 becomes build 07.
  Build 05's publish sign-off is finished separately.
- **"Including outstanding bets" means both figures and their total**, ranked by the total: for
  example "700 — 400 on hand, 300 in open bets". Not one combined number, not a list of bets.
- **`/leaderboard` replaces `/balances`.** There is one list of everyone's credits, not two.
- **Private first, shared by a button.** The share works the numbers out again at the click.
- **Ties share a position**, as a Should: the build ships without it if it costs too much.
  Hiding members who left was a Should too, and moved to W9 in design.
- **Under 20 members have ever played**, so one message is enough and paging is W1.
- **None of build 05's waiting items come into this build.** They stay together as build 07.

## Research for the design phase

| # | Question | What it settles |
|---|---|---|
| R1 | One query for M1 and M2: the distinct members in `bets` and `predictions.creator_id`, their `users.balance`, and the sum of their stakes on predictions with `resolved = FALSE`. Can a participant lack a `users` row, and what balance would they show? | M1, M2, and where the query lives (`betting.js`) |
| R2 | Does `voidPrediction` set `resolved = TRUE`, so its refunded stakes drop out of "open bets"? Do any bets point at a prediction that no longer exists? | M2's definition of an open prediction |
| R3 | From a button on a private reply, does a `CHANNEL_MESSAGE_WITH_SOURCE` response without the ephemeral flag post a new public message in the channel? What does Discord show above it, and can anyone but the member who ran the command click the button? | M5 |
| R4 | Does `allowed_mentions` with an empty `parse` list stop every mention notification in an interaction response, while still showing the mentions as names? Do the current `public_` replies set it? | M6 |
| R5 | How does the REST process learn who is still in the server? One `GET /guilds/{guild}/members/{user}` per participant, or the member list (which needs the privileged Server Members intent)? How long does it take for 20 members against the 3-second limit, so must the reply be deferred? | S2, and whether `/leaderboard` defers |
| R6 | The longest line the agreed wording can produce, with large balances, and how many such lines fit in 2000 characters. What happens if the limit is passed? | W1's threshold, and M2's wording in `messages.json` |
| R7 | Everything `/balances` touches: `commands.js`, the betting registry, `catalog.js`, `messages.json`, the reference fixture and `wording.test.js`. Does removing a message from the reference fixture break the wording tests? Is registering again done as in build 05, `npm run register` in a Heroku one-off console? | M7 |
| R8 | The router denies channels outside `ALLOWED_CHANNEL_IDS`, so DMs are refused. Should `/leaderboard`'s definition be offered in servers only, since membership (S2) needs a server? | The command's `contexts` and `integration_types` |

## Edit log

- **2026-12-06** — drafted from the developer's answers: M1-M8, S1-S2, C1, W1-W8, R1-R8.
- **2026-12-06** — developer agreed M1-M8, S1-S2, C1 as drafted, W1-W8 included.
- **2026-12-06** — design: S2 moved to W9 (developer dropped it, O1); W1 was "about 30 to
  40 lines", now 35/26 measured with compact wording (P1, O3); W10 added (O4).
