import { readdir, readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import 'dotenv/config';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

const runMigrations = async () => {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id SERIAL PRIMARY KEY, filename VARCHAR(255) UNIQUE NOT NULL,
        applied_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    const { rows: applied } = await client.query('SELECT filename FROM _migrations');
    const appliedSet = new Set(applied.map(r => r.filename));
    const files = (await readdir(__dirname))
      .filter(f => f.endsWith('.sql')).sort();
    let ran = 0;
    for (const file of files) {
      if (appliedSet.has(file)) { console.log(`  ✓ ${file}`); continue; }
      const sql = await readFile(join(__dirname, file), 'utf-8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO _migrations (filename) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`  ✅ ${file}`); ran++;
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`  ❌ ${file}:`, err.message); process.exit(1);
      }
    }
    console.log(`\n${ran} migration(s) applied.`);
  } finally { client.release(); await pool.end(); }
};

runMigrations().catch(err => { console.error(err); process.exit(1); });
