import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

// SQLite database (built into Node 22+). The file lives in server/data/ and is
// created on first run. Set DB_PATH to put it elsewhere, or ":memory:" for tests.

const here = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH ?? join(here, "data", "nivesh.db");

if (DB_PATH !== ":memory:") mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    cash          REAL NOT NULL,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS holdings (
    user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol    TEXT NOT NULL,
    qty       INTEGER NOT NULL,
    avg_price REAL NOT NULL,
    PRIMARY KEY (user_id, symbol)
  );

  CREATE TABLE IF NOT EXISTS fund_holdings (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fund_id TEXT NOT NULL,
    units   REAL NOT NULL,
    avg_nav REAL NOT NULL,
    PRIMARY KEY (user_id, fund_id)
  );

  CREATE TABLE IF NOT EXISTS pending_orders (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    side        TEXT NOT NULL CHECK (side IN ('BUY', 'SELL')),
    symbol      TEXT NOT NULL,
    qty         INTEGER NOT NULL,
    limit_price REAL NOT NULL,
    created_at  TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    side       TEXT NOT NULL CHECK (side IN ('BUY', 'SELL')),
    kind       TEXT NOT NULL,
    symbol     TEXT NOT NULL,
    qty        REAL NOT NULL,
    price      REAL NOT NULL,
    total      REAL NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS orders_by_user ON orders (user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS sips (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fund_id    TEXT NOT NULL,
    amount     REAL NOT NULL,
    day        INTEGER NOT NULL CHECK (day BETWEEN 1 AND 28),
    status     TEXT NOT NULL CHECK (status IN ('ACTIVE', 'PAUSED')),
    next_date  TEXT NOT NULL,
    paid       INTEGER NOT NULL DEFAULT 0,
    skipped    INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol          TEXT NOT NULL,
    direction       TEXT NOT NULL CHECK (direction IN ('ABOVE', 'BELOW')),
    price           REAL NOT NULL,
    created_at      TEXT NOT NULL,
    triggered_at    TEXT,
    triggered_price REAL
  );

  CREATE TABLE IF NOT EXISTS watchlist (
    user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    symbol   TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (user_id, symbol)
  );

  -- Last simulated prices, so the market carries on where it left off after a restart.
  CREATE TABLE IF NOT EXISTS quotes (
    symbol     TEXT PRIMARY KEY,
    price      REAL NOT NULL,
    prev_close REAL NOT NULL,
    day        TEXT NOT NULL, -- JSON array of today's prices
    updated_at TEXT NOT NULL
  );
`);

/** Runs `fn` inside a transaction; rolls back if it throws. */
export const transaction = (fn) => {
  db.exec("BEGIN");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
};
