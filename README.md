# DropVote

DropVote is a single-service MVP for independent event request queues managed by one DJ, built as a full-stack learning project. Listeners submit a title and artist, then vote on what they want to hear next. The DJ can mark a track as played to take it out of rotation or delete its request permanently.

## How the queue works

Each request starts with zero votes. Active songs appear in descending vote order, with the oldest request ID first on ties. Marking a song as played keeps its record in SQLite and closes voting for it. Room-scoped server-sent events notify listeners when that queue changes or the DJ closes the room.

```mermaid
flowchart LR
    Browser["React + TypeScript (Vite)"] -->|HTTP /api| Server["Express on Node.js 26"]
    Server -->|prepared statements| Driver["Built-in node:sqlite"]
    Driver --> File[("dropvote.db")]
```

The backend opens the database at DATABASE_PATH (locally, dropvote.db in its working directory) and initializes rooms and songs at startup. Existing V1 songs become part of the default room in a single transaction. Run the development command from the backend directory to keep using the same file.

## Database schema

| Column in songs | SQLite declaration | Purpose |
| --- | --- | --- |
| id | INTEGER PRIMARY KEY AUTOINCREMENT | Stable request ID and tie breaker |
| room_id | INTEGER NOT NULL REFERENCES rooms(id) DEFAULT 1 | Owning room |
| title | TEXT NOT NULL | Trimmed song title |
| artist | TEXT NOT NULL | Trimmed artist name |
| votes | INTEGER NOT NULL DEFAULT 0 | Total votes |
| played | INTEGER NOT NULL DEFAULT 0 | 0 for active, 1 for played |
| created_at | TEXT DEFAULT CURRENT_TIMESTAMP | SQLite UTC creation timestamp |

The rooms table stores an integer primary key, unique random code, name, active flag and UTC creation timestamp. Queue ranking and active duplicate lookups have room-scoped indexes.

## Local setup

Install Node.js 26 and npm. From the repository root, start the API in one terminal.

```sh
cd backend
npm ci
npm run dev
```

Start the browser app in a second terminal from the repository root.

```sh
cd frontend
npm ci
npm run dev -- --port 5173 --strictPort
```

Open **http://localhost:5173**. Vite proxies same-origin /api requests to port 3009. For DJ access, copy .env.example into backend/.env and set DJ_SECRET before starting the backend. Both ports must be available.

## REST API

See the [V2 room API contract](docs/ROOMS.md) for the DJ directory, public room metadata, per-room queues, closure and event streams. The following legacy routes address the default room.

| Method | Path | Successful response | Expected errors |
| --- | --- | --- | --- |
| GET | /api/health | 200, status and message | — |
| POST | /api/songs | 201, message and new id | 400 invalid fields, 409 active duplicate |
| GET | /api/songs | 200, array of active song rows | — |
| PATCH | /api/songs/:id/vote | 200, confirmation message | 400 invalid ID, 404 missing or played |
| PATCH | /api/songs/:id/played | 200, confirmation message | 401 DJ login required, 403 CSRF, 400 invalid ID, 404 missing or played |
| DELETE | /api/songs/:id | 200, confirmation message | 401 DJ login required, 403 CSRF, 400 invalid ID, 404 missing |

Send JSON when creating a song. Use the returned ID in subsequent requests (the example assumes ID 1). These examples write to the running backend.

```sh
curl -i http://localhost:3009/api/songs -H 'Content-Type: application/json' \
  -d '{"title":"Midnight City","artist":"M83"}'
curl -i -X PATCH http://localhost:3009/api/songs/1/vote
curl -i http://localhost:3009/api/songs
```

## Backend validation

```sh
cd backend
npm ci
npm run typecheck
npm test
```

Node's test runner starts the original server in a child process for each scenario. A test-only listener selects an ephemeral loopback port. SQLite creates its file in a fresh temporary directory, reused only for restarts within that test and removed at teardown. No development server is required.

## DJ sessions and limits

GET /api/auth/session reports login status. POST /api/auth/login accepts a JSON object with a secret field. POST /api/auth/logout revokes the current session. DJ writes, including login and logout, require the X-DropVote-Action header with value dj. The browser sends the HttpOnly session cookie automatically.

Requests accept up to 160 UTF-16 code units per trimmed field. A matching active title and artist inside the same room returns 409; SQLite NOCASE handles ASCII case differences. Played tracks can be requested again. IP-based limits return 429 with Retry-After. Votes have no per-user identity guarantee, and people sharing a network share limits.

## Deployment and future work

Express serves the built UI and API together. Run one instance with a writable SQLite volume. Sessions expire after four hours and restarting signs DJs out. The single DJ account manages every room. See the [Railway deployment guide](docs/DEPLOYMENT.md).
