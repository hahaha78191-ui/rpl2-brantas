<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { isLowEndDevice } from '@/utils/deviceCapabilities'

const props = withDefaults(
  defineProps<{
    imageSrc?: string
    fullName?: string
    subtitle?: string
    durationSec?: number
  }>(),
  {
    imageSrc: '',
    fullName: 'Jenny Beby Cantika',
    subtitle: 'OSIS • X SMK BRANTAS',
    durationSec: 7.5,
  },
)

const emit = defineEmits<{
  complete: []
}>()

const stageRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const lowEnd = isLowEndDevice()

interface FloatingPetal {
  x: number
  y: number
  size: number
  speedY: number
  swayAmp: number
  phase: number
  rot0: number
  rotSpeed: number
  color: string
  alpha: number
}

// ---------------------------------------------------------------------------
// Easing Helpers
// ---------------------------------------------------------------------------
function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function easeOutCubic(x: number): number {
  const t = clamp(x, 0, 1)
  return 1 - Math.pow(1 - t, 3)
}

function easeOutBack(x: number, overshoot = 1.70158): number {
  const t = clamp(x, 0, 1) - 1
  return 1 + (overshoot + 1) * t * t * t + overshoot * t * t
}

function easeInOutQuart(x: number): number {
  const t = clamp(x, 0, 1)
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2
}

function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let z = state
    z = Math.imul(z ^ (z >>> 15), z | 1)
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------------------
// Floating Petals Data (Clean Warm Editorial)
// ---------------------------------------------------------------------------
const PETAL_COLORS = ['#F28482', '#F6BD60', '#A4C3B2', '#D4A373']
const petals: FloatingPetal[] = []

function buildPetals() {
  petals.length = 0
  const rng = createRng(21202612)
  for (let i = 0; i < 24; i++) {
    petals.push({
      x: rng(),
      y: rng(),
      size: 5 + rng() * 6,
      speedY: 0.025 + rng() * 0.04,
      swayAmp: 0.015 + rng() * 0.025,
      phase: rng() * Math.PI * 2,
      rot0: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 1.4,
      color: PETAL_COLORS[i % PETAL_COLORS.length] ?? '#F28482',
      alpha: 0.28 + rng() * 0.35,
    })
  }
}

buildPetals()

// ---------------------------------------------------------------------------
// Procedural 2D Drawing Helpers
// ---------------------------------------------------------------------------
function drawSoftSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
  rot = 0,
) {
  if (alpha <= 0.01 || r <= 0.5) return
  ctx.save()
  ctx.translate(x, y)
  if (rot !== 0) ctx.rotate(rot)
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.quadraticCurveTo(0, 0, r, 0)
  ctx.quadraticCurveTo(0, 0, 0, r)
  ctx.quadraticCurveTo(0, 0, -r, 0)
  ctx.quadraticCurveTo(0, 0, 0, -r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawWarmBackgroundAndFrame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  bgGrad: CanvasGradient,
) {
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, viewW, viewH)

  // Kelopak bunga melayang lembut (tanpa teks besar di latar)
  const step = lowEnd ? 2 : 1
  ctx.save()
  for (let i = 0; i < petals.length; i += step) {
    const p = petals[i]
    if (!p) continue
    const yn = (p.y + t * p.speedY) % 1
    const xn = p.x + Math.sin(t * 1.1 + p.phase) * p.swayAmp
    ctx.save()
    ctx.translate(xn * viewW, yn * viewH)
    ctx.rotate(p.rot0 + t * p.rotSpeed)
    ctx.globalAlpha = p.alpha
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.moveTo(0, -p.size)
    ctx.quadraticCurveTo(p.size * 0.85, -p.size * 0.2, 0, p.size)
    ctx.quadraticCurveTo(-p.size * 0.85, -p.size * 0.2, 0, -p.size)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.restore()

  // Bingkai garis ganda tipis bergaya vintage editorial (#3D312E)
  const pad1 = Math.max(12, Math.min(viewW, viewH) * 0.025)
  const pad2 = pad1 + 6
  ctx.save()
  ctx.strokeStyle = 'rgba(61, 49, 46, 0.42)'
  ctx.lineWidth = 1.4
  ctx.strokeRect(pad1, pad1, viewW - pad1 * 2, viewH - pad1 * 2)
  ctx.strokeStyle = 'rgba(212, 163, 115, 0.55)'
  ctx.lineWidth = 1.0
  ctx.strokeRect(pad2, pad2, viewW - pad2 * 2, viewH - pad2 * 2)
  ctx.restore()
}

function drawBotanicalCorners(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
) {
  const growP = easeOutCubic(clamp((t - 0.15) / 1.45, 0, 1))
  if (growP <= 0.01) return

  const drawCornerBranch = (ox: number, oy: number, sx: number, sy: number) => {
    ctx.save()
    ctx.translate(ox, oy)
    ctx.scale(sx, sy)

    // Tangkai melengkung tumbuh dengan setLineDash
    const stemLen = 220
    ctx.strokeStyle = '#6B9080'
    ctx.lineWidth = 3.0
    ctx.lineCap = 'round'
    ctx.setLineDash([stemLen, stemLen])
    ctx.lineDashOffset = stemLen * (1 - growP)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(42, 72, 122, 108)
    ctx.stroke()
    ctx.setLineDash([])

    // Daun-daun simetris sage green (#A4C3B2 & #6B9080)
    const leaves = [
      { at: 0.32, x: 34, y: 42, angle: -0.9, col: '#A4C3B2' },
      { at: 0.48, x: 56, y: 66, angle: 0.5, col: '#6B9080' },
      { at: 0.66, x: 84, y: 88, angle: -0.75, col: '#A4C3B2' },
      { at: 0.82, x: 106, y: 100, angle: 0.6, col: '#6B9080' },
    ]
    for (const lf of leaves) {
      const lp = easeOutBack(clamp((growP - lf.at) / 0.25, 0, 1), 1.6)
      if (lp <= 0.01) continue
      ctx.save()
      ctx.translate(lf.x, lf.y)
      ctx.rotate(lf.angle)
      ctx.scale(lp, lp)
      ctx.fillStyle = lf.col
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(14, -12, 28, 0)
      ctx.quadraticCurveTo(14, 12, 0, 0)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    // Bunga 5-kelopak mekar di ujung tangkai (easeOutBack)
    const bloomP = easeOutBack(clamp((t - 0.85) / 0.7, 0, 1), 1.8)
    if (bloomP > 0.01) {
      ctx.save()
      ctx.translate(122, 108)
      ctx.scale(bloomP, bloomP)
      for (let i = 0; i < 5; i++) {
        ctx.save()
        ctx.rotate((i / 5) * Math.PI * 2 + Math.sin(t * 0.8) * 0.04)
        ctx.fillStyle = i % 2 === 0 ? '#F28482' : '#F6BD60'
        ctx.beginPath()
        ctx.ellipse(0, -13, 7.5, 12, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      ctx.fillStyle = '#D4A373'
      ctx.beginPath()
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    ctx.restore()
  }

  const pad = Math.max(18, Math.min(viewW, viewH) * 0.032)
  drawCornerBranch(pad, pad, 1, 1)
  drawCornerBranch(viewW - pad, viewH - pad, -1, -1)
}

function drawPastelCurtains(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
) {
  if (t > 1.7) return
  const openP = easeInOutQuart(clamp(t / 1.55, 0, 1))
  const leftX = lerp(0, -viewW * 0.62, openP)
  const rightX = lerp(0, viewW * 0.62, openP)

  // Tirai kiri (Sage Green #6B9080)
  ctx.save()
  ctx.translate(leftX, 0)
  ctx.fillStyle = '#6B9080'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(viewW * 0.56, 0)
  ctx.quadraticCurveTo(viewW * 0.46, viewH * 0.5, viewW * 0.56, viewH)
  ctx.lineTo(0, viewH)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Tirai kanan (Soft Peach #F28482)
  ctx.save()
  ctx.translate(rightX, 0)
  ctx.fillStyle = '#F28482'
  ctx.beginPath()
  ctx.moveTo(viewW, 0)
  ctx.lineTo(viewW * 0.44, 0)
  ctx.quadraticCurveTo(viewW * 0.54, viewH * 0.5, viewW * 0.44, viewH)
  ctx.lineTo(viewW, viewH)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawVinylAndBotanicalBloom(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
) {
  if (t < 1.5) return

  // Act 2 (1.6s - 3.4s): Vinyl masuk dari kiri ke tengah; Act 3-4: tetap di tengah dengan mekar bunga & cincin botani
  const enterP = easeOutCubic(clamp((t - 1.55) / 1.05, 0, 1))
  const vinylR = clamp(Math.min(viewW, viewH) * 0.22, 96, 170)

  const vx = lerp(-vinylR * 1.4, viewW * 0.5, enterP)
  const vy = viewH * 0.5

  // 2 cincin gelombang akustik lembut warna emas-peach saat vinyl berputar (1.9s - 3.9s)
  if (t >= 1.9 && t <= 4.1) {
    const waveColors = ['#D4A373', '#F28482']
    for (let i = 0; i < 2; i++) {
      const wt = t - 1.9 - i * 0.32
      if (wt <= 0 || wt > 1.5) continue
      const wp = wt / 1.5
      ctx.save()
      ctx.globalAlpha = (1 - wp) * 0.65
      ctx.strokeStyle = waveColors[i] ?? '#D4A373'
      ctx.lineWidth = lerp(3.0, 0.8, wp)
      ctx.beginPath()
      ctx.arc(vx, vy, lerp(vinylR, vinylR * 1.95, easeOutCubic(wp)), 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
  }

  // Act 3 - 4 (3.4s - 6.6s): Lingkaran botani sage & bunga 5-kelopak mekar mengelilingi piringan hitam (tanpa ID card)
  if (t >= 3.4) {
    const bloomRingP = easeOutCubic(clamp((t - 3.4) / 0.9, 0, 1))
    const ringR = vinylR * lerp(1.05, 1.48, bloomRingP)

    ctx.save()
    ctx.globalAlpha = bloomRingP * 0.8
    ctx.strokeStyle = '#6B9080'
    ctx.lineWidth = 2.0
    ctx.setLineDash([10, 8])
    ctx.beginPath()
    ctx.arc(vx, vy, ringR, t * 0.4, t * 0.4 + Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()

    const flowerCount = lowEnd ? 6 : 8
    for (let i = 0; i < flowerCount; i++) {
      const fp = easeOutBack(clamp((t - 3.55 - i * 0.08) / 0.65, 0, 1), 1.6)
      if (fp <= 0.01) continue
      const ang = (i / flowerCount) * Math.PI * 2 + t * 0.35
      const fx = vx + Math.cos(ang) * ringR
      const fy = vy + Math.sin(ang) * ringR

      ctx.save()
      ctx.translate(fx, fy)
      ctx.scale(fp, fp)
      for (let p = 0; p < 5; p++) {
        ctx.save()
        ctx.rotate((p / 5) * Math.PI * 2 + t * 0.5)
        ctx.fillStyle = i % 2 === 0 ? '#F28482' : '#A4C3B2'
        ctx.beginPath()
        ctx.ellipse(0, -10, 5.5, 9, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      ctx.fillStyle = '#F6BD60'
      ctx.beginPath()
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  // Piringan Hitam (Vintage Vinyl)
  ctx.save()
  ctx.translate(vx, vy)
  ctx.rotate(t * 2.1)

  ctx.fillStyle = '#2B211E'
  ctx.beginPath()
  ctx.arc(0, 0, vinylR, 0, Math.PI * 2)
  ctx.fill()

  // Alur lingkaran konsentris
  ctx.strokeStyle = 'rgba(212, 163, 115, 0.24)'
  ctx.lineWidth = 1.2
  for (let g = 0.45; g <= 0.9; g += 0.11) {
    ctx.beginPath()
    ctx.arc(0, 0, vinylR * g, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Label tengah emas klasik + wax seal
  const labelR = vinylR * 0.36
  ctx.fillStyle = '#D4A373'
  ctx.beginPath()
  ctx.arc(0, 0, labelR, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#F6BD60'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 0, labelR * 0.78, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = '#FDFBF7'
  ctx.beginPath()
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Kilau lembut di sekitar piringan hitam (5.0s - 6.6s)
  if (t >= 5.0) {
    const sp = Math.sin(clamp((t - 5.0) / 1.1, 0, 1) * Math.PI)
    drawSoftSparkle(ctx, vx - vinylR * 0.7, vy - vinylR * 0.6, 16 * sp, '#F6BD60', sp * 0.9, t * 0.6)
    drawSoftSparkle(ctx, vx + vinylR * 0.72, vy + vinylR * 0.55, 14 * sp, '#F28482', sp * 0.85, -t * 0.6)
  }
}

// ---------------------------------------------------------------------------
// Frame Loop & Lifecycle (requestAnimationFrame + ResizeObserver)
// ---------------------------------------------------------------------------
let rafId = 0
let startTime = 0
let completed = false
let resizeObserver: ResizeObserver | null = null
let cachedViewW = 0
let cachedViewH = 0
let cachedCtx: CanvasRenderingContext2D | null = null
let cachedBgGrad: CanvasGradient | null = null

function syncCanvasSize() {
  const canvas = canvasRef.value
  const stage = stageRef.value
  if (!canvas || !stage) return

  const rect = stage.getBoundingClientRect()
  const viewW = Math.max(1, Math.round(rect.width))
  const viewH = Math.max(1, Math.round(rect.height))
  const dpr = Math.min(window.devicePixelRatio || 1, lowEnd ? 1 : 2)

  const sizeChanged = viewW !== cachedViewW || viewH !== cachedViewH
  cachedViewW = viewW
  cachedViewH = viewH

  const targetW = Math.round(viewW * dpr)
  const targetH = Math.round(viewH * dpr)
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
  }

  if (!cachedCtx) {
    cachedCtx = canvas.getContext('2d', { alpha: false })
  }
  if ((sizeChanged || !cachedBgGrad) && cachedCtx) {
    const grad = cachedCtx.createLinearGradient(0, 0, 0, viewH)
    grad.addColorStop(0, '#FDFBF7')
    grad.addColorStop(1, '#F5EFE6')
    cachedBgGrad = grad
  }
}

function drawFrame(rawTimeSec: number) {
  const canvas = canvasRef.value
  if (!canvas) return
  if (cachedViewW === 0 || cachedViewH === 0 || !cachedBgGrad) {
    syncCanvasSize()
  }

  const ctx = cachedCtx ?? canvas.getContext('2d', { alpha: false })
  if (!ctx || !cachedBgGrad) return
  cachedCtx = ctx

  const viewW = cachedViewW
  const viewH = cachedViewH
  const dpr = canvas.width / Math.max(viewW, 1)
  const duration = Math.max(1, props.durationSec)
  const t = clamp(rawTimeSec, 0, duration)

  ctx.save()
  ctx.scale(dpr, dpr)

  drawWarmBackgroundAndFrame(ctx, viewW, viewH, t, cachedBgGrad)
  drawBotanicalCorners(ctx, viewW, viewH, t)
  drawVinylAndBotanicalBloom(ctx, viewW, viewH, t)
  drawPastelCurtains(ctx, viewW, viewH, t)

  // Act 5 (6.6s - 7.5s): Warm Cream Cross-Dissolve
  const dissolveStart = Math.max(0, duration - 0.9)
  if (t > dissolveStart) {
    const alpha = smoothstep(dissolveStart, duration, t)
    ctx.fillStyle = `rgba(253, 251, 247, ${alpha})`
    ctx.fillRect(0, 0, viewW, viewH)
  }

  ctx.restore()
}

function tick(now: number) {
  if (!startTime) startTime = now
  const duration = Math.max(1, props.durationSec)
  const elapsedSec = Math.min((now - startTime) / 1000, duration)

  drawFrame(elapsedSec)

  if (elapsedSec < duration) {
    rafId = requestAnimationFrame(tick)
  } else if (!completed) {
    completed = true
    emit('complete')
  }
}

onMounted(() => {
  syncCanvasSize()
  startTime = performance.now()
  drawFrame(0)
  rafId = requestAnimationFrame(tick)

  if (stageRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => syncCanvasSize())
    resizeObserver.observe(stageRef.value)
  }
  window.addEventListener('resize', syncCanvasSize)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
  window.removeEventListener('resize', syncCanvasSize)
  if (canvasRef.value) {
    canvasRef.value.width = 0
    canvasRef.value.height = 0
  }
  cachedCtx = null
  cachedBgGrad = null
})
</script>

<template>
  <div ref="stageRef" class="jenny-botanical-stage">
    <canvas ref="canvasRef" class="jenny-botanical-canvas" />
  </div>
</template>

<style scoped>
.jenny-botanical-stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  width: 100dvw;
  height: 100vh;
  height: 100dvh;
  background: #fdfbf7;
  overflow: hidden;
  pointer-events: none;
  z-index: 50;
}

.jenny-botanical-canvas {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
