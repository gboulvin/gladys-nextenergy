import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { currentPrice, priceIntervals } from '../src/energy.js';
import { normalizeConfig } from '../src/config.js';
import { fakeBook, hourlyPrices } from './helpers.js';

const config = normalizeConfig();
const contract = { id: 'c1', template_key: 'nextenergy-dynamic', inputs: {}, currency: 'EUR' };

test('each half-hour is priced with the price of its local hour', async () => {
  const { book } = fakeBook();
  const costs = await priceIntervals(book, config, {
    contract,
    intervals: [
      { starts_at: '2026-01-15T02:00:00Z', kwh: 2 }, // 03:00 local: 0.05
      { starts_at: '2026-01-15T02:30:00Z', kwh: 1 },
    ],
  });
  assert.equal(costs[0].cost, 0.1);
  assert.equal(costs[1].cost, 0.05);
  assert.equal(costs[0].starts_at, '2026-01-15T02:00:00Z');
});

test('a negative price costs zero, never a negative amount', async () => {
  const hourly = hourlyPrices();
  hourly[3] = -0.05;
  const { book } = fakeBook({ days: { '2026-01-15': hourly } });
  const [cost] = await priceIntervals(book, config, {
    contract,
    intervals: [{ starts_at: '2026-01-15T02:00:00Z', kwh: 2 }],
  });
  assert.equal(cost.cost, 0);
});

test('an hour without a price throws instead of costing zero', async () => {
  const { book } = fakeBook({ days: {} });
  await assert.rejects(
    priceIntervals(book, config, {
      contract,
      intervals: [{ starts_at: '2026-01-15T02:00:00Z', kwh: 1 }],
    }),
    /No NextEnergy price/,
  );
});

test('the contract input picks the cost level, else the setting does', async () => {
  const { book, client } = fakeBook();
  const request = { intervals: [{ starts_at: '2026-01-15T02:00:00Z', kwh: 1 }] };
  await priceIntervals(book, config, {
    ...request,
    contract: { ...contract, inputs: { cost_level: 'market' } },
  });
  await priceIntervals(book, config, { ...request, contract });
  assert.deepEqual(
    client.calls.map((c) => c.level),
    ['Market', 'Market+'],
  );
});

test('the energy handlers answer through the fake Gladys', async () => {
  const gladys = createFakeGladys();
  const { book } = fakeBook();
  gladys.onEnergyPrice((request) => priceIntervals(book, config, request));
  gladys.onEnergyCurrent((request) => currentPrice(book, config, request));
  const priced = await gladys.fake.energyPrice({
    contract,
    billing_period: { starts_at: '2026-01-01', ends_at: '2026-02-01' },
    cumulative_before: { day: 0, month: 0, billing_period: 0 },
    intervals: [{ starts_at: '2026-01-15T02:00:00Z', kwh: 2, max_power_kw: 4 }],
  });
  assert.equal(priced.success, true);
  assert.equal(priced.data.costs[0].cost, 0.1);

  const current = await gladys.fake.energyCurrent({
    contract,
    billing_period: { starts_at: '2026-01-01', ends_at: '2026-02-01' },
    cumulative: { day: 0, month: 0, billing_period: 0 },
    max_power_kw: 0,
  });
  assert.equal(current.data.price, 0.255);
  assert.equal(current.data.next_price, 0.26);
  assert.equal(new Date(current.data.valid_until).toISOString(), '2026-01-15T11:00:00.000Z');
});
