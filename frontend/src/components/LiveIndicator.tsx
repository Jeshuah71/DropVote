import type { LiveStatus } from './useLiveRoom'

const LABELS: Record<LiveStatus, { text: string; tone: string; detail: string }> = {
  connecting: { text: 'Connecting', tone: 'wait', detail: 'Connecting to live updates' },
  live: { text: 'Live', tone: 'live', detail: 'Connected. The queue updates as votes come in' },
  reconnecting: { text: 'Reconnecting', tone: 'wait', detail: 'Live connection lost. Reconnecting, and refreshing every 10 seconds meanwhile' },
  polling: { text: 'Refreshing every 10 s', tone: 'wait', detail: 'Live updates unavailable. The queue refreshes every 10 seconds' },
  closed: { text: 'Event closed', tone: 'off', detail: 'This event has been closed' },
}

// Reflects the real state of the event stream, never a decorative "live" badge
export function LiveIndicator({ status }: { status: LiveStatus }) {
  const label = LABELS[status]
  return (
    <span className={`live live--${label.tone}`} role="status" title={label.detail}>
      <span className="live__dot" aria-hidden="true" />
      <span>{label.text}</span>
      <span className="sr-only">. {label.detail}</span>
    </span>
  )
}
