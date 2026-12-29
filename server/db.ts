import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import bcrypt from 'bcryptjs'
import { seed } from '../src/services/storage'
import type { Config } from './config'

type Param = string | number
export interface DB {
  query<T = Record<string, string>>(sql: string, ...args: Param[]): Promise<T[]>
  close(): Promise<void>
}
async function connect(c: Config): Promise<DB> {
  if (c.client === 'postgres') {
    const { Pool } = await import('pg')
    const pool = new Pool(c.postgres)
    pool.on('error', (e) => console.error('Idle connection', e.message))
    return {
      async query(sql, ...args) {
        let i = 0
        return (
          await pool.query(
            sql.replaceAll('?', () => '$' + ++i),
            args,
          )
        ).rows
      },
      close: () => pool.end(),
    }
  }
  mkdirSync(dirname(c.sqlite), { recursive: true })
  const db = new DatabaseSync(c.sqlite)
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON')
  return {
    async query<T>(sql: string, ...args: Param[]) {
      return db.prepare(sql).all(...args) as T[]
    },
    async close() {
      db.close()
    },
  }
}
export const userFields = 'id,name,email,group_name AS "group",role'
const schema = [
  'CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,group_name TEXT NOT NULL,role TEXT NOT NULL,password_hash TEXT NOT NULL,consented_at TEXT)',
  'CREATE TABLE IF NOT EXISTS plants(id TEXT PRIMARY KEY,position INTEGER NOT NULL,body TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS observations(id TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users(id),body TEXT NOT NULL,revision INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  'CREATE INDEX IF NOT EXISTS observations_owner ON observations(owner)',
  'CREATE TABLE IF NOT EXISTS files(hash TEXT PRIMARY KEY,mime_type TEXT NOT NULL,original_name TEXT NOT NULL,size_bytes BIGINT NOT NULL,uploaded_by TEXT NOT NULL REFERENCES users(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)',
]
export async function initialize(c: Config) {
  const db = await connect(c)
  try {
    for (const sql of schema) await db.query(sql)
    const { users, plants, books } = seed()
    for (const [i, p] of plants.entries())
      await db.query(
        'INSERT INTO plants VALUES(?,?,?) ON CONFLICT DO NOTHING',
        p.speciesId,
        i,
        JSON.stringify(p),
      )
    if (c.seed && !(await db.query('SELECT id FROM users LIMIT 1')).length) {
      for (const u of users)
        await db.query(
          'INSERT INTO users VALUES(?,?,?,?,?,?,NULL) ON CONFLICT DO NOTHING',
          u.id,
          u.name,
          u.email,
          u.group,
          u.role,
          await bcrypt.hash('baobab', 10),
        )
      for (const b of books)
        await db.query(
          'INSERT INTO observations(id,owner,body) VALUES(?,?,?) ON CONFLICT DO NOTHING',
          b.id,
          b.owner,
          JSON.stringify(b),
        )
    }
    return db
  } catch (e) {
    await db.close()
    throw e
  }
}
