import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { fakeBook } from './helpers.js';

const config = normalizeConfig();
const gladys = createFakeGladys();

test('refresh_prices reads the prices again and returns the declared outputs', async () => {
  const { book, client } = fakeBook();
  await book.snapshot();
  const before = client.calls.length;
  const out = await SCENE_ACTIONS.refresh_prices(gladys, { config, book });
  assert.deepEqual(out, { price: 0.255, level: 'normal' });
  assert.ok(client.calls.length > before, 'the cache was bypassed');
});

test('refresh_prices fails when there is no price for the hour', async () => {
  const { book } = fakeBook({ days: {} });
  await assert.rejects(SCENE_ACTIONS.refresh_prices(gladys, { config, book }), /no price/);
});

test('cheapest_window returns ISO dates and the average price', async () => {
  const { book } = fakeBook();
  const out = await SCENE_ACTIONS.cheapest_window(gladys, { fields: { hours: 2 }, config, book });
  assert.equal(out.starts_at, '2026-01-16T01:00:00.000Z');
  assert.equal(out.ends_at, '2026-01-16T03:00:00.000Z');
  assert.equal(out.average_price, 0.155);
});

test('cheapest_window rejects a bad duration and unpublished prices', async () => {
  const { book } = fakeBook();
  for (const hours of [0, 13, 'x']) {
    await assert.rejects(
      SCENE_ACTIONS.cheapest_window(gladys, { fields: { hours }, config, book }),
      /between 1 and 12/,
    );
  }
  const empty = fakeBook({ days: {} }).book;
  await assert.rejects(
    SCENE_ACTIONS.cheapest_window(gladys, { fields: { hours: 2 }, config, book: empty }),
    /not published/,
  );
});
