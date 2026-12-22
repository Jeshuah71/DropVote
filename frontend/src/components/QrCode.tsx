import { useMemo } from 'react'
import { makeQr, qrPath } from './qr'

interface QrCodeProps {
  value: string
  label: string
  className?: string
}

// Crisp, scalable QR code rendered as SVG (dark ink on white, quiet zone included)
export function QrCode({ value, label, className = '' }: QrCodeProps) {
  const { size, d } = useMemo(() => {
    const matrix = makeQr(value)
    return { size: matrix.size + 8, d: qrPath(matrix, 4) }
  }, [value])

  return (
    <svg
      className={`qr ${className}`}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#0f0b26" />
    </svg>
  )
}
