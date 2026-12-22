// DropVote brand mark: an upward drop (a vote, and a drop in the track)
// holding three equalizer bars. Kept in sync with public/favicon.svg.

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="9" fill="#5B21B6" />
      <rect width="32" height="32" rx="9" fill="url(#dv-mark-sheen)" />
      <path
        d="M16 4.5C16 4.5 7.5 13.6 7.5 19.4a8.5 8.5 0 0 0 17 0C24.5 13.6 16 4.5 16 4.5Z"
        fill="#fff"
      />
      <rect x="11.6" y="18.2" width="2.2" height="6" rx="1.1" fill="#6D28D9" />
      <rect x="14.9" y="14.2" width="2.2" height="10" rx="1.1" fill="#6D28D9" />
      <rect x="18.2" y="16.6" width="2.2" height="7.6" rx="1.1" fill="#6D28D9" />
      <defs>
        <linearGradient id="dv-mark-sheen" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#5B21B6" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo__word">
        Drop<span className="logo__accent">Vote</span>
      </span>
    </span>
  )
}
