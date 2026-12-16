// -----------------------------------------------------------------------------
// Entry point of the NextEnergy integration: wires the SDK to the code of
// src/. Handlers are registered BEFORE connect(). The SDK reads the
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR
// environment variables by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, findBlueprintByDevice } from './src/devices/index.js';
import { currentPrice, priceIntervals } from './src/energy.js';
import { COST_LEVELS, createClient } from './src/nextenergy.js';
import { createPriceBook } from './src/prices.js';
import { localParts } from './src/time.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

let config = normalizeConfig();
let book = createBook(config);

// A new client (and an empty cache) per configuration: the login, the cost
// level and the cached prices all depend on it.
function createBook(cfg) {
  const client = createClient({ username: cfg.username, password: cfg.password });
  return createPriceBook(client, { costLevel: COST_LEVELS[cfg.cost_level] });
}

function applyConfig(raw) {
  config = normalizeConfig(raw);
  book = createBook(config);
}

// --- Discovery ---------------------------------------------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// --- Polling: Gladys asks to refresh a device (once a minute) ----------------
gladys.onPoll(async (device) => {
  const blueprint = findBlueprintByDevice(gladys, device);
  if (typeof blueprint?.onPoll === 'function') {
    await blueprint.onPoll(gladys, { config, book });
  }
});

// --- Manifest action: the "Test the connection" button ----------------------
gladys.onAction('test_connection', async () => {
  book.refresh();
  const snap = await book.snapshot(COST_LEVELS[config.cost_level]);
  if (!snap.current) {
    throw new Error('NextEnergy answered but published no price for the current hour');
  }
  return {
    en: `Connected. Current price: ${snap.current.price} EUR/kWh.`,
    fr: `Connecté. Prix actuel : ${snap.current.price} EUR/kWh.`,
    de: `Verbunden. Aktueller Preis: ${snap.current.price} EUR/kWh.`,
    es: `Conectado. Precio actual: ${snap.current.price} EUR/kWh.`,
  };
});

// --- Scene actions -----------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, book }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, book }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config, book }),
    );
  }
}

// --- Energy contract: delegated pricing --------------------------------------
gladys.onEnergyPrice((request) => priceIntervals(book, config, request));
gladys.onEnergyCurrent((request) => currentPrice(book, config, request));

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  applyConfig(newConfig);
  await reportConnection();
  refreshWidgets(gladys);
});

// Sign in to NextEnergy and show the outcome in the Configuration screen.
async function reportConnection() {
  if (!config.username || !config.password) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter your NextEnergy username and password.',
      fr: "Saisissez l'identifiant et le mot de passe NextEnergy.",
      de: 'Geben Sie Ihren NextEnergy-Benutzernamen und Ihr Passwort ein.',
      es: 'Introduzca su usuario y contraseña de NextEnergy.',
    });
    return;
  }
  try {
    await book.day(localParts(new Date()).date);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('NextEnergy connection failed', err.message);
    await gladys.setConnectionStatus(false, {
      en: 'NextEnergy refused the connection, check your login.',
      fr: 'NextEnergy a refusé la connexion, vérifiez vos identifiants.',
      de: 'NextEnergy hat die Verbindung abgelehnt, prüfen Sie Ihre Zugangsdaten.',
      es: 'NextEnergy rechazó la conexión, compruebe sus credenciales.',
    });
  }
}

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    applyConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    await reportConnection();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, prüfen Sie die Protokolle.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the NextEnergy integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
