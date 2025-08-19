import dotenv from "dotenv";
dotenv.config();

const client = (process.env.DB_CLIENT || '').toLowerCase();
let isPg = client === 'postgres' || (process.env.DATABASE_URL || '').startsWith('postgres');

let pgPool = null;
let sqliteDb = null;

function qmarkToPg(sql) {
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

export async function initDb() {
  if (isPg) {
    const { Pool } = await import("pg");
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL });
    await pgPool.query("SELECT 1");
    return { kind: 'pg' };
  } else {
    const { default: Database } = await import("better-sqlite3");
    sqliteDb = new Database(process.env.DATABASE_URL || "./pbi.sqlite", { fileMustExist: false });
    sqliteDb.pragma("foreign_keys = ON");
    return { kind: 'sqlite' };
  }
}
export function isPostgres(){ return isPg; }

export async function all(sql, params=[]) {
  if (isPg) {
    const res = await pgPool.query({ text: qmarkToPg(sql), values: params });
    return res.rows;
  } else {
    return sqliteDb.prepare(sql).all(params);
  }
}
export async function get(sql, params=[]) {
  if (isPg) {
    const res = await pgPool.query({ text: qmarkToPg(sql), values: params });
    return res.rows[0] || null;
  } else {
    return sqliteDb.prepare(sql).get(params);
  }
}
export async function run(sql, params=[]) {
  if (isPg) {
    const res = await pgPool.query({ text: qmarkToPg(sql), values: params });
    return { rowCount: res.rowCount, rows: res.rows };
  } else {
    const info = sqliteDb.prepare(sql).run(params);
    return { changes: info.changes, lastID: info.lastInsertRowid };
  }
}
