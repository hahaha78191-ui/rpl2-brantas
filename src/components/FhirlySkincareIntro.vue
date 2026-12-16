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
    fullName: 'Fhirly Adysta Putri',
    subtitle: 'OSIS • X SMK BRANTAS',
    durationSec: 8.0,
  },
)

const emit = defineEmits<{
  complete: []
}>()

const stageRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const lowEnd = isLowEndDevice()

interface HermiteWaypoint {
  t: number
  x: number
  y: number
  z: number
  w?: number
}

interface BubbleParticle {
  x: number
  y: number
  r: number
  layer: 0 | 1
  color: string
  speed: number
  phase: number
  isSparkle: boolean
  baseAlpha: number
}

interface PetalBurstItem {
  angle: number
  speed: number
  size: number
  rot0: number
  rotSpeed: number
  color: string
}

interface LayoutMetrics {
  rx: number
  ry: number
  worldScale: number
  bottlePos: { x: number; y: number }
  mirrorPos: { x: number; y: number }
}

// ---------------------------------------------------------------------------
// Math & Easing Helpers (WibianLightningIntro Standard)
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

function springWave(elapsedAfterTrigger: number, freq = 11.5, decay = 4.2): number {
  if (elapsedAfterTrigger <= 0) return 0
  return Math.exp(-decay * elapsedAfterTrigger) * Math.sin(elapsedAfterTrigger * freq)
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

function sampleHermite(
  points: HermiteWaypoint[],
  t: number,
): { x: number; y: number; z: number; w: number } {
  const n = points.length
  const first = points[0]
  const last = points[n - 1]
  if (!first || !last) return { x: 0, y: 0, z: 0, w: 0 }
  if (n === 1 || t <= first.t) {
    return { x: first.x, y: first.y, z: first.z, w: first.w ?? 0 }
  }
  if (t >= last.t) {
    return { x: last.x, y: last.y, z: last.z, w: last.w ?? 0 }
  }

  let idx = 0
  for (let i = 0; i < n - 1; i++) {
    const cur = points[i]
    const nxt = points[i + 1]
    if (cur && nxt && t >= cur.t && t <= nxt.t) {
      idx = i
      break
    }
  }

  const p0 = points[idx]
  const p1 = points[idx + 1]
  if (!p0 || !p1) return { x: last.x, y: last.y, z: last.z, w: last.w ?? 0 }
  const dt = Math.max(p1.t - p0.t, 1e-4)
  const u = (t - p0.t) / dt

  const tangent = (k: number, key: 'x' | 'y' | 'z' | 'w'): number => {
    const getVal = (p: HermiteWaypoint) => (key === 'w' ? (p.w ?? 0) : p[key])
    if (k === 0) {
      const a = points[0]
      const b = points[1]
      if (!a || !b) return 0
      return (getVal(b) - getVal(a)) / Math.max(b.t - a.t, 1e-4)
    }
    if (k === n - 1) {
      const a = points[n - 2]
      const b = points[n - 1]
      if (!a || !b) return 0
      return (getVal(b) - getVal(a)) / Math.max(b.t - a.t, 1e-4)
    }
    const prev = points[k - 1]
    const cur = points[k]
    const next = points[k + 1]
    if (!prev || !cur || !next) return 0
    return (
      0.5 *
      ((getVal(cur) - getVal(prev)) / Math.max(cur.t - prev.t, 1e-4) +
        (getVal(next) - getVal(cur)) / Math.max(next.t - cur.t, 1e-4))
    )
  }

  const u2 = u * u
  const u3 = u2 * u
  const h00 = 2 * u3 - 3 * u2 + 1
  const h10 = u3 - 2 * u2 + u
  const h01 = -2 * u3 + 3 * u2
  const h11 = u3 - u2

  const evalAxis = (key: 'x' | 'y' | 'z' | 'w'): number => {
    const v0 = key === 'w' ? (p0.w ?? 0) : p0[key]
    const v1 = key === 'w' ? (p1.w ?? 0) : p1[key]
    return h00 * v0 + h10 * tangent(idx, key) * dt + h01 * v1 + h11 * tangent(idx + 1, key) * dt
  }

  return {
    x: evalAxis('x'),
    y: evalAxis('y'),
    z: evalAxis('z'),
    w: evalAxis('w'),
  }
}

// ---------------------------------------------------------------------------
// Deterministic Scene Data
// ---------------------------------------------------------------------------
const BUBBLE_COLORS = ['#FFFFFF', '#EC4899', '#F43F5E', '#FBBF24', '#FBCFE8']
const PETAL_COLORS = ['#EC4899', '#F43F5E', '#FB7185', '#FBBF24', '#FDF2F8']
const bubbles: BubbleParticle[] = []
const mirrorPetals: PetalBurstItem[] = []

function buildSceneData() {
  bubbles.length = 0
  mirrorPetals.length = 0
  const rng = createRng(16202612)

  for (let i = 0; i < 84; i++) {
    const isNear = i >= 48
    const isSparkle = isNear && rng() > 0.65
    bubbles.push({
      x: (rng() - 0.5) * 1650,
      y: (rng() - 0.5) * 950,
      r: isSparkle ? 2.6 + rng() * 2.2 : isNear ? 3.5 + rng() * 7.0 : 2.0 + rng() * 4.5,
      layer: isNear ? 1 : 0,
      color: BUBBLE_COLORS[Math.floor(rng() * BUBBLE_COLORS.length)] ?? '#FFFFFF',
      speed: 14 + rng() * 26,
      phase: rng() * Math.PI * 2,
      isSparkle,
      baseAlpha: isNear ? 0.42 + rng() * 0.45 : 0.22 + rng() * 0.32,
    })
  }

  for (let i = 0; i < 18; i++) {
    mirrorPetals.push({
      angle: (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.25,
      speed: 75 + rng() * 145,
      size: 6 + rng() * 9,
      rot0: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 6.0,
      color: PETAL_COLORS[i % PETAL_COLORS.length] ?? '#EC4899',
    })
  }
}

buildSceneData()

// ---------------------------------------------------------------------------
// Layout & Camera Choreography
// ---------------------------------------------------------------------------
function getLayout(viewW: number, viewH: number): LayoutMetrics {
  const aspect = clamp(viewW / Math.max(viewH, 1), 0.45, 2.2)
  const rx = aspect >= 1 ? 1.0 : lerp(0.56, 1.0, clamp((aspect - 0.45) / 0.55, 0, 1))
  const ry = aspect >= 1 ? 0.88 : lerp(1.15, 0.88, clamp((aspect - 0.45) / 0.55, 0, 1))
  const worldScale = Math.min(viewW / (760 * rx + 120), viewH / (460 * ry + 120))

  return {
    rx,
    ry,
    worldScale,
    bottlePos: { x: -245 * rx, y: 18 * ry },
    mirrorPos: { x: 245 * rx, y: -12 * ry },
  }
}

function getCameraFrames(layout: LayoutMetrics): HermiteWaypoint[] {
  const { rx, ry, bottlePos, mirrorPos } = layout
  return [
    // Act 1 (0.0s - 2.2s): High-Speed Chase ke Botol Serum di kiri (z: 1.85, roll: ±0.05)
    { t: 0.0, x: -340 * rx, y: -115 * ry, z: 1.85, w: -0.05 },
    { t: 0.9, x: -290 * rx, y: -40 * ry, z: 1.78, w: -0.035 },
    { t: 1.6, x: bottlePos.x + 15 * rx, y: bottlePos.y - 12 * ry, z: 1.85, w: 0.045 },
    // Act 2 (2.2s - 4.2s): Pan cepat ke Cermin Kristal di kanan (t = 3.2s)
    { t: 2.35, x: -45 * rx, y: -60 * ry, z: 1.52, w: -0.04 },
    { t: 3.2, x: mirrorPos.x - 10 * rx, y: mirrorPos.y, z: 1.68, w: 0.05 },
    { t: 4.1, x: 110 * rx, y: -18 * ry, z: 1.32, w: 0.02 },
    // Act 3 - 5 (4.2s - 8.0s): Vortex Convergence -> pusat layar (z: 1.0, roll: 0.0)
    { t: 4.9, x: 0, y: 0, z: 1.0, w: 0.0 },
    { t: 7.1, x: 0, y: 0, z: 1.0, w: 0.0 },
    { t: 8.0, x: 0, y: 0, z: 1.04, w: 0.0 },
  ]
}

function getRibbonWaypoints(layout: LayoutMetrics): HermiteWaypoint[] {
  const { rx, ry, bottlePos, mirrorPos } = layout
  return [
    { t: 0.0, x: -420 * rx, y: -175 * ry, z: 0 },
    { t: 0.85, x: -310 * rx, y: -70 * ry, z: 0 },
    { t: 1.6, x: bottlePos.x + 18 * rx, y: bottlePos.y - 18 * ry, z: 0 },
    { t: 2.4, x: -10 * rx, y: -95 * ry, z: 0 },
    { t: 3.2, x: mirrorPos.x - 14 * rx, y: mirrorPos.y + 8 * ry, z: 0 },
    { t: 4.2, x: 120 * rx, y: 95 * ry, z: 0 },
    { t: 4.9, x: 0, y: 0, z: 0 },
  ]
}

// ---------------------------------------------------------------------------
// Procedural 2D Drawing Helpers
// ---------------------------------------------------------------------------
function drawStarSparkle(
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

const ribbonLeftBuf: Array<{ x: number; y: number }> = Array.from({ length: 24 }, () => ({ x: 0, y: 0 }))
const ribbonRightBuf: Array<{ x: number; y: number }> = Array.from({ length: 24 }, () => ({ x: 0, y: 0 }))

function drawTaperedRibbon(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  ptCount: number,
  baseHalfWidth: number,
  fillStyle: string | CanvasGradient,
) {
  if (ptCount < 2) return
  for (let i = 0; i < ptCount; i++) {
    const pt = pts[i]
    const pPrev = pts[Math.max(0, i - 1)]
    const pNext = pts[Math.min(ptCount - 1, i + 1)]
    if (!pt || !pPrev || !pNext) continue
    const dx = pNext.x - pPrev.x
    const dy = pNext.y - pPrev.y
    const len = Math.max(Math.hypot(dx, dy), 1e-4)
    const nx = -dy / len
    const ny = dx / len
    const frac = i / (ptCount - 1)
    const hw = baseHalfWidth * Math.pow(1 - frac, 1.35)
    const left = ribbonLeftBuf[i]
    const right = ribbonRightBuf[i]
    if (left) {
      left.x = pt.x + nx * hw
      left.y = pt.y + ny * hw
    }
    if (right) {
      right.x = pt.x - nx * hw
      right.y = pt.y - ny * hw
    }
  }

  const head = ribbonLeftBuf[0]
  if (!head) return
  ctx.fillStyle = fillStyle
  ctx.beginPath()
  ctx.moveTo(head.x, head.y)
  for (let i = 1; i < ptCount; i++) {
    const p = ribbonLeftBuf[i]
    if (p) ctx.lineTo(p.x, p.y)
  }
  for (let i = ptCount - 1; i >= 0; i--) {
    const p = ribbonRightBuf[i]
    if (p) ctx.lineTo(p.x, p.y)
  }
  ctx.closePath()
  ctx.fill()
}

function drawChamferedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  chamfer: number,
) {
  const c = Math.min(chamfer, w * 0.25, h * 0.25)
  ctx.beginPath()
  ctx.moveTo(x + c, y)
  ctx.lineTo(x + w - c, y)
  ctx.lineTo(x + w, y + c)
  ctx.lineTo(x + w, y + h - c)
  ctx.lineTo(x + w - c, y + h)
  ctx.lineTo(x + c, y + h)
  ctx.lineTo(x, y + h - c)
  ctx.lineTo(x, y + c)
  ctx.closePath()
}

function drawPetalPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  color: string,
  alpha: number,
) {
  if (alpha <= 0.01) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, -size)
  ctx.quadraticCurveTo(size * 0.85, -size * 0.2, 0, size)
  ctx.quadraticCurveTo(-size * 0.85, -size * 0.2, 0, -size)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawParallaxBackground(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  cam: { x: number; y: number; zoom: number; roll: number },
  layout: LayoutMetrics,
  bgGrad: CanvasGradient,
) {
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, viewW, viewH)

  // Gelombang cahaya lembut di kejauhan (tanpa teks sama sekali)
  ctx.save()
  ctx.globalAlpha = 0.35
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.22)'
  ctx.lineWidth = 2.0
  for (let wIdx = 0; wIdx < 2; wIdx++) {
    const baseY = viewH * (0.32 + wIdx * 0.34) - cam.y * 0.12
    ctx.beginPath()
    for (let x = 0; x <= viewW; x += 48) {
      const wy = baseY + Math.sin(x * 0.006 + t * 1.4 + wIdx * 1.8) * 26
      if (x === 0) ctx.moveTo(x, wy)
      else ctx.lineTo(x, wy)
    }
    ctx.stroke()
  }
  ctx.restore()

  // Gelembung mikro pink-emas 2 lapis parallax + sparkle dots
  const step = lowEnd ? 2 : 1
  const { worldScale } = layout
  for (let i = 0; i < bubbles.length; i += step) {
    const b = bubbles[i]
    if (!b) continue
    const pFactor = b.layer === 0 ? 0.22 : 0.48
    const zoomFactor = lerp(1.0, cam.zoom, pFactor)
    const rise = ((b.y - t * b.speed + 480) % 960) - 480
    const sx = viewW * 0.5 + (b.x - cam.x * pFactor + Math.sin(t * 1.2 + b.phase) * 14) * worldScale * zoomFactor
    const sy = viewH * 0.5 + (rise - cam.y * pFactor) * worldScale * zoomFactor
    if (sx < -30 || sx > viewW + 30 || sy < -30 || sy > viewH + 30) continue

    const alpha = b.baseAlpha * (0.75 + 0.25 * Math.sin(t * 2.2 + b.phase))
    if (b.isSparkle && !lowEnd) {
      drawStarSparkle(ctx, sx, sy, b.r * 1.8, b.color, alpha, t * 0.5)
    } else {
      ctx.globalAlpha = alpha
      ctx.fillStyle = b.color
      ctx.beginPath()
      ctx.arc(sx, sy, b.r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
}

function drawSerumBottleActor(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
) {
  const { x, y } = layout.bottlePos
  const hitElapsed = t - 1.6
  const swing = springWave(hitElapsed, 12.0, 3.6) * 0.22
  const fadeOut = 1 - smoothstep(4.2, 5.1, t)
  if (fadeOut <= 0.01) return

  ctx.save()
  ctx.globalAlpha = fadeOut
  ctx.translate(x, y)
  ctx.rotate(swing)

  // Badan botol kaca geometris pink-rose
  const bodyGrad = ctx.createLinearGradient(-28, -26, 28, 46)
  bodyGrad.addColorStop(0, '#FFFFFF')
  bodyGrad.addColorStop(0.4, '#FBCFE8')
  bodyGrad.addColorStop(1, '#EC4899')
  ctx.fillStyle = bodyGrad
  ctx.strokeStyle = '#FBBF24'
  ctx.lineWidth = 2.2
  drawChamferedRectPath(ctx, -28, -24, 56, 70, 10)
  ctx.fill()
  ctx.stroke()

  // Serum cair di dalam botol
  ctx.fillStyle = 'rgba(244, 63, 94, 0.52)'
  drawChamferedRectPath(ctx, -22, 4, 44, 36, 6)
  ctx.fill()

  // Leher botol rose-gold & tutup pipet di atas
  ctx.fillStyle = '#FBBF24'
  ctx.fillRect(-13, -36, 26, 12)

  ctx.fillStyle = '#FFFFFF'
  ctx.strokeStyle = '#EC4899'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.arc(0, -52, 11, Math.PI, 0)
  ctx.lineTo(11, -36)
  ctx.lineTo(-11, -36)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Highlight kaca putih
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
  ctx.fillRect(-20, -14, 6, 42)

  ctx.restore()

  // 3 tetes essence berkilau dilepas setelah botol tersenggol (t >= 1.6s)
  if (hitElapsed > 0 && hitElapsed < 1.8) {
    for (let d = 0; d < 3; d++) {
      const dp = clamp((hitElapsed - d * 0.14) / 1.1, 0, 1)
      if (dp <= 0 || dp >= 1) continue
      const dx = x + 26 + d * 24 + dp * 65
      const dy = y - 32 + Math.sin(dp * Math.PI) * -36 + dp * 24
      ctx.save()
      ctx.globalAlpha = (1 - dp) * fadeOut
      ctx.fillStyle = d === 1 ? '#FBBF24' : '#EC4899'
      ctx.beginPath()
      ctx.arc(dx, dy, 5.5 - d * 0.8, 0, Math.PI * 2)
      ctx.fill()
      drawStarSparkle(ctx, dx, dy, 10 * (1 - dp), '#FFFFFF', (1 - dp) * 0.9)
      ctx.restore()
    }
  }
}

function drawCrystalMirrorActor(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
) {
  const { x, y } = layout.mirrorPos
  const hitElapsed = t - 3.2
  const pulse = springWave(hitElapsed, 10.5, 3.8)
  const fadeOut = 1 - smoothstep(4.3, 5.2, t)
  if (fadeOut <= 0.01) return

  const r = 42 * (1 + pulse * 0.12)

  ctx.save()
  ctx.globalAlpha = fadeOut
  ctx.translate(x, y)

  // Cincin orbit orrery berputar di sekitar cermin
  ctx.save()
  ctx.rotate(t * 1.1)
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.ellipse(0, 0, r * 1.62, r * 0.68, 0.3, 0, Math.PI * 2)
  ctx.stroke()

  ctx.rotate(-t * 2.1)
  ctx.strokeStyle = 'rgba(236, 72, 153, 0.7)'
  ctx.beginPath()
  ctx.ellipse(0, 0, r * 1.45, r * 0.56, -0.5, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  // Cermin bulat berbingkai emas
  const mGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r)
  mGrad.addColorStop(0, '#FFFFFF')
  mGrad.addColorStop(0.6, '#FCE7F3')
  mGrad.addColorStop(1, '#F43F5E')
  ctx.fillStyle = mGrad
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#FBBF24'
  ctx.lineWidth = 4.2
  ctx.stroke()

  // Kilau cermin diagonal
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(-r * 0.45, -r * 0.25)
  ctx.lineTo(-r * 0.1, -r * 0.55)
  ctx.stroke()

  ctx.restore()

  // Ledakan kelopak pink geometris, cincin gelombang cahaya & star sparkle (t = 3.2s)
  if (hitElapsed > 0 && hitElapsed < 1.8) {
    const bp = clamp(hitElapsed / 1.4, 0, 1)

    // Cincin gelombang cahaya
    const ringR = lerp(r, r * 3.1, easeOutCubic(bp))
    ctx.save()
    ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - bp) * 0.85})`
    ctx.lineWidth = lerp(3.4, 0.8, bp)
    ctx.beginPath()
    ctx.arc(x, y, ringR, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // Star sparkle tajam di cermin
    drawStarSparkle(ctx, x, y, 34 * (1 - bp * 0.7), '#FFFFFF', (1 - bp) * 0.95, t * 2)

    // Ledakan kelopak pink geometris
    const petalStep = lowEnd ? 2 : 1
    for (let i = 0; i < mirrorPetals.length; i += petalStep) {
      const pt = mirrorPetals[i]
      if (!pt) continue
      const dist = easeOutCubic(bp) * pt.speed
      const px = x + Math.cos(pt.angle) * dist
      const py = y + Math.sin(pt.angle) * dist
      drawPetalPolygon(ctx, px, py, pt.size, pt.rot0 + t * pt.rotSpeed, pt.color, (1 - bp) * 0.9)
    }
  }
}

function drawEnergyRibbonActor(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
) {
  if (t > 5.1) return
  const ribbonWaypoints = getRibbonWaypoints(layout)
  const steps = lowEnd ? 10 : 20
  const pts: Array<{ x: number; y: number }> = []
  for (let i = 0; i <= steps; i++) {
    const st = Math.max(0, t - (i / steps) * 0.42)
    const pos = sampleHermite(ribbonWaypoints, st)
    pts.push({ x: pos.x, y: pos.y })
  }

  const head = pts[0]
  const tail = pts[pts.length - 1]
  if (!head || !tail) return

  const fadeOut = 1 - smoothstep(4.5, 5.05, t)
  ctx.save()
  ctx.globalAlpha = fadeOut
  const grad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y)
  grad.addColorStop(0, '#FFFFFF')
  grad.addColorStop(0.28, '#EC4899')
  grad.addColorStop(0.65, '#FBBF24')
  grad.addColorStop(1, 'rgba(244, 63, 94, 0)')
  drawTaperedRibbon(ctx, pts, pts.length, 9.5, grad)

  // Percikan partikel kelopak & bintang kecil di sepanjang ekornya
  for (let i = 2; i < pts.length; i += lowEnd ? 5 : 3) {
    const p = pts[i]
    if (!p) continue
    const frac = 1 - i / pts.length
    if (i % 2 === 0) {
      drawPetalPolygon(ctx, p.x, p.y, 5.5 * frac, t * 4 + i, '#FBCFE8', frac * 0.85)
    } else {
      drawStarSparkle(ctx, p.x, p.y, 6.5 * frac, '#FBBF24', frac * 0.9, t * 3)
    }
  }

  drawStarSparkle(ctx, head.x, head.y, 18, '#FFFFFF', 0.95, t * 5)
  ctx.restore()
}

function drawVortexOrreryAndCrystalCore(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
) {
  if (t < 4.2) return

  const cx = viewW * 0.5
  const cy = viewH * 0.5

  // Act 3 - 4 (4.2s - 7.1s): 3 cincin orrery pink-emas berputar mengunci titik tengah
  const vortexIn = easeOutCubic(clamp((t - 4.2) / 0.7, 0, 1))
  const baseR = Math.min(viewW, viewH) * 0.28 * lerp(1.6, 0.85, vortexIn)
  ctx.save()
  ctx.globalAlpha = vortexIn
  ctx.translate(cx, cy)
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.rotate(t * (i % 2 === 0 ? 1.8 : -2.2) + i * 1.1)
    ctx.strokeStyle = i === 1 ? '#FBBF24' : '#EC4899'
    ctx.lineWidth = 2.6 - i * 0.35
    ctx.beginPath()
    ctx.ellipse(0, 0, baseR * (1 - i * 0.16), baseR * (0.58 - i * 0.08), 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  // Tetesan Kristal Essence Besar & Pita Shimmer Pink-Emas di Tengah (tanpa ID card)
  if (t < 4.55) return
  const dropP = clamp((t - 4.55) / 0.85, 0, 1)
  const dropScale = Math.max(0.05, easeOutBack(dropP, 1.45))
  const r = clamp(Math.min(viewW, viewH) * 0.11, 44, 72)

  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(dropScale, dropScale)

  // Halo cahaya pink-emas lembut
  const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.1)
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.85)')
  halo.addColorStop(0.45, 'rgba(244, 63, 94, 0.32)')
  halo.addColorStop(1, 'rgba(254, 205, 211, 0)')
  ctx.fillStyle = halo
  ctx.beginPath()
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2)
  ctx.fill()

  // Tetesan kristal (quadratic Bezier)
  const dGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.2, r * 0.1, 0, 0, r * 1.4)
  dGrad.addColorStop(0, '#FFFFFF')
  dGrad.addColorStop(0.55, '#FBCFE8')
  dGrad.addColorStop(1, '#EC4899')
  ctx.fillStyle = dGrad
  ctx.strokeStyle = '#FBBF24'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.moveTo(0, -r * 1.45)
  ctx.quadraticCurveTo(r * 1.1, -r * 0.15, r * 0.9, r * 0.52)
  ctx.quadraticCurveTo(0, r * 1.18, -r * 0.9, r * 0.52)
  ctx.quadraticCurveTo(-r * 1.1, -r * 0.15, 0, -r * 1.45)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Specular highlight putih
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)'
  ctx.beginPath()
  ctx.ellipse(-r * 0.28, r * 0.18, r * 0.2, r * 0.35, -0.35, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()

  // Kelopak bunga pink berputar mengelilingi kristal & kilatan drawStarSparkle
  const petalCount = lowEnd ? 8 : 14
  const petalAlpha = easeOutCubic(clamp((t - 4.8) / 0.5, 0, 1))
  for (let i = 0; i < petalCount; i++) {
    const a = (i / petalCount) * Math.PI * 2 + t * 0.7
    const dist = r * (1.75 + 0.35 * Math.sin(t * 2.2 + i))
    drawPetalPolygon(
      ctx,
      cx + Math.cos(a) * dist,
      cy + Math.sin(a) * dist,
      8 + (i % 3) * 3,
      a + t * 1.5,
      PETAL_COLORS[i % PETAL_COLORS.length] ?? '#EC4899',
      petalAlpha * 0.85,
    )
  }

  if (t >= 5.2 && t <= 7.2) {
    const sp = Math.sin(clamp((t - 5.2) / 1.2, 0, 1) * Math.PI)
    drawStarSparkle(ctx, cx - r * 0.7, cy - r * 0.65, 22 * sp, '#FBBF24', sp * 0.95, t)
    drawStarSparkle(ctx, cx + r * 0.75, cy + r * 0.45, 20 * sp, '#FFFFFF', sp * 0.95, -t)
  }
}

// ---------------------------------------------------------------------------
// Main Frame Loop & Lifecycle (WibianLightningIntro Standard)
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
    grad.addColorStop(0, '#FFF1F2')
    grad.addColorStop(0.55, '#FFE4E6')
    grad.addColorStop(1, '#FECDD3')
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

  const layout = getLayout(viewW, viewH)
  const sampledCam = sampleHermite(getCameraFrames(layout), t)
  const cam = { x: sampledCam.x, y: sampledCam.y, zoom: sampledCam.z, roll: sampledCam.w }

  drawParallaxBackground(ctx, viewW, viewH, t, cam, layout, cachedBgGrad)

  // World-Space Transform dengan Dynamic Camera (x, y, zoom, roll)
  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(cam.roll)
  const scale = layout.worldScale * cam.zoom
  ctx.scale(scale, scale)
  ctx.translate(-cam.x, -cam.y)

  drawSerumBottleActor(ctx, layout, t)
  drawCrystalMirrorActor(ctx, layout, t)
  drawEnergyRibbonActor(ctx, layout, t)

  ctx.restore()

  drawVortexOrreryAndCrystalCore(ctx, viewW, viewH, t)

  // Act 5 (7.1s - 8.0s): Luminous Rose-White Transition
  const act5Start = Math.max(0, duration - 0.9)
  if (t >= act5Start) {
    const p = clamp((t - act5Start) / (duration - act5Start), 0, 1)
    const cx = viewW * 0.5
    const cy = viewH * 0.5
    const maxR = Math.hypot(cx, cy) * 1.15

    // Shockwave ring pink-putih mengembang dari tengah kartu
    const ringR = lerp(24, maxR * 0.9, easeOutCubic(p))
    ctx.strokeStyle = `rgba(236, 72, 153, ${(1 - p) * 0.9})`
    ctx.lineWidth = lerp(5.5, 1.2, p)
    ctx.beginPath()
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2)
    ctx.stroke()

    // Radial wash lembut hingga layar tertutup bersih
    const washR = Math.max(12, easeOutCubic(p) * maxR)
    const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, washR)
    wash.addColorStop(0, `rgba(255, 255, 255, ${clamp(p * 1.3, 0, 1)})`)
    wash.addColorStop(0.55, `rgba(255, 241, 242, ${clamp(p * 1.1, 0, 1)})`)
    wash.addColorStop(1, 'rgba(254, 205, 211, 0)')
    ctx.fillStyle = wash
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
  <div ref="stageRef" class="fhirly-rose-stage">
    <canvas ref="canvasRef" class="fhirly-rose-canvas" />
  </div>
</template>

<style scoped>
.fhirly-rose-stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  width: 100dvw;
  height: 100vh;
  height: 100dvh;
  background: #fff1f2;
  overflow: hidden;
  pointer-events: none;
  z-index: 50;
}

.fhirly-rose-canvas {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
