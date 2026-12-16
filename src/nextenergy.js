// -----------------------------------------------------------------------------
// NextEnergy client.
//
// NextEnergy has no public API: its customer portal (mijn.nextenergy.nl, an
// OutSystems application) is the only source of the hourly prices of the
// dynamic contract. This client signs in with the customer's own login and
// reads the "market prices" screen, the way the portal and the Home Assistant
// integration do. It can break whenever NextEnergy deploys a new portal
// version: every failure surfaces as a NextEnergyError with a readable message.
//
// Never log the password nor the session cookie.
// -----------------------------------------------------------------------------

export const BASE_URL = 'https://mijn.nextenergy.nl';
const SCREEN_SERVICES = `${BASE_URL}/Mobile_EnergyNext/screenservices`;
const LOGIN_PAGE = `${BASE_URL}/Mobile_EnergyNext/Login`;
const VERSION_INFO = `${BASE_URL}/Mobile_EnergyNext/moduleservices/moduleversioninfo`;
const LOGIN_ENDPOINT = `${SCREEN_SERVICES}/Mobile_EnergyNext/MainFlow/Login/ActionLogin`;
const PRICES_ENDPOINT = `${SCREEN_SERVICES}/Mobile_EnergyNext_CW/WidgetFlow/MarketPrices_Quarterly/DataActionGetPriceDataPoints`;
const SESSION_COOKIE = 'nr2Users_Customers';

// Versions of the portal modules, used when the portal does not publish them.
const DEFAULT_MODULE_VERSION = '70n6yEAoyavGBAoPNutE2Q';
const DEFAULT_PRICES_API_VERSION = 'YfqvMpHd6TWpPqiZ61s6Cw';

const REQUEST_TIMEOUT_MS = 20_000;

// Cost levels of the portal: `Market` is the raw exchange price, `Market+` the
// all-in price (market + energy tax + VAT).
export const COST_LEVELS = { market: 'Market', market_plus: 'Market+' };

export class NextEnergyError extends Error {
  constructor(message, { auth = false } = {}) {
    super(message);
    this.name = 'NextEnergyError';
    this.auth = auth;
  }
}

/**
 * Create a client. `fetchImpl` is injectable so the tests never touch the
 * network.
 */
export function createClient({ username, password, fetchImpl = globalThis.fetch }) {
  const cookies = new Map();
  let csrfToken = '';
  let moduleVersion = DEFAULT_MODULE_VERSION;
  let signedIn = false;

  function storeCookies(response) {
    for (const line of response.headers.getSetCookie?.() ?? []) {
      const [pair] = line.split(';');
      const index = pair.indexOf('=');
      if (index > 0) {
        cookies.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
      }
    }
  }

  async function request(url, { method = 'GET', body, headers = {} } = {}) {
    let response;
    try {
      response = await fetchImpl(url, {
        method,
        headers: {
          ...headers,
          ...(cookies.size > 0
            ? { Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') }
            : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new NextEnergyError(`NextEnergy is unreachable: ${err.message}`);
    }
    storeCookies(response);
    return response;
  }

  const jsonHeaders = () => ({
    'Content-Type': 'application/json; charset=UTF-8',
    Accept: 'application/json',
    'OutSystems-locale': 'en-US',
    ...(csrfToken ? { 'X-CSRFToken': csrfToken } : {}),
  });

  async function signIn() {
    if (!username || !password) {
      throw new NextEnergyError('NextEnergy username and password are not configured', {
        auth: true,
      });
    }
    cookies.clear();
    csrfToken = '';
    signedIn = false;

    // The login page opens the portal session.
    await request(LOGIN_PAGE);
    const info = await request(`${VERSION_INFO}?${Date.now()}`);
    if (info.ok) {
      const data = await info.json().catch(() => ({}));
      moduleVersion = data.versionToken ?? DEFAULT_MODULE_VERSION;
    }

    const response = await request(LOGIN_ENDPOINT, {
      method: 'POST',
      headers: jsonHeaders(),
      body: {
        versionInfo: { moduleVersion, apiVersion: moduleVersion },
        viewName: 'MainFlow.Login',
        screenData: {
          variables: { Username: username, Password: password, RememberUsername: false },
        },
      },
    });
    if (!response.ok) {
      throw new NextEnergyError(`NextEnergy login failed (HTTP ${response.status})`, {
        auth: true,
      });
    }
    const result = await response.json().catch(() => ({}));
    if (result.exception) {
      throw new NextEnergyError(
        `NextEnergy login refused: ${result.exception.message ?? 'unknown error'}`,
        { auth: true },
      );
    }
    const session = cookies.get(SESSION_COOKIE);
    if (!session) {
      throw new NextEnergyError('NextEnergy login gave no session', { auth: true });
    }
    csrfToken = /crf=([^;]+)/.exec(decodeURIComponent(session))?.[1] ?? '';
    signedIn = true;
  }

  /**
   * Hourly prices (EUR per kWh) of one local day: `{ hourly: { 0: 0.21, ... },
   * gas }`. `hourly` is empty while the day is not published yet.
   */
  async function getDay(date, level = COST_LEVELS.market_plus, retry = true) {
    if (!signedIn) {
      await signIn();
    }
    const response = await request(PRICES_ENDPOINT, {
      method: 'POST',
      headers: jsonHeaders(),
      body: {
        versionInfo: { moduleVersion, apiVersion: DEFAULT_PRICES_API_VERSION },
        viewName: 'MainFlow.MarketPrices',
        screenData: {
          variables: {
            DateTime: `${date}T00:00:00Z`,
            _dateTimeInDataFetchStatus: 1,
            ContractId: 0,
            _contractIdInDataFetchStatus: 1,
          },
        },
        clientVariables: { PriceDate: date, PriceCostsLevelId: level },
      },
    });
    if (!response.ok) {
      throw new NextEnergyError(`NextEnergy prices failed (HTTP ${response.status})`);
    }
    const result = await response.json().catch(() => ({}));
    if (result.exception) {
      const message = result.exception.message ?? 'unknown error';
      if (retry && /Invalid Login/i.test(message)) {
        // The session expired: sign in again, once.
        signedIn = false;
        return getDay(date, level, false);
      }
      throw new NextEnergyError(`NextEnergy prices refused: ${message}`);
    }
    return parseDay(result);
  }

  return { getDay };
}

/** Extract the hourly prices of a portal response (exported for the tests). */
export function parseDay(result) {
  const data = result?.data ?? {};
  const hourly = {};
  for (const item of data.PricingList ?? []) {
    const hour = Number(item.Hour);
    const price = Number(item.Price);
    if (Number.isInteger(hour) && hour >= 0 && hour <= 24 && Number.isFinite(price)) {
      hourly[hour] = Math.round(price * 10_000) / 10_000;
    }
  }
  const gas = Number(data.GasPrice);
  return { hourly, gas: Number.isFinite(gas) && gas !== 0 ? gas : null };
}
