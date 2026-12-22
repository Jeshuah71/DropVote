import { usePath } from './components/router'
import { HomePage } from './pages/HomePage'
import { DashboardPage } from './pages/DashboardPage'
import { RoomPage } from './pages/RoomPage'
import { SiteFooter, SiteHeader } from './components/SiteHeader'
import { StatusScreen } from './components/StatusScreen'
import { Link } from './components/Link'
import './App.css'

// Routes:
//   /             home: join an event
//   /dj           DJ dashboard (existing DJ session)
//   /room/:code   the original DropVote queue for one event
function App() {
  const path = usePath()
  const room = path.match(/^\/room\/([^/]+)\/?$/)

  if (path === '/' || path === '') return <HomePage />
  if (path === '/dj' || path === '/dj/') return <DashboardPage />
  if (room) {
    const code = decodeURIComponent(room[1])
    return <RoomPage key={code} code={code} />
  }

  return (
    <div className="app">
      <SiteHeader nav={<Link href="/">Home</Link>} />
      <main id="top" className="status-main">
        <StatusScreen title="Page not found" actions={<Link href="/" className="btn btn--primary">Go to DropVote</Link>}>
          <p>This page does not exist. Join an event with its code instead.</p>
        </StatusScreen>
      </main>
      <SiteFooter />
    </div>
  )
}

export default App
