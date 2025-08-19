import 'dotenv/config';
import { initDb, run, isPostgres } from '../src/db.js';

await initDb();

if (isPostgres()) {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      age_group TEXT NOT NULL,
      incident TEXT NOT NULL,
      region TEXT NOT NULL,
      status TEXT NOT NULL,
      status_label TEXT NOT NULL,
      measures TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS reports (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      urgency TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS case_permissions (
      user_id INTEGER NOT NULL,
      case_id TEXT NOT NULL,
      PRIMARY KEY (user_id, case_id)
    );
  `);
  await run(`
    DO $$ BEGIN
      BEGIN
        ALTER TABLE case_permissions
          ADD CONSTRAINT fk_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
      EXCEPTION WHEN duplicate_object THEN NULL; END;
      BEGIN
        ALTER TABLE case_permissions
          ADD CONSTRAINT fk_case FOREIGN KEY (case_id) REFERENCES cases(id) ON DELETE CASCADE;
      EXCEPTION WHEN duplicate_object THEN NULL; END;
    END $$;
  `);
} else {
  await run(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin','staff')),
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY,
      age_group TEXT NOT NULL,
      incident TEXT NOT NULL,
      region TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('ok','ref','open')),
      status_label TEXT NOT NULL,
      measures TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      urgency TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS case_permissions (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      case_id TEXT NOT NULL REFERENCES cases(id) ON DELETE CASCADE,
      PRIMARY KEY (user_id, case_id)
    );
  `);
}
console.log('DB schema initialized');
