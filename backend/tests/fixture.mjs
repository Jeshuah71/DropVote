import assert from 'node:assert/strict'
import { fork } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'


export async function fixture(t, secret = randomBytes(32).toString('hex'), seed) {
  const cwd = await mkdtemp(join(tmpdir(), 'dropvote-test-'))
  let cookie = ''
  let child, exited, base
  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) child.kill()
    if (exited) await exited
  }
  t.after(async () => {
    await stop()
    await rm(cwd, { recursive: true, force: true })
  })
  async function start() {
    child = fork(new URL('./server-child.mjs', import.meta.url), [], { cwd, env: { ...process.env, NODE_ENV: 'production', DJ_SECRET: secret, DATABASE_PATH: join(cwd, 'data', 'queue.db'), TRUST_RAILWAY_EDGE: '0' } })
    exited = once(child, 'exit')
    const [port] = await Promise.race([
      once(child, 'message', { signal: AbortSignal.timeout(15000) }),
      exited.then(([code]) => { throw Error('Backend exited during startup: ' + code) }),
    ])
    assert.ok(Number.isInteger(port) && port > 0)
    base = 'http://127.0.0.1:' + port + '/api'
  }
  async function request(method, path, status, body, headers = {}) {
    const res = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json', 'X-DropVote-Action': 'dj', Cookie: cookie, ...headers },
      body: JSON.stringify(body), signal: AbortSignal.timeout(5000),
    })
    assert.equal(res.status, status, method + ' ' + path)
    const issued = res.headers.get('set-cookie')
    if (issued) {
      assert.match(issued, /HttpOnly/i)
      assert.match(issued, /Secure/i)
      assert.match(issued, /SameSite=Strict/i)
      cookie = issued.split(';')[0]
    }
    const json = await res.json()
    if (status >= 400) assert.equal(typeof json.error, 'string')
    return json
  }
  if (seed) {
    await mkdir(join(cwd, 'data'))
    await seed(join(cwd, 'data', 'queue.db'))
  }
  await start()
  return {
    url: path => base + path, request, secret, cookie: () => cookie,
    login: () => request('POST', '/auth/login', 200, { secret }),
    list: () => request('GET', '/songs', 200),
    add: async (title, artist = 'DJ') => (await request('POST', '/songs', 201, { title, artist })).id,
    restart: async () => { await stop(); await start() },
  }
}

