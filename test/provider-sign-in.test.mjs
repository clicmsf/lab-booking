import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { createLocalAccount, openDatabase } from '../src/data/db.mjs';
import { createApp } from '../src/routes/http.mjs';
import { providerConfig, providerCookie } from '../src/services/provider-sign-in.mjs';

const credentials = { GOOGLE_CLIENT_ID: 'fixture-id', GOOGLE_CLIENT_SECRET: 'fixture-key' };
const googleConfig = (env) => providerConfig('google', env);

test('AC-6 Google requires an explicit verified link and returns the existing account', async (t) => {
  const db = openDatabase(':memory:');
  const password = 'local-test-password';
  const email = 'organizer@example.test';
  await createLocalAccount(db, email, password, 'organizer');
  const identity = { sub: 'provider-account', email, email_verified: true };
  let result = identity;
  let tokenReply = Response.json({ access_token: 'fixture-access-token' });
  let providerError;
  let pkceChallenge;
  let exchanges = 0;
  const google = googleConfig({ ...credentials, PUBLIC_BASE_URL: 'http://127.0.0.1' });
  const server = createApp(db, {
    google,
    providerFetch: async (target, options) => {
      if (target === 'https://oauth2.googleapis.com/token') {
        exchanges += 1;
        const proof = createHash('sha256').update(options.body.get('code_verifier')).digest('base64url');
        assert.equal(proof, pkceChallenge);
        assert.equal(options.body.get('redirect_uri'), google.redirectUri);
        if (providerError) throw providerError;
        return tokenReply.clone();
      }
      assert.equal(target, 'https://openidconnect.googleapis.com/v1/userinfo');
      assert.equal(options.headers.Authorization, 'Bearer fixture-access-token');
      return result ? Response.json(result) : new Response('', { status: 503 });
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  Object.assign(google, { origin: base, redirectUri: base + '/api/auth/google/callback' });

  const request = (path, { cookie = '', method = 'GET', origin = base, body } = {}) => fetch(base + path, {
    method, redirect: 'manual', headers: { Cookie: cookie, Origin: origin, 'Content-Type': 'application/json' }, body,
  });
  const login = await request('/api/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  const session = login.headers.getSetCookie()[0].split(';')[0];
  const localUser = (await login.json()).user;
  assert.match(await (await request('/login')).text(), /data-google="enabled"/);
  assert.equal((await request('/api/auth/google/link', { method: 'POST', cookie: session, origin: 'https://example.test' })).headers.get('location'), '/events?provider=unavailable');

  async function start(linking = false) {
    const response = linking
      ? await request('/api/auth/google/link', { method: 'POST', cookie: session })
      : await request('/api/auth/google');
    const destination = new URL(response.headers.get('location'));
    assert.equal(destination.origin, 'https://accounts.google.com');
    assert.equal(destination.searchParams.get('code_challenge_method'), 'S256');
    pkceChallenge = destination.searchParams.get('code_challenge');
    const cookie = response.headers.getSetCookie()[0];
    assert.match(cookie, /HttpOnly; SameSite=Lax/);
    return { cookie: cookie.split(';')[0], state: destination.searchParams.get('state') };
  }
  function finish(flow, { linking = false, callback = 'code=fixture-code', cookie = flow.cookie, state = flow.state } = {}) {
    return request(`/api/auth/google/callback?${callback}&state=${state}`, { cookie: linking ? `${cookie}; ${session}` : cookie });
  }
  async function expectStatus(flow, expected, options) {
    const response = await finish(flow, options);
    assert.equal(new URL(response.headers.get('location'), base).searchParams.get('provider'), expected);
    assert.match(response.headers.getSetCookie()[0], /Max-Age=0/);
  }

  const pending = await start();
  await expectStatus(pending, 'invalid', { cookie: '' });
  await expectStatus(pending, 'invalid', { state: 'x'.repeat(43) });
  assert.equal(exchanges, 0);
  await expectStatus(pending, 'link-first');
  await expectStatus(pending, 'invalid');
  const expired = await start();
  db.prepare('UPDATE provider_sign_in_attempts SET expires_at=0').run();
  await expectStatus(expired, 'invalid');
  await expectStatus(await start(true), 'invalid');
  await expectStatus(await start(), 'cancelled', { callback: 'error=access_denied' });
  await expectStatus(await start(), 'cancelled', { callback: 'error=access_denied&code=fixture' });
  await expectStatus(await start(), 'cancelled', { callback: '' });

  tokenReply = new Response('', { status: 503 });
  await expectStatus(await start(), 'unavailable');
  tokenReply = Response.json({ access_token: '' });
  await expectStatus(await start(), 'unavailable');
  tokenReply = Response.json({ access_token: 7 });
  await expectStatus(await start(), 'unavailable');
  tokenReply = Response.json({ access_token: 'fixture-access-token' });
  providerError = new Error('Offline');
  await expectStatus(await start(), 'unavailable');
  providerError = undefined;
  result = null;
  await expectStatus(await start(), 'unavailable');
  for (const invalid of [{ email_verified: false }, { email: 7 }, { sub: 7 }, { sub: '' }, { sub: 'a'.repeat(256) }]) {
    result = { ...identity, ...invalid };
    await expectStatus(await start(true), 'unverified', { linking: true });
  }
  result = { ...identity, email: 'different@example.test' };
  await expectStatus(await start(true), 'different-email', { linking: true });
  result = identity;
  await expectStatus(await start(true), 'linked', { linking: true });
  result = { ...identity, sub: 'different-subject' };
  await expectStatus(await start(true), 'already-linked', { linking: true });
  result = identity;
  const social = await finish(await start());
  assert.equal(social.headers.get('location'), '/events');
  const socialSession = social.headers.getSetCookie().find((cookie) => cookie.startsWith('club_session=')).split(';')[0];
  const me = await request('/api/me', { cookie: socialSession });
  assert.deepEqual((await me.json()).user, localUser);
  assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n, 1);
});

test('AC-6 OAuth uses a fixed trusted origin and falls back when unconfigured', async (t) => {
  const fallback = openDatabase(':memory:');
  const server = createApp(fallback, { google: null });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); fallback.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.match(await (await fetch(base + '/login')).text(), /data-google="disabled"/);
  assert.equal((await fetch(base + '/api/auth/google', { redirect: 'manual' })).headers.get('location'), '/login?provider=unavailable');
  assert.equal(googleConfig({}), null);
  assert.equal(googleConfig({ GOOGLE_CLIENT_ID: 'fixture-id' }), null);
  for (const url of [undefined, 'http://example.test', 'ftp://localhost', 'https://user@example.test', 'https://u:pass@example.test', 'https://example.test/path', 'https://example.test/?x', 'https://example.test/#x']) {
    assert.equal(googleConfig({ ...credentials, PUBLIC_BASE_URL: url }), null);
  }
  const local = googleConfig({ ...credentials, PUBLIC_BASE_URL: 'http://localhost:3000' });
  assert.equal(local.secure, false);
  assert.equal(googleConfig({ ...credentials, PUBLIC_BASE_URL: base }).redirectUri, base + '/api/auth/google/callback');
  const deployed = googleConfig({ ...credentials, PUBLIC_BASE_URL: 'https://example.test/' });
  assert.equal(deployed.secure, true);
  assert.equal(deployed.redirectUri, 'https://example.test/api/auth/google/callback');
  assert.match(providerCookie(deployed, 'fixture'), /; Secure$/);
});

test('AC-6 GitHub is an independent provider with verified email and the same local session', async (t) => {
  const db = openDatabase(':memory:');
  const email = 'organizer@example.test';
  const password = 'local-test-password';
  await createLocalAccount(db, email, password, 'organizer');
  const github = providerConfig('github', { GITHUB_CLIENT_ID: 'fixture-client', GITHUB_CLIENT_SECRET: 'fixture-key', PUBLIC_BASE_URL: 'http://127.0.0.1' });
  let user = { id: 12345 };
  let emails = [{ primary:true, verified:true, email }];
  const server = createApp(db, {
    google: null, github,
    providerFetch: async (url, options) => {
      if (url === 'https://github.com/login/oauth/access_token') {
        assert.equal(options.headers.Accept, 'application/json');
        return Response.json({ access_token: 'fixture-access-token' });
      }
      assert.equal(options.headers.Authorization, 'Bearer fixture-access-token');
      if (url === 'https://api.github.com/user') return Response.json(user);
      assert.equal(url, 'https://api.github.com/user/emails');
      return Response.json(emails);
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  Object.assign(github, { origin: base, redirectUri: base + '/api/auth/github/callback' });

  const login = await fetch(base + '/api/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
  });
  const localUser = (await login.json()).user;
  const localCookie = login.headers.getSetCookie()[0].split(';')[0];
  assert.match(await (await fetch(base + '/login')).text(), /data-google="disabled" data-github="enabled"/);
  async function complete(linking) {
    const cookie = linking ? localCookie : '';
    const response = await fetch(base + '/api/auth/github' + (linking ? '/link' : ''), {
      method: linking ? 'POST' : 'GET', redirect:'manual', headers:{ Cookie:cookie, Origin:base },
    });
    const redirect = new URL(response.headers.get('location'));
    assert.equal(redirect.origin, 'https://github.com');
    assert.equal(redirect.searchParams.get('scope'), 'user:email');
    assert.equal(redirect.searchParams.get('code_challenge_method'), 'S256');
    const flow = response.headers.getSetCookie()[0].split(';')[0];
    assert.match(flow,/^club_github_flow=/);
    return fetch(base + `/api/auth/github/callback?state=${redirect.searchParams.get('state')}&code=fixture-code`, {
      redirect:'manual', headers:{ Cookie:linking ? `${flow}; ${cookie}` : flow },
    });
  }
  const redirectFor = async (linking) => (await complete(linking)).headers.get('location');
  assert.equal(await redirectFor(false), '/login?provider=link-first');
  user = null;
  assert.equal(await redirectFor(true), '/events?provider=unavailable');
  user = { id: 12345 };
  emails = null;
  assert.equal(await redirectFor(true), '/events?provider=unavailable');
  emails = [{ primary:false, verified:true, email }];
  assert.equal(await redirectFor(true), '/events?provider=unverified');
  emails = [{ primary:true, verified:false, email }];
  assert.equal(await redirectFor(true), '/events?provider=unverified');
  emails = [{ primary:true, verified:true, email }];
  assert.equal(await redirectFor(true), '/events?provider=linked');
  const response = await complete(false);
  assert.equal(response.headers.get('location'), '/events');
  const session = response.headers.getSetCookie().find((cookie) => cookie.startsWith('club_session=')).split(';')[0];
  const me = await fetch(base + '/api/me', { headers:{ Cookie:session } });
  assert.deepEqual((await me.json()).user, localUser);
});
