import { useId } from 'react'

// Original, deterministic cover art. The same title and artist always
// produce the same artwork, so a song keeps its look across reloads.

const PALETTES: [string, string, string, string][] = [
  // [primary, accent, light, deep]
  ['#6D28D9', '#C4B5FD', '#F5F3FF', '#1E1B4B'],
  ['#7C3AED', '#F0ABFC', '#FDF4FF', '#2E1065'],
  ['#4F46E5', '#A5B4FC', '#EEF2FF', '#0F0B26'],
  ['#9333EA', '#FCD34D', '#FAF5FF', '#3B0764'],
  ['#5B21B6', '#67E8F9', '#F5F3FF', '#0F0B26'],
  ['#C026D3', '#DDD6FE', '#FDF4FF', '#1E1B4B'],
  ['#1E1B4B', '#A855F7', '#EDE9FE', '#8B5CF6'],
  ['#8B5CF6', '#FDA4AF', '#FFF1F2', '#2E1065'],
]

// FNV-1a: a small, stable string hash
function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// mulberry32: a seeded pseudo-random number generator
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface SongArtProps {
  title: string
  artist: string
  className?: string
}

export function SongArt({ title, artist, className = '' }: SongArtProps) {
  const gradientId = `art${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const seed = hash(`${title.trim().toLowerCase()}|${artist.trim().toLowerCase()}`)
  const rand = seeded(seed)
  const [primary, accent, light, deep] = PALETTES[seed % PALETTES.length]
  const pattern = Math.floor(rand() * 6)
  const r = (min: number, max: number) => min + rand() * (max - min)

  let shapes: React.ReactNode

  switch (pattern) {
    // Concentric rings, like grooves on a record
    case 0: {
      const cx = r(20, 80)
      const cy = r(20, 80)
      shapes = (
        <>
          <rect width="100" height="100" fill={primary} />
          {[70, 56, 42, 28, 14].map((radius, i) => (
            <circle
              key={radius}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={i % 2 ? light : accent}
              strokeOpacity={i % 2 ? 0.35 : 0.9}
              strokeWidth={r(3, 7)}
            />
          ))}
          <circle cx={cx} cy={cy} r="5" fill={light} />
        </>
      )
      break
    }
    // Equalizer columns
    case 1: {
      const count = 7
      shapes = (
        <>
          <rect width="100" height="100" fill={deep} />
          {Array.from({ length: count }, (_, i) => {
            const h = r(18, 78)
            return (
              <rect
                key={i}
                x={9 + i * 12}
                y={88 - h}
                width="7"
                height={h}
                rx="3.5"
                fill={`url(#${gradientId})`}
              />
            )
          })}
        </>
      )
      break
    }
    // Stacked waveforms
    case 2: {
      const amp = r(6, 14)
      const freq = r(1.5, 3)
      const phase = r(0, Math.PI * 2)
      const wave = (offset: number) => {
        let d = `M 0 ${offset}`
        for (let x = 0; x <= 100; x += 4) {
          d += ` L ${x} ${offset + Math.sin((x / 100) * Math.PI * 2 * freq + phase + offset / 12) * amp}`
        }
        return d
      }
      shapes = (
        <>
          <rect width="100" height="100" fill={light} />
          {[22, 40, 58, 76].map((y, i) => (
            <path
              key={y}
              d={wave(y)}
              fill="none"
              stroke={i % 2 ? accent : primary}
              strokeWidth={i % 2 ? 5 : 6}
              strokeLinecap="round"
            />
          ))}
        </>
      )
      break
    }
    // Orbiting circles
    case 3: {
      shapes = (
        <>
          <rect width="100" height="100" fill={primary} />
          <circle cx={r(30, 70)} cy={r(55, 80)} r={r(34, 46)} fill={accent} opacity="0.9" />
          <circle cx={r(20, 80)} cy={r(15, 40)} r={r(10, 18)} fill={light} />
          <circle cx={r(10, 90)} cy={r(10, 90)} r={r(4, 8)} fill={deep} />
        </>
      )
      break
    }
    // Dot matrix
    case 4: {
      const dots: React.ReactNode[] = []
      for (let y = 0; y < 6; y++) {
        for (let x = 0; x < 6; x++) {
          const size = r(1.2, 6.5)
          dots.push(
            <circle
              key={`${x}-${y}`}
              cx={10 + x * 16}
              cy={10 + y * 16}
              r={size}
              fill={size > 4.5 ? accent : light}
              opacity={size > 4.5 ? 1 : 0.55}
            />,
          )
        }
      }
      shapes = (
        <>
          <rect width="100" height="100" fill={deep} />
          {dots}
        </>
      )
      break
    }
    // Diagonal light bands
    default: {
      const angle = Math.round(r(-60, 60))
      shapes = (
        <>
          <rect width="100" height="100" fill={accent} />
          <g transform={`rotate(${angle} 50 50)`}>
            {[-40, -10, 20, 50, 80, 110].map((x, i) => (
              <rect
                key={x}
                x={x}
                y="-40"
                width={r(10, 20)}
                height="180"
                fill={i % 2 ? primary : deep}
                opacity={i % 2 ? 1 : 0.85}
              />
            ))}
          </g>
        </>
      )
    }
  }

  return (
    <span className={`song-art ${className}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" focusable="false">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor={primary} />
            <stop offset="1" stopColor={accent} />
          </linearGradient>
        </defs>
        {shapes}
      </svg>
    </span>
  )
}
