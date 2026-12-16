import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelOf } from '../src/prices.js';
import { NOW, fakeBook, hourlyPrices } from './helpers.js';

test('snapshot gives the current and next slot, the stats and the level', async () => {
  const { book } = fakeBook();
  const snap = await book.snapshot();
  assert.equal(snap.current.hour, 11);
  assert.equal(snap.current.price, 0.255);
  assert.equal(snap.next.price, 0.26);
  assert.equal(snap.current.startsAt.toISOString(), '2026-01-15T10:00:00.000Z');
  assert.equal(snap.stats.min, 0.05);
  assert.equal(snap.stats.minHour, 3);
  assert.equal(snap.stats.maxHour, 18);
  assert.equal(snap.gas, 1.23);
  assert.equal(snap.level, 'normal');
});

test('the next slot of 23:xx is the first hour of tomorrow', async () => {
  const { book } = fakeBook({ now: { value: Date.parse('2026-01-15T22:30:00Z') } });
  const snap = await book.snapshot();
  assert.equal(snap.current.hour, 23);
  assert.equal(snap.next.price, 0.25); // tomorrow, hour 0
});

test('a day that is not published gives no slot, and is asked again after 10 minutes', async () => {
  const now = { value: NOW };
  const { book, client } = fakeBook({ days: { '2026-01-15': hourlyPrices() }, now });
  assert.equal(await book.slotAt(new Date('2026-01-16T12:00:00Z')), null);
  await book.slotAt(new Date('2026-01-16T12:00:00Z'));
  assert.equal(client.calls.filter((c) => c.date === '2026-01-16').length, 1, 'cached');
  now.value += 11 * 60_000;
  await book.slotAt(new Date('2026-01-16T12:00:00Z'));
  assert.equal(client.calls.filter((c) => c.date === '2026-01-16').length, 2, 'asked again');
});

test('a complete day is fetched once, and again after refresh()', async () => {
  const { book, client } = fakeBook();
  await book.snapshot();
  await book.snapshot();
  assert.equal(client.calls.filter((c) => c.date === '2026-01-15').length, 1);
  book.refresh();
  await book.snapshot();
  assert.equal(client.calls.filter((c) => c.date === '2026-01-15').length, 2);
});

test('cheapestWindow finds the cheapest consecutive hours from now on', async () => {
  const now = { value: Date.parse('2026-01-15T01:30:00Z') }; // 02:30 local
  const { book } = fakeBook({ now });
  const window = await book.cheapestWindow(3);
  // Hours 2, 3, 4 (0.21 + 0.05 + 0.22) are cheaper than any other run of three.
  assert.equal(window.startsAt.toISOString(), '2026-01-15T01:00:00.000Z');
  assert.equal(window.endsAt.toISOString(), '2026-01-15T04:00:00.000Z');
  assert.ok(Math.abs(window.average - (0.21 + 0.05 + 0.22) / 3) < 1e-9);
});

test('cheapestWindow ignores the hours already over and can span midnight', async () => {
  const { book } = fakeBook();
  const window = await book.cheapestWindow(2);
  // From 11:30 on, today and tomorrow: tomorrow 03:00 (0.05) is the cheapest.
  assert.ok(window.startsAt.getTime() >= NOW - 3_600_000);
  assert.equal(window.endsAt.toISOString(), '2026-01-16T03:00:00.000Z');
  assert.equal(await book.cheapestWindow(40), null, 'not enough consecutive hours known');
});

test('levelOf splits the range of the day in thirds', () => {
  const stats = { min: 0, max: 0.3 };
  assert.equal(levelOf({ price: 0.05 }, stats), 'cheap');
  assert.equal(levelOf({ price: 0.15 }, stats), 'normal');
  assert.equal(levelOf({ price: 0.25 }, stats), 'expensive');
  assert.equal(levelOf({ price: 0.1 }, { min: 0.1, max: 0.1 }), 'normal');
  assert.equal(levelOf(null, stats), 'normal');
});
