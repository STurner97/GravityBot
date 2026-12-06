import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BETTING_COMMANDS } from './commands.js';

const commandNamed = (name) => BETTING_COMMANDS.find(command => command.name === name);

test('/leaderboard is offered in servers only (R8)', () => {
  const command = commandNamed('leaderboard');
  assert.deepEqual(command.integration_types, [0]);
  assert.deepEqual(command.contexts, [0]);
});

test('/balances is no longer defined (M7)', () => {
  assert.equal(commandNamed('balances'), undefined);
});
