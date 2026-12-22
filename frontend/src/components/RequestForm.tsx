import type { FormEvent, RefObject } from 'react'
import { Music2, Mic2, ArrowUpRight, LoaderCircle } from 'lucide-react'

interface RequestFormProps {
  title: string
  artist: string
  submitting: boolean
  titleRef: RefObject<HTMLInputElement | null>
  onTitleChange: (value: string) => void
  onArtistChange: (value: string) => void
  onSubmit: (event: FormEvent) => void
}

export function RequestForm({
  title,
  artist,
  submitting,
  titleRef,
  onTitleChange,
  onArtistChange,
  onSubmit,
}: RequestFormProps) {
  return (
    <form className="request" onSubmit={onSubmit}>
      <div className="request__fields">
        <div className="field">
          <label htmlFor="song-title" className="field__label">
            Song title
          </label>
          <div className="field__control">
            <Music2 className="field__icon" size={17} aria-hidden="true" />
            <input
              id="song-title"
              ref={titleRef}
              className="field__input"
              placeholder="e.g. Midnight Circuit"
              autoComplete="off"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              maxLength={160}
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="song-artist" className="field__label">
            Artist
          </label>
          <div className="field__control">
            <Mic2 className="field__icon" size={17} aria-hidden="true" />
            <input
              id="song-artist"
              className="field__input"
              placeholder="e.g. Nova Lane"
              autoComplete="off"
              value={artist}
              onChange={(e) => onArtistChange(e.target.value)}
              maxLength={160}
              required
            />
          </div>
        </div>
      </div>

      <button type="submit" className="btn btn--primary request__submit" disabled={submitting}>
        {submitting ? (
          <>
            <LoaderCircle className="spin" size={18} aria-hidden="true" />
            Sending request
          </>
        ) : (
          <>
            Request Song
            <ArrowUpRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  )
}
