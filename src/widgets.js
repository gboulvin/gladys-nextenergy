// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the prices of the day at a glance.
// Declarative content, rendered by the core (theme, dark mode, translations).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { COST_LEVELS } from './nextenergy.js';
import { FEATURE, priceSensor } from './devices/priceSensor.js';

const logger = createLogger({ name: 'widgets' });

export const PRICES_TODAY_WIDGET = 'prices_today';
const ACTIONS = { REFRESH: 'refresh' };

const LEVELS = {
  cheap: {
    color: WIDGET_COLORS.SUCCESS,
    value: { en: 'Cheap', fr: 'Bas', de: 'Günstig', es: 'Barato' },
  },
  normal: {
    color: WIDGET_COLORS.NEUTRAL,
    value: { en: 'Normal', fr: 'Normal', de: 'Normal', es: 'Normal' },
  },
  expensive: {
    color: WIDGET_COLORS.DANGER,
    value: { en: 'Expensive', fr: 'Élevé', de: 'Teuer', es: 'Caro' },
  },
};

const hourLabel = (hour) => `${String(hour).padStart(2, '0')}:00`;
const euro = (price) => `${price.toFixed(3)} €`;

export const WIDGETS = {
  [PRICES_TODAY_WIDGET]: {
    async get(gladys, { config, book }) {
      logger.debug(`onWidgetGet <- ${PRICES_TODAY_WIDGET}`);
      const snap = await book.snapshot(COST_LEVELS[config.cost_level]);
      const device = priceSensor.buildDevice(gladys, config);
      const currentFeature = device.features.find((f) => f.external_id.endsWith(FEATURE.CURRENT));
      if (!snap.current) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: {
                en: 'NextEnergy has not published the prices of today yet.',
                fr: "NextEnergy n'a pas encore publié les prix du jour.",
                de: 'NextEnergy hat die heutigen Preise noch nicht veröffentlicht.',
                es: 'NextEnergy aún no ha publicado los precios de hoy.',
              },
            },
          ],
        };
      }
      const components = [
        // Live tile: follows the state published by the device.
        {
          type: 'value',
          label: { en: 'Price now', fr: 'Prix actuel', de: 'Preis jetzt', es: 'Precio ahora' },
          icon: 'zap',
          device_feature: currentFeature.external_id,
        },
        {
          type: 'chart',
          chart_type: 'stepline',
          title: { en: 'Today', fr: "Aujourd'hui", de: 'Heute', es: 'Hoy' },
          unit: '€/kWh',
          now_marker: true,
          series: [
            {
              name: { en: 'Price', fr: 'Prix', de: 'Preis', es: 'Precio' },
              points: snap.today.map((slot) => ({
                t: slot.startsAt.toISOString(),
                v: slot.price,
              })),
            },
          ],
        },
        {
          type: 'status',
          items: [
            {
              label: { en: 'Level', fr: 'Niveau', de: 'Stufe', es: 'Nivel' },
              icon: 'activity',
              ...LEVELS[snap.level],
            },
            ...(snap.next
              ? [
                  {
                    label: {
                      en: 'Next hour',
                      fr: 'Heure suivante',
                      de: 'Nächste Stunde',
                      es: 'Próxima hora',
                    },
                    icon: 'clock',
                    value: euro(snap.next.price),
                    color: WIDGET_COLORS.NEUTRAL,
                  },
                ]
              : []),
            ...(snap.stats
              ? [
                  {
                    label: {
                      en: 'Cheapest hour',
                      fr: 'Heure la moins chère',
                      de: 'Günstigste Stunde',
                      es: 'Hora más barata',
                    },
                    icon: 'trending-down',
                    value: `${hourLabel(snap.stats.minHour)} · ${euro(snap.stats.min)}`,
                    color: WIDGET_COLORS.SUCCESS,
                  },
                  {
                    label: {
                      en: 'Priciest hour',
                      fr: 'Heure la plus chère',
                      de: 'Teuerste Stunde',
                      es: 'Hora más cara',
                    },
                    icon: 'trending-up',
                    value: `${hourLabel(snap.stats.maxHour)} · ${euro(snap.stats.max)}`,
                    color: WIDGET_COLORS.DANGER,
                  },
                ]
              : []),
          ],
        },
        {
          type: 'button',
          label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
          icon: 'refresh-cw',
          style: 'secondary',
          action: { key: ACTIONS.REFRESH },
        },
      ];
      // The hour changes the content: serve it for the time left in the slot
      // (at least a minute), never longer than 15 minutes.
      const left = Math.round((snap.current.endsAt.getTime() - book.now()) / 1000);
      return { ttl_seconds: Math.min(900, Math.max(60, left)), components };
    },

    async action(gladys, { actionKey, book }) {
      logger.info(`onWidgetAction <- ${PRICES_TODAY_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        book.refresh();
        return {
          en: 'Prices refreshed.',
          fr: 'Prix actualisés.',
          de: 'Preise aktualisiert.',
          es: 'Precios actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now (config or connection change). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
