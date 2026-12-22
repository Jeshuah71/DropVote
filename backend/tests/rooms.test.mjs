import assert from 'node:assert/strict'
import test from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { copyFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { fixture } from './fixture.mjs'

async function create(api, name) {
  return api.request('POST', '/rooms', 201, { name })
}
const route = room => '/rooms/' + room.code
const track = { title: 'Shared title', artist: 'Artist' }

test('room metadata, list permissions, creation and closure contract', async t => {
  const api = await fixture(t)
  const { request } = api
  await request('GET', '/rooms', 401)
  await request('POST', '/rooms', 401, { name: 'Private' })
  await request('GET', '/rooms/absent', 404)
  await request('GET', '/rooms/absent/songs', 404)
  await request('GET', '/rooms/absent/events', 404)
  await api.login()
  const noAction = { 'X-DropVote-Action': '' }
  await request('POST', '/rooms', 403, { name: 'Private' }, noAction)
  for (const name of ['', '   ', false, 'x'.repeat(101)]) {
    await request('POST', '/rooms', 400, { name })
  }
  const room = await create(api, ' Friday Night ')
  const other = await create(api, 'Friday Night')
  assert.notEqual(room.code, other.code)
  assert.equal(room.name, 'Friday Night')
  assert.equal(room.active, true)
  assert.equal(new Date(room.created_at).toISOString(), room.created_at)
  assert.deepEqual(Object.keys(room).sort(), ['active', 'code', 'created_at', 'id', 'name'])
  const path = route(room)
  assert.deepEqual(await request('GET', path, 200, undefined, { Cookie: '' }), room)
  assert.ok((await request('GET', '/rooms', 200, undefined, noAction)).some(r => r.id === room.id))
  const { id } = await request('POST', path + '/songs', 201, track)
  await request('PATCH', path + '/close', 401, undefined, { Cookie: '' })
  await request('PATCH', path + '/close', 403, undefined, noAction)
  const closed = { ...room, active: false }
  assert.deepEqual(await request('PATCH', path + '/close', 200), closed)
  await api.restart()
  await api.login()
  assert.deepEqual(await request('GET', path, 200), closed)
  assert.equal((await request('GET', path + '/songs', 200))[0].id, id)
  await request('POST', path + '/songs', 410, track)
  await request('PATCH', path + '/songs/' + id + '/vote', 410)
  await request('PATCH', path + '/songs/' + id + '/played', 410)
  await request('DELETE', path + '/songs/' + id, 410)
  await request('PATCH', path + '/close', 410)
  await request('POST', route(other) + '/songs', 201, track)
})

test('SQL isolation across two event rooms and the V1 alias', async t => {
  const api = await fixture(t)
  await api.login()
  const { request } = api
  const [defaultRoom] = await request('GET', '/rooms', 200)
  const a = route(await create(api, 'A')) + '/songs'
  const b = route(await create(api, 'B')) + '/songs'
  const ids = []
  for (const path of [a, b, '/songs']) {
    ids.push((await request('POST', path, 201, track)).id)
    await request('POST', path, 409, track)
  }
  for (const path of [b, '/songs']) {
    for (const [method, suffix] of [['PATCH', '/vote'], ['PATCH', '/played'], ['DELETE', '']]) {
      await request(method, path + '/' + ids[0] + suffix, 404)
    }
  }
  for (const [method, suffix] of [['PATCH', '/played'], ['DELETE', '']]) {
    await request(method, a + '/' + ids[0] + suffix, 401, undefined, { Cookie: '' })
    await request(method, a + '/' + ids[0] + suffix, 403, undefined, { 'X-DropVote-Action': '' })
  }
  await request('PATCH', a + '/' + ids[0] + '/vote', 200)
  for (const [index, path] of [a, b, route(defaultRoom) + '/songs'].entries()) {
    const songs = await request('GET', path, 200)
    assert.deepEqual(songs.map(s => [s.id, s.votes]), [[ids[index], index === 0 ? 1 : 0]])
    assert.equal(Object.hasOwn(songs[0], 'room_id'), false)
  }
  await request('PATCH', route(defaultRoom) + '/close', 200)
  await request('POST', '/songs', 410, track)
})

test('a disposable copy of a V1 database preserves every row and sequence across migrations', async t => {
  const oldRows = [
    [4, 'Old', 'Artist', 7, 0, '2024-04-05 11:22:33'],
    [8, 'Old', 'Artist', 3, 0, null],
    [11, 'Played', 'DJ', 5, 1, '2024-05-05 12:13:14'],
  ]
  let databasePath
  const api = await fixture(t, undefined, async path => {
    databasePath = path
    const source = new DatabaseSync(path + '.v1')
    try {
      source.exec(`CREATE TABLE songs (id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL, artist TEXT NOT NULL, votes INTEGER NOT NULL DEFAULT 0,
        played INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP)`)
      const insert = source.prepare('INSERT INTO songs VALUES (?, ?, ?, ?, ?, ?)')
      for (const row of oldRows) insert.run(...row)
      insert.run(99, 'Removed', 'DJ', 0, 0, null)
      source.exec('DELETE FROM songs WHERE id = 99')
    } finally { source.close() }
    await copyFile(path + '.v1', path)
  })
  await api.login()
  const rooms = await api.request('GET', '/rooms', 200)
  assert.equal(rooms.length, 1)
  await api.restart()
  await api.login()
  assert.deepEqual(await api.request('GET', '/rooms', 200), rooms)
  const migrated = new DatabaseSync(databasePath, { readOnly: true })
  try {
    const rows = migrated.prepare('SELECT id,title,artist,votes,played,created_at,room_id FROM songs ORDER BY id')
    rows.setReturnArrays(true)
    assert.deepEqual(rows.all(), oldRows.map(row => [...row, rooms[0].id]))
    assert.deepEqual(migrated.prepare('PRAGMA foreign_key_check').all(), [])
  } finally { migrated.close() }
  assert.equal(await api.add('New'), 100)
})

async function stream(api, room) {
  const response = await fetch(api.url(route(room) + '/events'), { signal: AbortSignal.timeout(10000) })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('Content-Type'), /text\/event-stream/)
  assert.equal(response.headers.get('X-Accel-Buffering'), 'no')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  async function frame() {
    while (!buffer.includes('\n\n')) {
      const chunk = await reader.read()
      assert.equal(chunk.done, false, 'premature end of stream')
      buffer += chunk.value
    }
    const end = buffer.indexOf('\n\n')
    const value = buffer.slice(0, end)
    buffer = buffer.slice(end + 2)
    return value
  }
  return { frame, close: () => reader.cancel() }
}

test('stream notifications follow successful mutations in their own room only', async t => {
  const api = await fixture(t)
  await api.login()
  const [a] = await api.request('GET', '/rooms', 200)
  const b = await create(api, 'B')
  const first = await stream(api, a)
  const second = await stream(api, b)
  for (const client of [first, second]) assert.match(await client.frame(), /: connected/)
  const id = await api.add('Live')
  const song = route(a) + '/songs/' + id
  await api.request('PATCH', song + '/vote', 200)
  await api.request('PATCH', song + '/played', 200)
  await api.request('PATCH', song + '/vote', 404)
  await api.request('DELETE', song, 200)
  await api.request('PATCH', route(a) + '/close', 200)
  await api.request('PATCH', route(b) + '/close', 200)
  for (let i = 0; i < 4; i++) assert.equal(await first.frame(), 'event: queue-updated\ndata: {}')
  for (const client of [first, second]) assert.equal(await client.frame(), 'event: room-closed\ndata: {}')
  const late = await stream(api, a)
  assert.equal(await late.frame(), 'event: room-closed\ndata: {}')
})

test('disconnected SSE clients release their connection slots', async t => {
  const api = await fixture(t)
  await api.login()
  const room = await create(api, 'Capacity')
  const clients = await Promise.all(Array.from({ length: 12 }, () => stream(api, room)))
  const path = route(room) + '/events'
  await api.request('GET', path, 429)
  await clients[0].close()
  // The server observes the TCP close asynchronously.
  for (let i = 0; i < 50; i++) {
    const response = await fetch(api.url(path), { signal: AbortSignal.timeout(2000) })
    await response.body.cancel()
    if (response.status === 200) break
    assert.equal(response.status, 429)
    assert.ok(i < 49, 'slot stayed occupied after disconnect')
    await delay(20)
  }
  await Promise.all(clients.slice(1).map(client => client.close()))
})
