import { useRef } from 'react'
import { ChevronUp, Check, Trash2, Crown, Plus } from 'lucide-react'
import type { Song } from '../api'
import { SongArt } from './SongArt'
import { useFlip } from './useFlip'

interface QueueProps {
  isDJ: boolean
  songs: Song[]
  bump: { id: number; count: number } | null
  onVote: (song: Song) => void
  onPlayed: (id: number) => void
  onDelete: (id: number) => void
  onRequestFirst: () => void
}

export function Queue({ isDJ, songs, bump, onVote, onPlayed, onDelete, onRequestFirst }: QueueProps) {
  const listRef = useRef<HTMLOListElement>(null)
  useFlip(listRef, songs)

  if (songs.length === 0) {
    return (
      <div className="empty">
        <div className="empty__visual" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ animationDelay: `${i * 90}ms` }} />
          ))}
        </div>
        <h3 className="empty__title">The queue is quiet</h3>
        <p className="empty__text">
          No requests yet. Add the first track and it will appear here, ready for votes.
        </p>
        <button type="button" className="btn btn--soft" onClick={onRequestFirst}>
          <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
          Request the first song
        </button>
      </div>
    )
  }

  const hasLeader = songs[0].votes > 0

  return (
    <ol className="queue" ref={listRef}>
      {songs.map((song, index) => {
        const isTop = index === 0
        const voteWord = song.votes === 1 ? 'vote' : 'votes'
        const isBumped = bump?.id === song.id
        const bumpKey = isBumped ? bump?.count : 0

        return (
          <li
            key={song.id}
            data-flip-key={song.id}
            className={`track${isTop ? ' track--top' : ''}`}
          >
            <span className="track__rank">
              <span className="sr-only">Rank </span>
              {String(index + 1).padStart(2, '0')}
            </span>

            <SongArt title={song.title} artist={song.artist} className="track__art" />

            <div className="track__info">
              {isTop && (
                <span className="track__badge">
                  {hasLeader ? (
                    <>
                      <Crown size={12} strokeWidth={2.4} aria-hidden="true" /> Top request
                    </>
                  ) : (
                    'Up next'
                  )}
                </span>
              )}
              <h3 className="track__title" title={song.title}>
                {song.title}
              </h3>
              <p className="track__artist" title={song.artist}>
                {song.artist}
              </p>
            </div>

            <div className="track__actions">
              {isDJ && <div className="track__dj" role="group" aria-label={`DJ controls for ${song.title}`}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onPlayed(song.id)}
                  aria-label={`Mark ${song.title} as played`}
                  data-tip="Mark as played"
                >
                  <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn--danger"
                  onClick={() => onDelete(song.id)}
                  aria-label={`Delete ${song.title}`}
                  data-tip="Delete"
                >
                  <Trash2 size={16} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>}

              <button
                type="button"
                className={`vote${isBumped ? ' vote--bumped' : ''}`}
                onClick={() => onVote(song)}
                aria-label={`Vote for ${song.title} by ${song.artist}. ${song.votes} ${voteWord}.`}
              >
                <ChevronUp className="vote__icon" size={18} strokeWidth={2.6} aria-hidden="true" />
                <span className="vote__count" key={`c${bumpKey}`}>
                  {song.votes}
                </span>
                <span className="vote__plus" key={`p${bumpKey}`} aria-hidden="true">
                  +1
                </span>
              </button>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
