import { Router, type RequestHandler } from 'express'
import { db, createRoom, defaultRoomId } from './database.js'
import { authorized, limit, requireDJ } from './security.js'
import { notify, subscribe } from './events.js'

function publicRoom(row: ReturnType<typeof createRoom>) {
  return { id: Number(row.id), code: String(row.code), name: String(row.name),
    active: row.active === 1, created_at: String(row.created_at) }
}

declare global {
  namespace Express {
    interface Locals { room: ReturnType<typeof publicRoom> }
  }
}

export const loadRoom: RequestHandler = (req, res, next) => {
  const code = req.params.code
  const row = typeof code === 'string'
    ? db.prepare('SELECT * FROM rooms WHERE code = ?').get(code)
    : db.prepare('SELECT * FROM rooms WHERE id = ?').get(defaultRoomId)
  if (!row) { res.status(404).json({ error: 'Room not found' }); return }
  res.locals.room = publicRoom(row)
  next()
}

export const activeRoom: RequestHandler = (_req, res, next) => {
  if (!res.locals.room.active) { res.status(410).json({ error: 'Room is closed' }); return }
  next()
}

export const rooms = Router()
rooms.get('/', authorized, (_req, res) => {
  res.json(db.prepare('SELECT * FROM rooms ORDER BY id').all().map(publicRoom))
})
rooms.post('/', ...requireDJ, (req, res) => {
  const name = req.body?.name
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ error: 'Room name must contain 1 to 100 characters' })
  }
  res.status(201).json(publicRoom(createRoom(name.trim())))
})
rooms.get('/:code', loadRoom, (_req, res) => res.json(res.locals.room))
rooms.patch('/:code/close', ...requireDJ, loadRoom, activeRoom, (_req, res) => {
  const row = db.prepare('UPDATE rooms SET active = 0 WHERE id = ? RETURNING *').get(res.locals.room.id)!
  notify(res.locals.room.id, 'room-closed')
  res.json(publicRoom(row))
})

// Stream handshakes have a separate rate budget from ordinary API traffic.
export const streams = Router()
streams.head('/rooms/:code/events', (_req, res) => res.set('Allow', 'GET').status(405).json({ error: 'GET required' }))
streams.get('/rooms/:code/events', limit(60), loadRoom, (req, res) => {
  const { id, active } = res.locals.room
  subscribe(req, res, id, active)
})
