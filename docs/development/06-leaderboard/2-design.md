# Build 06 — Phase 2: Design

<!-- pipeline:nav -->
> **Build 06 — Leaderboard of participating members** · Phase 2 of 5 · awaiting sign-off
> [← Requirements](1-requirements.md) · [State](0-build.md) · Development → · [All builds](../README.md)
<!-- /pipeline:nav -->

## Part 1 — Research

Each research topic from [1-requirements.md](1-requirements.md), what settled it, and the
evidence (E1–E18, at the end of this document).

| # | Finding | Evidence |
|---|---|---|
| R1 | **The figures can be read safely.** Every path that writes a bet creates the member's `users` row first, so a participant without a row exists only if rows were written outside the bot. The design counts a missing row as the starting balance, the figure `getUserBalance` would create. `sum(integer)` returns `bigint`, which pg hands back as a string, so `betting.js` converts the sums to numbers. Balances and stakes read in separate statements could catch a bet halfway through: debited but not yet counted. The reads therefore share one `REPEATABLE READ` snapshot | E1, E3, E4, E17 |
| R2 | **Yes.** Resolve and void both set `resolved = TRUE`, so "open" is exactly `resolved = FALSE`, and voided stakes, already refunded, drop out. No bet can point at a missing prediction: the foreign key has been there since the first commit | E1, E2 |
| R3 | **Mostly settled; one part is checked live.** `CHANNEL_MESSAGE_WITH_SOURCE` is a valid answer to a button, and a response without the `EPHEMERAL` flag is public. Only the member who ran the command sees an ephemeral reply, so only they can click its button. The bot already turns a click on the private `/predictions` list into a public `bet.placed` post, through a modal. Discord's documents do not say what appears above a public message made from a button on a private one. That is the riskiest seam, so it is F1's first check (MC3) | E5, E15, E16 |
| R4 | **Yes.** Interaction responses parse user mentions by default, which is why public replies ping today. `"parse": []` suppresses every mention; the mention stays in the text and Discord draws it as a name. No reply the bot sends sets `allowed_mentions` | E5, E10, E18 |
| R5 | **Two ways; one is recommended (O1).** *Get Guild Member*, once per participant, needs no setting but is up to 20 requests per use. *List Guild Members* is one request for up to 1000 members but needs the Server Members privileged intent switched on in the Developer Portal. Switching it on does not affect the pinboard worker, which does not ask for it. Every interaction in a server carries `guild_id`. A round trip to Discord takes about 80 ms from the developer's machine, so one list request plus the database reads sits well inside the 3-second limit, and `/leaderboard` does not defer. Each use logs its time, so MC7 confirms this on Heroku | E5, E6, E7, E9 |
| R6 | **W1's figure does not hold.** With the wording the requirements gave as an example, a typical line is 82 characters and the longest possible 101, so 24 or 19 lines fit in 2000. A compact wording fits 35 or 26. See push-back P1. Discord rejects a reply over the limit outright (build 01), so the builder never sends one: it drops whole lines that do not fit and ends with a cut marker | E13, E14 |
| R7 | **`/balances` touches nine places.** Its catalog entry cannot stay behind: without it, both `messages.json` and the reference fixture report `balances` as "not a message the bot uses", and `npm test` fails. So the message leaves all three files in one commit, with its two wording tests and build 05's C1 test of its description. Registering is as in build 05: after the push, the developer runs `npm run register` in a Heroku one-off console. The README names `/balances` three times; review rewrites those lines | E11, E12 |
| R8 | **Yes, servers only.** `integration_types: [0]` (installed to the server) and `contexts: [0]` (in a server). The private-channel context matters only for user installs, and the router already refuses DMs. With the command offered only in the server, every use carries the `guild_id` that S2 needs | E8 |

## Part 2 — The design

### Core functionality

A member types `/leaderboard` in an allowed channel. The bot replies privately with everyone who
has ever placed a bet or created a prediction, ranked by their total: credits on hand plus
credits staked on predictions still open. Each line shows the total and both parts. Equal totals
share a position, and the member's own line is marked. Members who have left the server are
left out.

Under the list is a **Share in channel** button. Clicking it works the standings out again and
posts them publicly in the same channel. The names in the post notify no one. Each click posts
once more; the button stays on the private reply.

`/balances` is removed.

### Technical integration / back end

**Stack: unchanged, and binding.** Node.js with ES modules, Express, PostgreSQL through `pg`,
and `discord-interactions` for its constants. No new dependency. The member list is fetched with
the existing `DiscordRequest` in `utils.js`.

**Pattern: the feature-module shape `/predictions` already uses.** Pure functions hold every
rule and are unit tested (`predictionsList.js`). A thin adapter fetches, builds and logs
(`loadPredictionsPage.js`). Handlers only pick the response shape.

| Component | File | Kind | What it does |
|---|---|---|---|
| `getLeaderboardData` | `betting.js` | Adapter, SQL | In one `REPEATABLE READ` transaction: every balance, stake sums per member split by `resolved`, and the distinct creator ids. Converts the sums to numbers. Holds no rules |
| `buildStandings` | `src/features/betting/leaderboard.js` | Pure | M1 and M2: who participates, credits on hand (the starting balance when there is no row), credits in open bets, and the total |
| `rankStandings` | `leaderboard.js` | Pure | S2's filter (a set of member ids, or `null` to show everyone), M3's order, S1's shared positions |
| `buildLeaderboardMessage` | `leaderboard.js` | Pure | The text: header and lines, C1's marker on the viewer's line, M8's empty text. It fits 2000 characters by whole lines and returns `{ content, cut }` |
| `buildShareRow` | `leaderboard.js` | Pure | The share button's row, with custom id `leaderboard_share` |
| `collectPages` | `src/lib/guildMembers.js` | Pure | Asks for pages of 1000 until one comes back short. Takes the page fetcher as an argument |
| `fetchGuildMemberIds` | `src/lib/guildMembers.js` | Adapter, Discord | `GET guilds/{guild}/members?limit=1000&after=…` through `collectPages`; returns a set of ids |
| `loadLeaderboard` | `src/features/betting/loadLeaderboard.js` | Adapter | Reads the data and the member ids, builds the message and logs one structured line. If the member lookup fails, it shows every participant and logs the error (O2) |
| `handleLeaderboard` | `handlers.js` | Handler | `ephemeral(content, [shareRow])`, with the viewer marked |
| `handleLeaderboardShareButton` | `buttons.js` | Handler | `publicWithoutPings(content)`, with no viewer, so no marker |
| `publicWithoutPings` | `src/lib/response.js` | Response shape | Type 4, no flags, `allowed_mentions: { parse: [] }` |

The rules live in JavaScript, not SQL, because M1 and M2 were agreed as unit tested and this
project's tests have no database. The SQL stays plain reads:

```sql
SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;   -- first statement inside withTransaction
SELECT user_id, balance FROM users;
SELECT b.user_id, p.resolved, SUM(b.amount) AS amount
  FROM bets b JOIN predictions p ON p.id = b.prediction_id
  GROUP BY b.user_id, p.resolved;
SELECT DISTINCT creator_id FROM predictions;
```

The grouped stake rows grow with members, not with bets, so the reads stay small as the game
goes on.

The two paths through the router, which is unchanged:

1. `/leaderboard` → `handleLeaderboard` → `loadLeaderboard({ guildId, viewerId })` → private
   reply with the share row.
2. The share click → the router's channel check → `handleLeaderboardShareButton` →
   `loadLeaderboard({ guildId, viewerId: null })` → public post without pings.

Each use logs, for example:
`[Betting] userId=… action=leaderboard participants=12 listed=11 hidden=1 cut=false ms=140`,
with `action=shareLeaderboard` for the click. A failed member lookup logs
`console.error('[Betting] guildId=… action=leaderboardMembers failed, showing everyone', err)`.

### User interface / front end

The command, in `commands.js`: `leaderboard`, described as "Rank everyone who has played by
credits, open bets included", with `integration_types: [0]` and `contexts: [0]`.

The proposed wording, in `messages.json`, depends on P1. With the recommended compact lines:

| Message | Text |
|---|---|
| `leaderboard.header` | `🏆 **Leaderboard** · total (on hand + in open bets)`, then a blank line |
| `leaderboard.item` | `**{position}.** <@{userId}> **{total}** ({onHand} + {staked}){viewerMarker}` |
| `leaderboard.viewerMarker` | ` ← you` |
| `leaderboard.empty` | `🏆 Nobody has placed a bet or made a prediction yet.` |
| `leaderboard.cutMarker` | `…and more` |
| `leaderboard.shareButton` | `Share in channel`, marked `shownAs: 'buttonLabel'` so its length is checked |

The private reply would read:

```
🏆 Leaderboard · total (on hand + in open bets)

1. @Ana 1450 (1150 + 300)
2. @Ben 1200 (1200 + 0) ← you
2. @Cat 1200 (900 + 300)
4. @Dev 640 (640 + 0)
                                   [ Share in channel ]
```

The public post is the same list, without the marker and without the button. If the developer
keeps the longer wording instead, the item reads
`**{position}.** <@{userId}> — **{total}** ({onHand} on hand, {staked} in open bets)`.

### Data

Nothing new is stored, no table changes and nothing is migrated. The build only reads `users`,
`bets` and `predictions`, in one read transaction per use. Rolling back is a revert, a push and
`npm run register`.

### How each requirement is met

| # | Satisfied by |
|---|---|
| M1 | `getLeaderboardData` reads every bet and creator. `buildStandings` lists the members found in either, and nobody else, whatever their balance |
| M2 | `buildStandings` computes on hand, open stakes (`resolved = FALSE` only) and their total. `leaderboard.item` shows all three |
| M3 | `rankStandings`: total highest first, then user id, so equal totals keep the same order on every run. Positions are numbered from 1 |
| M4 | `handleLeaderboard` answers with `ephemeral` |
| M5 | `buildShareRow` puts the button on the private reply. `handleLeaderboardShareButton` runs `loadLeaderboard` again at the click and posts publicly |
| M6 | `publicWithoutPings` sends `allowed_mentions: { parse: [] }` |
| M7 | Everything in *What this build retires*, then `npm run register` |
| M8 | `buildLeaderboardMessage` returns `leaderboard.empty` when nobody is listed |
| S1 | `rankStandings` gives equal totals the same position and skips the next: 1, 2, 2, 4 |
| S2 | `fetchGuildMemberIds` and `rankStandings`'s member filter |
| C1 | `buildLeaderboardMessage` adds `leaderboard.viewerMarker` to the viewer's line on the private reply only |

### Feature plan

| Feature | Requirements | Tests first | Accepted by |
|---|---|---|---|
| F1 — The leaderboard, private and shared | M1–M8, S1, C1 | `leaderboard.test.js`: `buildStandings` leaves out a member who only received credits, and keeps a bettor whose only prediction is resolved, with 0 staked. It keeps a creator, does not count voided stakes, uses the starting balance when there is no row, and sums stakes over several open predictions. `rankStandings` orders by total, keeps equal totals in user-id order, and numbers 1, 2, 2, 4; `null` members shows everyone. `buildLeaderboardMessage` gives the empty text, marks only the viewer's line and none when there is no viewer, fits 20 longest-possible lines uncut, and cuts 40 at a whole line with the marker, under 2000. `response.test.js`: `publicWithoutPings` has `parse: []` and no ephemeral flag. `commands.test.js`: `leaderboard` is defined for servers only, and `balances` is not defined. `wording.test.js`: every leaderboard message, with the `balances` tests removed | The developer pushes and runs `npm run register` in a Heroku one-off console. Then MC1 to MC5 |
| F2 — Members who left are hidden | S2 | `guildMembers.test.js`: `collectPages` stops on a short page; after exactly 1000 it asks again from the highest id; an empty server gives an empty set. `leaderboard.test.js`: `rankStandings` with a member set hides the others and numbers the rest from 1 | The developer switches on the Server Members intent (O1), then pushes. MC6 and MC7 |

F1 comes first because its seam is the least certain: a click on a private reply that posts
publicly, the mention suppression, and the new registration. All three can only be proven in
Discord. Ties and the viewer marker ride along because they are lines in functions F1 writes
anyway. F2 is the second external seam, and it is a Should: if it costs too much, the build ships
after F1.

### Manual checks

The adapters hold no rules: `getLeaderboardData` (SQL), `fetchGuildMemberIds` (HTTP), the two
handlers, and the response shape as Discord shows it. They are checked by hand:

| # | Check | Covers |
|---|---|---|
| MC1 | After F1's push and `npm run register`, typing `/` in the server offers `/leaderboard` and no longer `/balances`. In a DM with the bot, `/leaderboard` is not offered | M7, R8 |
| MC2 | `/leaderboard` in an allowed channel shows "Only you can see this". The developer's line is marked; its on-hand figure equals `/balance`, and its open-bets figure equals the sum of `/mybets` | M2, M4, C1 |
| MC3 | The share click posts the list publicly in the same channel, without the marker. Record what Discord shows above the post | M5, R3 |
| MC4 | A member named on the shared post confirms that no notification arrived | M6 |
| MC5 | The developer runs two read-only queries with `/debug sql`. First, `SELECT COUNT(*) FROM (SELECT user_id FROM bets UNION SELECT creator_id FROM predictions) p`, which equals the number of lines on the leaderboard. Second, the same subquery left-joined to `users`, counting rows with no `users` row, which is expected to be 0 | M1, R1 |
| MC6 | With the intent switched on and F2 pushed, `/leaderboard` still answers. The Heroku log line shows `hidden=`. If a past player has left the server, they are not listed | S2 |
| MC7 | In the Heroku log, `ms=` stays well below 3000 for both actions | R5 |

### What this build retires

- **`/balances`.** Its definition in `commands.js`, `handleBalances` and its registration,
  `getAllBalances` in `betting.js`, and the `balances` message in the catalog, `messages.json`
  and the reference fixture. Also its two wording tests, and build 05's C1 test that its
  description names the starting balance (E12).
- **The README's three mentions of `/balances`.** Review rewrites them for `/leaderboard`.

Nothing else becomes redundant: `/balance` and `/mybets` stay (W5).

### Version

| | |
|---|---|
| Target version | 1.5.0-alpha |
| Stage | alpha |
| Previous version | 1.4.1-alpha (build 05, awaiting its publish sign-off); 1.4.0-alpha is the last published |
| Why this number | A new command replacing an old one is a body of new scope, so MINOR goes up. The stage stays alpha, for the developer's testing, as every version has since pipeline was adopted. If build 05 is never published, 1.5.0-alpha still follows 1.4.0-alpha |

## Push-back on the requirements

**P1 — W1's figure is wrong, and the example wording leaves little room.** W1 says one message
holds about 30 to 40 lines. With the wording the requirements used as an example ("700 — 400 on
hand, 300 in open bets"), 24 typical lines fit, or 19 at the longest possible (E13). Under 20
members have played, so a few more players would start cutting the list. Three ways on:

- **a) Compact lines, with the legend in the header (recommended).** For example
  `1. @Ana 1450 (1150 + 300)` under "total (on hand + in open bets)". This fits 35 typical lines,
  or 26 at the longest (E14). M2 is still met, since every line shows all three figures.
- **b) Keep the longer wording.** W1's threshold becomes about 20 lines, close to today's count.
- **c) Put the list in an embed**, which allows 4096 characters. This changes how mentions
  render and was not researched.

Either way, the reply is never too long to send: it drops whole lines and ends with the cut
marker, and the log line says `cut=true`. No priority changes. W1's text is amended to the
measured figure for the chosen wording, and the developer re-agrees it.

## Edit log

- **2026-12-06** — research R1-R8, E1-E18; design, F1-F2, MC1-MC7; push-back P1; O1-O4 to
  developer; version 1.5.0-alpha proposed.

## Evidence

Commands and their output, verbatim, as `pipeline evidence` recorded them.

**E1** — Every path that writes a bet creates the member's `users` row first; nothing deletes
bets but the reset; resolve and void both set `resolved = TRUE` (R1, R2).

```console
$ grep -n 'await ensureUser\|INSERT INTO bets\|DELETE\|TRUNCATE\|resolved = TRUE' betting.js
16:    await ensureUser(userId);
42:            (SELECT COUNT(*) FROM predictions WHERE resolved = TRUE) AS resolved_predictions,
51:    await ensureUser(userId);
85:        await client.query('TRUNCATE TABLE bets CASCADE');
86:        await client.query('TRUNCATE TABLE predictions CASCADE');
87:        await client.query('TRUNCATE TABLE users CASCADE');
96:        await ensureUser(donorId, client);
97:        await ensureUser(recipientId, client);
127:        await ensureUser(userId, client);
177:        await ensureUser(creatorId, client);
195:            'INSERT INTO bets (prediction_id, user_id, prediction, amount) VALUES ($1, $2, $3, $4)',
248:        await ensureUser(userId, client);
259:            'INSERT INTO bets (prediction_id, user_id, prediction, amount) VALUES ($1, $2, $3, $4)',
311:            'UPDATE predictions SET resolved = TRUE, outcome = $2 WHERE id = $1',
326:            await ensureUser(bet.user_id, client);
377:            await ensureUser(bet.user_id, client);
389:            'UPDATE predictions SET resolved = TRUE, outcome = $2 WHERE id = $1',
```

**E2** — The bets foreign key has existed since the first commit (R2).

```console
$ git show 6538e2a:migrate.js | grep -n 'REFERENCES'
27:      prediction_id INTEGER NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
```

**E3** — Postgres: `sum(integer)` returns `bigint` (R1).

```console
$ curl -s https://www.postgresql.org/docs/current/functions-aggregate.html | sed 's/<[^>]*>//g' | grep -n 'sum ( smallint\|sum ( integer'
468:               sum ( smallint ) → bigint
469:              sum ( integer ) → bigint
```

**E4** — pg returns `bigint` as a JavaScript string, `integer` as a number (R1).

```console
$ node -e "import('pg').then(({ default: pg }) => { console.log('int8 (bigint) parses to', typeof pg.types.getTypeParser(20)('700')); console.log('int4 (integer) parses to', typeof pg.types.getTypeParser(23)('700')); })"
int8 (bigint) parses to string
int4 (integer) parses to number
```

**E5** — Discord: the response types, the `allowed_mentions` and `guild_id` fields, and the
3-second rule (R3, R4, R5).

```console
$ curl -s https://raw.githubusercontent.com/discord/discord-api-docs/main/developers/interactions/receiving-and-responding.mdx | grep -n '^| CHANNEL_MESSAGE_WITH_SOURCE\|^| UPDATE_MESSAGE\|^\\\* Only valid for\|^| allowed_mentions?\|^| guild_id? \|must send an initial response within 3 seconds' | cut -c1-260
29:| guild_id?                      | snowflake                                                                                                                                   | Guild that the interaction was sent from                                        
120:| guild_id?  | snowflake                                                                                                                                                                          | ID of the guild the command is registered to                
271:| CHANNEL_MESSAGE_WITH_SOURCE             | 4     | Respond to an interaction with a message                                                                                                                                                                    
274:| UPDATE_MESSAGE\*                        | 7     | For components, edit the message the component was attached to                                                                                                                                              
280:\* Only valid for `MODAL_SUBMIT` and [component-based](/developers/components/reference) interactions.
298:| allowed_mentions? | [allowed mentions](/developers/resources/message#allowed-mentions-object)              | [Allowed mentions](/developers/resources/message#allowed-mentions-object) object                                                                 
351:Interaction `tokens` are valid for **15 minutes** and can be used to send followup messages but you **must send an initial response within 3 seconds of receiving the event**. If the 3 second deadline is exceeded, the token will be invalidated.
```

**E6** — Discord: the two member endpoints; listing needs the Server Members intent and pages
at 1000 (R5).

```console
$ curl -s https://raw.githubusercontent.com/discord/discord-api-docs/main/developers/resources/guild.mdx | sed -n '/^## Get Guild Member$/,/^| after /p' | grep -v '^$'
## Get Guild Member
<Route method="GET">/guilds/[\{guild.id\}](/developers/resources/guild#guild-object)/members/[\{user.id\}](/developers/resources/user#user-object)</Route>
Returns a [guild member](/developers/resources/guild#guild-member-object) object for the specified user.
## List Guild Members
<Route method="GET">/guilds/[\{guild.id\}](/developers/resources/guild#guild-object)/members</Route>
Returns a list of [guild member](/developers/resources/guild#guild-member-object) objects that are members of the guild.
<Warning>
This endpoint requires the `GUILD_MEMBERS` [Privileged Intent](/developers/events/gateway#privileged-intents).
</Warning>
<Note>
All parameters to this endpoint are optional.
</Note>
<ManualAnchor id="list-guild-members-query-string-params" />
###### Query String Params
| Field | Type      | Description                              | Default |
|-------|-----------|------------------------------------------|---------|
| limit | integer   | max number of members to return (1-1000) | 1       |
| after | snowflake | the highest user id in the previous page | 0       |
```

**E7** — Discord: privileged intents are toggled in the Developer Portal; a gateway connection
fails only if it asks for one not toggled (R5).

```console
$ curl -s https://raw.githubusercontent.com/discord/discord-api-docs/main/developers/events/gateway.mdx | grep -n 'toggle the intent for your app\|privileged intent that hasn.t been configured\|toggle the privileged intents on the' | cut -c1-330
302:- [**Privileged intents**](/developers/events/gateway#privileged-intents) require you to toggle the intent for your app in your app's settings within the Developer Portal before passing said intent. For verified apps (required for apps in 100+ guilds), the intent must also be approved after the verification process to use th
304:The connection with your app will be closed if it passes invalid intents ([`4013` close code](/developers/topics/opcodes-and-status-codes#gateway-gateway-close-event-codes)), or a privileged intent that hasn't been configured or approved for your app ([`4014` close code](/developers/topics/opcodes-and-status-codes#gateway-ga
461:Before using privileged intents, you must enable them in your app's settings. In the Developer Portal, you can navigate to your app's settings, then toggle the privileged intents on the [**Bot** page](https://discord.com/developers/applications/select/bot) under the "Privileged Gateway Intents" section. You may only toggle p
```

**E8** — Discord: command contexts and installation types (R8).

```console
$ curl -s https://raw.githubusercontent.com/discord/discord-api-docs/main/developers/interactions/application-commands.mdx | grep -n 'interaction context is only meaningful\|defaults to `GUILD_INSTALL`\|Guild commands don.t support the `BOT_DM`' | cut -c1-330
339:There are three [interaction context types](/developers/interactions/receiving-and-responding#interaction-object-interaction-context-types) that correspond to different surfaces: `GUILD` (`0`), `BOT_DM` (`1`), and `PRIVATE_CHANNEL` (`2`). However, the `PRIVATE_CHANNEL` interaction context is only meaningful for commands inst
423:You can also include `BOT_DM` (`1`) in `contexts` when setting a global command's [interaction contexts](/developers/interactions/application-commands#interaction-contexts) to control whether it can be run in DMs with your app. Guild commands don't support the `BOT_DM` interaction context.
1403:| integration_types           | list of [integration types](/developers/resources/application#application-object-application-integration-types)                                      | [Installation context(s)](/developers/resources/application#installation-context) where the command is available, defaults to `GUILD_INSTALL` 
```

**E9** — Round trip to Discord's API from the developer's machine, unauthenticated (R5).

```console
$ for i in 1 2 3 4 5; do curl -s -o /dev/null -w 'GET /api/v10/gateway %{http_code} %{time_total}s\n' https://discord.com/api/v10/gateway; done
GET /api/v10/gateway 200 0.076955s
GET /api/v10/gateway 200 0.087517s
GET /api/v10/gateway 200 0.084382s
GET /api/v10/gateway 200 0.078064s
GET /api/v10/gateway 200 0.077822s
```

**E10** — Discord: `allowed_mentions` defaults, and `parse: []` suppresses every mention (R4).

```console
$ curl -s https://raw.githubusercontent.com/discord/discord-api-docs/main/developers/resources/message.mdx | sed -n '/^The default value for the .allowed_mentions. field/,/^It is important to note that the .parse. field/p' | grep -v -F "$(printf '\x60\x60\x60')" | grep -v '^$\|ManualAnchor\|^| '
The default value for the `allowed_mentions` field, used when it is not passed in the body, varies depending on the context:
In **regular messages**, all mention types are parsed, which is equivalent to sending the following data:
{
  "parse": ["users", "roles", "everyone"]
}
In **interactions** and **webhooks**, only user mentions are parsed, which corresponds to the following:
{
  "parse": ["users"]
}
|---------------|--------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
###### Allowed Mentions Examples
Because the behavior of the `allowed_mentions` field is more complex than it seems, here's a set of examples:
In the following case, we are sending a regular message **without** configuring `allowed_mentions`. As a result, all included mentions will be parsed.
{
  "content": "@here Hello <@&1234> and <@5678> 👋"
}
If you want to completely suppress all mentions in the message, you can configure the `allowed_mentions` field as we've documented above:
{
  "content": "@here Hello <@&1234> and <@5678> 👋",
  "allowed_mentions": {
    "parse": []
  }
}
It is important to note that the `parse` field is **mutually exclusive** with the other fields. In the example below, only the `1234` role and the `5678` user mentions would be parsed, but **not** the `@here` at the beginning. Passing a falsy value such as `null` or an empty array into the `users` field does not trigger a validation error.
```

**E11** — Removing `balances` from the catalog leaves both message files reporting it (R7).

```console
$ node --input-type=module -e "import { readFileSync } from 'node:fs'; import { catalog } from './src/lib/messages/catalog.js'; import { createMessages } from './src/lib/messages/createMessages.js'; const { balances, ...withoutBalances } = catalog; for (const file of ['messages.json', 'src/lib/messages/fixtures/wording-cb1f8a5.json']) { const { problems } = createMessages(readFileSync(file, 'utf8'), withoutBalances); console.log(file, JSON.stringify(problems)); }"
messages.json [{"message":"balances","problem":"is not a message the bot uses"}]
src/lib/messages/fixtures/wording-cb1f8a5.json [{"message":"balances","problem":"is not a message the bot uses"}]
```

**E12** — Everything that names `/balances` (R7).

```console
$ grep -rn "'balances'\|\"balances\"\|getAllBalances\|handleBalances" --include=*.js --include=*.json . | grep -v node_modules
./src/lib/messages/catalog.js:30:  'balances': listMessage({ itemValues: ['userId', 'balance'], emptyValues: ['startingBalance'] }),
./src/lib/messages/fixtures/wording-cb1f8a5.json:20:  "balances": {
./src/features/betting/handlers.js:7:  getAllBalances,
./src/features/betting/handlers.js:40:export async function handleBalances(interaction) {
./src/features/betting/handlers.js:41:  const balances = await getAllBalances();
./src/features/betting/handlers.js:44:  return ephemeral(messageText('balances', { items, startingBalance: STARTING_BALANCE }));
./src/features/betting/commands.js:89:    name: 'balances',
./src/features/betting/creditRules.test.js:31:  assert.ok(commandNamed('balances').description.includes(String(STARTING_BALANCE)));
./src/features/betting/wording.test.js:25:    text('balances', { items }),
./src/features/betting/wording.test.js:32:    text('balances', { items: [], startingBalance: 1000 }),
./src/features/betting/wording.test.js:36:    text('balances', { items: [], startingBalance: 250 }),
./src/features/betting/index.js:4:  handleBalances,
./src/features/betting/index.js:25:registerCommand('balances',       handleBalances);
./messages.json:20:  "balances": {
./betting.js:24:export async function getAllBalances() {
```

**E13** — Line length with the agreed wording (R6).

```console
$ node -e "const line = (pos, id, total, onHand, staked, you) => '**' + pos + '.** <@' + id + '> — **' + total + '** (' + onHand + ' on hand, ' + staked + ' in open bets)' + (you ? ' ← you' : '') + '\\n'; const header = '🏆 **Leaderboard**\\n\\n'; const typical = line(12, '123456789012345678', 12345, 9345, 3000, true); const worst = line(20, '12345678901234567890', 4294967294, 2147483647, 2147483647, true); console.log('typical line', typical.length, 'chars'); console.log('worst line', worst.length, 'chars'); console.log('typical lines in 2000:', Math.floor((2000 - header.length) / typical.length)); console.log('worst lines in 2000:', Math.floor((2000 - header.length) / worst.length));"
typical line 82 chars
worst line 101 chars
typical lines in 2000: 24
worst lines in 2000: 19
```

**E14** — Line length with a compact wording (R6, push-back P1).

```console
$ node -e "const header = '🏆 **Leaderboard** · total (on hand + in open bets)\\n\\n'; const line = (pos, id, total, onHand, staked) => '**' + pos + '.** <@' + id + '> **' + total + '** (' + onHand + ' + ' + staked + ')\\n'; const you = ' ← you'; const typical = line(12, '123456789012345678', 12345, 9345, 3000); const worst = line(20, '12345678901234567890', 4294967294, 2147483647, 2147483647); console.log('compact typical line', typical.length, 'chars; worst line', worst.length, 'chars'); console.log('typical lines in 2000:', Math.floor((2000 - header.length - you.length) / typical.length)); console.log('worst lines in 2000:', Math.floor((2000 - header.length - you.length) / worst.length));"
compact typical line 54 chars; worst line 73 chars
typical lines in 2000: 35
worst lines in 2000: 26
```

**E15** — Discord: the ephemeral flag (R3).

```console
$ curl -s https://raw.githubusercontent.com/discord/discord-api-docs/main/developers/resources/message.mdx | grep -n '^| EPHEMERAL ' | cut -c1-140
155:| EPHEMERAL                              | `1 << 6`  | this message is only visible to the user who invoked the Interaction             
```

**E16** — Precedent: a Bet button on the ephemeral `/predictions` list leads to a public
`bet.placed` reply (R3).

```console
$ grep -n 'export async function handlePredictions' -A3 src/features/betting/handlers.js; grep -n 'return public_(messageText(.bet.placed' src/features/betting/modals.js; grep -n "registerButton('bet'" src/features/betting/index.js
67:export async function handlePredictions(interaction) {
68-  const { content, components } = await loadPredictionsPage(interaction.userId, 0, 'listPredictions');
69-  return ephemeral(content, components);
70-}
73:  return public_(messageText('bet.placed', {
40:registerButton('bet',    handleBetButton);
```

**E17** — Postgres: `REPEATABLE READ` reads one snapshot; the level is set before the first
query (R1).

```console
$ curl -s https://www.postgresql.org/docs/current/sql-set-transaction.html | sed 's/<[^>]*>//g' | sed -n '263,269p;278p' | sed 's/^ *//' | grep -v '^$'
READ COMMITTED
A statement can only see rows committed before it began. This is the default.
REPEATABLE READ
All statements of the current transaction can only see rows committed before the first query or data-modification statement was executed in this transaction.
The transaction isolation level cannot be changed after the first query or data-modification statement (SELECT, INSERT, DELETE, UPDATE, MERGE, FETCH, or COPY) of a transaction has been executed. See Chapter&nbsp;13 for more information about transaction isolation and concurrency control.
```

**E18** — No reply the bot sends sets `allowed_mentions`; grep finds nothing and exits 1 (R4).

```console
$ grep -rn 'allowed_mentions' src app.js utils.js betting.js

[exit 1]
```
