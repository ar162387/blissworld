import { DatabaseSync } from "node:sqlite";
import { mkdirSync, chmodSync } from "node:fs";
import { resolve, join } from "node:path";
import {
  enrichPhotographedProducts,
  initialStore,
  type StoreState,
} from "../data/store";

const connections = new Map<string, DatabaseSync>();
export function database() {
  const directory = resolve(process.env.BLISS_DATA_DIR || ".data");
  const existing = connections.get(directory);
  if (existing) return existing;
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const path = join(directory, "catalogue.sqlite");
  const db = new DatabaseSync(path, { timeout: 5000 });
  chmodSync(path, 0o600);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS catalogue (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, data TEXT NOT NULL, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL, credential TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS login_attempts (id INTEGER PRIMARY KEY CHECK(id=1), count INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  db.prepare("INSERT OR IGNORE INTO catalogue VALUES (1, 1, ?, ?)").run(
    JSON.stringify(initialStore),
    new Date().toISOString(),
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS catalogue_migrations (name TEXT PRIMARY KEY)",
  );
  db.exec("BEGIN IMMEDIATE");
  try {
    if (
      !db
        .prepare("SELECT name FROM catalogue_migrations WHERE name=?")
        .get("photographed-variants-v2")
    ) {
      const saved = db
        .prepare("SELECT data FROM catalogue WHERE id=1")
        .get() as { data: string };
      db.prepare(
        "UPDATE catalogue SET data=?, revision=revision+1, updated=? WHERE id=1",
      ).run(
        JSON.stringify(enrichPhotographedProducts(JSON.parse(saved.data))),
        new Date().toISOString(),
      );
      db.prepare("INSERT INTO catalogue_migrations VALUES (?)").run(
        "photographed-variants-v2",
      );
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  connections.set(directory, db);
  return db;
}
export function readCatalogue(includeDrafts = false) {
  const row = database()
    .prepare("SELECT revision, data, updated FROM catalogue WHERE id=1")
    .get() as { revision: number; data: string; updated: string };
  const store = JSON.parse(row.data) as StoreState;
  if (!includeDrafts)
    store.products = store.products.filter((p) => p.published);
  return { store, revision: row.revision, updated: row.updated };
}
export function writeCatalogue(store: StoreState, revision: number) {
  const result = database()
    .prepare(
      "UPDATE catalogue SET data=?, revision=revision+1, updated=? WHERE id=1 AND revision=?",
    )
    .run(JSON.stringify(store), new Date().toISOString(), revision);
  return result.changes === 1 ? readCatalogue(true) : null;
}
