import assert from 'node:assert/strict'
import test from 'node:test'
import { fixture } from './fixture.mjs'

test('health and a newly initialized queue', async t => {
  const { request, list } = await fixture(t)
  assert.equal((await request('GET', '/health', 200)).status, 'ok')
  assert.deepEqual(await list(), [])
})

test('both fields require nonblank strings', async t => {
  const { request, list } = await fixture(t)
  for (const field of ['title', 'artist']) {
    for (const value of [undefined, '', ' \t ', 5, null, false, [], {}]) {
      await request('POST', '/songs', 400, { title: 'Track', artist: 'DJ', [field]: value })
    }
  }
  assert.deepEqual(await list(), [])
})

test('trimmed text, defaults and literal SQL-like text survive restart', async t => {
  const { add, list, restart } = await fixture(t)
  const title = "夜 🎵 '); DROP TABLE songs; --"
  const id = await add('  ' + title + '  ', '  O’Brien & Co.  ')
  assert.ok(Number.isSafeInteger(id) && id > 0)
  const rows = await list()
  assert.equal(rows.length, 1)
  const [{ created_at, ...song }] = rows
  assert.equal(typeof created_at, 'string')
  assert.deepEqual(song, { id, title, artist: 'O’Brien & Co.', votes: 0, played: 0 })
  await restart()
  assert.deepEqual(await list(), rows)
})

test('votes accumulate and ties follow ascending request ID', async t => {
  const { add, request, list } = await fixture(t)
  const first = await add('First'), second = await add('Second'), third = await add('Third')
  const vote = id => request('PATCH', '/songs/' + id + '/vote', 200)
  await vote(third)
  await vote(third)
  await Promise.all([vote(second), vote(second), vote(second)])
  await vote(third)
  assert.deepEqual((await list()).map(s => [s.id, s.votes]), [[second, 3], [third, 3], [first, 0]])
})

test('invalid and missing IDs on each mutation', async t => {
  const { request, login } = await fixture(t)
  await login()
  for (const [method, suffix] of [['PATCH', '/vote'], ['PATCH', '/played'], ['DELETE', '']]) {
    for (const id of ['abc', '0', '-1', '1.5', '9007199254740992']) {
      await request(method, '/songs/' + id + suffix, 400)
    }
    await request(method, '/songs/42' + suffix, 404)
  }
})

test('played songs leave the queue and can still be deleted', async t => {
  const { add, list, request, restart, login } = await fixture(t)
  await login()
  const path = '/songs/' + await add('Played')
  const active = await add('Active')
  await request('PATCH', path + '/played', 200)
  await restart()
  await login()
  assert.deepEqual((await list()).map(s => s.id), [active])
  await request('PATCH', path + '/vote', 404)
  await request('PATCH', path + '/played', 404)
  await request('DELETE', path, 200)
  await request('DELETE', path, 404)
  await request('DELETE', '/songs/' + active, 200)
  assert.deepEqual(await list(), [])
})

test('DJ actions require a session and CSRF header; logout revokes the cookie', async t => {
  const { add, request, cookie, login, secret, list } = await fixture(t)
  const path = '/songs/' + await add('Still active')
  await request('POST', '/auth/login', 403, { secret }, { 'X-DropVote-Action': '' })
  await request('POST', '/auth/login', 401, { secret: 'incorrect' })
  for (const [method, suffix] of [['PATCH', '/played'], ['DELETE', '']]) {
    await request(method, path + suffix, 401)
  }
  await login()
  assert.equal((await request('GET', '/auth/session', 200)).authenticated, true)
  for (const [method, route] of [['PATCH', path + '/played'], ['DELETE', path], ['POST', '/auth/logout']]) {
    await request(method, route, 403, undefined, { 'X-DropVote-Action': '' })
  }
  assert.equal((await list()).length, 1)
  const old = cookie()
  await request('POST', '/auth/logout', 200)
  await request('DELETE', path, 401, undefined, { Cookie: old })
  assert.equal((await request('GET', '/auth/session', 200)).authenticated, false)
})

test('missing DJ configuration fails closed and login attempts are limited', async t => {
  const { request, add } = await fixture(t, '')
  const id = await add('Public request')
  for (let i = 0; i < 5; i++) await request('POST', '/auth/login', 503, { secret: '' })
  await request('POST', '/auth/login', 429, { secret: '' })
  await request('DELETE', '/songs/' + id, 401)
})

test('active duplicates and oversized fields are rejected; writes have separate budgets', async t => {
  const { add, request, list } = await fixture(t)
  const id = await add('First')
  await request('POST', '/songs', 409, { title: ' first ', artist: 'dj' })
  for (const field of ['title', 'artist']) {
    await request('POST', '/songs', 400, { title: 'A', artist: 'B', [field]: 'x'.repeat(161) })
  }
  for (let i = 4; i < 20; i++) await request('POST', '/songs', 409, { title: 'First', artist: 'DJ' })
  await request('POST', '/songs', 429, { title: 'Second', artist: 'DJ' })
  for (let i = 0; i < 30; i++) await request('PATCH', '/songs/' + id + '/vote', 200)
  await request('PATCH', '/songs/' + id + '/vote', 429)
  assert.equal((await list())[0].votes, 30)
})
