import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import { createLocalAccount, openDatabase } from '../src/data/db.mjs';
import { createApp } from '../src/routes/http.mjs';

test('AC-5 AC-19 organizers publish and manage their events and see their attendees', async (t) => {
  const db = openDatabase(':memory:');
  const password = 'local-test-password';
  for (const [email, role] of [['owner@example.test','organizer'], ['other@example.test','organizer'], ['member@example.test','member'], ['guest@example.test','member']]) {
    await createLocalAccount(db, email, password, role);
  }
  const server = createApp(db, { google: null });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise((resolve) => server.close(resolve)); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  function request(path, method = 'GET', cookie = '', body) {
    return fetch(base + path, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }
  async function signIn(email) {
    const response = await request('/api/login', 'POST', '', { email, password });
    assert.equal(response.status, 200);
    return response.headers.get('set-cookie').split(';')[0];
  }
  const [owner, other, member, guest] = await Promise.all(['owner','other','member','guest'].map((name) => signIn(`${name}@example.test`)));
  const event = { title: 'Board Game Club', location: 'Library', date: new Date(Date.now() + 86400000).toISOString(), capacity: 2 };
  assert.equal((await request('/api/events', 'POST', '', event)).status, 401);
  assert.equal((await request('/api/events', 'POST', member, event)).status, 403);
  for (const invalid of [null, {}, { ...event, title: 'a'.repeat(161) }, { ...event, location: null }, { ...event, location: 'a'.repeat(161) },
    { ...event, date: null }, { ...event, date: 'tomorrow' }, { ...event, date: '2099-01-01' }, { ...event, date: '2000-01-01T00:00:00.000Z' },
    { ...event, capacity: '2' }, { ...event, capacity: 0 }, { ...event, capacity: 10001 }]) {
    assert.equal((await request('/api/events', 'POST', owner, invalid)).status, 422);
  }
  const created = await request('/api/events', 'POST', owner, event);
  assert.equal(created.status, 201);
  const { event: { id } } = await created.json();
  const path = `/api/events/${id}`;
  const published = async (cookie) => (await (await request('/api/events', 'GET', cookie)).json()).events.find((entry) => entry.id === id);
  assert.equal((await published(owner)).can_manage, true);
  assert.equal((await published(other)).can_manage, false);
  assert.equal((await published(member)).can_manage, false);
  assert.equal((await published(member)).organizer_id, undefined);
  assert.equal((await request('/api/events/no-such-event', 'DELETE', owner)).status, 422);
  assert.equal((await request('/api/events/9999/attendees', 'GET', owner)).status, 404);
  assert.equal((await request(path, 'PATCH', other, event)).status, 403);
  assert.equal((await request(path, 'DELETE', other)).status, 403);
  assert.equal((await request(`${path}/attendees`, 'GET', member)).status, 403);
  for (const cookie of [member, guest]) {
    assert.equal((await request('/api/registrations', 'POST', cookie, { eventId: id })).status, 201);
  }
  const attendees = (await (await request(`${path}/attendees`, 'GET', owner)).json()).attendees;
  assert.deepEqual(attendees.map(({ email }) => email).sort(), ['guest@example.test','member@example.test']);
  assert.equal((await request(path, 'PATCH', owner, { ...event, capacity: 1 })).status, 409);
  assert.equal((await request(path, 'PATCH', owner, { ...event, title: 'Games Night' })).status, 200);
  assert.equal((await published(member)).title, 'Games Night');
  assert.equal((await request(path, 'DELETE', owner)).status, 204);
  assert.equal(await published(member), undefined);
  assert.deepEqual((await (await request('/api/registrations', 'GET', member)).json()).registrations, []);
});
