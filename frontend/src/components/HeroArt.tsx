// Abstract hero artwork: a record's grooves, a rising drop and a waveform.
// Decorative only.

export function HeroArt() {
  // A fixed, hand-tuned waveform so the artwork never changes between renders
  const levels = [22, 38, 30, 54, 70, 46, 82, 64, 92, 58, 74, 40, 62, 34, 48, 26, 36, 20]

  return (
    <div className="hero-art" aria-hidden="true">
      <svg className="hero-art__rings" viewBox="0 0 400 400" focusable="false">
        <defs>
          <radialGradient id="hero-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.28" />
            <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="200" r="200" fill="url(#hero-glow)" />
        {[176, 150, 124, 98, 72].map((radius, i) => (
          <circle
            key={radius}
            cx="200"
            cy="200"
            r={radius}
            fill="none"
            stroke={i === 1 ? '#7C3AED' : '#C4B5FD'}
            strokeWidth={i === 1 ? 2 : 1}
            strokeDasharray={i % 2 ? '2 8' : undefined}
            opacity={i === 1 ? 0.9 : 0.7}
          />
        ))}
        <circle cx="200" cy="200" r="40" fill="#1E1B4B" />
        <circle cx="200" cy="200" r="12" fill="#F5F3FF" />
        <circle cx="326" cy="95" r="9" fill="#7C3AED" />
        <circle cx="78" cy="300" r="5" fill="#A78BFA" />
      </svg>

      <div className="hero-art__wave">
        {levels.map((level, i) => (
          <span
            key={i}
            className="hero-art__bar"
            style={{ height: `${level}%`, animationDelay: `${-(i * 173) % 1400}ms` }}
          />
        ))}
      </div>
    </div>
  )
}
