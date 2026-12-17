import { migratePostgres, openPostgres } from './data/postgres.mjs';
import { createApp } from './routes/http.mjs';

let db;
try {
  db = openPostgres();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const port = Number(process.env.PORT || 3000);
let schemaReady;
const server = createApp(db, {
  prepareDatabase() {
    schemaReady ??= migratePostgres(db).catch((error) => {
      schemaReady = undefined;
      throw error;
    });
    return schemaReady;
  },
});
server.listen(port, '0.0.0.0', () => {
  console.log(`LabSpace listening on http://localhost:${port}`);
});
const shutdown = () => server.close(async () => { await db.end(); });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
