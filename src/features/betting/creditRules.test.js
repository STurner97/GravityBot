import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  STARTING_BALANCE,
  BEG_BALANCE_LIMIT,
  DONATE_AMOUNTS,
  isDonateAmount,
} from './creditRules.js';
import { BETTING_COMMANDS } from './commands.js';

const isPositiveWhole = (n) => Number.isInteger(n) && n > 0;
const commandNamed = (name) => BETTING_COMMANDS.find(command => command.name === name);

test('each credit value is a positive whole number', () => {
  assert.ok(isPositiveWhole(STARTING_BALANCE));
  assert.ok(isPositiveWhole(BEG_BALANCE_LIMIT));
  assert.ok(DONATE_AMOUNTS.length > 0 && DONATE_AMOUNTS.every(isPositiveWhole));
});

test('the donate amounts are distinct', () => {
  assert.equal(new Set(DONATE_AMOUNTS).size, DONATE_AMOUNTS.length);
});

test('isDonateAmount accepts only the amounts the buttons offer', () => {
  for (const amount of DONATE_AMOUNTS) assert.equal(isDonateAmount(amount), true);
  for (const amount of [25, 0, -1, NaN, 1.5, '50', undefined]) assert.equal(isDonateAmount(amount), false);
});

test('the /balances description names the starting balance (C1)', () => {
  assert.ok(commandNamed('balances').description.includes(String(STARTING_BALANCE)));
});

test('the /beg description names the beg limit', () => {
  assert.ok(commandNamed('beg').description.includes(String(BEG_BALANCE_LIMIT)));
});

// migrate.js runs outside the bot and is not importable without a database, so it is read as
// text: a balance default written as a number would drift from STARTING_BALANCE (S3).
test('migrate.js takes the balance default from the constant, not a number', () => {
  const source = readFileSync(new URL('../../../migrate.js', import.meta.url), 'utf8');
  assert.match(source, /STARTING_BALANCE/);
  assert.doesNotMatch(source, /balance[^\n]*DEFAULT\s+\d/);
  assert.doesNotMatch(source, /<>\s*'\d/);
});
