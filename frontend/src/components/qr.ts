import qrcode from 'qrcode-generator'

// QR codes are generated locally. Event links never leave the browser.

export interface QrMatrix {
  size: number
  isDark: (row: number, col: number) => boolean
}

export function makeQr(text: string): QrMatrix {
  const qr = qrcode(0, 'M')
  qr.addData(text, 'Byte')
  qr.make()
  return { size: qr.getModuleCount(), isDark: (r, c) => qr.isDark(r, c) }
}

export function qrPath(matrix: QrMatrix, margin: number) {
  let d = ''
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (matrix.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`
    }
  }
  return d
}

// A printable PNG: QR code with the event name and code underneath
export async function qrPng(text: string, name: string, code: string): Promise<Blob> {
  const matrix = makeQr(text)
  const margin = 4
  const scale = Math.floor(960 / (matrix.size + margin * 2))
  const qrSize = (matrix.size + margin * 2) * scale
  const width = qrSize
  const height = qrSize + 200
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#0f0b26'
  for (let r = 0; r < matrix.size; r++) {
    for (let c = 0; c < matrix.size; c++) {
      if (matrix.isDark(r, c)) ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale)
    }
  }
  await document.fonts?.ready
  ctx.textAlign = 'center'
  ctx.fillStyle = '#0f0b26'
  ctx.font = "700 52px 'Bricolage Grotesque', system-ui, sans-serif"
  ctx.fillText(fit(ctx, name, width - 80), width / 2, qrSize + 50)
  ctx.fillStyle = '#5b21b6'
  ctx.font = "600 30px 'Geist Mono', ui-monospace, monospace"
  ctx.fillText(code, width / 2, qrSize + 110)
  ctx.fillStyle = '#625d80'
  ctx.font = "500 28px 'Geist', system-ui, sans-serif"
  ctx.fillText('Scan to request a song', width / 2, qrSize + 160)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png'),
  )
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(cut + '…').width > max) cut = cut.slice(0, -1)
  return cut + '…'
}

export async function downloadQr(text: string, name: string, code: string) {
  const blob = await qrPng(text, name, code)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `dropvote-${slug(name) || 'event'}-qr.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function slug(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
}
