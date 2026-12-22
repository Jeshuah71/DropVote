import { useEffect, useEffectEvent, useState } from 'react'
import { roomEventsUrl } from '../api'

export type LiveStatus = 'connecting' | 'live' | 'reconnecting' | 'polling' | 'closed'

const POLL_MS = 10000

// Subscribes to a room's Server-Sent Events stream.
// - Refetches on every (re)connection and on queue-updated.
// - Stops on room-closed (the server ends the stream).
// - Polls every 10 s only while the stream is not open, and retries a refused
//   stream (for example the per-IP cap on venue Wi-Fi) with bounded backoff.
export function useLiveRoom(code: string, active: boolean, onUpdate: () => void, onClosed: () => void): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>('connecting')
  const update = useEffectEvent(onUpdate)
  const closed = useEffectEvent(onClosed)
  const supported = typeof EventSource !== 'undefined'

  useEffect(() => {
    if (!active) return
    let source: EventSource | null = null
    let poll: number | undefined
    let retry: number | undefined
    let failures = 0
    let disposed = false

    const startPolling = () => {
      if (poll !== undefined) return
      update()
      poll = window.setInterval(() => update(), POLL_MS)
    }
    const stopPolling = () => {
      window.clearInterval(poll)
      poll = undefined
    }

    if (!supported) {
      startPolling()
      return () => stopPolling()
    }

    const connect = () => {
      if (disposed) return
      source = new EventSource(roomEventsUrl(code))
      source.onopen = () => {
        failures = 0
        stopPolling()
        setStatus('live')
        update()
      }
      source.addEventListener('queue-updated', () => update())
      source.addEventListener('room-closed', () => {
        source?.close()
        stopPolling()
        setStatus('closed')
        closed()
      })
      source.onerror = () => {
        if (disposed || !source) return
        startPolling()
        if (source.readyState === EventSource.CLOSED) {
          // The browser gave up (non-200 response). Retry ourselves, with backoff.
          failures++
          setStatus('polling')
          retry = window.setTimeout(connect, Math.min(60000, 5000 * 2 ** (failures - 1)))
        } else {
          setStatus('reconnecting')
        }
      }
    }
    connect()

    return () => {
      disposed = true
      source?.close()
      stopPolling()
      window.clearTimeout(retry)
    }
  }, [code, active, supported])

  if (!active) return 'closed'
  if (!supported) return 'polling'
  return status
}
