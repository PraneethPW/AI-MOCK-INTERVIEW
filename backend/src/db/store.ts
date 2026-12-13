import 'dotenv/config'
import Database from 'better-sqlite3'
import pg from 'pg'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { HttpError } from '../models.js'

// A separate namespace leaves the previous application's data intact.
const schema = `
CREATE TABLE IF NOT EXISTS interprepai_documents (
 id TEXT PRIMARY KEY, owner TEXT NOT NULL, kind TEXT NOT NULL,
 payload TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS interprepai_owner ON interprepai_documents(owner, kind);
CREATE TABLE IF NOT EXISTS interprepai_accounts (
 id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS interprepai_sessions (
 token_hash TEXT PRIMARY KEY, owner TEXT NOT NULL, expires_at TEXT NOT NULL
);`

const pool = process.env.DATABASE_URL ? new pg.Pool({ connectionString: process.env.DATABASE_URL }) : null
let sqlite: Database.Database | null = null
if (!pool) {
  if (process.env.NODE_ENV === 'production' && !process.env.SQLITE_PATH) {
    throw new Error('Set DATABASE_URL or SQLITE_PATH on a persistent volume for production.')
  }
  const path = process.env.SQLITE_PATH || resolve('data/interprepai.sqlite')
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  sqlite = new Database(path)
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('busy_timeout = 5000')
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  values: (string | number)[] = [],
): Promise<T[]> {
  if (pool) {
    let i = 0
    const result = await pool.query(
      text.replace(/\?/g, () => `$${++i}`),
      values,
    )
    return result.rows as T[]
  }
  const statement = sqlite!.prepare(text)
  if (statement.reader) return statement.all(...values) as T[]
  statement.run(...values)
  return []
}
export async function initializeStore() {
  if (pool) await pool.query(schema)
  else sqlite!.exec(schema)
  await sql('DELETE FROM interprepai_sessions WHERE expires_at < ?', [new Date().toISOString()])
}
export async function closeStore() {
  if (pool) await pool.end()
  else sqlite!.close()
}
export const storageDriver = pool ? 'postgres' : 'sqlite'

type Document = { id: string; version: number; createdAt: string }
export async function createDocument<T extends Document>(owner: string, kind: string, data: T): Promise<T> {
  await sql(
    'INSERT INTO interprepai_documents(id, owner, kind, payload, version, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [data.id, owner, kind, JSON.stringify(data), data.version, data.createdAt],
  )
  return data
}
export async function getDocument<T>(owner: string, kind: string, id: string): Promise<T> {
  const rows = await sql<{ payload: string }>(
    'SELECT payload FROM interprepai_documents WHERE id = ? AND owner = ? AND kind = ?',
    [id, owner, kind],
  )
  if (!rows[0]) throw new HttpError(404, 'This item was not found in your workspace.')
  return JSON.parse(rows[0].payload) as T
}
export async function listDocuments<T>(owner: string, kind: string): Promise<T[]> {
  const rows = await sql<{ payload: string }>(
    'SELECT payload FROM interprepai_documents WHERE owner = ? AND kind = ? ORDER BY created_at DESC LIMIT 100',
    [owner, kind],
  )
  return rows.map((row) => JSON.parse(row.payload) as T)
}
export async function saveDocument<T extends Document>(owner: string, data: T): Promise<T> {
  const next = { ...data, version: data.version + 1 }
  const rows = await sql(
    'UPDATE interprepai_documents SET payload = ?, version = ? WHERE id = ? AND owner = ? AND version = ? RETURNING id',
    [JSON.stringify(next), next.version, data.id, owner, data.version],
  )
  if (!rows.length) throw new HttpError(409, 'The session changed in another tab. Refresh to continue.')
  return next
}
