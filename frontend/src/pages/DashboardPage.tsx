import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, Check, Copy, Download, ExternalLink, LogOut, MonitorPlay, Plus, Power, X } from 'lucide-react'
import { ApiError, closeRoom, createRoom, listRooms, login, logout, roomLink } from '../api'
import type { Room } from '../api'
import { Link } from '../components/Link'
import { Presentation } from '../components/Presentation'
import { QrCode } from '../components/QrCode'
import { downloadQr } from '../components/qr'
import { SiteFooter, SiteHeader } from '../components/SiteHeader'
import { useSession } from '../components/useSession'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function formatDate(value: string) {
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z')
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date)
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // Fallback for browsers without clipboard permission
    const input = document.createElement('textarea')
    input.value = text
    input.setAttribute('readonly', '')
    input.style.position = 'fixed'
    input.style.opacity = '0'
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    input.remove()
  }
}

export function DashboardPage() {
  const { isDJ, checked, refresh: refreshSession } = useSession()
  const [rooms, setRooms] = useState<Room[] | null>(null)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [presenting, setPresenting] = useState<Room | null>(null)
  const copiedTimer = useRef<number | undefined>(undefined)
  const closePresentation = useCallback(() => setPresenting(null), [])

  const load = useCallback(async () => {
    try {
      setRooms(await listRooms())
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) void refreshSession()
      else setError(err instanceof Error ? err.message : 'Could not load events')
    }
  }, [refreshSession])

  useEffect(() => {
    if (!isDJ) return
    let current = true
    listRooms()
      .then((list) => current && setRooms(list))
      .catch((err) => {
        if (!current) return
        if (err instanceof ApiError && err.status === 401) void refreshSession()
        else setError(err instanceof Error ? err.message : 'Could not load events')
      })
    return () => {
      current = false
    }
  }, [isDJ, refreshSession])

  useEffect(() => () => window.clearTimeout(copiedTimer.current), [])

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const secret = String(new FormData(form).get('secret') ?? '')
    form.reset()
    setBusy(true)
    setError('')
    try {
      await login(secret)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'DJ login failed')
    } finally {
      await refreshSession()
      setBusy(false)
    }
  }

  async function handleLogout() {
    setBusy(true)
    try {
      await logout()
    } catch {
      // The session may already have expired
    } finally {
      setRooms(null)
      await refreshSession()
      setBusy(false)
    }
  }

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    if (busy || !name.trim()) return
    setBusy(true)
    setError('')
    try {
      const room = await createRoom(name.trim())
      setName('')
      setRooms((previous) => [...(previous ?? []), room])
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) void refreshSession()
      setError(err instanceof Error ? err.message : 'Could not create the event')
    } finally {
      setBusy(false)
    }
  }

  async function handleClose(room: Room) {
    const ok = window.confirm(
      `Close "${room.name}"?\n\nGuests will no longer be able to request songs or vote. This cannot be undone.`,
    )
    if (!ok) return
    setError('')
    try {
      const updated = await closeRoom(room.code)
      setRooms((previous) => previous?.map((r) => (r.id === updated.id ? updated : r)) ?? null)
    } catch (err) {
      if (err instanceof ApiError && err.status === 410) void load()
      else setError(err instanceof Error ? err.message : 'Could not close the event')
    }
  }

  async function handleCopy(room: Room) {
    await copyText(roomLink(room.code))
    setCopied(room.code)
    window.clearTimeout(copiedTimer.current)
    copiedTimer.current = window.setTimeout(() => setCopied(null), 1800)
  }

  async function handleDownload(room: Room) {
    try {
      await downloadQr(roomLink(room.code), room.name, room.code)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the PNG')
    }
  }

  const ordered = rooms ? [...rooms].sort((a, b) => Number(b.active) - Number(a.active) || b.id - a.id) : []

  return (
    <div className="app">
      <SiteHeader
        nav={<Link href="/">Home</Link>}
        actions={
          isDJ && (
            <button type="button" className="btn btn--dark btn--sm" onClick={handleLogout} disabled={busy}>
              <LogOut size={16} aria-hidden="true" />
              <span>Log out</span>
            </button>
          )
        }
      />

      <main id="top" className="dash">
        <div className="container">
          <div className="dash__head">
            <p className="eyebrow">DJ dashboard</p>
            <h1 className="dash__title">Your events</h1>
            <p className="section-sub">Create an event, put its QR code on screen and manage each queue.</p>
          </div>

          {error && (
            <div className="alert" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{error}</span>
              <button type="button" className="alert__close" onClick={() => setError('')} aria-label="Dismiss message">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}

          {!checked ? (
            <p className="dash__status" role="status">Checking DJ session…</p>
          ) : !isDJ ? (
            <section className="dash-login" aria-labelledby="login-title">
              <h2 id="login-title" className="section-title">DJ login</h2>
              <p className="section-sub">Sign in with the DJ credential to manage events.</p>
              <form className="request" onSubmit={handleLogin}>
                <div className="field">
                  <label htmlFor="dj-secret" className="field__label">DJ credential</label>
                  <input id="dj-secret" className="field__input field__input--plain" type="password" name="secret" autoComplete="current-password" required />
                </div>
                <button className="btn btn--primary" disabled={busy}>
                  {busy ? 'Signing in…' : 'DJ login'}
                </button>
              </form>
            </section>
          ) : (
            <>
              <form className="dash-create" onSubmit={handleCreate}>
                <div className="field dash-create__field">
                  <label htmlFor="event-name" className="field__label">New event</label>
                  <input
                    id="event-name"
                    className="field__input field__input--plain"
                    placeholder="e.g. Friday Night"
                    value={name}
                    maxLength={100}
                    required
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <button className="btn btn--primary dash-create__submit" disabled={busy || !name.trim()}>
                  <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
                  Create event
                </button>
              </form>

              {rooms === null ? (
                <p className="dash__status" role="status">Loading events…</p>
              ) : ordered.length === 0 ? (
                <div className="empty">
                  <h3 className="empty__title">No events yet</h3>
                  <p className="empty__text">Create your first event above to get a link and QR code for guests.</p>
                </div>
              ) : (
                <ul className="events">
                  {ordered.map((room) => (
                    <li key={room.id} className={`event${room.active ? '' : ' event--closed'}`}>
                      <div className="event__qr" aria-hidden="true">
                        <QrCode value={roomLink(room.code)} label="" />
                      </div>
                      <div className="event__info">
                        <div className="event__title-row">
                          <h3 className="event__name" title={room.name}>{room.name}</h3>
                          <span className={`badge ${room.active ? 'badge--live' : 'badge--closed'}`}>
                            {room.active ? 'Active' : 'Closed'}
                          </span>
                        </div>
                        <p className="event__meta">
                          <code className="event__code">{room.code}</code>
                          <span>Created {formatDate(room.created_at)}</span>
                        </p>
                      </div>
                      <div className="event__actions">
                        <Link href={`/room/${room.code}`} className="btn btn--soft btn--sm" aria-label={`Open queue for ${room.name}`}>
                          <ExternalLink size={15} aria-hidden="true" />
                          Open queue
                        </Link>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleCopy(room)} aria-label={`Copy guest link for ${room.name}`}>
                          {copied === room.code ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                          {copied === room.code ? 'Copied' : 'Copy link'}
                        </button>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPresenting(room)} disabled={!room.active} aria-label={`Show QR code for ${room.name}`}>
                          <MonitorPlay size={15} aria-hidden="true" />
                          Show QR
                        </button>
                        <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleDownload(room)} aria-label={`Download QR code PNG for ${room.name}`}>
                          <Download size={15} aria-hidden="true" />
                          PNG
                        </button>
                        {room.active && (
                          <button type="button" className="btn btn--ghost btn--sm btn--danger" onClick={() => handleClose(room)} aria-label={`Close event ${room.name}`}>
                            <Power size={15} aria-hidden="true" />
                            Close
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <p className="sr-only" aria-live="polite">{copied ? 'Event link copied' : ''}</p>
            </>
          )}
        </div>
      </main>

      <SiteFooter />
      {presenting && <Presentation room={presenting} onClose={closePresentation} />}
    </div>
  )
}
