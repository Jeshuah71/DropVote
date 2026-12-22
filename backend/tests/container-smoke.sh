#!/bin/sh
# Run from the repository root. Only a new, disposable Docker volume is used.
set -eu
image=dropvote:local-validation
docker build -t "$image" .
volume=$(docker volume create)
container=''
cleanup() {
  if [ -n "$container" ]; then docker rm -f "$container" >/dev/null; fi
  docker volume rm "$volume" >/dev/null
}
trap cleanup EXIT
start() {
  container=$(docker run -d --mount "type=volume,src=$volume,dst=/data" -e PORT=8080 "$image")
  attempts=0
  until docker exec "$container" node -e "if (!(await fetch('http://localhost:8080/api/health')).ok) process.exit(1)" >/dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 20 ]; then docker logs "$container"; exit 1; fi
    sleep 1
  done
}
start
docker exec -i "$container" node --input-type=module <<'JS'
import assert from 'node:assert/strict'
const base = 'http://localhost:8080'
const page = await fetch(base)
assert.equal(page.status, 200)
const html = await page.text()
for (const path of ['/dj', '/room/EXAMPLE123']) {
  const direct = await fetch(base + path)
  assert.equal(direct.status, 200)
  assert.equal(await direct.text(), html)
}
const missingRoom = await fetch(base + '/api/rooms/EXAMPLE123')
assert.equal(missingRoom.status, 404)
assert.equal(typeof (await missingRoom.json()).error, 'string')
const asset = html.match(/src="([^"]+\.js)"/)[1]
assert.match((await fetch(new URL(asset, base))).headers.get('content-type'), /javascript/)
assert.equal((await fetch(base + '/api/unknown')).status, 404)
const created = await fetch(base + '/api/songs', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title: 'Volume check', artist: 'Smoke test' }),
})
assert.equal(created.status, 201)
JS
docker rm -f "$container" >/dev/null
container=''
start
docker exec "$container" node -e "const rows = await (await fetch('http://localhost:8080/api/songs')).json(); if (rows.length !== 1 || rows[0].title !== 'Volume check') process.exit(1)"
echo 'Production page, asset, API and persistence across container replacement passed.'
