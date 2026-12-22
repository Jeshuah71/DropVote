import type { Song } from '../api'

// Summary figures computed only from the songs returned by the API

export function StatsStrip({ songs }: { songs: Song[] }) {
  const totalVotes = songs.reduce((sum, song) => sum + song.votes, 0)
  const maxVotes = songs.reduce((max, song) => Math.max(max, song.votes), 0)
  const leaders = maxVotes > 0 ? songs.filter((song) => song.votes === maxVotes) : []
  const leader = leaders[0]

  return (
    <dl className="stats" aria-label="Queue summary">
      <div className="stats__item">
        <dt>Songs in queue</dt>
        <dd className="stats__value">{songs.length}</dd>
      </div>
      <div className="stats__item">
        <dt>Total votes</dt>
        <dd className="stats__value">{totalVotes}</dd>
      </div>
      <div className="stats__item stats__item--wide">
        <dt>Highest voted</dt>
        {leader ? (
          <dd className="stats__leader">
            <span className="stats__leader-title" title={`${leader.title} by ${leader.artist}`}>
              {leader.title}
            </span>
            <span className="stats__leader-meta">
              {leader.artist} · {maxVotes} {maxVotes === 1 ? 'vote' : 'votes'}
              {leaders.length > 1 && ` · tied with ${leaders.length - 1} more`}
            </span>
          </dd>
        ) : (
          <dd className="stats__leader stats__leader--empty">
            {songs.length ? 'No votes yet' : 'Nothing requested yet'}
          </dd>
        )}
      </div>
    </dl>
  )
}
