// -----------------------------------------------------------------------------
// Device registry. Each device type lives in its own file and exposes:
//   - key, deviceExternalId(gladys), buildDevice(gladys, config)
//   - onPoll(gladys, { config, book }) (optional)
//   - sceneTriggers (optional): the manifest `scene_triggers` keys it fires
// -----------------------------------------------------------------------------

import { priceSensor } from './priceSensor.js';

export const DEVICE_BLUEPRINTS = [priceSensor];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` (see the tests), or the core answers 404.
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

export function buildDiscoveredDevices(gladys, config) {
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

/** Find the blueprint owning a device, from its external_id. */
export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}
