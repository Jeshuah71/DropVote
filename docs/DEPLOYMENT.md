# Deploy DropVote on Railway

One Express process serves both the Vite assets and /api. SQLite is the only persistent application state. Use one replica in one region with one attached volume. Each new process starts with empty DJ sessions and rate counters.

## Prepare the service when ready to deploy

1. Create an empty Railway project and add an empty service. In service settings, use the repository root as the source directory. Attach the DropVote repository and intended branch once the volume and variables below are ready.
2. In the project canvas, add a **Volume**, select the DropVote service and set the mount path to **/data**. Confirm the volume is attached in the intended environment before accepting requests. An empty volume starts a new queue. The image excludes local databases. Keep the same volume across replacements and configure backups appropriate to your event. [Railway volumes](https://docs.railway.com/volumes/reference)
3. In **Variables**, configure the runtime settings below. Generate the shared DJ credential privately with a password manager or `openssl rand -hex 32`. Give it only to the DJ. Rotation takes effect on service restart and invalidates existing sessions.
4. Use the root **Dockerfile**. Leave build and start overrides empty. Docker installs locked dependencies, builds both projects and starts `node dist/server.js` in /app/backend. Set the service healthcheck path to **/api/health**. Keep one replica. [Railway Dockerfile builds](https://docs.railway.com/builds/dockerfiles)
5. Apply the staged changes and deploy when authorized. Verify the logs show SQLite initialization and the assigned listening port. Under **Settings → Networking → Public Networking**, choose **Generate Domain** and open the HTTPS URL. Route to the service's assigned PORT if prompted. [Railway public networking](https://docs.railway.com/networking/public-networking)

| Variable | Railway value | Purpose |
| --- | --- | --- |
| NODE_ENV | production (image default) | Serve built assets and issue Secure cookies |
| DATABASE_PATH | /data/dropvote.db (image default) | SQLite file on the attached volume |
| DJ_SECRET | Unique random credential of at least 32 characters | Missing or short values disable DJ login while public actions remain available |
| PORT | Supplied by Railway | Express binds 0.0.0.0 on this port |
| TRUST_RAILWAY_EDGE | 1 for Railway HTTP ingress only | Use the edge-supplied X-Real-IP for limits. Leave unset locally or when clients can reach the origin directly |

The browser calls relative /api paths. All credentials are runtime server settings. Railway documents its client IP header in the [HTTP ingress specification](https://docs.railway.com/networking/public-networking/specs-and-limits).

## Upgrade an existing V1 volume

Keep the existing DATABASE_PATH and volume attached. Before rollout, take a consistent SQLite backup using SQLite backup tooling or a snapshot with the writer stopped. Validate the upgrade on a disposable copy. Startup acquires a write transaction, creates the rooms table and default room, associates existing songs with it, builds room-scoped indexes, and checks foreign keys before commit. Existing IDs, votes, timestamps, played flags and the song ID sequence are preserved. Repeated starts reuse the same default room and code.

Keep one instance for both SQLite and in-process stream delivery. Rolling back to a V1 binary against the upgraded database would expose queues through unscoped V1 queries. For rollback, restore the pre-upgrade backup with the service stopped and account for writes made since that backup.

## Verify the live service

- Open /dj directly, create two rooms, and open each /room/:code link in a fresh tab. Refresh both deep links. Each should load the app, while an unknown /api/rooms/:code should return a JSON 404.
- Verify queue-updated arrives only in the affected room. Close one room and confirm its viewers receive room-closed, its writes return 410, and the other room still accepts votes. Confirm stream delivery over the public HTTPS domain, including reconnect after a service restart. See the [event stream contract](ROOMS.md).
- In a private browser window, load the homepage and /api/health. Request a distinctive song, vote, and confirm a second browser shows it in the same room after the queue refresh.
- Repeat the request. The API should return 409. Visitor rows should have only voting controls. An anonymous DELETE or played request should return 401.
- Log in using the DJ credential over HTTPS. Verify the session cookie is HttpOnly, Secure and SameSite=Strict. Mark a test request played, then delete another test request. Log out and confirm management controls disappear.
- Leave one distinctive song active, note its ID and votes from /api/songs, then restart the service with the same volume attached. Verify both values survive and the DJ must log in again. Keep a recoverable backup before replacing or moving a production volume.

Each IP gets 300 API requests per minute, including at most 20 submission attempts and 30 vote attempts per minute. DJ login allows five attempts per 15 minutes. A 429 response supplies Retry-After in seconds. Shared networks share these budgets, and changing IPs can bypass a per-IP vote limit. The authenticated routes require a custom action header and use same-origin requests without CORS grants. Preserve that boundary if adding another client. [OWASP CSRF guidance](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

## Local development and verification

Use Node.js 26. From the root, copy the example only if a local settings file does not exist, then edit backend/.env to enable DJ login.

```sh
cp -n .env.example backend/.env
(cd backend && npm ci && npm run dev)
# In another terminal
(cd frontend && npm ci && npm run dev)
```

Open http://localhost:5173. Vite proxies /api to the local backend on port 3009. Production uses the same paths directly through Express.

```sh
(cd frontend && npm run lint && npm run build)
(cd backend && npm run typecheck && npm run build && npm test)
sh backend/tests/container-smoke.sh
```

The HTTP suite creates temporary database directories. The Docker check builds a local image, serves the compiled page and its JavaScript, creates a disposable volume, and checks a song survives container replacement. It removes the test containers and volume and keeps the local image.
