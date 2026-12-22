import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { mkdirSync, accessSync, constants } from 'node:fs'
import { dirname } from 'node:path'

const path = process.env.DATABASE_PATH ?? (process.env.NODE_ENV === 'production' ? '/data/dropvote.db' : 'dropvote.db')
mkdirSync(dirname(path), { recursive: true })
accessSync(dirname(path), constants.W_OK)
export const db = new DatabaseSync(path)
export const defaultRoomId = 1

export function createRoom(name: string) {
  const insert = db.prepare('INSERT INTO rooms (code, name) VALUES (?, ?) ON CONFLICT(code) DO NOTHING RETURNING *')
  for (;;) {
    const code = randomBytes(10).toString('hex').toUpperCase()
    const room = insert.get(code, name)
    if (room) return room
  }
}

// SQLite requires FK checks off to add a REFERENCES column with a non-null
// default to an existing table. Validate all references before committing.
db.exec('PRAGMA foreign_keys = OFF')
db.exec('BEGIN IMMEDIATE')
try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS songs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      artist TEXT NOT NULL,
      votes INTEGER NOT NULL DEFAULT 0,
      played INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `)
  if (!db.prepare('SELECT id FROM rooms WHERE id = ?').get(defaultRoomId)) {
    createRoom('Default room')
  }
  if (!db.prepare('PRAGMA table_info(songs)').all().some(column => column.name === 'room_id')) {
    db.exec('ALTER TABLE songs ADD COLUMN room_id INTEGER NOT NULL DEFAULT 1 REFERENCES rooms(id)')
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS songs_queue ON songs(room_id, votes DESC, id ASC) WHERE played = 0;
    CREATE INDEX IF NOT EXISTS songs_active_title ON songs(room_id, title COLLATE NOCASE, artist COLLATE NOCASE) WHERE played = 0
  `)
  if (db.prepare('PRAGMA foreign_key_check').get()) throw Error('Invalid database references')
  db.exec('COMMIT')
} catch (error) {
  db.exec('ROLLBACK')
  throw error
} finally {
  db.exec('PRAGMA foreign_keys = ON')
}
console.log('Database connected successfully')
