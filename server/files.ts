import { createHash } from 'node:crypto'
import { createReadStream, mkdirSync } from 'node:fs'
import { link, unlink } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { Router } from 'express'
import multer from 'multer'
import { authenticated, check } from './http'
import type { Config } from './config'
import type { DB } from './db'

const types: Record<string, [string[], (bytes: Buffer) => boolean]> = {
  'image/png': [['.png'], (b) => b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))],
  'image/jpeg': [['.jpg', '.jpeg'], (b) => b.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))],
  'image/webp': [
    ['.webp'],
    (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
  ],
  'application/pdf': [['.pdf'], (b) => b.toString('latin1', 0, 5) === '%PDF-'],
  'text/plain': [['.txt'], textFile],
  'text/markdown': [['.md', '.markdown'], textFile],
}
function textFile(b: Buffer) {
  return !/^\s*<(?:!doctype|html|svg|script)/i.test(b.toString())
}
export function files(api: Router, db: DB, c: Config) {
  mkdirSync(c.uploads, { recursive: true })
  const upload = multer({
    dest: c.uploads,
    limits: { files: 1, fields: 0, fileSize: c.limit + 1 },
    defParamCharset: 'utf8',
  })
  api.post('/files', authenticated, upload.single('file'), async (req, res) => {
    const file = req.file
    check(file)
    try {
      const { originalname: originalName, mimetype: mimeType, size, path } = file
      check(size <= c.limit, 413, 'Слишком большой файл.')
      const spec = types[mimeType]
      check(
        size && originalName.length <= 255 && spec?.[0].includes(extname(originalName).toLowerCase()),
        415,
        'Недопустимый формат файла.',
      )
      const digest = createHash('sha256')
      let header: Buffer | undefined
      const decoder = mimeType.startsWith('text/') ? new TextDecoder('utf-8', { fatal: true }) : undefined
      for await (const chunk of createReadStream(path)) {
        header ??= chunk
        if (decoder) {
          check(!chunk.includes(0), 415)
          try {
            decoder.decode(chunk, { stream: true })
          } catch {
            check(false, 415)
          }
        }
        digest.update(chunk)
      }
      try {
        decoder?.decode()
      } catch {
        check(false, 415)
      }
      check(header && spec[1](header), 415, 'Формат файла не соответствует содержимому.')
      const hash = digest.digest('hex')
      await link(path, join(c.uploads, hash)).catch((e) => {
        if (e.code !== 'EEXIST') throw e
      })
      await db.query(
        'INSERT INTO files(hash,mime_type,original_name,size_bytes,uploaded_by) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING',
        hash,
        mimeType,
        originalName,
        size,
        res.locals.user.id,
      )
      const [row] = await db.query('SELECT mime_type FROM files WHERE hash=?', hash)
      res.status(201).json({ hash, url: '/api/files/' + hash, mimeType: row.mime_type, originalName, size })
    } finally {
      await unlink(file.path)
    }
  })
  api.get('/files/:hash', async (req, res) => {
    const { hash } = req.params
    check(/^[a-f0-9]{64}$/.test(hash), 404)
    const [row] = await db.query('SELECT mime_type FROM files WHERE hash=?', hash)
    check(row, 404)
    res.setHeader('Content-Type', row.mime_type)
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" })
    res.sendFile(join(c.uploads, hash))
  })
}
