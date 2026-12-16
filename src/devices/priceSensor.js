// -----------------------------------------------------------------------------
// Device: the dynamic contract price sensor.
//
// One device per integration (one NextEnergy account): the current and next
// hourly price, the min / max / average of the day and the gas price. Polled
// once a minute — the read is served from the price book cache, the portal is
// only called when a day is missing — and every change of hour fires the
// `price_changed` scene trigger.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { COST_LEVELS } from '../nextenergy.js';

const DEVICE_TYPE = 'dynamic-contract';
const logger = createLogger({ name: DEVICE_TYPE });

// One NextEnergy account per integration: the id is a constant, never the
// username (the user may fix a typo in it without orphaning the device).
const PLATFORM_DEVICE_ID = 'account';

export const PRICE_CHANGED_TRIGGER = 'price_changed';
export const NEGATIVE_PRICE_TRIGGER = 'negative_price';

export const FEATURE = {
  CURRENT: 'current-price',
  NEXT: 'next-price',
  MIN: 'min-price-today',
  MAX: 'max-price-today',
  AVERAGE: 'average-price-today',
  GAS: 'gas-price',
};

// Start of the last slot seen: a trigger fires on a CHANGE of slot only, never
// on the first read after a start (the slot did not just begin) nor on every
// poll (the core admits 300 events a minute).
let lastSlotStart = null;

export function resetSlotMemory() {
  lastSlotStart = null;
}

const priceFeature = (ids, key, name, extra = {}) => ({
  name,
  external_id: ids.feature(key),
  category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
  type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
  unit: DEVICE_FEATURE_UNITS.EURO,
  min: -5,
  max: 5,
  read_only: true,
  has_feedback: false,
  keep_history: false,
  ...extra,
});

export const priceSensor = {
  key: DEVICE_TYPE,
  sceneTriggers: [PRICE_CHANGED_TRIGGER, NEGATIVE_PRICE_TRIGGER],

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  buildDevice(gladys) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    return {
      name: 'NextEnergy dynamic contract',
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        priceFeature(ids, FEATURE.CURRENT, 'Current price (EUR/kWh)', { keep_history: true }),
        priceFeature(ids, FEATURE.NEXT, 'Next hour price (EUR/kWh)'),
        priceFeature(ids, FEATURE.MIN, 'Lowest price today (EUR/kWh)'),
        priceFeature(ids, FEATURE.MAX, 'Highest price today (EUR/kWh)'),
        priceFeature(ids, FEATURE.AVERAGE, 'Average price today (EUR/kWh)'),
        priceFeature(ids, FEATURE.GAS, 'Gas price (EUR/m³)', { min: 0, max: 10 }),
      ],
    };
  },

  async onPoll(gladys, { config, book }) {
    const level = COST_LEVELS[config.cost_level];
    const snap = await book.snapshot(level);
    if (!snap.current) {
      logger.warn('NextEnergy published no price for the current hour');
      return;
    }
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    const states = [
      [FEATURE.CURRENT, snap.current.price],
      [FEATURE.NEXT, snap.next?.price],
      [FEATURE.MIN, snap.stats?.min],
      [FEATURE.MAX, snap.stats?.max],
      [FEATURE.AVERAGE, snap.stats && Math.round(snap.stats.average * 10_000) / 10_000],
      [FEATURE.GAS, snap.gas],
    ];
    for (const [key, value] of states) {
      // A price the portal does not publish (tomorrow, gas) is not a zero.
      if (typeof value === 'number' && Number.isFinite(value)) {
        await gladys.publishState(ids.feature(key), value);
      }
    }
    await fireTriggers(gladys, ids.device, snap);
  },
};

async function fireTriggers(gladys, deviceId, snap) {
  const slotStart = snap.current.startsAt.getTime();
  const changed = lastSlotStart !== null && lastSlotStart !== slotStart;
  lastSlotStart = slotStart;
  if (!changed) {
    return;
  }
  const data = {
    device: deviceId,
    price: snap.current.price,
    level: snap.level,
    hour: snap.current.hour,
    ...(snap.next ? { next_price: snap.next.price } : {}),
  };
  logger.info(`New hourly price: ${snap.current.price} (${snap.level})`);
  await gladys.publishSceneEvent(PRICE_CHANGED_TRIGGER, data);
  if (snap.current.price < 0) {
    await gladys.publishSceneEvent(NEGATIVE_PRICE_TRIGGER, data);
  }
}
