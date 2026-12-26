// Tiny database layer. Production uses a real Postgres (Neon/Supabase) via DATABASE_URL.
// Without DATABASE_URL we use PGlite, a Postgres that runs inside Node and saves to .data/,
// so `npm run dev` works with zero setup. Both speak the same SQL, so there is one code path.
import { mkdirSync } from 'node:fs';
import pg from 'pg';
import { PGlite } from '@electric-sql/pglite';
import { config } from './config.js';

export interface Queryable {
  query<T = any>(sql: string, params?: unknown[]): Promise<T[]>;
}
interface Db extends Queryable {
  exec(sql: string): Promise<void>;
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
}

function makePg(url: string): Db {
  const pool = new pg.Pool({ connectionString: url, max: 5, ssl: url.includes('localhost') ? undefined : { rejectUnauthorized: false } });
  return {
    async query(sql, params) { return (await pool.query(sql, params as any[])).rows; },
    async exec(sql) { await pool.query(sql); },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const out = await fn({ query: async (sql, params) => (await client.query(sql, params as any[])).rows });
        await client.query('COMMIT');
        return out;
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    },
  };
}

function makeLite(): Db {
  mkdirSync('./.data', { recursive: true }); // PGlite does not create parent folders itself
  const lite = new PGlite(process.env.PGLITE_DIR ?? './.data/pglite');
  return {
    async query(sql, params) { return (await lite.query(sql, params as any[])).rows as any[]; },
    async exec(sql) { await lite.exec(sql); },
    async tx(fn) {
      return lite.transaction((t) => fn({ query: async (sql, params) => (await t.query(sql, params as any[])).rows as any[] }));
    },
  };
}

export const db: Db = config.DATABASE_URL ? makePg(config.DATABASE_URL) : makeLite();

// Schema is plain SQL and idempotent (IF NOT EXISTS), so it runs on every boot.
// Money is stored in paise (integers). Lists (allergens, tags) are JSONB.
// allergens = NULL means "we have no allergen data for this dish" (treated as unsafe for allergy users).
export async function migrate() {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      city TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_prefs (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      is_vegetarian BOOLEAN NOT NULL DEFAULT FALSE,
      excluded_allergens JSONB NOT NULL DEFAULT '[]',
      max_spice INTEGER
    );
    CREATE TABLE IF NOT EXISTS restaurants (
      id SERIAL PRIMARY KEY,
      external_id TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      cuisines JSONB NOT NULL DEFAULT '[]',
      rating REAL NOT NULL DEFAULT 4,
      delivery_min INTEGER NOT NULL,
      is_open BOOLEAN NOT NULL DEFAULT TRUE
    );
    CREATE INDEX IF NOT EXISTS idx_restaurants_city ON restaurants(city);
    CREATE TABLE IF NOT EXISTS menu_items (
      id SERIAL PRIMARY KEY,
      external_id TEXT UNIQUE NOT NULL,
      restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price_paise INTEGER NOT NULL CHECK (price_paise > 0),
      is_veg BOOLEAN NOT NULL,
      spice_level INTEGER NOT NULL CHECK (spice_level BETWEEN 0 AND 3),
      allergens JSONB,
      tags JSONB NOT NULL DEFAULT '[]',
      prep_min INTEGER NOT NULL,
      available BOOLEAN NOT NULL DEFAULT TRUE
    );
    CREATE INDEX IF NOT EXISTS idx_items_restaurant ON menu_items(restaurant_id);
    CREATE TABLE IF NOT EXISTS carts (
      id SERIAL PRIMARY KEY,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      restaurant_id INTEGER REFERENCES restaurants(id)
    );
    CREATE TABLE IF NOT EXISTS cart_items (
      cart_id INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
      menu_item_id INTEGER NOT NULL REFERENCES menu_items(id),
      qty INTEGER NOT NULL CHECK (qty > 0),
      PRIMARY KEY (cart_id, menu_item_id)
    );
    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id),
      restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
      subtotal_paise INTEGER NOT NULL,
      delivery_fee_paise INTEGER NOT NULL,
      total_paise INTEGER NOT NULL,
      eta_minutes INTEGER NOT NULL,
      address TEXT NOT NULL,
      placed_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      menu_item_id INTEGER NOT NULL,
      name_snapshot TEXT NOT NULL,
      qty INTEGER NOT NULL,
      price_paise INTEGER NOT NULL
    );
    ALTER TABLE user_prefs ADD COLUMN IF NOT EXISTS diet TEXT;
    ALTER TABLE user_prefs ADD COLUMN IF NOT EXISTS budget_paise INTEGER;
    ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS is_jain BOOLEAN;
    ALTER TABLE menu_items ALTER COLUMN is_jain DROP NOT NULL;
    ALTER TABLE menu_items ALTER COLUMN is_jain DROP DEFAULT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'placed';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS tax_paise INTEGER NOT NULL DEFAULT 0;
    CREATE TABLE IF NOT EXISTS addresses (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      line TEXT NOT NULL, city TEXT NOT NULL, lat DOUBLE PRECISION, lng DOUBLE PRECISION, is_default BOOLEAN NOT NULL DEFAULT FALSE);
    ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
    ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;
    ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS address TEXT;
    ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS phone TEXT;
    ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS reviews INTEGER;
    ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS category TEXT;
    CREATE TABLE IF NOT EXISTS order_events (id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      order_id INTEGER NOT NULL, status TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS confirmations (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cart_hash TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL, used_at TIMESTAMPTZ);
    ALTER TABLE confirmations ADD COLUMN IF NOT EXISTS step INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE confirmations ADD COLUMN IF NOT EXISTS address TEXT;
    ALTER TABLE confirmations ADD COLUMN IF NOT EXISTS eta_min INTEGER;
  `);
}
