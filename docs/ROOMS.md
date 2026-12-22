# V2 room API

One DJ session manages every event. Guests join a room using its shareable code. Use the code from the server as an opaque URL segment. Current codes contain 20 uppercase hexadecimal characters and lookup is case-insensitive.

| Method | Path | Access | Success |
| --- | --- | --- | --- |
| GET | /api/rooms | DJ session | 200, Room[] in ascending ID order, including closed rooms |
| POST | /api/rooms | DJ write | 201, created Room |
| GET | /api/rooms/:code | Public | 200, Room |
| PATCH | /api/rooms/:code/close | DJ write | 200, updated Room |
| GET | /api/rooms/:code/songs | Public | 200, unplayed Song[] ranked by votes then ID |
| POST | /api/rooms/:code/songs | Public | 201, message and new song ID |
| PATCH | /api/rooms/:code/songs/:id/vote | Public | 200, confirmation message |
| PATCH | /api/rooms/:code/songs/:id/played | DJ write | 200, confirmation message |
| DELETE | /api/rooms/:code/songs/:id | DJ write | 200, confirmation message |
| GET | /api/rooms/:code/events | Public | 200, text/event-stream |

Create a room with a JSON body such as `{"name":"Friday Night"}`. Names must contain 1–100 UTF-16 code units after trimming. Each room receives its own code even if names match. Create songs with the existing title and artist fields. DJ writes require the existing session cookie and `X-DropVote-Action: dj`. Listing rooms needs only the session cookie.

A Room response looks like this:

```json
{"id":2,"code":"D24C065BAAF393BA71B4","name":"Friday Night","active":true,"created_at":"2026-12-22T21:00:00.000Z"}
```

Song responses retain id, title, artist, votes, played and created_at. All song IDs are looked up inside the addressed room. A song belonging to another room returns 404. An unknown room returns 404. Errors contain a string error field. Authentication failures return 401 and CSRF failures return 403. Duplicate active songs in the same room return 409. Closing is permanent in V2. Metadata and the last unplayed queue remain readable. Writes to a closed room, including another authorized close, return 410 after any required authorization checks.

The legacy /api/songs routes address the default room only. They share authorization, limits, closed-room checks and notifications with the equivalent room URLs. The DJ can discover the default room (ID 1) through GET /api/rooms.

## Live queue integration

Open one EventSource per mounted room view. Register named event listeners for queue-updated and room-closed. Both carry an empty JSON object. Refetch the queue on open (including reconnects) and on queue-updated. Coalesce bursts of notifications and discard stale fetches when switching rooms. Streams carry invalidations without event history or replay IDs.

On room-closed, close the EventSource to stop automatic reconnection, refetch metadata and disable writes. The server sends the closure event and ends the stream, including for a subscriber that first connects after closure. Close the EventSource when leaving the view.

Each open stream emits a heartbeat comment every 20 seconds. The server accepts 12 simultaneous streams per client IP and 512 per process, with a separate 60-handshake-per-minute budget per IP. Shared venue Wi-Fi can hit the per-IP cap. Handle temporary stream failures with bounded retry or periodic refresh. Slow or disconnected subscribers release their slots.
