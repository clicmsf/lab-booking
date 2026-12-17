import { createLocalAccount, DEMO_EMAIL } from '../src/data/db.mjs';
import { openPostgres } from '../src/data/postgres.mjs';

const [address = DEMO_EMAIL, role = 'member'] = process.argv.slice(2);
const email = address.trim().toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['member','organizer'].includes(role)) {
  console.error('Usage: npm run setup -- <email> [member|organizer]');
  process.exit(1);
}
if (!process.env.SEED_PASSWORD || process.env.SEED_PASSWORD.length < 8) {
  console.error('Set SEED_PASSWORD to your own password of at least eight characters before npm run setup.');
  process.exit(1);
}
const db = openPostgres();
try {
  const result = await createLocalAccount(db, email, process.env.SEED_PASSWORD, role);
  console.log(result.created ? `Created local ${role}.` : 'Account already exists; its password and role were preserved.');
  console.log(`Login email: ${email}`);
} finally {
  await db.end();
}
