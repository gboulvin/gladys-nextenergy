// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest key and
// registered by index.js with `gladys.onSceneAction`. Fields arrive resolved;
// resolve the declared `outputs` (scalars only); throwing fails this action
// only. Scene TRIGGERS are fired by the device (src/devices/priceSensor.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { COST_LEVELS } from './nextenergy.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read the prices again from NextEnergy, bypassing the cache.
  async refresh_prices(gladys, { config, book }) {
    logger.info('Scene action refresh_prices');
    book.refresh();
    const snap = await book.snapshot(COST_LEVELS[config.cost_level]);
    if (!snap.current) {
      throw new Error('NextEnergy published no price for the current hour');
    }
    return { price: snap.current.price, level: snap.level };
  },

  // Find the cheapest run of consecutive hours, from now on.
  async cheapest_window(gladys, { fields, config, book }) {
    const hours = Math.round(Number(fields.hours));
    logger.info(`Scene action cheapest_window <- ${hours} h`);
    if (!Number.isInteger(hours) || hours < 1 || hours > 12) {
      throw new Error('The duration must be between 1 and 12 hours');
    }
    const window = await book.cheapestWindow(hours, COST_LEVELS[config.cost_level]);
    if (!window) {
      throw new Error(`NextEnergy has not published ${hours} consecutive hours of prices yet`);
    }
    return {
      starts_at: window.startsAt.toISOString(),
      ends_at: window.endsAt.toISOString(),
      average_price: Math.round(window.average * 10_000) / 10_000,
    };
  },
};
