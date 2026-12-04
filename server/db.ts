import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Pool } = pg;

let pool: pg.Pool | null = null;
let schemaInitialized = false;

export function isDatabaseConfigured(): boolean {
  return Boolean((process.env.DATABASE_URL || '').trim());
}

export function getDbPool(): pg.Pool {
  if (!pool) {
    const connectionString = (process.env.DATABASE_URL || '').trim();
    if (!connectionString) {
      throw new Error('DATABASE_URL is not configured.');
    }
    pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: connectionString.includes('localhost') ? false : { rejectUnauthorized: true },
    });
  }
  return pool;
}

export async function ensureDatabaseSchema(): Promise<void> {
  if (schemaInitialized || !isDatabaseConfigured()) return;
  const schemaPath = path.resolve(process.cwd(), 'neon', 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const sqlText = fs.readFileSync(schemaPath, 'utf8');
    await getDbPool().query(sqlText);
  }
  schemaInitialized = true;
}
