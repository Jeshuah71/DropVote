import type { ReactNode } from 'react'
import { Logo } from './Logo'
import { Equalizer } from './Equalizer'
import { Link } from './Link'

// The original DropVote header, shared by every page
export function SiteHeader({ nav, actions }: { nav?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Link href="/" className="site-header__brand" aria-label="DropVote home">
          <Logo />
        </Link>
        {nav && (
          <nav className="site-nav" aria-label="Primary">
            {nav}
          </nav>
        )}
        <div className="site-header__end">
          <Equalizer bars={5} className="eq--header" />
          {actions}
        </div>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <Logo />
        <p>A song request and voting board for DJs and the people on the floor.</p>
      </div>
    </footer>
  )
}
