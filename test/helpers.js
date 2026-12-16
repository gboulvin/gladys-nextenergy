// Shared fixtures: a fake NextEnergy client and a price book frozen in time.
import { createPriceBook } from '../src/prices.js';

// 2026-01-15 11:30 in Amsterdam (UTC+1 in winter).
export const NOW = Date.parse('2026-01-15T10:30:00Z');

// Hour 3 is the cheapest of the day, hour 18 the priciest.
export function hourlyPrices(base = 0.2) {
  const hourly = {};
  for (let h = 0; h < 24; h += 1) {
    hourly[h] = Math.round((base + h * 0.005) * 10_000) / 10_000;
  }
  hourly[3] = 0.05;
  hourly[18] = 0.45;
  return hourly;
}

/** A client serving `days` (date → hourly prices) and counting its calls. */
export function fakeClient(days = {}, gas = 1.23) {
  const calls = [];
  return {
    calls,
    async getDay(date, level) {
      calls.push({ date, level });
      return { hourly: days[date] ?? {}, gas };
    },
  };
}

export function fakeBook({ days, now = { value: NOW }, costLevel } = {}) {
  const client = fakeClient(
    days ?? { '2026-01-15': hourlyPrices(), '2026-01-16': hourlyPrices(0.25) },
  );
  const book = createPriceBook(client, { costLevel, now: () => now.value });
  return { book, client, now };
}
