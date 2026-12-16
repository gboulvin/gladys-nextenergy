// -----------------------------------------------------------------------------
// Energy contract: delegated pricing (manifest `energy_contracts`).
//
// Gladys sends the half-hour intervals of ONE billing period with their kWh,
// this module prices them with the NextEnergy hourly price of the hour each
// interval falls in. Deterministic (a retry gives the same answer) and never
// a silent zero: an hour without a published price throws, so the core retries
// the intervals later instead of storing a wrong cost.
// -----------------------------------------------------------------------------

import { COST_LEVELS } from './nextenergy.js';
import { HOUR_MS } from './time.js';

export const CONTRACT_TEMPLATE = 'nextenergy-dynamic';

// The cost level a contract uses: its own input, else the integration setting.
function levelOf(contract, config) {
  const key = contract?.inputs?.cost_level;
  return COST_LEVELS[key in COST_LEVELS ? key : config.cost_level];
}

export async function priceIntervals(book, config, { contract, intervals }) {
  const level = levelOf(contract, config);
  return Promise.all(
    intervals.map(async ({ starts_at: startsAt, kwh }) => {
      const slot = await book.slotAt(startsAt, level);
      if (!slot) {
        throw new Error(`No NextEnergy price for ${new Date(startsAt).toISOString()}`);
      }
      // The core wants a cost >= 0: a negative price (a credit) prices to 0.
      const cost = Math.max(0, kwh * slot.price);
      return {
        starts_at: startsAt,
        cost: Math.round(cost * 1e6) / 1e6,
        label: level,
      };
    }),
  );
}

export async function currentPrice(book, config, { contract }) {
  const level = levelOf(contract, config);
  const current = await book.slotAt(new Date(book.now()), level);
  if (!current) {
    return { price: null };
  }
  const next = await book.slotAt(new Date(current.endsAt.getTime() + HOUR_MS / 2), level);
  return {
    price: current.price,
    valid_until: current.endsAt,
    next_price: next?.price ?? null,
    label: level,
    next_label: level,
  };
}
