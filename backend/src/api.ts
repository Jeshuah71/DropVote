// Backend URL
const API_URL = '/api'

// Define the structure of a song
export interface Song {
  id: number
  title: string
  artist: string
  votes: number
  played: number
  created_at: string
}

// Retrieve songs from the backend
export async function getSongs(): Promise<Song[]> {

  // Send an HTTP GET request
  const response = await fetch(`${API_URL}/songs`)

  // Check for errors
  if (!response.ok) {
    throw new Error('Failed to retrieve songs')
  }

  // Convert JSON into JavaScript objects
  return response.json()
}
