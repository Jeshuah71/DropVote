import { useState, useEffect, useRef, useCallback } from 'react'
import { AlertCircle, X, Plus, Info, LayoutDashboard } from 'lucide-react'
import {
  ApiError, getRoom, getRoomSongs, addRoomSong, voteRoomSong, markRoomSongPlayed, deleteRoomSong, login, logout,
} from '../api'
import type { Room, Song } from '../api'
import { Equalizer } from '../components/Equalizer'
import { HeroArt } from '../components/HeroArt'
import { Link } from '../components/Link'
import { LiveIndicator } from '../components/LiveIndicator'
import { Queue } from '../components/Queue'
import { RequestForm } from '../components/RequestForm'
import { SiteFooter, SiteHeader } from '../components/SiteHeader'
import { StatsStrip } from '../components/StatsStrip'
import { StatusScreen } from '../components/StatusScreen'
import { useLiveRoom } from '../components/useLiveRoom'
import { useSession } from '../components/useSession'

type RoomState =
  | { kind: 'loading' }
  | { kind: 'ready'; room: Room }
  | { kind: 'missing' }
  | { kind: 'failed'; message: string }

// Mounted with key={code}, so switching rooms starts from a clean state
export function RoomPage({ code }: { code: string }) {
  const [state, setState] = useState<RoomState>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    getRoom(code, controller.signal)
      .then((room) => setState({ kind: 'ready', room }))
      .catch((err) => {
        if (controller.signal.aborted) return
        if (err instanceof ApiError && err.status === 404) setState({ kind: 'missing' })
        else setState({ kind: 'failed', message: err instanceof Error ? err.message : 'Could not load the event' })
      })
    return () => controller.abort()
  }, [code, attempt])

  const markClosed = useCallback(() => {
    setState((current) => (current.kind === 'ready' ? { kind: 'ready', room: { ...current.room, active: false } } : current))
  }, [])

  return (
    <div className="app">
      {state.kind === 'ready' && state.room.active ? (
        <LiveRoom room={state.room} onClosed={markClosed} />
      ) : (
        <>
          <SiteHeader nav={<Link href="/">Home</Link>} />
          <main id="top" className="status-main">
            {state.kind === 'loading' && (
              <p className="container dash__status" role="status">Loading event…</p>
            )}
            {state.kind === 'missing' && (
              <StatusScreen
                title="Event not found"
                actions={<Link href="/" className="btn btn--primary">Enter another code</Link>}
              >
                <p>
                  No event uses the code <code className="event__code">{code}</code>. Check the code with your
                  DJ or scan the QR code again.
                </p>
              </StatusScreen>
            )}
            {state.kind === 'failed' && (
              <StatusScreen
                title="We couldn't load this event"
                actions={<button type="button" className="btn btn--primary" onClick={() => { setState({ kind: 'loading' }); setAttempt((a) => a + 1) }}>Try again</button>}
              >
                <p>{state.message}. Check your connection and try again.</p>
              </StatusScreen>
            )}
            {state.kind === 'ready' && !state.room.active && (
              <StatusScreen
                tone="closed"
                title="This event has ended"
                actions={<Link href="/" className="btn btn--primary">Join another event</Link>}
              >
                <p>
                  <strong>{state.room.name}</strong> is closed. Requests and voting are no longer open. Thanks
                  for being part of the night.
                </p>
              </StatusScreen>
            )}
          </main>
          <SiteFooter />
        </>
      )}
    </div>
  )
}

// The original DropVote queue experience, scoped to one event
function LiveRoom({ room, onClosed }: { room: Room; onClosed: () => void }) {
  const code = room.code

  // Store the songs in React
  const [songs, setSongs] = useState<Song[]>([])

  // Store error messages
  const [error, setError] = useState('')

  // Store what the user types
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')

  const [loading, setLoading] = useState(true)
  const [authBusy, setAuthBusy] = useState(false)
  const { isDJ, refresh: refreshSession } = useSession()
  const pendingVotes = useRef(new Set<number>())

  // Queue refreshes are coalesced: one request in flight, at most one queued
  // behind it, and responses that arrive after unmount are ignored.
  const alive = useRef(true)
  const inFlight = useRef<Promise<void> | null>(null)
  const again = useRef(false)
  const version = useRef(0)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const handleClosedError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 410) {
      onClosed()
      return true
    }
    return false
  }, [onClosed])

  const refresh = useCallback((): Promise<void> => {
    if (inFlight.current) {
      again.current = true
      return inFlight.current
    }
    const run = async () => {
      do {
        again.current = false
        const current = ++version.current
        try {
          const updated = await getRoomSongs(code)
          if (alive.current && current === version.current) setSongs(updated)
        } catch (err) {
          if (!alive.current) return
          if (!handleClosedError(err)) setError('Could not refresh the queue')
        } finally {
          if (alive.current) setLoading(false)
        }
      } while (again.current && alive.current)
    }
    inFlight.current = run().finally(() => {
      inFlight.current = null
    })
    return inFlight.current
  }, [code, handleClosedError])

  const live = useLiveRoom(code, room.active, refresh, onClosed)

  // Initial load (the live stream also refetches whenever it connects)
  useEffect(() => {
    void refresh()
  }, [refresh])

  async function handleAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (authBusy) return
    const form = event.currentTarget
    const secret = String(new FormData(form).get('secret') ?? '')
    form.reset()
    setAuthBusy(true)
    setError('')
    try {
      if (isDJ) await logout()
      else await login(secret)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'DJ session update failed')
    } finally {
      await refreshSession()
      setAuthBusy(false)
    }
  }

  async function handleVote(song: Song) {
    if (pendingVotes.current.has(song.id)) return
    pendingVotes.current.add(song.id)
    try {
      setError('')
      await voteRoomSong(code, song.id)
      showVoteFeedback(song)
      await refresh()
    } catch (err) {
      if (!handleClosedError(err)) setError(err instanceof Error ? err.message : 'Could not register vote')
    } finally {
      pendingVotes.current.delete(song.id)
    }
  }

  // Handle song submission
  async function handleSubmit(event: React.FormEvent) {

    // Prevent the browser from refreshing
    event.preventDefault()

    try {
      setError('')

      // Save the song in the database
      await addRoomSong(code, title, artist)

      // Clear the input fields
      setTitle('')
      setArtist('')

      // Retrieve the updated song list
      await refresh()
    } catch (err) {
      if (!handleClosedError(err)) setError(err instanceof Error ? err.message : 'Could not update the song list')
    }
  }

  // Remove a played song from the active queue
  async function handlePlayed(id: number) {
    try {
      setError('')

      await markRoomSongPlayed(code, id)

      // Refresh the song list
      await refresh()

    } catch (err) {
      if (handleClosedError(err)) return
      void refreshSession()
      setError('Could not mark song as played')
    }
  }

  // Permanently remove a song
  async function handleDelete(id: number) {

    // Ask for confirmation
    if (!window.confirm('Delete this song')) {
      return
    }

    try {
      setError('')

      await deleteRoomSong(code, id)

      // Refresh the song list
      await refresh()

    } catch (err) {
      if (handleClosedError(err)) return
      void refreshSession()
      setError('Could not delete song')
    }
  }
  // ---------------------------------------------------------------
  // Presentation-only state: vote feedback, submit progress, focus
  // ---------------------------------------------------------------
  const [bump, setBump] = useState<{ id: number; count: number } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const titleRef = useRef<HTMLInputElement>(null)
  const bumpTimer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(bumpTimer.current), [])

  function showVoteFeedback(song: Song) {
    setBump((previous) => ({ id: song.id, count: (previous?.count ?? 0) + 1 }))
    setAnnouncement(`Vote sent for ${song.title}`)
    window.clearTimeout(bumpTimer.current)
    bumpTimer.current = window.setTimeout(() => setBump(null), 900)
  }

  async function submitWithProgress(event: React.FormEvent) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    await handleSubmit(event)
    setSubmitting(false)
  }

  function focusRequestForm() {
    titleRef.current?.focus()
  }

  // Display the user interface
  return (
    <>
      <a className="skip-link" href="#queue">
        Skip to the queue
      </a>

      <SiteHeader
        nav={
          <>
            <a href="#queue">Queue</a>
            <a href="#request">Request</a>
          </>
        }
        actions={
          <button type="button" className="btn btn--dark btn--sm" onClick={focusRequestForm}>
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>Request</span>
          </button>
        }
      />

      <main id="top">
        <section className="hero" aria-labelledby="hero-title">
          <div className="container hero__inner">
            <div className="hero__copy">
              <div className="room-meta">
                <p className="eyebrow">
                  <Equalizer bars={3} className="eq--tiny" />
                  <span className="room-meta__name">{room.name}</span>
                </p>
                <LiveIndicator status={live} />
              </div>
              <h1 id="hero-title" className="hero__title">
                The crowd picks <span className="hero__title-accent">the next drop.</span>
              </h1>
              <p className="hero__lede">
                Request a track, upvote the ones you want to hear, and the queue ranks itself by
                votes. The DJ plays from the top.
              </p>
              <p className="room-code">
                Event code <code className="event__code">{room.code}</code>
              </p>
            </div>
            <HeroArt />
          </div>
          <div className="container">
            <StatsStrip songs={songs} />
          </div>
        </section>

        {error && (
          <div className="container">
            <div className="alert" role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>{error}</span>
              <button
                type="button"
                className="alert__close"
                onClick={() => setError('')}
                aria-label="Dismiss message"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <div className="container layout">
          <aside className="panel" id="request" aria-labelledby="request-title">
            <div className="panel__sticky">
              <h2 id="request-title" className="section-title">
                Request a song
              </h2>
              <p className="section-sub">New requests join the queue with zero votes.</p>

              <RequestForm
                title={title}
                artist={artist}
                submitting={submitting}
                titleRef={titleRef}
                onTitleChange={setTitle}
                onArtistChange={setArtist}
                onSubmit={submitWithProgress}
              />

              <div className="dj-note">
                <p className="dj-note__title">
                  <Info size={15} aria-hidden="true" />
                  DJ controls
                </p>
                {isDJ && (
                  <Link href="/dj" className="btn btn--soft dj-note__dash">
                    <LayoutDashboard size={15} aria-hidden="true" />
                    DJ dashboard
                  </Link>
                )}
                <form className="request" onSubmit={handleAuth}>
                  {!isDJ && <label className="field__label">DJ credential
                    <input className="field__input" type="password" name="secret" autoComplete="current-password" required />
                  </label>}
                  <button className="btn btn--soft" disabled={authBusy}>
                    {isDJ ? 'Log out' : 'DJ login'}
                  </button>
                </form>
              </div>
            </div>
          </aside>

          <section className="queue-section" id="queue" aria-labelledby="queue-title">
            <div className="queue-section__head">
              <div>
                <h2 id="queue-title" className="section-title">
                  Up next
                </h2>
                <p className="section-sub">Ranked by votes, then by request order.</p>
              </div>
              <span className="count-chip">
                {songs.length} {songs.length === 1 ? 'track' : 'tracks'}
              </span>
            </div>

            {loading ? <p role="status">Loading queue…</p> : <Queue
              isDJ={isDJ}
              songs={songs}
              bump={bump}
              onVote={handleVote}
              onPlayed={handlePlayed}
              onDelete={handleDelete}
              onRequestFirst={focusRequestForm}
            />}
          </section>
        </div>

        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
      </main>

      <SiteFooter />
    </>
  )
}
