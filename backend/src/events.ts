import type { Request, Response } from 'express'
import { clientIP } from './security.js'

const rooms = new Map<number, Set<Response>>()
const byIP = new Map<string, number>()
let total = 0

export function notify(roomId: number, event: 'queue-updated' | 'room-closed') {
  for (const client of rooms.get(roomId) ?? []) {
    if (!client.write(`event: ${event}\ndata: {}\n\n`)) client.destroy()
    else if (event === 'room-closed') client.end()
  }
}

export function subscribe(req: Request, res: Response, roomId: number, active: boolean) {
  const ip = clientIP(req)
  if (total >= 512 || (byIP.get(ip) ?? 0) >= 12) {
    res.set('Retry-After', '15').status(429).json({ error: 'Too many open event streams' })
    return
  }
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  })
  if (!active) {
    res.end('event: room-closed\ndata: {}\n\n')
    return
  }
  const clients = rooms.get(roomId) ?? new Set<Response>()
  rooms.set(roomId, clients)
  clients.add(res)
  byIP.set(ip, (byIP.get(ip) ?? 0) + 1)
  total++
  const heartbeat = setInterval(() => {
    if (!res.write(': heartbeat\n\n')) res.destroy()
  }, 20000).unref()
  res.once('close', () => {
    clearInterval(heartbeat)
    clients.delete(res)
    if (!clients.size) rooms.delete(roomId)
    const remaining = (byIP.get(ip) ?? 1) - 1
    if (remaining) byIP.set(ip, remaining)
    else byIP.delete(ip)
    total--
  })
  res.write('retry: 5000\n: connected\n\n')
}
