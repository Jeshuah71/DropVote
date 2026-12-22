// Select an isolated listener while running the original startup and routes.
import express from 'express'
import { register } from 'tsx/esm/api'

register()
const listen = express.application.listen
express.application.listen = function () {
  const server = listen.call(this, 0, '127.0.0.1')
  server.once('listening', () => process.send(server.address().port))
  return server
}
process.on('disconnect', () => process.exit())
await import('../src/server.ts')
