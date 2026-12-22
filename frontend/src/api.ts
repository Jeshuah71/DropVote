export interface Song {
  id: number
  title: string
  artist: string
  votes: number
  played: number
  created_at: string
}

export interface Room {
  id: number
  code: string
  name: string
  active: boolean
  created_at: string
}

// An API failure that keeps the HTTP status (404 unknown room, 410 closed room, 401 login)
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function request(path: string, method = 'GET', body?: unknown, dj = false, signal?: AbortSignal) {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (dj) headers['X-DropVote-Action'] = 'dj'
  const timeout = AbortSignal.timeout(8000)
  const response = await fetch('/api' + path, {
    method, headers, body: JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(result.error ?? 'Request failed', response.status)
  return result
}

export const getSongs = (): Promise<Song[]> => request('/songs')
export const addSong = (title: string, artist: string) => request('/songs', 'POST', { title, artist })
export const voteSong = (id: number) => request('/songs/' + id + '/vote', 'PATCH')
export const markAsPlayed = (id: number) => request('/songs/' + id + '/played', 'PATCH', undefined, true)
export const deleteSong = (id: number) => request('/songs/' + id, 'DELETE', undefined, true)
export const session = (): Promise<{ authenticated: boolean }> => request('/auth/session')
export const login = (secret: string) => request('/auth/login', 'POST', { secret }, true)
export const logout = () => request('/auth/logout', 'POST', undefined, true)

// ---------------------------------------------------------------- V2 rooms
const room = (code: string) => '/rooms/' + encodeURIComponent(code)

export const listRooms = (): Promise<Room[]> => request('/rooms')
export const createRoom = (name: string): Promise<Room> => request('/rooms', 'POST', { name }, true)
export const getRoom = (code: string, signal?: AbortSignal): Promise<Room> => request(room(code), 'GET', undefined, false, signal)
export const closeRoom = (code: string): Promise<Room> => request(room(code) + '/close', 'PATCH', undefined, true)
export const getRoomSongs = (code: string, signal?: AbortSignal): Promise<Song[]> => request(room(code) + '/songs', 'GET', undefined, false, signal)
export const addRoomSong = (code: string, title: string, artist: string) => request(room(code) + '/songs', 'POST', { title, artist })
export const voteRoomSong = (code: string, id: number) => request(room(code) + '/songs/' + id + '/vote', 'PATCH')
export const markRoomSongPlayed = (code: string, id: number) => request(room(code) + '/songs/' + id + '/played', 'PATCH', undefined, true)
export const deleteRoomSong = (code: string, id: number) => request(room(code) + '/songs/' + id, 'DELETE', undefined, true)
export const roomEventsUrl = (code: string) => '/api' + room(code) + '/events'

// Guest links are built from the page's own origin, never a hardcoded host
export const roomLink = (code: string) => window.location.origin + '/room/' + code
