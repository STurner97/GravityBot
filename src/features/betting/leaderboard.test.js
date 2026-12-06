import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStandings,
  rankStandings,
  buildLeaderboardMessage,
  buildShareRow,
  LEADERBOARD_SHARE_NAMESPACE,
} from './leaderboard.js';
import { STARTING_BALANCE } from './creditRules.js';
import { MESSAGE_CONTENT_MAX_LENGTH } from '../../lib/discordLimits.js';
import { referenceText as text } from '../../lib/messages/fixtures/referenceMessages.js';

const stake = (user_id, resolved, amount) => ({ user_id, resolved, amount });

const standing = (userId, onHand, staked = 0) => ({ userId, onHand, staked, total: onHand + staked });

test('a member who only received credits is left out (M1)', () => {
  const standings = buildStandings({
    balances: [{ user_id: '1', balance: 5000 }, { user_id: '2', balance: 900 }],
    stakes: [stake('2', false, 100)],
    creators: [],
  });
  assert.deepEqual(standings.map(s => s.userId), ['2']);
});

test('a bettor whose only prediction is resolved stays, with nothing staked (M1)', () => {
  const [only] = buildStandings({
    balances: [{ user_id: '2', balance: 1000 }],
    stakes: [stake('2', true, 100)],
    creators: [],
  });
  assert.deepEqual(only, standing('2', 1000, 0));
});

test('a creator who has no bet row of their own is listed (M1)', () => {
  const standings = buildStandings({ balances: [{ user_id: '3', balance: 700 }], stakes: [], creators: ['3'] });
  assert.deepEqual(standings, [standing('3', 700, 0)]);
});

test('only stakes on open predictions count as staked, summed over predictions (M2)', () => {
  const [only] = buildStandings({
    balances: [{ user_id: '2', balance: 400 }],
    stakes: [stake('2', false, 100), stake('2', true, 250), stake('2', false, 200)],
    creators: [],
  });
  assert.deepEqual(only, standing('2', 400, 300));
  assert.equal(only.total, 700);
});

test('a participant with no users row starts on the starting balance (M2)', () => {
  const [only] = buildStandings({ balances: [], stakes: [stake('9', false, 50)], creators: ['9'] });
  assert.equal(only.onHand, STARTING_BALANCE);
});

test('a member found both as bettor and creator is listed once (M1)', () => {
  const standings = buildStandings({
    balances: [{ user_id: '2', balance: 10 }],
    stakes: [stake('2', false, 5)],
    creators: ['2'],
  });
  assert.equal(standings.length, 1);
});

test('standings are ordered by total, highest first, from position 1 (M3)', () => {
  const ranked = rankStandings([standing('1', 100), standing('2', 300), standing('3', 100, 300)]);
  assert.deepEqual(ranked.map(r => [r.position, r.userId]), [[1, '3'], [2, '2'], [3, '1']]);
});

test('equal totals keep user-id order on every run (M3)', () => {
  const members = [standing('30', 100), standing('4', 100), standing('200', 100)];
  const first = rankStandings(members).map(r => r.userId);
  const again = rankStandings([...members].reverse()).map(r => r.userId);
  assert.deepEqual(first, ['4', '30', '200']);
  assert.deepEqual(again, first);
});

test('equal totals share a position and the next one skips (S1)', () => {
  const ranked = rankStandings([standing('1', 500), standing('2', 300), standing('3', 300), standing('4', 100)]);
  assert.deepEqual(ranked.map(r => r.position), [1, 2, 2, 4]);
});

test('the empty leaderboard says nobody has played (M8)', () => {
  assert.deepEqual(buildLeaderboardMessage([], null, text), {
    content: '🏆 Nobody has placed a bet or made a prediction yet.',
    cut: false,
  });
});

const ranked = rankStandings([standing('1', 1150, 300), standing('2', 1200), standing('3', 900, 300), standing('4', 640)]);

test('each line shows position, member, total and both parts (M2)', () => {
  assert.equal(
    buildLeaderboardMessage(ranked, null, text).content,
    '🏆 **Leaderboard** · total (on hand + in open bets)\n\n' +
    '**1.** <@1> **1450** (1150 + 300)\n' +
    '**2.** <@2> **1200** (1200 + 0)\n' +
    '**2.** <@3> **1200** (900 + 300)\n' +
    '**4.** <@4> **640** (640 + 0)'
  );
});

test('only the viewer\'s line is marked, and none when there is no viewer (C1)', () => {
  const marked = buildLeaderboardMessage(ranked, '2', text).content.split('\n').filter(l => l.includes('← you'));
  assert.deepEqual(marked, ['**2.** <@2> **1200** (1200 + 0) ← you']);
  assert.equal(buildLeaderboardMessage(ranked, null, text).content.includes('← you'), false);
});

const longestMembers = (count) => rankStandings(Array.from({ length: count }, (_, i) =>
  standing(String(1000000000000000000n + BigInt(i)), 9999999999, 9999999999)));

test('20 longest-possible lines fit uncut', () => {
  const { content, cut } = buildLeaderboardMessage(longestMembers(20), '1000000000000000000', text);
  assert.equal(cut, false);
  assert.ok(content.length <= MESSAGE_CONTENT_MAX_LENGTH);
});

test('40 longest-possible lines are cut at a whole line, with the marker, under the limit', () => {
  const { content, cut } = buildLeaderboardMessage(longestMembers(40), null, text);
  assert.equal(cut, true);
  assert.ok(content.length <= MESSAGE_CONTENT_MAX_LENGTH);
  assert.ok(content.endsWith('\n…and more'));
  const lines = content.split('\n').slice(2, -1);
  assert.ok(lines.every(line => line.startsWith('**') && line.endsWith(')')));
});

test('the share row holds one button with the leaderboard_share id (M5)', () => {
  const row = buildShareRow(text);
  assert.equal(LEADERBOARD_SHARE_NAMESPACE, 'leaderboard_share');
  assert.equal(row.components.length, 1);
  assert.equal(row.components[0].custom_id, 'leaderboard_share');
  assert.equal(row.components[0].label, 'Share in channel');
});
