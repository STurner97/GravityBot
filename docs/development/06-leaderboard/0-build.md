---
build: 06-leaderboard
phase: 1-requirements
status: awaiting-signoff
size: standard
format: 2
signed_off: 
blocked_on: 
gate: developer agrees the MoSCoW list, Won't-have included
next: The developer agrees the MoSCoW list, rows M1-M8, S1-S2, C1, W1-W8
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

## Open questions

| # | Question | Status |
|---|---|---|

## Notes for whoever picks this up

- Build 05 is still awaiting its publish sign-off. It is separate and does not block this one;
  the dispatcher needs the build named (`06-leaderboard`) while both are open.
- Every push to `main` goes live. M5's check posts publicly in an allowed channel.
- Live data is not touched: this build only reads `users`, `bets` and `predictions`.
