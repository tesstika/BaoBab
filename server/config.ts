import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'

function integer(value: string | undefined, fallback: number) {
  const n = Number(value || fallback)
  if (!Number.isSafeInteger(n) || n < 1 || n > 65535) throw Error('Invalid numeric configuration')
  return n
}
function flag(value: string | undefined, fallback = false) {
  if (!value) return fallback
  if (value !== 'true' && value !== 'false') throw Error('Expected true or false')
  return value === 'true'
}
export function config(e: NodeJS.ProcessEnv = process.env) {
  const client = e.DB_CLIENT || 'sqlite'
  if (client !== 'sqlite' && client !== 'postgres') throw Error('Invalid DB_CLIENT')
  const secret = e.JWT_SECRET?.trim()
  if (e.NODE_ENV === 'production' && (!secret || secret.length < 32 || new Set(secret).size < 8))
    throw Error('Set a random JWT_SECRET (32+ characters)')
  return {
    client,
    port: integer(e.PORT, 3001),
    secret: secret || randomBytes(32).toString('hex'),
    secure: !e.COOKIE_SECURE || e.COOKIE_SECURE === 'auto' ? undefined : flag(e.COOKIE_SECURE),
    origins: (e.CORS_ORIGINS ?? 'http://localhost:5173,http://localhost:4173')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    uploads: resolve(e.UPLOAD_DIR || './uploads'),
    limit: integer(e.MAX_UPLOAD_MB, 10) * 1024 ** 2,
    seed: flag(e.SEED_DEMO, true),
    siteDemo: flag(e.SITE_DEMO),
    invite: e.TEACHER_INVITE_CODE || '',
    serve: flag(e.SERVE_STATIC, true),
    sqlite: e.SQLITE_PATH || './data/baobab.sqlite',
    postgres: {
      max: 5,
      idleTimeoutMillis: 30000,
      ...(e.DATABASE_URL
        ? { connectionString: e.DATABASE_URL }
        : {
            host: e.DB_HOST || undefined,
            port: integer(e.DB_PORT, 5432),
            database: e.DB_NAME || undefined,
            user: e.DB_USER || undefined,
            password: e.DB_PASSWORD,
            ssl: flag(e.DB_SSL),
          }),
    },
  }
}
export type Config = ReturnType<typeof config>
