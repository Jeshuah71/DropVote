# Archived engineering review of the local MVP

This review describes the original learning project. The server startup fix and production preparation have since landed in the workspace. Use the [deployment guide](DEPLOYMENT.md) for current configuration.

## Local MVP assessment

The client's five song operations match the routes, methods, JSON fields and success codes. The health route reports process liveness. Startup initializes SQLite before listening. Each vote increments the stored counter in one guarded UPDATE, which avoids a read/modify/write race. Mark-played uses the same active-row guard. Both check the affected-row count. User values and IDs are bound parameters and queue ordering is fixed SQL.

Creation validates both strings before trimming. ID validation rejects nonpositive and unsafe integers, but JavaScript numeric conversion also accepts alternate spellings such as 1e0 for ID 1. Decimal-only syntax would be an optional stricter contract. Domain errors have JSON bodies. Malformed JSON and unexpected database exceptions go through Express's default error handler, so clients cannot assume every error body is JSON. The current client checks HTTP success before parsing.

The backend passes its strict TypeScript check. The schema lives in database.ts, middleware and listening in server.ts, and route validation and SQL in routes.ts. This split is adequate for six endpoints. backend/src/types.ts is empty and backend/src/api.ts duplicates browser-side retrieval code outside the server request path. Removing unused code is optional.

## Confirmed startup defect

Express 5 passes listener errors to the listen callback. The current callback ignores its argument and prints a success message even when binding fails, for example when port 3009 is occupied. Apply this minimal change in backend/src/server.ts.

```diff
-app.listen(PORT, () => {
+app.listen(PORT, (error) => {
+  if (error) {
+    console.error(error)
+    process.exitCode = 1
+    return
+  }
   console.log(`Server running at http://localhost:${PORT}`)
 })
```

The HTTP suite deliberately uses an available port. This finding comes from reviewing the installed Express listener implementation and the application callback.

## Before deployment

The literal browser API address points to each visitor's own machine. The fixed CORS origin also prevents a hosted frontend from reading responses. A change of working directory silently selects a different database. The following proposed substitutions preserve local defaults while making those settings explicit. Set the Vite variable at build time and the server variables at runtime.

```diff
--- frontend/src/api.ts
+++ frontend/src/api.ts
-const API_URL = 'http://localhost:3009/api'
+const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3009/api'
--- backend/src/server.ts
+++ backend/src/server.ts
-const PORT = 3009
+const PORT = Number(process.env.PORT ?? 3009)
-  origin: 'http://localhost:5173'
+  origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173'
--- backend/src/database.ts
+++ backend/src/database.ts
-export const db = new DatabaseSync('dropvote.db')
+export const db = new DatabaseSync(process.env.DATABASE_PATH ?? 'dropvote.db')
```

Use the public HTTPS API base including /api, the exact HTTPS browser origin, and an absolute database filename on the mounted volume. CORS controls browser response access. DJ authorization requires server-side identity and permission checks on played and delete. The local MVP has neither.

## Optional improvements

Define duplicate-request and repeat-vote policies before adding constraints. Rapid actions can also start overlapping queue fetches in the client, allowing an older response to overwrite a newer view. Serializing refreshes or ignoring superseded responses would address this UI risk. Consider JSON error middleware if additional API clients need a uniform error format, and schema migrations when the first schema change is introduced.
