import express, { type ErrorRequestHandler, type Response } from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import multer from 'multer'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { auth } from './auth'
import { files } from './files'
import { platform } from './platform'
import { initialize } from './db'
import { check, Problem, teacher } from './http'
import type { Config } from './config'

export async function createApp(c: Config) {
  const app = express(),
    api = express.Router(),
    db = await initialize(c)
  app.disable('x-powered-by')
  api.use(
    (req, _, next) => {
      const origin = req.get('origin')
      const scheme = req.secure || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http'
      check(!origin || origin === scheme + '://' + req.get('host') || c.origins.includes(origin), 403)
      next()
    },
    cors({ origin: c.origins, credentials: true }),
    cookieParser(),
    express.json({ limit: '512kb' }),
  )
  // Broadcast invalidations only. Each refreshed snapshot requires a current teacher cookie.
  const studios = new Set<Response>()
  const changed = () => {
    for (const stream of studios) stream.write('data: refresh\n\n')
  }
  auth(api, db, c, changed)
  api.get('/teacher/changes', teacher, (_, res) => {
    res.set({ 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' })
    studios.add(res)
    res.write('data: refresh\n\n')
    const keepAlive = setInterval(() => res.write(': heartbeat\n\n'), 25000)
    res.once('close', () => {
      clearInterval(keepAlive)
      studios.delete(res)
    })
  })
  files(api, db, c)
  platform(api, db, changed)
  app.use('/api', api, (_, res) => {
    res.sendStatus(404)
  })
  const index = resolve('dist/index.html')
  if (c.serve && existsSync(index)) {
    app.use(express.static('dist'))
    app.get(/.*/, (_, res) => res.sendFile(index))
  }
  const error: ErrorRequestHandler = (e, _, res, next) => {
    if (res.headersSent) return next(e)
    const status =
      e instanceof multer.MulterError ? (e.code === 'LIMIT_FILE_SIZE' ? 413 : 400) : e.status || 500
    if (status >= 500) console.error(e)
    res.status(status).json({
      error: e instanceof Problem ? e.message : status === 413 ? 'Слишком большой файл.' : 'Ошибка запроса.',
    })
  }
  app.use(error)
  return {
    app,
    db,
    closeStudios: () => {
      for (const stream of studios) stream.end()
    },
  }
}
