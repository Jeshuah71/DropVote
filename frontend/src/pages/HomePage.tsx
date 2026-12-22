import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowRight, Hash, LayoutDashboard, QrCode, ListMusic, ChevronUp } from 'lucide-react'
import { Equalizer } from '../components/Equalizer'
import { HeroArt } from '../components/HeroArt'
import { Link } from '../components/Link'
import { navigate } from '../components/router'
import { SiteFooter, SiteHeader } from '../components/SiteHeader'

// Accepts a bare event code or a pasted guest link (…/room/CODE)
function parseCode(input: string) {
  const text = input.trim()
  const fromLink = text.match(/\/room\/([^/?#\s]+)/i)
  const raw = fromLink ? decodeURIComponent(fromLink[1]) : text
  return raw.replace(/[^a-z0-9]/gi, '').toUpperCase()
}

export function HomePage() {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')

  function join(event: FormEvent) {
    event.preventDefault()
    const parsed = parseCode(code)
    if (!parsed) {
      setError('Enter the event code shown by your DJ.')
      return
    }
    navigate('/room/' + parsed)
  }

  return (
    <div className="app">
      <SiteHeader
        nav={<a href="#how">How it works</a>}
        actions={
          <Link href="/dj" className="btn btn--dark btn--sm">
            <LayoutDashboard size={16} aria-hidden="true" />
            <span>DJ dashboard</span>
          </Link>
        }
      />

      <main id="top">
        <section className="hero hero--home" aria-labelledby="hero-title">
          <div className="container hero__inner">
            <div className="hero__copy">
              <p className="eyebrow">
                <Equalizer bars={3} className="eq--tiny" />
                Song requests, decided by the floor
              </p>
              <h1 id="hero-title" className="hero__title">
                The crowd picks <span className="hero__title-accent">the next drop.</span>
              </h1>
              <p className="hero__lede">
                Join your event, request a track and upvote the ones you want to hear. The queue
                ranks itself by votes and the DJ plays from the top.
              </p>

              <form className="join" onSubmit={join} noValidate>
                <label htmlFor="event-code" className="field__label">
                  Event code
                </label>
                <div className="join__row">
                  <div className="field__control join__field">
                    <Hash className="field__icon" size={17} aria-hidden="true" />
                    <input
                      id="event-code"
                      className="field__input join__input"
                      placeholder="Paste the code or link from your DJ"
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      value={code}
                      maxLength={200}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? 'join-error' : undefined}
                      onChange={(e) => {
                        setCode(e.target.value)
                        setError('')
                      }}
                    />
                  </div>
                  <button type="submit" className="btn btn--primary join__submit">
                    Join Event
                    <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
                  </button>
                </div>
                {error && (
                  <p id="join-error" className="join__error" role="alert">
                    {error}
                  </p>
                )}
              </form>
            </div>
            <HeroArt />
          </div>
        </section>

        <section className="container how" id="how" aria-labelledby="how-title">
          <h2 id="how-title" className="section-title">
            How DropVote works
          </h2>
          <p className="section-sub">Three steps, no accounts for guests.</p>
          <ol className="how__steps">
            <li className="how__step">
              <span className="how__icon"><QrCode size={22} aria-hidden="true" /></span>
              <span className="how__num">01</span>
              <h3>The DJ opens an event</h3>
              <p>Each event gets its own queue, link and QR code to put on screen at the venue.</p>
            </li>
            <li className="how__step">
              <span className="how__icon"><ListMusic size={22} aria-hidden="true" /></span>
              <span className="how__num">02</span>
              <h3>Guests request tracks</h3>
              <p>Scan the code or enter it above, then add a song title and artist.</p>
            </li>
            <li className="how__step">
              <span className="how__icon"><ChevronUp size={22} strokeWidth={2.6} aria-hidden="true" /></span>
              <span className="how__num">03</span>
              <h3>The floor votes</h3>
              <p>Upvotes reorder the queue for everyone in the room as they happen.</p>
            </li>
          </ol>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
