import { useEffect, useRef } from 'react'

const LINE_COUNT = 18

/**
 * Smooth HTML5 Canvas animation rendering 18 delicate silver/white curved contour
 * wave lines sweeping gracefully from the mid-left edge down toward the bottom-right.
 */
export default function FlowingWaves() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    let animationFrameId = null
    let width = 0
    let height = 0

    const resize = () => {
      const parent = canvas.parentElement
      const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = Math.max(1, Math.floor(rect.width))
      height = Math.max(1, Math.floor(rect.height))
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    window.addEventListener('resize', resize)

    const startTime = performance.now()

    const draw = (now) => {
      const t = (now - startTime) * 0.00055

      ctx.clearRect(0, 0, width, height)

      // Subtle atmospheric sheen on the charcoal surface
      const bgGlow = ctx.createRadialGradient(
        width * 0.18,
        height * 0.42,
        width * 0.02,
        width * 0.35,
        height * 0.55,
        Math.max(width, height) * 0.85,
      )
      bgGlow.addColorStop(0, 'rgba(255, 255, 255, 0.035)')
      bgGlow.addColorStop(0.5, 'rgba(180, 180, 190, 0.012)')
      bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = bgGlow
      ctx.fillRect(0, 0, width, height)

      const segments = 90

      for (let i = 0; i < LINE_COUNT; i += 1) {
        const progress = i / (LINE_COUNT - 1)
        const spread = (progress - 0.5) * 2 // -1 to 1

        // Fade lines delicately toward the outer edges of the ribbon
        const edgeFade = Math.sin(progress * Math.PI)
        const alpha = 0.08 + edgeFade * 0.24

        const gradient = ctx.createLinearGradient(0, height * 0.28, width, height * 0.95)
        gradient.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.35).toFixed(3)})`)
        gradient.addColorStop(0.35, `rgba(244, 244, 245, ${alpha.toFixed(3)})`)
        gradient.addColorStop(0.75, `rgba(212, 212, 216, ${(alpha * 0.85).toFixed(3)})`)
        gradient.addColorStop(1, `rgba(161, 161, 170, ${(alpha * 0.22).toFixed(3)})`)

        ctx.beginPath()
        ctx.strokeStyle = gradient
        ctx.lineWidth = i % 5 === 0 ? 1.15 : 0.72

        for (let s = 0; s <= segments; s += 1) {
          const u = s / segments // 0 (left) -> 1 (right)
          const x = -width * 0.06 + u * width * 1.14

          // Graceful diagonal sweep from mid-left toward bottom-right
          const baseY =
            height * (0.28 + spread * 0.095) +
            Math.pow(u, 1.28) * height * (0.58 + spread * 0.08)

          // Layered harmonic contour motion
          const wave1 =
            Math.sin(u * 4.2 + t * 1.15 + i * 0.22) * (28 + progress * 24) * Math.sin(u * Math.PI)
          const wave2 =
            Math.cos(u * 6.8 - t * 0.8 + i * 0.16) * (10 + edgeFade * 14) * Math.pow(u, 0.7)
          const fan = spread * (26 + u * 64)

          const y = baseY + wave1 + wave2 + fan

          if (s === 0) {
            ctx.moveTo(x, y)
          } else {
            ctx.lineTo(x, y)
          }
        }

        ctx.stroke()
      }

      animationFrameId = window.requestAnimationFrame(draw)
    }

    animationFrameId = window.requestAnimationFrame(draw)

    return () => {
      window.removeEventListener('resize', resize)
      if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId)
      }
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
    />
  )
}
