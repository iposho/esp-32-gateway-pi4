import type { NextApiRequest, NextApiResponse } from 'next'
import { promises as fs } from 'fs'
import path from 'path'

/**
 * Раздача прошивок для OTA.
 *
 * Лежит в Pages Router намеренно: начиная с Next.js 16.4.5 обработчики
 * маршрутов App Router теряют заголовок Content-Length (ответ уходит как
 * chunked), а ESP32 HTTPUpdate без размера файла отказывается обновляться.
 * Здесь ответ пишется напрямую в Node-ответ, и размер сохраняется.
 */
export const config = {
  api: { responseLimit: false },
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    res.status(405).end('Method Not Allowed')
    return
  }

  const filename = typeof req.query.filename === 'string' ? req.query.filename : ''
  const safeFilename = path.basename(filename)

  if (!safeFilename || !safeFilename.endsWith('.bin') || safeFilename !== filename) {
    res.status(404).end('Not found')
    return
  }

  const firmwareDir = path.join(process.cwd(), 'public', 'firmware')
  const filepath = path.join(firmwareDir, safeFilename)

  if (!filepath.startsWith(firmwareDir + path.sep)) {
    res.status(403).end('Access Denied')
    return
  }

  let fileBuffer: Buffer
  try {
    fileBuffer = await fs.readFile(filepath)
  } catch {
    res.status(404).end('File Not Found')
    return
  }

  res.statusCode = 200
  res.setHeader('Content-Length', fileBuffer.length.toString())
  res.setHeader('Content-Type', 'application/octet-stream')
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`)
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.end(req.method === 'HEAD' ? undefined : fileBuffer)
}
