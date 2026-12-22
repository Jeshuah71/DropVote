// Import Express and CORS
import express from 'express'
import { resolve } from 'node:path'
import { auth, limit } from './security.js'
import type { ErrorRequestHandler } from 'express'
import './database.js'
import { streams } from './rooms.js'
import { router } from './routes.js'


// Create out backend application
const app = express()

// Define the server port
const PORT = Number(process.env.PORT ?? 3009)

app.disable('x-powered-by')
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
app.use('/api', streams)
app.use('/api', limit(300))
app.use(express.json({ limit: '8kb' }))
app.use('/api/auth', auth)

// Register our API routes
app.use('/api', router)

// Create out first API endpoint
app.get('/api/health', (req, res) => {

  // Send a JSON response
  res.json({
    status: 'ok',
    message: 'DropVote backend is running'
  })
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown API endpoint' }))

if (process.env.NODE_ENV === 'production') {
  const dist = resolve(import.meta.dirname, '../../frontend/dist')
  app.use(express.static(dist))
  app.get(['/dj', '/room/:code'], (_req, res) => res.sendFile(resolve(dist, 'index.html')))
}

const handleError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err)
  const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500
  if (status === 500) console.error('Request failed', err.message)
  res.status(status).json({ error: status === 413 ? 'Request too large' : status === 400 ? 'Invalid request' : 'Server error' })
}
app.use(handleError)

// Start the server and handle startup errors
app.listen(PORT, '0.0.0.0', (error) => {

  // Report failures such as occupied ports
  if (error) {
    console.error('Server failed to start:', error)
    process.exitCode = 1
    return
  }

  console.log(`Server running on port ${PORT}`)
})
