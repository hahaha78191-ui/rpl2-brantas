<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  complete: []
}>()

type ScopePhase = 'right' | 'left' | 'lock'

const canvasRef = ref<HTMLCanvasElement | null>(null)
const phase = ref<ScopePhase>('right')
const zoomLabel = ref('2.4x')
let rafId = 0
let removeResizeListener: (() => void) | null = null

interface DustPuff {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  life: number
}

/**
 * Draws an articulated, high-contrast running figure facing +1 (right) or -1 (left).
 */
function drawRunner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  stridePhase: number,
  scale: number,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(dir * scale, scale)

  const legA = Math.sin(stridePhase) * 0.9
  const legB = Math.sin(stridePhase + Math.PI) * 0.9
  const armA = Math.sin(stridePhase + Math.PI) * 0.8
  const armB = Math.sin(stridePhase) * 0.8
  const bounce = Math.abs(Math.cos(stridePhase)) * 6

  ctx.translate(0, -bounce)

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'
  ctx.beginPath()
  ctx.ellipse(0, 4 + bounce, 26, 7, 0, 0, Math.PI * 2)
  ctx.fill()

  const drawLimb = (
    ox: number,
    oy: number,
    a1: number,
    l1: number,
    a2Offset: number,
    l2: number,
    width: number,
    color: string,
  ) => {
    const kx = ox + Math.sin(a1) * l1
    const ky = oy + Math.cos(a1) * l1
    const fx = kx + Math.sin(a1 + a2Offset) * l2
    const fy = ky + Math.cos(a1 + a2Offset) * l2

    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.lineTo(kx, ky)
    ctx.lineTo(fx, fy)
    ctx.stroke()
  }

  // Back arm & back leg
  drawLimb(4, -46, armB, 18, 0.95, 16, 7.5, '#ea580c')
  drawLimb(0, -24, legB, 21, -0.78, 21, 9.5, '#1e293b')

  // Torso (bright orange-red jersey for high contrast against blue sky & green ground)
  ctx.save()
  ctx.rotate(0.24)
  ctx.fillStyle = '#f97316'
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.roundRect(-10, -58, 20, 36, 7)
  ctx.fill()
  ctx.stroke()

  // Number bib
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(-6, -47, 13, 12)
  ctx.restore()

  // Head
  ctx.fillStyle = '#fde68a'
  ctx.strokeStyle = '#0f172a'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(9, -68, 10.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // Hair & red headband
  ctx.fillStyle = '#0f172a'
  ctx.beginPath()
  ctx.arc(8, -71, 10.5, Math.PI * 0.95, Math.PI * 2.05)
  ctx.fill()
  ctx.fillStyle = '#ef4444'
  ctx.fillRect(-2, -72, 20, 4)

  // Front leg & front arm
  drawLimb(0, -24, legA, 21, -0.78, 21, 10, '#0f172a')
  drawLimb(4, -46, armA, 18, 0.95, 16, 8, '#fb923c')

  ctx.restore()
}

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  let width = window.innerWidth
  let height = window.innerHeight
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  const resize = () => {
    width = window.innerWidth
    height = window.innerHeight
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }
  resize()
  window.addEventListener('resize', resize)
  removeResizeListener = () => window.removeEventListener('resize', resize)

  const dusts: DustPuff[] = []
  let startTime: number | null = null
  let lastDustTime = 0

  const render = (ts: number) => {
    if (startTime === null) startTime = ts
    const elapsed = ts - startTime

    // World coordinates centered around (0, 0):
    // Ground horizon is at y = 55 so runner stands right in the center of the binocular lenses!
    const groundY = 55

    let runnerWorldX = 0
    let dir: 1 | -1 = 1
    let camPanX = 0
    let camZoom = 1

    if (elapsed < 1350) {
      phase.value = 'right'
      const t = elapsed / 1350
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
      runnerWorldX = -260 + ease * 520
      dir = 1
      // Camera pans right and zooms in while tracking runner
      camPanX = runnerWorldX * 0.82
      camZoom = 1.0 + Math.sin(t * Math.PI) * 0.45 + t * 0.25
    } else if (elapsed < 2700) {
      phase.value = 'left'
      const t = (elapsed - 1350) / 1350
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
      runnerWorldX = 260 - ease * 520
      dir = -1
      // Camera pans left and zooms in/out while tracking runner
      camPanX = runnerWorldX * 0.82
      camZoom = 1.25 + Math.sin(t * Math.PI) * 0.55
    } else if (elapsed < 3550) {
      phase.value = 'lock'
      const t = (elapsed - 2700) / 850
      runnerWorldX = -260 + t * 260
      dir = 1
      camPanX = runnerWorldX * 0.92
      camZoom = 1.3 + t * 0.75
    } else {
      emit('complete')
      return
    }

    zoomLabel.value = `${(camZoom * 2.4).toFixed(1)}x`

    if (elapsed - lastDustTime > 55) {
      lastDustTime = elapsed
      dusts.push({
        x: runnerWorldX - dir * 18,
        y: groundY + 6,
        vx: -dir * (1.2 + Math.random() * 1.8),
        vy: -0.4 - Math.random() * 1.1,
        r: 4 + Math.random() * 6,
        life: 1,
      })
    }

    ctx.clearRect(0, 0, width, height)

    const lensRadius = Math.min(width * 0.27, height * 0.38, 250)
    const offset = lensRadius * 0.72
    const leftCx = width / 2 - offset
    const rightCx = width / 2 + offset
    const cy = height / 2

    // Fill outer binocular frame
    ctx.fillStyle = '#030508'
    ctx.fillRect(0, 0, width, height)

    // --- CLIP TO UNION OF TWO BINOCULAR LENSES ---
    ctx.save()
    ctx.beginPath()
    ctx.arc(leftCx, cy, lensRadius, 0, Math.PI * 2)
    ctx.moveTo(rightCx + lensRadius, cy)
    ctx.arc(rightCx, cy, lensRadius, 0, Math.PI * 2)
    ctx.clip()

    // --- WORLD SPACE (centered at screen middle, panned & zoomed) ---
    ctx.save()
    ctx.translate(width / 2, height / 2)
    ctx.scale(camZoom, camZoom)
    ctx.translate(-camPanX, 0)

    // Bright Blue Sky
    const skyGrad = ctx.createLinearGradient(0, -500, 0, groundY)
    skyGrad.addColorStop(0, '#0284c7')
    skyGrad.addColorStop(0.55, '#38bdf8')
    skyGrad.addColorStop(1, '#bae6fd')
    ctx.fillStyle = skyGrad
    ctx.fillRect(-1600, -700, 3200, 700 + groundY)

    // Fluffy white clouds (makes left/right panning super clear)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
    for (const [cx, cyCloud, r] of [
      [-480, -110, 36],
      [-440, -120, 44],
      [-400, -108, 32],
      [-120, -135, 38],
      [-75, -145, 48],
      [-30, -132, 34],
      [220, -105, 36],
      [265, -118, 46],
      [310, -105, 32],
      [540, -130, 40],
      [590, -140, 48],
    ]) {
      ctx.beginPath()
      ctx.arc(cx!, cyCloud!, r!, 0, Math.PI * 2)
      ctx.fill()
    }

    // Green Ground / Grass
    const groundGrad = ctx.createLinearGradient(0, groundY, 0, 500)
    groundGrad.addColorStop(0, '#22c55e')
    groundGrad.addColorStop(0.35, '#16a34a')
    groundGrad.addColorStop(1, '#15803d')
    ctx.fillStyle = groundGrad
    ctx.fillRect(-1600, groundY, 3200, 700)

    // White track line & distance markers on the green field
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.moveTo(-1600, groundY + 18)
    ctx.lineTo(1600, groundY + 18)
    ctx.stroke()

    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 12px monospace'
    for (let mx = -720; mx <= 720; mx += 120) {
      ctx.fillRect(mx, groundY - 12, 3, 12)
      ctx.fillText(`${mx + 720}m`, mx - 12, groundY - 18)
    }

    // Running dust puffs
    for (let i = dusts.length - 1; i >= 0; i--) {
      const d = dusts[i]!
      d.x += d.vx
      d.y += d.vy
      d.r += 0.35
      d.life -= 0.032
      if (d.life <= 0) {
        dusts.splice(i, 1)
        continue
      }
      ctx.globalAlpha = d.life * 0.65
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // Running person standing right on the green ground
    drawRunner(ctx, runnerWorldX, groundY + 14, dir, elapsed * 0.022, 1.08)

    ctx.restore() // restore world transform

    // Subtle optical lens rim & glare inside clipped lenses
    for (const lx of [leftCx, rightCx]) {
      const rim = ctx.createRadialGradient(lx, cy, lensRadius * 0.78, lx, cy, lensRadius)
      rim.addColorStop(0, 'rgba(56, 189, 248, 0)')
      rim.addColorStop(0.85, 'rgba(56, 189, 248, 0.08)')
      rim.addColorStop(1, 'rgba(3, 5, 8, 0.65)')
      ctx.fillStyle = rim
      ctx.beginPath()
      ctx.arc(lx, cy, lensRadius, 0, Math.PI * 2)
      ctx.fill()
    }

    // Center crosshair
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(width / 2 - 22, cy)
    ctx.lineTo(width / 2 - 6, cy)
    ctx.moveTo(width / 2 + 6, cy)
    ctx.lineTo(width / 2 + 22, cy)
    ctx.moveTo(width / 2, cy - 22)
    ctx.lineTo(width / 2, cy - 6)
    ctx.moveTo(width / 2, cy + 6)
    ctx.lineTo(width / 2, cy + 22)
    ctx.stroke()

    ctx.restore() // restore binocular clip

    // Outer lens rim highlight
    ctx.save()
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)'
    ctx.lineWidth = 2.5
    for (const lx of [leftCx, rightCx]) {
      ctx.beginPath()
      ctx.arc(lx, cy, lensRadius, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()

    if (elapsed > 3250) {
      const fade = (elapsed - 3250) / 300
      ctx.fillStyle = `rgba(3, 5, 8, ${Math.min(1, fade)})`
      ctx.fillRect(0, 0, width, height)
    }

    rafId = requestAnimationFrame(render)
  }

  rafId = requestAnimationFrame(render)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
  removeResizeListener?.()
})
</script>

<template>
  <div class="arkana-intro-wrap">
    <canvas ref="canvasRef" class="arkana-intro-canvas"></canvas>

    <div class="scope-hud-top">
      <span class="scope-chip">OPTICAL BINOCULAR · ZOOM {{ zoomLabel }}</span>
      <span class="scope-chip" :class="{ active: phase === 'lock' }">
        <template v-if="phase === 'right'">PANNING RIGHT →</template>
        <template v-else-if="phase === 'left'">← PANNING LEFT</template>
        <template v-else>TARGET LOCKED</template>
      </span>
    </div>
  </div>
</template>

<style scoped>
.arkana-intro-wrap {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #030508;
}

.arkana-intro-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.scope-hud-top {
  position: absolute;
  top: 26px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 10px;
  pointer-events: none;
}

.scope-chip {
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(10, 15, 28, 0.8);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #bae6fd;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  white-space: nowrap;
}

.scope-chip.active {
  background: rgba(2, 132, 199, 0.65);
  color: #ffffff;
  border-color: #7dd3fc;
}
</style>
