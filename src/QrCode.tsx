import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'

/** Dark on white with a quiet zone, which phone cameras read best. */
export function QrCode({ value }: { value: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    QRCode.toCanvas(canvas.current!, value, { width: 220, margin: 2 }).catch(console.error)
  }, [value])
  return <canvas ref={canvas} width={220} height={220} role="img" aria-label="Join link as a QR code" />
}
