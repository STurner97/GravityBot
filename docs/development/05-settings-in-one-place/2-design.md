# Build 05 — Phase 2: Design

<!-- pipeline:nav -->
> **Build 05 — Message values in one place** · Phase 2 of 5 · signed off
> [← Requirements](1-requirements.md) · [State](0-build.md) · [Development →](3-development.md) · [All builds](../README.md)
<!-- /pipeline:nav -->

## Part 1 — Research

Each topic from [1-requirements.md](1-requirements.md), what settled it, and the answer. The
commands and their output are quoted under [Evidence](#evidence).

### R1 — Which file holds the values

`src/config.js` throws on import when `PUBLIC_KEY` and the other required variables are absent
(evidence 1), so a test, or `npm run register`, cannot import a constant from it without a full
environment. The command definition files import nothing today (evidence 2), so registering
commands needs only `APP_ID` and `DISCORD_TOKEN`. If C1's `/balances` description read the
starting credits from `config.js`, registering would start needing `DATABASE_URL` and
`PUBLIC_KEY` too.

**Answer:** a new plain module with no imports, `src/features/betting/creditRules.js`. Every
value M1 names is a betting rule, so it lives with betting; the pin threshold stays in
`pinboard/data.js` (W2).

### R2 — Can `migrate.js` use the same constant

`migrate.js` is a plain ES module at the root, so it can import `creditRules.js`, which needs
no environment. PostgreSQL cannot take the default as a `$1` parameter: only `SELECT`,
`INSERT`, `UPDATE`, `DELETE`, `MERGE` and `VALUES` statements can be prepared (evidence 4), and
`CREATE TABLE` and `ALTER TABLE` are neither. The value has to be written into the SQL text.
That is not user input, and a test keeps it a whole number, so CLAUDE.md's rule against
interpolating user-supplied values is not broken.

Nothing reads the database default today: the only insert into `users` passes the balance as
`$2` (evidence 3). The default is a safety net, not behaviour.

**Answer:** yes. `migrate.js` imports `STARTING_BALANCE` and writes it into its three balance
statements. While the value is 1000, the SQL it sends is the same as today's.

### R3 — How `forcedHeading` takes a count

The messages library already has plural messages (`pinboard.post.heading` is one): a
`pluralMessage('count')` in the catalog, and `uses`, `one` and `other` in the file. Changing
the catalog entry makes both `messages.json` and the reference fixture fail the check until
they take the same shape (evidence 5), which is the check doing its job.

The count is the harder half, at two moments:

- **When the worker updates a forced pin**, it already has the real count: it counts the users
  who reacted with the pin emoji, leaving out bots and the message's author (evidence 7). Only
  the heading throws the count away. Passing it through fixes this path.
- **When `/pinboard forcepin` posts**, the handler passes a fixed `count: 1` and stores
  `reactionCount: 1` (evidence 8). The message it fetches from Discord carries each reaction's
  `count`, which is Discord's total and includes every reactor (evidence 6): the author's own 📌
  and any bot's would be counted, where the worker would not count them. Getting the worker's
  exact number would take another Discord call, to list the reactors, inside a handler that is
  not deferred and must answer within three seconds. See push-back P1.

### R4 — Does the fixture change

Yes. The fixture is compiled against the same catalog as `messages.json`, so a catalog change
that adds a value breaks it (evidence 5). Its *wording* does not change: the rendered text of
`balances` when empty, and of a forced heading at a count of 1, stay exactly as they are, and
the wording tests prove that.

The evidence also shows a snag. A list message's `values` are shared by its header and its
empty text, so adding `startingBalance` to `balances` makes its header declare `"uses":
"{startingBalance}"` even though the header never shows it. See *Technical integration*.

### R5 — Registering the commands again

`npm run register` runs `commands.js`, which sends every command definition to Discord in one
`PUT` (evidence 10). Discord's documentation says that call overwrites the application's whole
global command list (evidence 9). The code sends all three features' commands together, so
nothing the code defines is lost; a command registered live that the code does not define would
be deleted. The code under the call logs an error and still exits normally, so its output has
to be read.

This machine has no `.env` and no Heroku CLI (evidence 11), so the agent cannot register. The
developer does, with the same variables the bot has. Registering changes only Discord's
definitions, not the running code, so it is safe on the live bot; Discord can take a short
while to show new descriptions. See open question O2.

## Part 2 — The design

### Core functionality

The credit values the bot uses, the starting balance, the most you can hold and still `/beg`,
and the donate button amounts, are each written once, in one small file. Everything that needs
one reads it from there: the betting code, the message that names the default balance, the
`/balances` description and the database setup script. Changing a value is still an edit, a
commit and a push, but it is one edit.

Alongside that, a forced pin's heading shows how many 📌 it really has, "📌 2 Pins (forced)",
instead of always "1 Pin", and `/pinboard forcepin` stops describing itself as a testing tool.

### Technical integration / back end

The stack is fixed by `docs/project.md` and unchanged: Node.js ES modules, discord.js v14,
Express, PostgreSQL through `pg`. No dependency is added.

**`src/features/betting/creditRules.js`** (new, no imports) exports:

```js
export const STARTING_BALANCE = 1000;
export const BEG_BALANCE_LIMIT = 10;
export const DONATE_AMOUNTS = [1, 50, 100];
```

with a one-line why-comment each. Its readers:

| Reader | Uses |
|---|---|
| `betting.js` | `STARTING_BALANCE`, imported from here instead of `config.js` |
| `betting/handlers.js` | `BEG_BALANCE_LIMIT`, `DONATE_AMOUNTS`, its own two constants deleted; `STARTING_BALANCE` for `/balances` (M2) |
| `betting/commands.js` | `STARTING_BALANCE` in the `/balances` description (C1) |
| `migrate.js` | `STARTING_BALANCE` in the balance column default and the DO block (R2) |

`config.js` keeps environment configuration and `PREDICTIONS_PAGE_SIZE` (W7).

**The donate button checks its amount (C2).** `creditRules.js` also exports a pure
`isDonateAmount(amount)`, true only for a member of `DONATE_AMOUNTS`. `handleDonateButton`
calls it as a guard after the self-donation check and before `donateCredits`. A refused press
logs `[Betting] donorId=… recipientId=… amount=… action=donateRefused` and replies with a new
generic message, `donate.invalidAmount` ("❌ That donation amount is not allowed."), added to
the catalog, `messages.json`, the fixture and the betting wording test. Every button the bot
shows carries an allowed amount, so their behaviour does not change (M4).

**List messages get their own empty-text values.** `listMessage` takes an optional
`emptyValues`, the values only the empty text may use. `checkMessages` compiles a list's
`empty` against `emptyValues` when given, and its `header` against `values` as now. Rendering
already passes every value to both, so `renderMessage` does not change. `balances` becomes
`listMessage({ itemValues: ['userId', 'balance'], emptyValues: ['startingBalance'] })`, and
only its `empty` text declares `"uses": "{startingBalance}"`. The alternative, declaring the
value on the header too, needs no library change but leaves a `uses` line in `messages.json`
that does nothing, which the next person to edit the file would have to puzzle out.

**The forced heading counts.** `pinboard.post.forcedHeading` becomes
`pluralMessage('count', [], { shownAs: 'embedAuthorName' })`, with `one` "📌 {count} Pin
(forced)" and `other` "📌 {count} Pins (forced)". `buildPinboardEmbed` passes `{ count }` to
whichever heading it picks. The worker needs no other change.

**Counting at forcepin.** Two pure functions in `pinboard/worker/pinRules.js`, which already
holds the pin decisions:

- `isPinEmoji(emojiName, configEmoji)`: the emoji match now written inline in
  `shouldProcessReaction`, moved so both paths share it.
- `countPinReactions(reactions, configEmoji)`: the `count` of the reaction in a fetched
  message's `reactions` whose emoji matches, or 0 when there is none.

`handleForcePin` calls `countPinReactions(message.reactions, config.emoji)` once and passes the
result as both the heading's `count` and the stored `reactionCount`. The handler otherwise
stays as it is, because moving it out of `handlers.js` is build 06's (W4).

### Data

No table, column or row changes, and no migration is run.

- `migrate.js` writes the default from the constant. While `STARTING_BALANCE` is 1000 its SQL
  is the same as today's, so running it again does nothing new. If the value later changes,
  running `migrate.js` moves the database default with it; nothing depends on that default
  meanwhile (R2).
- A forced pin made after this build stores its Discord count in
  `pinboard_posts.reaction_count` instead of 1. Nothing decides anything from that column: the
  worker recounts on every reaction. Existing rows are untouched.

### How each requirement is met

| # | Satisfied by |
|---|---|
| M1 | `creditRules.js` holds the three values; `betting.js`, `betting/handlers.js`, `betting/commands.js` and `migrate.js` import them; the copies in `config.js`, `handlers.js`, `messages.json`, `commands.js` and `migrate.js` are deleted |
| M2 | `balances` gains `emptyValues: ['startingBalance']`; `messages.json` and the fixture write `{startingBalance}`; `handleBalances` passes `STARTING_BALANCE`; a wording test renders the old text exactly |
| M3 | `forcedHeading` as a plural on `{count}`; `buildPinboardEmbed` passes the count; the worker's count flows through; `handleForcePin` uses `countPinReactions` (P1) |
| M4 | The same values, read from a new place: existing betting and pinboard tests stay green unchanged, apart from the two wording-fixture shapes; no migration |
| S1 | `pinboard/commands.js`: forcepin's description reads "Pin a message by hand, or bring back one taken down" (51 characters; Discord allows 100); the developer registers (O2) |
| S2 | No code. Run during acceptance on throwaway predictions, below |
| S3 | `migrate.js` reads the constant, so the two cannot differ in the source; a test reads `migrate.js` and fails if a balance default is written as a number (P2) |
| C1 | The `/balances` description is built from `STARTING_BALANCE` |
| C2 | `isDonateAmount` in `creditRules.js`, a guard in `handleDonateButton`, and the new `donate.invalidAmount` message |

### Feature plan

| Feature | Requirements | Tests first | Accepted by |
|---|---|---|---|
| F1 — A forced pin shows its count | M3 | `pinRules.test.js`: `isPinEmoji` for 📌, `pushpin` and another emoji; `countPinReactions` with none, one match, a match among others. `pinboardEmbed.test.js`: forced headings at 0, 1 and 3. `helpers.test.js`: a forced pin updated at 2 is "📌 2 Pins (forced)". `checkLengths` covers the new plural | The developer pushes. On a throwaway message in a whitelisted channel with one or two 📌 from other people, the developer runs `/pinboard forcepin`, which posts publicly in the pinboard channel. The heading shows that count. Another person's 📌, still below the threshold, updates it (MC1, MC2) |
| F2 — Credit values in one place | M1, M2, M4, S3, C1, C2 | `creditRules.test.js`: each value a positive whole number, the donate amounts distinct; `isDonateAmount` true for 1, 50 and 100, false for 25, 0, -1 and `NaN`. Betting `wording.test.js`: `donate.invalidAmount`. `checkMessages.test.js`: a list's empty text may use `emptyValues` and its header may not. Betting `wording.test.js`: empty `balances` with `startingBalance: 1000` renders the old text. A `migrate.js` text test (S3). A test that the `/balances` description names `STARTING_BALANCE` (C1) | The developer reads `creditRules.js` and the search for the old literals. After a push, the developer runs `/balances` and `/beg` (MC3). The donate buttons need a balance of 10 or less, see MC3 |
| F3 — Forcepin's description, and the betting checks never run live | S1, S2 | A test that forcepin's description no longer says "for testing" | The developer registers the commands (O2) and sees the new description in Discord (MC4). Then, on throwaway predictions: Next on `/predictions` across a resolve; "too rich to beg"; a resolve nobody won; a void with no bets (MC5) |

F1 comes first because it is where the build meets Discord in a way the tests cannot see:
the shape of a fetched message's reactions, and the worker's update of a forced pin. F2 touches
Discord only through replies that already work. F3 is the registration, which needs the code
pushed, and the S2 checks, which need nothing built.

### Manual checks

The adapters stay thin: `handleForcePin` fetches and posts, `countPinReactions` and the heading
hold the logic and are unit tested, and the worker's reaction handling is unchanged apart from
the shared emoji match. At development the developer ran MC1 and MC4 and waived MC2, MC3 and
MC5 as low risk; the results are in [3-development.md](3-development.md).

| # | Check | Covers |
|---|---|---|
| MC1 | A forcepin of a message with one or two 📌 from other people shows that number in the heading; one with none shows "📌 0 Pins (forced)". If the author reacted to their own message, the heading counts it too (P1) | M3, forcepin path |
| MC2 | Another person adds a 📌 to the forced pin's message, below the threshold: the pin post's heading updates to the new count and still says "(forced)" | M3, worker path |
| MC3 | `/balances` lists balances as before. `/beg` with a balance over 10 says "too rich". The donate buttons read 1, 50 and 100. Seeing them needs the developer's balance at 10 or less: `/changebalance` on the developer's own row, said aloud, set back afterwards. Pressing one's own button gives the "cannot donate to yourself" reply. A refused amount (C2) cannot be produced from Discord's own buttons, so C2 is proven by its unit test and a reading of the handler, not live | M4, S2, C2 |
| MC4 | The register run's output shows no error, and Discord shows forcepin's new description | S1 |
| MC5 | On predictions made for the test, with only the developer's bets: `/predictions` Next across a resolve; a resolve with no winning bets; a void with no bets. Each announcement read against `messages.json`. The developer's balance changes by the bets placed | S2 |

### What this build retires

- `STARTING_BALANCE` in `config.js`, and its comment that it "must match" `migrate.js`.
- `BEG_BALANCE_LIMIT` and `DONATE_AMOUNTS` inside `betting/handlers.js`.
- The literal 1000 in `messages.json`, the reference fixture, the `/balances` description, and
  the three places in `migrate.js`.
- The fixed "📌 1 Pin (forced)" heading, and forcepin's hard-coded `count: 1` and
  `reactionCount: 1`.
- The inline emoji match in `shouldProcessReaction`, replaced by `isPinEmoji`.
- Forcepin's "(for testing)", and build 04's W7 and W10.

### Version

| | |
|---|---|
| Target version | 1.4.1-alpha |
| Stage | alpha |
| Previous version | 1.4.0-alpha |
| Why this number | PATCH: the values move without changing behaviour, the forced heading's count is a defect fix, the donate check closes a missing validation, and forcepin's description is wording. Nothing new can be done with the bot. Still alpha: the roadmap has build 06 and more to come. 1.4.1-alpha was named as 1.4.0-alpha's replacement if it were withdrawn; it never was, so the number is free. A withdrawal later would take the next free number |

## Push-back on the requirements

**P1 — M3 at forcepin is Discord's count, not the worker's.** The worker counts the reactors
and leaves out bots and the author; Discord's `count` on a fetched message includes them (R3).
The design uses Discord's count, which costs no extra call in a handler with three seconds to
answer. It reads one higher than the worker would when the author 📌'd their own message, and
the first reaction change afterwards corrects it. The exact count needs a second Discord call
per forcepin. M3 stays a Must; its verdict at forcepin will likely be *Pass with a limit*. The
developer chose Discord's count (O1).

**P2 — S3 can only guard the source.** With `migrate.js` reading the constant, the source
cannot drift. The default stored in the live database can, if the value changes and
`migrate.js` is not run, and no test here can see the live database. That gap does nothing
today, because no insert uses the default (R2). S3 stays a Should, met as above.

**P3 — A new finding: the donate button trusts its amount.** `handleDonateButton` reads the
amount from the button's `custom_id` and does not check it is one of `DONATE_AMOUNTS`. Whether
Discord lets a client send a `custom_id` that is not on the message is not established.
The agent proposed it as a Won't-have for build 06; the developer made it **C2, a Could in this
build** (O3). It refuses only amounts no button offers, so M4 holds.

## Open questions for the developer

All four answered by the developer on 2026-11-27.

| # | Question | Answer |
|---|---|---|
| O1 | At forcepin, Discord's count (no extra call, can read one high) or the exact count (a second Discord call per forcepin)? | Discord's count |
| O2 | Who registers the commands, and how? This machine has no `.env` or Heroku CLI | The developer, after F3's push, runs `npm run register` in a Heroku one-off console, so it registers exactly what is deployed, and pastes the output to the agent |
| O3 | Does P3's donate check go into the Won't-have list as W8, for build 06? | No: C2, a Could in this build |
| O4 | Is 1.4.1-alpha the version? | Yes |

## Edit log

- **2026-11-27** — research R1-R5 with evidence; design drafted, F1 forced count first.
- **2026-11-27** — push-back P1-P3, open questions O1-O4, version 1.4.1-alpha proposed.
- **2026-11-27** — O1-O4 answered: Discord's count, developer registers via Heroku console, donate check as C2 in F2, 1.4.1-alpha.
- **2026-11-27** — review: description length 51 not 66, forced heading test file, manual checks run and waived noted.

## Evidence

```console
$ env -i PATH=$PATH node -e "import('./src/config.js').catch(e => console.log(e.message))"
Missing required environment variable: PUBLIC_KEY
```

```console
$ grep -n '^import' commands.js src/features/*/commands.js
commands.js:1:import 'dotenv/config';
commands.js:2:import { InstallGlobalCommands } from './utils.js';
commands.js:3:import { BETTING_COMMANDS } from './src/features/betting/commands.js';
commands.js:4:import { DEBUG_COMMANDS } from './src/features/debug/commands.js';
commands.js:5:import { PINBOARD_COMMANDS } from './src/features/pinboard/commands.js';
```

```console
$ grep -rn 'INSERT INTO users' --include=*.js . | grep -v node_modules
./betting.js:7:        'INSERT INTO users (user_id, balance) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING',
```

```console
$ curl -sL https://www.postgresql.org/docs/current/sql-prepare.html | grep -o 'Any <code[^.]*statement\.'
Any <code class="command">SELECT</code>, <code class="command">INSERT</code>, <code class="command">UPDATE</code>, <code class="command">DELETE</code>, <code class="command">MERGE</code>, or <code class="command">VALUES</code> statement.
```

```console
$ node --input-type=module -e "import {readFileSync} from 'node:fs'; import {catalog, listMessage, pluralMessage} from './src/lib/messages/catalog.js'; import {checkMessages} from './src/lib/messages/checkMessages.js'; const c = {...catalog, 'balances': listMessage({itemValues: ['userId','balance'], values: ['startingBalance']}), 'pinboard.post.forcedHeading': pluralMessage('count', [], {shownAs: 'embedAuthorName'})}; for (const f of ['messages.json','src/lib/messages/fixtures/wording-cb1f8a5.json']) console.log(f, checkMessages(readFileSync(f,'utf8'), c).problems)"
messages.json [
  {
    message: 'balances',
    problem: 'header: needs "uses": {startingBalance}'
  },
  {
    message: 'pinboard.post.forcedHeading',
    problem: 'must be { "uses", "one", "other" }'
  }
]
src/lib/messages/fixtures/wording-cb1f8a5.json [
  {
    message: 'balances',
    problem: 'header: needs "uses": {startingBalance}'
  },
  {
    message: 'pinboard.post.forcedHeading',
    problem: 'must be { "uses", "one", "other" }'
  }
]
```

```console
$ grep -n 'Total number of times' node_modules/discord-api-types/payloads/v10/message.d.ts
474:     * Total number of times this emoji has been used to react (including super reacts)
```

```console
$ grep -n -B1 -A3 'export async function getReactionCount' src/features/pinboard/worker/helpers.js
12-// Returns the number of non-bot, non-author reactions on a message.
13:export async function getReactionCount(reaction, messageAuthorId) {
14-  const users = await reaction.users.fetch();
15-  return users.filter(user => !user.bot && user.id !== messageAuthorId).size;
16-}
```

```console
$ grep -n -A2 'count: 1,\|reactionCount: 1,' src/features/pinboard/handlers.js
116:      count: 1,
117-      forced: true,
118-      messageUrl: sourceMessageUrl,
--
146:      reactionCount: 1,
147-      pinState: PIN_STATE.forced,
148-    });
```

```console
$ curl -sL https://raw.githubusercontent.com/discord/discord-api-docs/main/developers/interactions/application-commands.mdx | grep -n -i -A4 'Bulk Overwrite Global Application Commands'
1297:## Bulk Overwrite Global Application Commands
1298-<Route method="PUT">/applications/[\{application.id\}](/developers/resources/application#application-object)/commands</Route>
1299-
1300-Takes a list of application commands, overwriting the existing global command list for this application. Returns `200` and a list of [application command](/developers/interactions/application-commands#application-command-object) objects. Commands that do not already exist will count toward daily application command create limits.
1301-
```

```console
$ grep -n '"register"' package.json; grep -n 'PUT' utils.js
14:    "register": "node commands.js",
33:    await DiscordRequest(endpoint, { method: 'PUT', body: commands });
```

```console
$ test -f .env && echo '.env present' || echo 'no .env'; command -v heroku || echo 'no heroku CLI'
no .env
no heroku CLI
```
