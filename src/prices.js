// -----------------------------------------------------------------------------
// Price book: the hourly prices of the dynamic contract, cached, and the
// questions the rest of the code asks of them (current slot, next slot,
// cheapest window...). All prices are EUR per kWh, one per local hour.
// -----------------------------------------------------------------------------

import { COST_LEVELS } from './nextenergy.js';
import { HOUR_MS, addDays, hourStart, localParts } from './time.js';

// A day that is not complete yet (tomorrow, before the afternoon publication)
// is asked again after this delay.
const INCOMPLETE_TTL_MS = 10 * 60_000;
const MAX_CACHED_DAYS = 100;

/**
 * @param {{ getDay: Function }} client NextEnergy client
 * @param {{ costLevel?: string, now?: () => number }} options
 */
export function createPriceBook(
  client,
  { costLevel = COST_LEVELS.market_plus, now = Date.now } = {},
) {
  const days = new Map();

  async function day(date, level = costLevel) {
    const key = `${level}|${date}`;
    const cached = days.get(key);
    if (cached && (cached.complete || now() - cached.fetchedAt < INCOMPLETE_TTL_MS)) {
      return cached;
    }
    const fetched = await client.getDay(date, level);
    const entry = {
      date,
      hourly: fetched.hourly,
      gas: fetched.gas,
      complete: Object.keys(fetched.hourly).length >= 23,
      fetchedAt: now(),
    };
    days.set(key, entry);
    if (days.size > MAX_CACHED_DAYS) {
      days.delete(days.keys().next().value);
    }
    return entry;
  }

  /** The slot (one local hour) containing an instant, or null when unpublished. */
  async function slotAt(instant, level = costLevel) {
    const { date, hour } = localParts(instant);
    const entry = await day(date, level);
    const price = entry.hourly[hour];
    if (price === undefined) {
      return null;
    }
    const startsAt = hourStart(date, hour);
    return { date, hour, price, startsAt, endsAt: new Date(startsAt.getTime() + HOUR_MS) };
  }

  /** Slots of one local day, in order. */
  async function slotsOf(date, level = costLevel) {
    const entry = await day(date, level);
    return Object.keys(entry.hourly)
      .map(Number)
      .filter((hour) => hour < 24)
      .sort((a, b) => a - b)
      .map((hour) => {
        const startsAt = hourStart(date, hour);
        return {
          date,
          hour,
          price: entry.hourly[hour],
          startsAt,
          endsAt: new Date(startsAt.getTime() + HOUR_MS),
        };
      });
  }

  /**
   * Everything the device, the widget and the scenes need at the current
   * instant. `null` current slot means the portal has no price for now.
   */
  async function snapshot(level = costLevel) {
    const instant = new Date(now());
    const { date } = localParts(instant);
    const today = await slotsOf(date, level);
    const current = await slotAt(instant, level);
    const next = current ? await slotAt(current.endsAt, level) : null;
    const prices = today.map((slot) => slot.price);
    const entry = await day(date, level);
    let stats = null;
    if (prices.length > 0) {
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      stats = {
        min,
        max,
        average: prices.reduce((a, b) => a + b, 0) / prices.length,
        minHour: today.find((slot) => slot.price === min).hour,
        maxHour: today.find((slot) => slot.price === max).hour,
      };
    }
    return { current, next, today, stats, gas: entry.gas, level: levelOf(current, stats) };
  }

  /**
   * Cheapest run of `hours` consecutive slots starting now or later, among the
   * prices known today and tomorrow. Null when fewer than `hours` are known.
   */
  async function cheapestWindow(hours, level = costLevel) {
    const instant = now();
    const { date } = localParts(new Date(instant));
    const slots = [
      ...(await slotsOf(date, level)),
      ...(await slotsOf(addDays(date, 1), level)),
    ].filter((slot) => slot.endsAt.getTime() > instant);
    let best = null;
    for (let i = 0; i + hours <= slots.length; i += 1) {
      const run = slots.slice(i, i + hours);
      const contiguous = run.every(
        (slot, j) => j === 0 || slot.startsAt.getTime() === run[j - 1].endsAt.getTime(),
      );
      if (!contiguous) {
        continue;
      }
      const total = run.reduce((sum, slot) => sum + slot.price, 0);
      if (best === null || total < best.total) {
        best = { total, startsAt: run[0].startsAt, endsAt: run.at(-1).endsAt };
      }
    }
    return best && { startsAt: best.startsAt, endsAt: best.endsAt, average: best.total / hours };
  }

  function refresh() {
    days.clear();
  }

  return { day, slotAt, slotsOf, snapshot, cheapestWindow, refresh, now };
}

/**
 * Where a price sits in the range of its day: the lower third is `cheap`, the
 * upper third `expensive`.
 */
export function levelOf(slot, stats) {
  if (!slot || !stats || stats.max === stats.min) {
    return 'normal';
  }
  const third = (stats.max - stats.min) / 3;
  if (slot.price <= stats.min + third) {
    return 'cheap';
  }
  if (slot.price >= stats.max - third) {
    return 'expensive';
  }
  return 'normal';
}
