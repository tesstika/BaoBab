import { existsSync } from 'node:fs'
import { config } from './config'
import { createApp } from './app'
if (existsSync('.env')) process.loadEnvFile()
const c = config()
const { app, db, closeStudios } = await createApp(c)
const server = app.listen(c.port, () => console.log('BaoBab ready', c.port, c.client))
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    closeStudios()
    server.close(() => void db.close())
  })
