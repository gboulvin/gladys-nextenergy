import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, normalizeConfig } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps the user values and trims the username', () => {
  const config = normalizeConfig({
    username: ' me@example.com ',
    password: 'pw',
    cost_level: 'market',
  });
  assert.deepEqual(config, { username: 'me@example.com', password: 'pw', cost_level: 'market' });
});

test('an unknown cost level falls back to the default', () => {
  assert.equal(normalizeConfig({ cost_level: 'Market+' }).cost_level, 'market_plus');
  assert.equal(normalizeConfig({ cost_level: 'nope' }).cost_level, 'market_plus');
});
