import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import pg from 'pg';
import { migratePostgres } from '../src/data/postgres.mjs';
import { createLocalAccount, findUserByEmail } from '../src/data/db.mjs';
import { listAttendees, listUpcomingEvents, publishEvent } from '../src/services/events.mjs';
import { reservePlace } from '../src/services/registrations.mjs';

const connectionString = process.env.TEST_DATABASE_URL;

test('AC-5 AC-19 upgrading the Postgres schema preserves events, users and reservations', {
  skip: !connectionString && 'Set TEST_DATABASE_URL to a disposable database',
}, async (t) => {
  const schema = 'club_test_' + randomBytes(8).toString('hex');
  const admin = new pg.Pool({ connectionString });
  const db = new pg.Pool({ connectionString, options: `-c search_path=${schema}` });
  t.after(async () => {
    await db.end();
    try { await admin.query(`DROP SCHEMA "${schema}" CASCADE`); }
    finally { await admin.end(); }
  });
  await admin.query(`CREATE SCHEMA "${schema}"`);
  const original = await readFile(new URL('../migrations/postgres/001_initial.sql', import.meta.url), 'utf8');
  await db.query(original);
  await db.query('CREATE TABLE schema_migrations (name text PRIMARY KEY)');
  await db.query("INSERT INTO schema_migrations VALUES ('001_initial.sql')");
  for (const [email, role] of [['one@example.test', 'organizer'], ['two@example.test', 'member']]) {
    assert.equal((await createLocalAccount(db, email, 'local-test-password', role)).created, true);
  }
  const organizer = await findUserByEmail(db, 'one@example.test');
  const member = await findUserByEmail(db, 'two@example.test');
  await reservePlace(db, member.id, 1);
  await migratePostgres(db);
  await migratePostgres(db);
  const originalEvents = await listUpcomingEvents(db, organizer);
  assert.equal(originalEvents.length, 3);
  assert.equal(originalEvents[0].club, 'Campus Labs');
  assert.equal(originalEvents[0].free_places, 19);
  const event = await publishEvent(db, organizer, {
    title: 'Board Game Club', location: 'Library',
    date: new Date(Date.now() + 86400000).toISOString(), capacity: 1,
  });
  assert.equal(event.id, 4);
  await reservePlace(db, member.id, event.id);
  assert.equal((await listAttendees(db, organizer, event.id))[0].email, member.email);
});
