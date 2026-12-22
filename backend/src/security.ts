import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { isIP } from 'node:net'
import { Router, type Request, type RequestHandler } from 'express'

const minute = 60_000
const lifetime = 4 * 60 * minute
const secure = process.env.NODE_ENV === 'production'
const cookie = secure ? '__Host-dropvote' : 'dropvote'
const options = { httpOnly: true, secure, sameSite: 'strict' as const, path: '/' }
const sessions = new Map<string, number>()
const secret = process.env.DJ_SECRET
const digest = (value: string) => createHash('sha256').update(value).digest()
const expected = secret && secret.trim().length >= 32 ? digest(secret) : undefined

function prune(entries: Map<string, number>) {
  for (const [key, expires] of entries) if (expires <= Date.now()) entries.delete(key)
}
setInterval(() => prune(sessions), minute).unref()

export function clientIP(req: Request) {
  const edgeIP = process.env.TRUST_RAILWAY_EDGE === '1' && req.get('X-Real-IP')
  return edgeIP && isIP(edgeIP) ? edgeIP : req.socket.remoteAddress ?? 'unknown'
}

export function limit(max: number, duration = minute): RequestHandler {
  const clients = new Map<string, { count: number, until: number }>()
  setInterval(() => {
    for (const [ip, entry] of clients) if (entry.until <= Date.now()) clients.delete(ip)
  }, duration).unref()
  return (req, res, next) => {
    const key = clientIP(req)
    let entry = clients.get(key)
    if (!entry || entry.until <= Date.now()) {
      entry = { count: 0, until: Date.now() + duration }
      clients.set(key, entry)
    }
    if (++entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.until - Date.now()) / 1000)))
      res.status(429).json({ error: 'Too many attempts. Try again later.' })
      return
    }
    next()
  }
}

function session(req: Request) {
  const prefix = cookie + '='
  return req.headers.cookie?.split(';').map(s => s.trim()).find(s => s.startsWith(prefix))?.slice(prefix.length) ?? ''
}

function authenticated(req: Request) {
  return Boolean(expected && (sessions.get(session(req)) ?? 0) > Date.now())
}

// Cross-origin browser scripts need a successful CORS preflight to set this header.
// Express grants no cross-origin access. Plain cross-site forms cannot set it.
const csrf: RequestHandler = (req, res, next) => {
  if (req.get('X-DropVote-Action') !== 'dj' || req.get('Sec-Fetch-Site') === 'cross-site') {
    res.status(403).json({ error: 'Invalid action header' })
    return
  }
  next()
}
export const authorized: RequestHandler = (req, res, next) => {
  if (!authenticated(req)) {
    res.status(401).json({ error: 'DJ login required' })
    return
  }
  next()
}
export const requireDJ = [authorized, csrf]
export const auth = Router()
auth.get('/session', (req, res) => res.json({ authenticated: authenticated(req) }))
auth.post('/login', csrf, limit(5, 15 * minute), (req, res) => {
  if (!expected) return res.status(503).json({ error: 'DJ login unavailable' })
  const password = req.body?.secret
  if (typeof password !== 'string' || !timingSafeEqual(expected, digest(password))) {
    return res.status(401).json({ error: 'Invalid DJ credential' })
  }
  sessions.delete(session(req))
  const token = randomBytes(32).toString('base64url')
  sessions.set(token, Date.now() + lifetime)
  res.cookie(cookie, token, { ...options, maxAge: lifetime }).json({ authenticated: true })
})
auth.post('/logout', ...requireDJ, (req, res) => {
  sessions.delete(session(req))
  res.clearCookie(cookie, options).json({ authenticated: false })
})
