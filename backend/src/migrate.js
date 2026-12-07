import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { pool } from './config/db.js';

const migrationName = '001_initial';
const tableNames = ['users', 'customer_profiles', 'categories', 'businesses', 'offerings', 'enquiries', 'search_events'];
const migration = await readFile(new URL('../migrations/001_initial.sql', import.meta.url), 'utf8');
const action = process.argv[2] ?? 'up';

async function migrateUp() {
  const ledgerExists = (await pool.query("SELECT to_regclass('public.schema_migrations') IS NOT NULL AS exists")).rows[0].exists;
  if (ledgerExists) {
    const { rows } = await pool.query('SELECT name FROM schema_migrations WHERE name=$1', [migrationName]);
    if (rows.length) { console.log(`${migrationName} already applied`); return; }
  }

  const existing = await pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename=ANY($1::text[])", [tableNames]);
  if (existing.rows.length) throw new Error(`Migration stopped because these application tables already exist without a migration record: ${existing.rows.map((row) => row.tablename).join(', ')}. Review the schema before proceeding; no data was changed.`);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
    await client.query(migration);
    await client.query('INSERT INTO schema_migrations(name) VALUES ($1)', [migrationName]);
    await client.query('COMMIT');
    console.log(`Applied ${migrationName}`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

async function migrateDown() {
  const ledgerExists = (await pool.query("SELECT to_regclass('public.schema_migrations') IS NOT NULL AS exists")).rows[0].exists;
  if (!ledgerExists) { console.log('No tracked migrations to roll back.'); return; }
  const { rows: applied } = await pool.query('SELECT name FROM schema_migrations ORDER BY name DESC');
  if (!applied.length) { console.log('No tracked migrations to roll back.'); return; }
  if (applied.length !== 1 || applied[0].name !== migrationName) throw new Error('Rollback stopped because the migration ledger contains an unexpected migration set. No data was changed.');

  for (const table of tableNames) {
    const { rows } = await pool.query(`SELECT count(*)::bigint AS count FROM ${table}`);
    if (BigInt(rows[0].count) > 0n) throw new Error(`Rollback refused because ${table} contains data. No tables or records were deleted.`);
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DROP TABLE search_events, enquiries, offerings, businesses, customer_profiles, categories, users');
    await client.query('DROP TABLE schema_migrations');
    await client.query('COMMIT');
    console.log(`Rolled back ${migrationName}; all migrated tables were empty.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

try {
  if (action === 'up') await migrateUp();
  else if (action === 'down') await migrateDown();
  else throw new Error(`Unknown migration action: ${action}`);
} finally { await pool.end(); }
