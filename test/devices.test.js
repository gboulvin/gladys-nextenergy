import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  SCENE_TRIGGER_KEYS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import {
  FEATURE,
  NEGATIVE_PRICE_TRIGGER,
  PRICE_CHANGED_TRIGGER,
  priceSensor,
  resetSlotMemory,
} from '../src/devices/priceSensor.js';
import { normalizeConfig } from '../src/config.js';
import { NOW, fakeBook, hourlyPrices } from './helpers.js';

const config = normalizeConfig();
const gladys = createFakeGladys();

test('every feature carries name, min, max, read_only and has_feedback', () => {
  for (const device of buildDiscoveredDevices(gladys, config)) {
    assert.ok(device.external_id);
    for (const feature of device.features) {
      assert.equal(typeof feature.name, 'string');
      assert.equal(typeof feature.min, 'number', `${feature.name}: min`);
      assert.equal(typeof feature.max, 'number', `${feature.name}: max`);
      assert.equal(typeof feature.read_only, 'boolean');
      assert.equal(typeof feature.has_feedback, 'boolean');
    }
  }
});

test('the discovery payload is accepted by the fake Gladys', async () => {
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
});

test('external ids derive from the SDK helper, and dispatch finds the device', () => {
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.external_id, gladys.externalIds('dynamic-contract', 'account').device);
  assert.equal(findBlueprintByDevice(gladys, device), priceSensor);
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'nope' }), undefined);
  assert.equal(DEVICE_BLUEPRINTS.length, 1);
  assert.deepEqual(SCENE_TRIGGER_KEYS, [PRICE_CHANGED_TRIGGER, NEGATIVE_PRICE_TRIGGER]);
});

test('onPoll publishes the prices, and skips what NextEnergy does not give', async () => {
  resetSlotMemory();
  const fresh = createFakeGladys();
  const { book } = fakeBook();
  await priceSensor.onPoll(fresh, { config, book });
  const ids = fresh.externalIds('dynamic-contract', 'account');
  const stateOf = (key) =>
    fresh.fake.states.findLast((s) => s.device_feature_external_id === ids.feature(key));
  assert.equal(stateOf(FEATURE.CURRENT).state, 0.255);
  assert.equal(stateOf(FEATURE.NEXT).state, 0.26);
  assert.equal(stateOf(FEATURE.MIN).state, 0.05);
  assert.equal(stateOf(FEATURE.MAX).state, 0.45);
  assert.equal(stateOf(FEATURE.GAS).state, 1.23);
  assert.equal(fresh.fake.sceneEvents.length, 0, 'the first read is a baseline, not an event');
});

test('a change of hour fires price_changed once, with the declared data only', async () => {
  resetSlotMemory();
  const fresh = createFakeGladys();
  const { book, now } = fakeBook();
  await priceSensor.onPoll(fresh, { config, book });
  await priceSensor.onPoll(fresh, { config, book });
  assert.equal(fresh.fake.sceneEvents.length, 0, 'same hour, no event');

  now.value = Date.parse('2026-01-15T11:01:00Z'); // 12:01 local
  await priceSensor.onPoll(fresh, { config, book });
  await priceSensor.onPoll(fresh, { config, book });
  assert.equal(fresh.fake.sceneEvents.length, 1);
  const [event] = fresh.fake.sceneEvents;
  assert.equal(event.key, PRICE_CHANGED_TRIGGER);
  assert.equal(event.data.device, fresh.externalIds('dynamic-contract', 'account').device);
  assert.equal(event.data.price, 0.26);
  assert.equal(event.data.hour, 12);
  assert.equal(event.data.level, 'normal');
  assert.equal(event.data.next_price, 0.265);
});

test('a negative price also fires negative_price', async () => {
  resetSlotMemory();
  const fresh = createFakeGladys();
  const hourly = hourlyPrices();
  hourly[12] = -0.02;
  const { book, now } = fakeBook({ days: { '2026-01-15': hourly } });
  await priceSensor.onPoll(fresh, { config, book });
  now.value = NOW + 3_600_000;
  await priceSensor.onPoll(fresh, { config, book });
  assert.deepEqual(
    fresh.fake.sceneEvents.map((e) => e.key),
    [PRICE_CHANGED_TRIGGER, NEGATIVE_PRICE_TRIGGER],
  );
  assert.equal(fresh.fake.sceneEvents[1].data.price, -0.02);
});

test('an hour without a price publishes nothing', async () => {
  resetSlotMemory();
  const fresh = createFakeGladys();
  const { book } = fakeBook({ days: {} });
  await priceSensor.onPoll(fresh, { config, book });
  assert.equal(fresh.fake.states.length, 0);
});
