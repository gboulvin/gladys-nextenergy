import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, hourStart, localParts } from '../src/time.js';

test('localParts reads the Amsterdam date and hour, winter and summer', () => {
  assert.deepEqual(localParts('2026-01-15T23:30:00Z'), { date: '2026-01-16', hour: 0 });
  assert.deepEqual(localParts('2026-07-15T22:30:00Z'), { date: '2026-07-16', hour: 0 });
});

test('hourStart is the inverse of localParts, across both offsets', () => {
  assert.equal(hourStart('2026-01-15', 11).toISOString(), '2026-01-15T10:00:00.000Z');
  assert.equal(hourStart('2026-07-15', 11).toISOString(), '2026-07-15T09:00:00.000Z');
  // The day of the winter -> summer change (2026-03-29): 04:00 is already UTC+2.
  assert.equal(hourStart('2026-03-29', 4).toISOString(), '2026-03-29T02:00:00.000Z');
  assert.equal(hourStart('2026-03-28', 4).toISOString(), '2026-03-28T03:00:00.000Z');
});

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});
