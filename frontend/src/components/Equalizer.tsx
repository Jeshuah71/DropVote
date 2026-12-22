// Decorative animated equalizer. Purely visual: it does not reflect audio.

interface EqualizerProps {
  bars?: number
  className?: string
}

export function Equalizer({ bars = 5, className = '' }: EqualizerProps) {
  return (
    <span className={`eq ${className}`} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className="eq__bar" style={{ animationDelay: `${(i * 137) % 900 * -1}ms` }} />
      ))}
    </span>
  )
}
