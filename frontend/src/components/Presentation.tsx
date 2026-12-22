import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, X } from 'lucide-react'
import type { Room } from '../api'
import { roomLink } from '../api'
import { LogoMark } from './Logo'
import { QrCode } from './QrCode'

// Event presentation mode: a large, high-contrast QR code for the venue screen
export function Presentation({ room, onClose }: { room: Room; onClose: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled
  const link = roomLink(room.code)

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) onClose()
    }
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onChange)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onChange)
      document.body.style.overflow = ''
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      previous?.focus()
    }
  }, [onClose])

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void rootRef.current?.requestFullscreen().catch(() => {})
  }

  return (
    <div className="present" ref={rootRef} role="dialog" aria-modal="true" aria-labelledby="present-title">
      <div className="present__bar">
        <span className="present__brand">
          <LogoMark size={28} />
          <span>Drop<b>Vote</b></span>
        </span>
        <div className="present__tools">
          {canFullscreen && (
            <button type="button" className="btn btn--soft btn--sm" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'}>
              {fullscreen ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
              <span className="present__label">{fullscreen ? 'Exit full screen' : 'Full screen'}</span>
            </button>
          )}
          <button type="button" ref={closeRef} className="btn btn--dark btn--sm" onClick={onClose}>
            <X size={16} aria-hidden="true" />
            <span className="present__label">Close</span>
          </button>
        </div>
      </div>

      <div className="present__body">
        <div className="present__qr">
          <QrCode value={link} label={`QR code for ${room.name}`} />
        </div>
        <div className="present__copy">
          <p className="present__scan">Scan to request a song.</p>
          <h2 id="present-title" className="present__name">{room.name}</h2>
          <p className="present__code-label">Event code</p>
          <p className="present__code">{room.code}</p>
          <p className="present__url">{link}</p>
        </div>
      </div>
    </div>
  )
}
