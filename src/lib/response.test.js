import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicWithoutPings } from './response.js';

test('publicWithoutPings is a public reply that mentions nobody (M6)', () => {
  const reply = publicWithoutPings('<@1> leads');
  assert.equal(reply.type, 4);
  assert.equal(reply.data.content, '<@1> leads');
  assert.equal('flags' in reply.data, false);
  assert.deepEqual(reply.data.allowed_mentions, { parse: [] });
});
