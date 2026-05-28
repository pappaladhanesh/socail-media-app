// ============================================================
// config/db.js
// Raw PostgreSQL Connection Pool (pg)
//
// Why keep this alongside Prisma?
//   Prisma handles most CRUD elegantly. Raw SQL is used for:
//     - Complex analytics queries with CTEs
//     - Bulk inserts with ON CONFLICT DO UPDATE
//     - Any query Prisma can't express efficiently
//
// Import `prisma` from config/prisma.js for ORM operations.
// Import `query` / `withTransaction` from here for raw SQL.
// ============================================================

import pg from 'pg';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

/** @type {pg.Pool | null} */
let pool = null;

/**
 * Initialize the PostgreSQL connection pool.
 * Called once during server bootstrap before app is created.
 *
 * @returns {Promise<pg.Pool>}
 * @throws if the initial connection test fails
 */
export const connectDB = async () => {
  pool = new Pool({
    connectionString:          process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production'
      ? { rejectUnauthorized: false }
      : false,
    max:                       20,    // Max concurrent connections
    idleTimeoutMillis:         30_000,
    connectionTimeoutMillis:   2_000,
  });

  // Attach error listener — without this, unhandled 'error' events
  // crash the Node process.
  pool.on('error', (err) => {
    logger.error('Unexpected PostgreSQL pool error:', err);
  });

  // Validate connectivity with a lightweight round-trip
  const client = await pool.connect();
  await client.query('SELECT NOW()');
  client.release();

  return pool;
};

/**
 * Returns the live pool instance.
 * Throws if connectDB() hasn't been called yet, surfacing
 * boot-order mistakes early rather than a cryptic null error.
 *
 * @returns {pg.Pool}
 */
export const getPool = () => {
  if (!pool) {
    throw new Error('Database pool not initialized — call connectDB() first');
  }
  return pool;
};

/**
 * Execute a parameterised SQL query.
 *
 * @param {string}  text   - SQL string with $1, $2 … placeholders
 * @param {Array}   params - Bound parameter values
 * @returns {Promise<pg.QueryResult>}
 */
export const query = (text, params) => getPool().query(text, params);

/**
 * Execute multiple queries within a single serialisable transaction.
 * Automatically rolls back on any error.
 *
 * @param {(client: pg.PoolClient) => Promise<*>} callback
 * @returns {Promise<*>} return value of callback
 */
export const withTransaction = async (callback) => {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export { pool };
