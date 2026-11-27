import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PINBOARD_COMMANDS } from './commands.js';

const DISCORD_DESCRIPTION_LIMIT = 100;
const forcepin = PINBOARD_COMMANDS[0].options.find(option => option.name === 'forcepin');

test('forcepin no longer describes itself as a testing tool, and names bringing a pin back', () => {
  assert.doesNotMatch(forcepin.description, /testing/i);
  assert.match(forcepin.description, /taken down/);
});

test('forcepin fits in a Discord command description', () => {
  assert.ok(forcepin.description.length <= DISCORD_DESCRIPTION_LIMIT);
});
