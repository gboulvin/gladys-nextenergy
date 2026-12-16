import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { PRICES_TODAY_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { fakeBook } from './helpers.js';

const gladys = createFakeGladys();
const config = normalizeConfig();
const widget = WIDGETS[PRICES_TODAY_WIDGET];

const getContent = (book) => widget.get(gladys, { settings: {}, language: 'en', config, book });

test('the content is rendered exactly as sent', async () => {
  const content = await getContent(fakeBook().book);
  assert.deepEqual(validateWidgetContent(content), []);
  const chart = content.components.find((c) => c.type === 'chart');
  assert.equal(chart.series[0].points.length, 24);
});

test('the live tile references a feature the integration publishes', async () => {
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tile = (await getContent(fakeBook().book)).components.find((c) => c.device_feature);
  assert.ok(featureIds.has(tile.device_feature));
});

test('without published prices the widget says so, and is valid', async () => {
  const content = await getContent(fakeBook({ days: {} }).book);
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the refresh button clears the cache and answers a short toast in 4 languages', async () => {
  const { book, client } = fakeBook();
  const content = await getContent(book);
  const button = content.components.find((c) => c.type === 'button');
  const before = client.calls.length;
  const toast = await widget.action(gladys, { actionKey: button.action.key, params: {}, book });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.ok(toast[lang] && toast[lang].length <= 200);
  }
  await book.snapshot();
  assert.ok(client.calls.length > before);
});

test('an unknown widget action fails', async () => {
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', params: {}, book: fakeBook().book }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
