---
build: 06-leaderboard
phase: 3-development
status: in-progress
size: standard
format: 2
signed_off: 1-requirements, 2-design
signed_off_by: 1-requirements=Ferby, 2-design=Ferby
blocked_on: 
version: 1.5.0-alpha
stage: alpha
gate: developer accepts the build: every Must accepted, tests passing, clean tree
next: push, then dev runs npm run register in Heroku and checks MC1-MC6
updated: 2026-12-06
---

# Build 06 — Leaderboard of participating members

**Read this file first.** It is the only file you need to know where this build stands.

## What this build is

A `/leaderboard` command that ranks every member who has ever bet or created a prediction by
their credits on hand plus their credits staked on open predictions, showing both figures and
the total. The reply is private, with a button that posts it publicly without pinging anyone.
It replaces `/balances`. Scope: [1-requirements.md](1-requirements.md).

## Why it is this build

`/balances` hides staked credits, lists non-players and drops players sitting at 1000, so the
server cannot see who is winning. The developer chose this over the forcepin and admin-denial
work build 05 planned for 06; that work is now build 07 (W6).

## What changed during the build

- **2026-12-06** — leaderboard takes number 06; planned forcepin/admin build moves to 07 (W6).
- **2026-12-06** — design drafted: F1-F2, push-back P1, O1-O4, version 1.5.0-alpha
  ([2-design.md](2-design.md)).
- **2026-12-06** — S2 dropped to W9, compact wording, W10 added: answers to O1-O4.

## Open questions

| # | Question | Status |
|---|---|---|
| O1 | S2's member lookup: one *List Guild Members* request, after the developer switches on the Server Members intent in the Developer Portal (recommended), or one *Get Guild Member* request per participant, with no setting? See [2-design.md](2-design.md) R5 | Answered 2026-12-06: neither; S2 dropped to W9 |
| O2 | When the member lookup fails, show every participant and log the error (recommended), or reply with an error? | Answered 2026-12-06: no longer applies (O1) |
| O3 | Push-back P1: compact lines with the legend in the header (recommended), or the longer wording with W1's threshold at about 20 lines? | Answered 2026-12-06: compact lines; W1 amended |
| O4 | Research found that other public replies (`/balance @user`, donations, bets placed, resolve and void announcements) ping the members they name (E10, E18). Record it as a Won't-have with a destination, or leave it as intended? | Answered 2026-12-06: pings are intended; W10 Dropped |

## Notes for whoever picks this up

- Build 05 is still awaiting its publish sign-off. It is separate and does not block this one;
  the dispatcher needs the build named (`06-leaderboard`) while both are open.
- Every push to `main` goes live. M5's check posts publicly in an allowed channel.
- Live data is not touched: this build only reads `users`, `bets` and `predictions`.
