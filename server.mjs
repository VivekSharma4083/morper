import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { api } from './sources.mjs'
import { stopVision } from './engine/local-vision.mjs'
import { stopDiscussion } from './engine/comment-digest.mjs'
import { stopWriter } from './engine/local-writer.mjs'

// Only the public application and its compiled assets are served. The local
// Vite server remains the place for managing connections and private settings.
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}
const files = new Map()
for (const name of [
  'index.html',
  'mark.svg',
  'arrakis.webp',
  ...readdirSync('dist/assets').map((n) => 'assets/' + n),
]) {
  const type = mime[extname(name)]
  if (type) files.set('/' + name, { type, bytes: readFileSync(join('dist', name)) })
}
const serveApi = api({ ...process.env, MORPER_PUBLIC: '1' })
const endpoints = new Set(['search', 'article', 'movie', 'series', 'guide', 'buzz', 'memes', 'threads'])
const requests = new Map()
let active = 0
function allowed(req) {
  const ip = (process.env.RAILWAY_ENVIRONMENT_ID && req.headers['x-real-ip']) || req.socket.remoteAddress
  const window = Math.floor(Date.now() / 60000)
  let entry = requests.get(ip)
  if (!entry || entry.window !== window) {
    if (requests.size >= 4096) requests.delete(requests.keys().next().value)
    requests.set(ip, (entry = { window, count: 0 }))
  }
  return ++entry.count <= 100 && active < 20
}
const server = createServer(async (req, res) => {
  function reply(status, body = '', type = 'text/plain; charset=utf-8') {
    res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body) })
    res.end(req.method === 'HEAD' ? undefined : body)
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
  )
  try {
    const { pathname, search } = new URL(req.url, 'http://localhost')
    if (pathname === '/healthz') return reply(200, 'ok')
    if (pathname.startsWith('/api/')) {
      const endpoint = pathname.slice(5)
      if (!endpoints.has(endpoint)) return reply(404, 'null', 'application/json')
      if (req.method !== (['guide', 'buzz', 'memes', 'threads'].includes(endpoint) ? 'POST' : 'GET'))
        return reply(405)
      if (Number(req.headers['content-length']) > 8192) return reply(413)
      if (!allowed(req)) {
        res.setHeader('Retry-After', '60')
        return reply(429, '{"error":"Please retry in a minute."}', 'application/json')
      }
      req.url = '/' + endpoint + search
      active++
      try {
        await serveApi(req, res)
      } finally {
        active--
      }
      return
    }
    if (!['GET', 'HEAD'].includes(req.method)) return reply(405)
    const file = files.get(pathname === '/' ? '/index.html' : pathname)
    if (!file) return reply(404, 'Not found')
    res.setHeader(
      'Cache-Control',
      pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    )
    reply(200, file.bytes, file.type)
  } catch {
    if (!res.headersSent) reply(400, 'Bad request')
    else res.end()
  }
})
server.requestTimeout = 15000
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0', () =>
  console.log('Morper listening on', server.address().port),
)
function stop() {
  server.close()
  stopVision()
  stopDiscussion()
  stopWriter()
}
process.once('SIGTERM', stop)
process.once('SIGINT', stop)
