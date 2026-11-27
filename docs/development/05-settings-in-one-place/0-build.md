---
build: 05-settings-in-one-place
phase: 5-publish
status: awaiting-signoff
size: standard
format: 2
signed_off: 1-requirements, 2-design, 3-development, 4-review
signed_off_by: 1-requirements=Ferby, 2-design=Ferby, 3-development=Ferby, 4-review=Ferby
blocked_on: 
accepted: 16c7aa19bf5d3628edb18c804012a008a8214edd
version: 1.4.1-alpha
stage: alpha
gate: developer confirms the distributable installs and runs; version and stage recorded, or nothing to publish
next: The developer confirms install rows 1-2 (or waives them), then signs off 5-publish
updated: 2026-11-27
---

# Build 05 — Message values in one place

**Read this file first.** It is the only file you need to know where this build stands.

## What this build is

The starting credits, the beg limit and the donate amounts move into one file,
`src/features/betting/creditRules.js`, and everything that names them reads them from there,
messages and the database setup script included. A forced pin's heading shows its real 📌 count,
and `/pinboard forcepin` loses "(for testing)" from its description. The betting checks never
run live in build 03 were planned here too, and waived by the developer (S2, now W9).

## Why it is this build

Build 03 put every message's wording in `messages.json`; the numbers that wording mentions were
the next thing to gather (build 03's W5). Build 04 left the forced heading's fixed count (W7) and
forcepin's description (W10), both small and both wording.

## What changed during the build

- **2026-11-27** — design proposes Discord's reaction count at forcepin (P1, O1) and a new W8 for
  the donate button's unchecked amount (P3, O3). See [2-design.md](2-design.md).
- **2026-11-27** — O1-O4 answered; the donate check became C2, a Could in this build, not W8.
- **2026-11-27** — development accepted `16c7aa1`; the developer ran only checks with risk
  (MC1, MC4), the rest waived. See [3-development.md](3-development.md).
- **2026-11-27** — review: documents corrected, README and CLAUDE.md updated, I1-I3 found,
  W8 and W9 added. See [4-review.md](4-review.md).

## Open questions

| # | Question | Status |
|---|---|---|
| O1 | At forcepin, Discord's reaction count (no extra call, can read one high) or the exact count (a second Discord call)? | Answered 2026-11-27: Discord's count |
| O2 | Who registers the slash commands, and how, with no `.env` or Heroku CLI on this machine? | Answered 2026-11-27: the developer, `npm run register` in a Heroku one-off console after F3's push |
| O3 | Does the donate button's unchecked amount go into the Won't-have list as W8, for build 06? | Answered 2026-11-27: no, C2 in this build |
| O4 | Is 1.4.1-alpha the version? | Answered 2026-11-27: yes |

## Notes for whoever picks this up

- Every push to `main` goes live. Acceptance of each feature needs the developer's push.
- A live `/pinboard forcepin` posts publicly in the pinboard channel.
- `migrate.js` is not run in this build. Its SQL stays the same while the starting balance is
  1000.
