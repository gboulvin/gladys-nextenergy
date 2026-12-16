// -----------------------------------------------------------------------------
// Time helpers. NextEnergy prices are per local hour of the Dutch day: every
// conversion between an instant and a (date, hour) pair goes through the
// contract time zone, never through the zone of the container (UTC).
// -----------------------------------------------------------------------------

export const TIMEZONE = 'Europe/Amsterdam';
export const HOUR_MS = 3_600_000;

const formatters = new Map();

function formatterFor(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(
      timeZone,
      new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23',
        minute: '2-digit',
        second: '2-digit',
      }),
    );
  }
  return formatters.get(timeZone);
}

function partsOf(ms, timeZone) {
  const parts = {};
  for (const { type, value } of formatterFor(timeZone).formatToParts(new Date(ms))) {
    parts[type] = Number(value);
  }
  return parts;
}

/** Local `YYYY-MM-DD` and hour (0-23) of an instant. */
export function localParts(instant, timeZone = TIMEZONE) {
  const ms = instant instanceof Date ? instant.getTime() : new Date(instant).getTime();
  const p = partsOf(ms, timeZone);
  const date = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  return { date, hour: p.hour };
}

// Offset of the zone from UTC at an instant, in ms.
function offsetMs(ms, timeZone) {
  const p = partsOf(ms, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** The instant a local hour starts at. */
export function hourStart(date, hour, timeZone = TIMEZONE) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, hour);
  // Two passes: the offset at the guess can differ from the one at the result
  // around a daylight-saving change.
  const first = guess - offsetMs(guess, timeZone);
  return new Date(guess - offsetMs(first, timeZone));
}

/** `YYYY-MM-DD` shifted by a number of days. */
export function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
