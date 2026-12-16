// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of `gladys-assistant-integration.json`. The SDK fetches it
// (`gladys.getConfig()`) and notifies every change (`onConfigUpdated`).
// -----------------------------------------------------------------------------

import { COST_LEVELS } from './nextenergy.js';

// MUST stay consistent with the `default` values of the manifest.
export const DEFAULT_CONFIG = {
  username: '',
  password: '',
  // Key of COST_LEVELS: 'market' (raw exchange price) or 'market_plus' (all-in).
  cost_level: 'market_plus',
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    username: String(raw.username ?? DEFAULT_CONFIG.username).trim(),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
    cost_level: raw.cost_level in COST_LEVELS ? raw.cost_level : DEFAULT_CONFIG.cost_level,
  };
}
