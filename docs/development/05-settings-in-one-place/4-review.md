# Build 05 — Phase 4: Review

<!-- pipeline:nav -->
> **Build 05 — Message values in one place** · Phase 4 of 5 · signed off
> [← Development](3-development.md) · [State](0-build.md) · [Publish →](5-publish.md) · [All builds](../README.md)
<!-- /pipeline:nav -->

## Deployment

The project deploys with `git push origin main` ([docs/project.md](../../project.md)): Heroku
builds `main` and restarts both dynos, `web` (`app.js`) and `worker` (`pinboard-worker.js`).
No migration was run. The build went out in two pushes and one registration:

| Step | Commit | What it carried |
|---|---|---|
| F1 push | `207bfad` | The forced heading's count and `countPinReactions`, version 1.4.1-alpha |
| F2 and F3 push | `68ba9a5` | `creditRules.js`, the donate check, forcepin's new description. `origin/main` is at `d64f604`, a document commit after it |
| Register | — | The developer ran `npm run register` in a Heroku one-off console. Discord shows the new description (MC4) |

The accepted commit `16c7aa1` and everything after it change documents only, and review's one
code-file change is a comment (I3). The code live now is the accepted code (evidence 1).
Pushing the review commits redeploys the same behaviour.

**Rolling back.** Nothing in the database changed, so the code is all there is to undo.

1. **At once:** `heroku releases` lists the releases. `heroku rollback v<N>` to the release
   before the F1 push returns both dynos to 1.4.0-alpha. A rollback lasts only until the next
   push to `main`, so follow it with step 2. Forced pins made since keep the count they stored,
   which nothing reads: the worker recounts at each reaction.
2. **For good:** restore the code from build 04's tag in a new commit, keeping the documents,
   then register the commands again so Discord shows the old forcepin description:

   ```sh
   git restore --source=build/04-admin-checks-and-unpin --staged --worktree -- . ':!docs'
   git commit -m "revert build 05 code"
   git push origin main
   ```

   Then `npm run register` in a Heroku one-off console. A `git revert` of the feature commits
   does not apply cleanly, because they also changed documents. The restore was tried in a
   throwaway worktree: the code matched the tag exactly, and the 215 tests of 1.4.0-alpha passed.

## Documents checked against reality

| Document | Matches | Corrected |
|---|---|---|
| [0-build.md](0-build.md) | No. *What this build is* said the build-03 betting checks are run on throwaway predictions; they were waived (S2) | Says they were planned and waived. Review line added to *What changed* |
| [1-requirements.md](1-requirements.md) | Yes. Every row describes what was built or deferred | W8 and W9 added for I1 and I2 |
| [2-design.md](2-design.md) | Yes in the code: every part in its tables exists with the name, file and behaviour given. Three slips: forcepin's description is 51 characters, not 66 (evidence 3); the forced headings at 0, 1 and 3 are tested in `pinboardEmbed.test.js`, not pinboard `wording.test.js`; the manual checks read as if all were run | The length and test file corrected. *Manual checks* says which were run and which waived |
| [3-development.md](3-development.md) | Mostly. F2's and F3's status still read as in progress. MC5 had no row, though S2 was waived in its place. The feedback table was empty, though the developer's choice to run only risky checks is feedback. Form: template prompts left in, manual checks out of id order | Statuses read accepted. MC5 row added. Feedback row added. Prompts removed, rows in id order |

## Requirements met

| # | Requirement | At development | Now | Owed to publish |
|---|---|---|---|---|
| M1 | One named constant per credit value, in one file | Pass | Pass: only `creditRules.js` and tests hold the numbers (evidence 2) | — |
| M2 | `balances.empty` shows the starting credits through a placeholder | Pass | Pass | — |
| M3 | A forced pin's heading shows its real 📌 count | Pass | Pass with a limit: at forcepin it is Discord's count, which can read one high (P1, accepted at design) | — |
| M4 | No behaviour changes | Pass with a limit: tests only | Pass with a limit: `/balances` and `/beg` seen live (FA1); the donate buttons not run live since the change | — |
| S1 | Forcepin's description names bringing a pin back, registered | Pass | Pass | — |
| S2 | The betting checks never run live are run | Pass with a limit: waived | Pass with a limit: waived, never seen live. Carried as W9 | — |
| S3 | `migrate.js`'s default cannot drift from the constant | Pass | Pass: in the source. The live database's default moves only when `migrate.js` runs (P2) | — |
| C1 | `/balances` description reads the constant | Pass | Pass | — |
| C2 | A donate press with a non-offered amount is refused and logged | Pass with a limit: unit test and reading | Pass with a limit: `isDonateAmount` tested, the guard read. No handler test (I1) | — |

M3's verdict now names P1's limit, which development's Pass left out; the behaviour is
unchanged, and the design recorded it. Nothing is owed to publish: publishing here is the same
push, and there is nothing to install.

## Existing documentation brought up to date

| Document | What was out of date | Fixed |
|---|---|---|
| [README.md](../../../README.md) | The directory tree lacked `creditRules.js`, and `pinRules.js` was described only as pin decisions. *Begging* gave the numbers but not where they live, and said nothing of a refused amount. The `users.balance` default read as a bare 1000. *Changing the wording* did not say that a number a message names comes from code | Tree and descriptions updated. *Begging* names `creditRules.js` and the refusal. The schema row names `STARTING_BALANCE` and when the default moves. *Changing the wording* says where such numbers are changed |
| [CLAUDE.md](../../../CLAUDE.md) | Nothing said where credit values live, so the next one could be written into a handler again | A project convention: credit values live in `creditRules.js`, and everything that names one imports it, `migrate.js` and command descriptions included |
| [docs/project.md](../../project.md) | Nothing: stack, test and deploy unchanged | — |
| Code comments | `catalog.js` said a list's `values` are shared by the header and the empty text, then contradicted itself on the next line (I3) | Rewritten as one statement |

No binding decision is recorded. That values stay in code rather than becoming run-time
settings was the developer's choice for this build (W1), and the convention that follows from
it now lives in CLAUDE.md, where conventions are kept.

## Issues found in review

| Issue | Evidence | Size | Outcome |
|---|---|---|---|
| I1 — The donate refusal has no handler test. `isDonateAmount` is tested; the guard in `handleDonateButton` that calls it is only read | `buttons.js` imports `betting.js`, which imports `db.js`, so a test of the handler needs its data functions passed in, as `resolveModal.js` does. `parseInt` gives the guard a number, so the bot's own buttons pass it | Outside scope: a test gap behind a refactor, like W4 | Build 06 (W8), with forcepin's test |
| I2 — Three of the betting checks never run live, carried since build 03, are still never run live: Next across a resolve, no winners, no refunds. "Too rich to beg" was seen in FA1 | S2 waived at development; 3-development.md MC5 | Outside scope: the code they cover did not change in this build | W9, run when a build next changes that code. The developer may say otherwise |
| I3 — `catalog.js`'s comment on `listMessage` contradicted itself | The two comment lines above `listMessage` | Small: comment only, no behaviour | Fixed in review. `npm test` 229 of 229 |

## Final acceptance

On the reviewed commit. Review changed documents and one comment, so there is no review fix to
see live. What development never saw live: `/beg` and the donate buttons (M4), the worker
updating a forced pin (MC2), and the build-03 checks (S2, now W9). The donate refusal (C2) cannot
be produced from Discord's own buttons. Following the developer's choice to run only checks with
risk, FA1 is the smoke test of the moved values; FA2 is optional.

| # | Check | How | Result |
|---|---|---|---|
| FA1 | The moved credit values read as before (M4 smoke, M1, M2) | The developer runs `/balances` and `/beg`, both private replies. `/balances` lists balances, or the default-balance text with 1000. `/beg`, with a balance over 10, says "too rich". Neither writes a row: the developer's `users` row already exists | Pass (developer's word, 2026-11-27) |
| FA2 | Another 📌 updates a forced pin's count (MC2) | On a throwaway message already force-pinned, another person adds a 📌 below the threshold: the heading's count goes up and still says "(forced)". Posts publicly | Waived by the developer as low risk: not run, unit test only |

## What this build retired

Removed, as the design predicted (evidence 2):

- `STARTING_BALANCE` in `config.js`, and its comment that it "must match" `migrate.js`.
- `BEG_BALANCE_LIMIT` and `DONATE_AMOUNTS` inside `betting/handlers.js`.
- The literal 1000 in `messages.json`, the reference fixture, the `/balances` description and
  the three places in `migrate.js`. The beg limit's literal in the `/beg` description, which the
  design did not list.
- The fixed "📌 1 Pin (forced)" heading, and forcepin's `count: 1` and `reactionCount: 1`.
- The inline emoji match in `shouldProcessReaction`, now `isPinEmoji`, and with it the
  `PINBOARD_EMOJI` import in `helpers.js`.
- Forcepin's "(for testing)". Build 04's W7 and W10 are done.

Nothing predicted survived. The remaining 1000s are in tests that render the text the code gives
them, as they should.

## Next steps

What is waiting, from this build and earlier ones:

- **W3**: the six older admin checks logging their denials through `denyNonAdmin`.
- **W4**: forcepin moved out of `pinboard/handlers.js`, with a unit test that it writes `forced`.
- **W5**: a forcepin of a message already on the board posting a second copy.
- **W8 (I1)**: a unit test of the donate refusal, with `handleDonateButton`'s data calls passed
  in.
- **W9 (I2)**: three build-03 betting checks, run when their code next changes.
- **W7**: the debug list limits and the predictions page size beside the other values, if
  wanted. W2 and W6 stay not planned.

Recommended order:

1. **Build 06 — forcepin, admin denials and handler tests (W3, W4, W5, W8), small.** Agreed
   since build 04. W4 and W8 are the same move, data calls passed into a handler so it can be
   tested, and W4 is what makes W5 testable. W3 is logging. None is risky; W5 is the only
   behaviour change, and nobody has hit it.
2. **W7 only when a message comes to need those numbers.** They show in no message today.

## Edit log

- **2026-11-27** — review drafted: deployment and rollback, documents checked, README and CLAUDE.md updated, I1-I3 found, I3 fixed, final acceptance planned.
- **2026-11-27** — developer: FA1 passed, "too rich to beg" seen live; FA2 waived as low risk.

## Evidence

```console
$ git diff --stat d64f604 16c7aa1 -- . ':!docs' | wc -l; git log -1 --format=%h origin/main
0
d64f604
```

```console
$ grep -rn 'STARTING_BALANCE = \|BEG_BALANCE_LIMIT = \|DONATE_AMOUNTS = \|for testing\|count: 1,\|reactionCount: 1,\|1000 credits\|default 1000' --include=*.js --include=*.json . | grep -v node_modules
./src/features/betting/wording.test.js:33:    '💰 Everyone has the default balance (1000 credits).'
./src/features/betting/creditRules.js:5:export const STARTING_BALANCE = 1000;
./src/features/betting/creditRules.js:8:export const BEG_BALANCE_LIMIT = 10;
./src/features/betting/creditRules.js:11:export const DONATE_AMOUNTS = [1, 50, 100];
./src/features/debug/formatDebugReplies.test.js:72:    '🧪 **User <@5>**\nBalance: 1000 credits\nRecent bets (max 3):\nNo bets found.'
./src/features/pinboard/pinboardEmbed.test.js:54:  assert.deepEqual(buildPinboardEmbed({ ...post, count: 1, forced: true }, text), embedAt('📌 1 Pin (forced)'));
```

```console
$ node -e "import('./src/features/pinboard/commands.js').then(m => console.log(m.PINBOARD_COMMANDS[0].options.find(o => o.name === 'forcepin').description.length))"
51
```
