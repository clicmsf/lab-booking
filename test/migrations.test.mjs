import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase, migrate, upsertDemoUser } from '../src/data/db.mjs';
test('fresh migrations are repeatable and enforce registration relations and uniqueness', async () => {
 const db=openDatabase(':memory:');
 try {
  migrate(db);
  assert.deepEqual(db.prepare('SELECT name FROM schema_migrations ORDER BY name').all().map(row => row.name), [
    '001_initial.sql', '002_registrations.sql', '003_event_management.sql', '004_provider_sign_in.sql', '005_lab_catalog.sql',
  ]);
  assert.equal(db.prepare('SELECT count(*) AS n FROM events WHERE club_id=1').get().n,3);
  await upsertDemoUser(db,'temporary-test-password');
  db.prepare('INSERT INTO registrations(user_id,event_id) VALUES (1,1)').run();
  assert.throws(()=>db.prepare('INSERT INTO registrations(user_id,event_id) VALUES (1,1)').run(),/UNIQUE/);
  assert.throws(()=>db.prepare('INSERT INTO registrations(user_id,event_id) VALUES (999,1)').run(),/FOREIGN KEY/);
 } finally { db.close(); }
});
