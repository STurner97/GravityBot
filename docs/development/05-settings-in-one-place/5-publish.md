# Build 05 — Phase 5: Publish

<!-- pipeline:nav -->
> **Build 05 — Message values in one place** · Phase 5 of 5 · awaiting sign-off
> [← Review](4-review.md) · [State](0-build.md) · [All builds](../README.md)
<!-- /pipeline:nav -->

## Version

| | |
|---|---|
| Version | 1.4.1-alpha |
| Stage | alpha. Build 06 is still planned, so the project is far from full |
| Planned at design | 1.4.1-alpha, alpha. Unchanged: the scope held, and it is a patch because no new feature was added |
| Previous version | 1.4.0-alpha (build 04) |
| Builds included | [05](0-build.md) |

## Distributable

The bot is installed by deploying it: Heroku builds `main` on every push, and the project's
publish command is `git push origin main` ([docs/project.md](../../project.md)). The agent
does not run it, because a push to `main` is a production deploy and is the developer's act.

Nothing is left to push for the code. `origin/main` is at `c796728`, which carries every
code change of the build, and the code outside `docs/` is identical to `HEAD` (Evidence).
The two review commits after it change documents only. `package.json` says `1.4.1-alpha`,
and `npm test` passes 229 of 229. The commands were registered again with `npm run register`
in review's deployment, so Discord shows forcepin's new description.

## Release notes

**GravityBot 1.4.1-alpha** (alpha: for the developer's own testing, not public)

What you can do now:

- A forced pin's heading shows its real 📌 count, "1 Pin" or "2 Pins", as an ordinary pin does.
  Another 📌 on a forced pin updates the count.
- `/pinboard forcepin` says in Discord that it brings a taken-down pin back. It no longer says
  "(for testing)".

What changed:

- The starting credits, the beg limit and the donate amounts now live in one place in the code.
  Nothing a person sees changed: balances, `/beg` and the donate buttons act as before.
- A donate button press with an amount the bot never offers is refused and logged. The buttons
  the bot shows are not affected.

Known not to work or not covered:

- At forcepin the heading's count is Discord's, which can read one higher than the real count
  when the author added the 📌 themselves. The next 📌 change corrects it.
- The database default for a new user's balance changes only when `npm run migrate` is run.
  Nothing reads that default today.
- Not seen live, only in unit tests: the worker updating a forced pin's count, the donate
  buttons, the donate refusal, and three betting checks from build 03 (Next across a resolve,
  no winners, no refunds). `/balances` and `/beg` were seen live.
- Forcepin on a message already on the board posts a second copy, and six older admin checks log
  their denials in their own way (build 06).

## Install test

This project's install is a deploy, so the install test is the deployed bot. The agent cannot
see Heroku, so the developer confirms the rows. The deploy was the developer's push over the
running app, not a clean install on a new app, so no row can be a clean install.

Review owes nothing to publish ([4-review.md](4-review.md), *Requirements met*), so no
requirement id needs a row here.

| # | Check | Result |
|---|---|---|
| 1 | Heroku is running a release built from the reviewed code (Activity tab) | Pending the developer |
| 2 | Both dynos are up and the bot answers a command | Pending the developer |

## Withdrawing it

Follow *Rolling back* in [4-review.md](4-review.md). In short: `heroku rollback v<N>` to the
release before the F1 push returns both dynos to 1.4.0-alpha at once. For good, restore the
code from build 04's tag in a new commit, push it, and run `npm run register` so Discord shows
the old forcepin description. Nothing in the database changed, so nothing there is undone. A
withdrawn number is not reused; the replacement is 1.4.2-alpha.

## Edit log

- **2026-11-27** — publish doc written: 1.4.1-alpha confirmed, release notes, install rows awaiting the developer.

## Evidence

```console
$ git log origin/main --oneline -4; git diff --stat 16c7aa1 origin/main -- . ':!docs' | tail -3
c796728 review 05: draft, docs true to build, I1-I3, FA1-FA2 planned
04451d1 dev 05: signed off, accepted commit recorded
16c7aa1 dev 05: acceptance table filled, awaiting sign-off
d64f604 dev 05: next = push, register, MC4
 README.md                   | 11 ++++++++---
 src/lib/messages/catalog.js |  4 ++--
 3 files changed, 11 insertions(+), 5 deletions(-)
```

```console
$ git diff --stat origin/main HEAD -- . ':!docs' | wc -l
0
```

```console
$ grep -n '"version"' package.json
4:  "version": "1.4.1-alpha",
```

```console
$ npm test 2>&1 | grep -E '^ℹ (tests|pass|fail)'
ℹ tests 229
ℹ pass 229
ℹ fail 0
```
