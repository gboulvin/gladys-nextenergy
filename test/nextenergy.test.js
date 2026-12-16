import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextEnergyError, createClient, parseDay } from '../src/nextenergy.js';

// A fake portal: records every request, answers like the OutSystems screens.
function fakePortal({ loginException, expireFirstPrices = false, pricing } = {}) {
  const requests = [];
  let pricesCalls = 0;
  const fetchImpl = async (url, init = {}) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    requests.push({ url, init, body });
    const reply = (json, setCookie = []) => ({
      ok: true,
      status: 200,
      headers: { getSetCookie: () => setCookie },
      json: async () => json,
    });
    if (url.endsWith('/Login')) return reply({}, ['visit=abc; Path=/']);
    if (url.includes('moduleversioninfo')) return reply({ versionToken: 'v-token' });
    if (url.endsWith('ActionLogin')) {
      return loginException
        ? reply({ exception: { message: loginException } })
        : reply({}, [`nr2Users_Customers=${encodeURIComponent('uid=1;crf=CSRF123;')}; Path=/`]);
    }
    pricesCalls += 1;
    if (expireFirstPrices && pricesCalls === 1) {
      return reply({ exception: { message: 'Invalid Login' } });
    }
    return reply({
      data: pricing ?? {
        PricingList: [
          { Hour: 0, Price: 0.123456 },
          { Hour: 1, Price: -0.01 },
        ],
        GasPrice: 1.5,
      },
    });
  };
  return { fetchImpl, requests };
}

test('parseDay keeps valid hours, rounds prices and ignores junk', () => {
  const day = parseDay({
    data: {
      PricingList: [{ Hour: 0, Price: 0.123456 }, { Hour: 'x', Price: 1 }, { Hour: 5 }, {}],
      GasPrice: 0,
    },
  });
  assert.deepEqual(day, { hourly: { 0: 0.1235 }, gas: null });
  assert.deepEqual(parseDay({}), { hourly: {}, gas: null });
});

test('signs in once, then asks the prices with the session and the CSRF token', async () => {
  const { fetchImpl, requests } = fakePortal();
  const client = createClient({ username: 'me@example.com', password: 'pw', fetchImpl });
  const day = await client.getDay('2026-01-15', 'Market+');
  assert.deepEqual(day, { hourly: { 0: 0.1235, 1: -0.01 }, gas: 1.5 });
  await client.getDay('2026-01-16', 'Market');
  assert.equal(requests.filter((r) => r.url.endsWith('ActionLogin')).length, 1);

  const login = requests.find((r) => r.url.endsWith('ActionLogin'));
  assert.equal(login.body.screenData.variables.Username, 'me@example.com');
  assert.equal(login.body.versionInfo.moduleVersion, 'v-token');

  const prices = requests.filter((r) => r.url.includes('DataActionGetPriceDataPoints'));
  assert.equal(prices[0].init.headers['X-CSRFToken'], 'CSRF123');
  assert.match(prices[0].init.headers.Cookie, /nr2Users_Customers=/);
  assert.equal(prices[0].body.clientVariables.PriceCostsLevelId, 'Market+');
  assert.equal(prices[1].body.clientVariables.PriceCostsLevelId, 'Market');
  assert.equal(prices[1].body.clientVariables.PriceDate, '2026-01-16');
});

test('signs in again, once, when the session expired', async () => {
  const { fetchImpl, requests } = fakePortal({ expireFirstPrices: true });
  const client = createClient({ username: 'u', password: 'p', fetchImpl });
  const day = await client.getDay('2026-01-15');
  assert.equal(day.hourly[0], 0.1235);
  assert.equal(requests.filter((r) => r.url.endsWith('ActionLogin')).length, 2);
});

test('a refused login is an authentication error that never echoes the password', async () => {
  const { fetchImpl } = fakePortal({ loginException: 'Invalid credentials' });
  const client = createClient({ username: 'u', password: 'secret-pw', fetchImpl });
  await assert.rejects(client.getDay('2026-01-15'), (err) => {
    assert.ok(err instanceof NextEnergyError && err.auth);
    assert.doesNotMatch(err.message, /secret-pw/);
    return true;
  });
});

test('missing credentials fail before any request', async () => {
  const { fetchImpl, requests } = fakePortal();
  const client = createClient({ username: '', password: '', fetchImpl });
  await assert.rejects(client.getDay('2026-01-15'), /not configured/);
  assert.equal(requests.length, 0);
});

test('a network failure becomes a NextEnergyError', async () => {
  const fetchImpl = async () => {
    throw new Error('ECONNRESET');
  };
  const client = createClient({ username: 'u', password: 'p', fetchImpl });
  await assert.rejects(client.getDay('2026-01-15'), /unreachable/);
});
