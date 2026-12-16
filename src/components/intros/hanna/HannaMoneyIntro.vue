<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { isLowEndDevice } from '@/utils/deviceCapabilities'

const props = withDefaults(
  defineProps<{
    imageSrc?: string
    fullName?: string
    roleBadge?: string
    durationSec?: number
  }>(),
  {
    imageSrc: '',
    fullName: 'Hanna Belinda',
    roleBadge: 'BENDAHARA',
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

interface ConfettiParticle {
  x: number
  y: number
  size: number
  layer: 0 | 1
  kind: 'coin' | 'bill' | 'dollar' | 'plus' | 'tri'
  color: string
  rot0: number
  rotSpeed: number
  driftSpeed: number
  phase: number
}

interface DiamondBurst {
  angle: number
  speed: number
  size: number
  color: string
}

interface LayoutMetrics {
  rx: number
  ry: number
  worldScale: number
  stairsPos: { x: number; y: number }
  coinPos: { x: number; y: number }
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
// Deterministic Scene Data (Non-Neon Green, Pink, Blue)
// ---------------------------------------------------------------------------
const POP_COLORS = ['#10B981', '#34D399', '#F472B6', '#FB7185', '#3B82F6', '#38BDF8']
const confetti: ConfettiParticle[] = []
const diamondShards: DiamondBurst[] = []

function buildSceneData() {
  confetti.length = 0
  diamondShards.length = 0
  const rng = createRng(19202612)
  const kinds: Array<ConfettiParticle['kind']> = ['bill', 'coin', 'bill', 'dollar', 'coin', 'plus', 'tri']

  for (let i = 0; i < 96; i++) {
    const isNear = i >= 52
    confetti.push({
      x: (rng() - 0.5) * 1650,
      y: (rng() - 0.5) * 920,
      size: isNear ? 8 + rng() * 7 : 5 + rng() * 5,
      layer: isNear ? 1 : 0,
      kind: kinds[i % kinds.length] ?? 'bill',
      color: POP_COLORS[Math.floor(rng() * POP_COLORS.length)] ?? '#10B981',
      rot0: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 2.4,
      driftSpeed: 12 + rng() * 22,
      phase: rng() * Math.PI * 2,
    })
  }

  for (let i = 0; i < 18; i++) {
    diamondShards.push({
      angle: (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.25,
      speed: 70 + rng() * 120,
      size: 6 + rng() * 6,
      color: POP_COLORS[i % POP_COLORS.length] ?? '#10B981',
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
    stairsPos: { x: -240 * rx, y: 36 * ry },
    coinPos: { x: 245 * rx, y: -10 * ry },
  }
}

function getCameraFrames(layout: LayoutMetrics): HermiteWaypoint[] {
  const { rx, ry, stairsPos, coinPos } = layout
  return [
    // Act 1 (0.0s - 2.2s): High-Speed Money Jet Chase (z: 1.85, roll: ±0.05)
    { t: 0.0, x: -340 * rx, y: -110 * ry, z: 1.85, w: -0.05 },
    { t: 0.85, x: -290 * rx, y: -35 * ry, z: 1.76, w: -0.03 },
    { t: 1.6, x: stairsPos.x + 15 * rx, y: stairsPos.y - 24 * ry, z: 1.85, w: 0.045 },
    // Act 2 (2.2s - 4.2s): Coin Bounce & Ribbon Loop ke kanan (t = 3.2s)
    { t: 2.35, x: -40 * rx, y: -68 * ry, z: 1.48, w: -0.04 },
    { t: 3.2, x: coinPos.x - 10 * rx, y: coinPos.y, z: 1.68, w: 0.05 },
    { t: 4.1, x: 105 * rx, y: -14 * ry, z: 1.28, w: 0.02 },
    // Act 3 - 5 (4.2s - 8.0s): Editorial Frame Lock-On -> pusat (z: 1.0, roll: 0.0)
    { t: 4.9, x: 0, y: 0, z: 1.0, w: 0.0 },
    { t: 7.1, x: 0, y: 0, z: 1.0, w: 0.0 },
    { t: 8.0, x: 0, y: 0, z: 1.03, w: 0.0 },
  ]
}

function getJetWaypoints(layout: LayoutMetrics): HermiteWaypoint[] {
  const { rx, ry, stairsPos, coinPos } = layout
  return [
    { t: 0.0, x: -430 * rx, y: -170 * ry, z: 0, w: 0.42 },
    { t: 0.85, x: -320 * rx, y: -62 * ry, z: 0, w: 0.35 },
    { t: 1.6, x: stairsPos.x + 16 * rx, y: stairsPos.y - 42 * ry, z: 0, w: -0.15 },
    { t: 2.35, x: -15 * rx, y: -96 * ry, z: 0, w: 0.12 },
    { t: 3.2, x: coinPos.x - 12 * rx, y: coinPos.y - 10 * ry, z: 0, w: 0.55 },
    { t: 3.85, x: coinPos.x + 88 * rx, y: 65 * ry, z: 0, w: 2.35 },
    { t: 4.5, x: 95 * rx, y: 85 * ry, z: 0, w: -2.6 },
    { t: 5.0, x: 0, y: 0, z: 0, w: -2.4 },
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

function drawBanknoteVector(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fillColor: string,
  stripeColor: string,
) {
  ctx.fillStyle = '#0F172A'
  ctx.fillRect(-w * 0.5 + 4, -h * 0.5 + 4, w, h)

  ctx.fillStyle = fillColor
  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 2.4
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h)
  ctx.strokeRect(-w * 0.5, -h * 0.5, w, h)

  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.6
  ctx.strokeRect(-w * 0.5 + 6, -h * 0.5 + 6, w - 12, h - 12)

  ctx.fillStyle = stripeColor
  ctx.fillRect(-w * 0.14, -h * 0.5, w * 0.28, h)
  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 1.6
  ctx.strokeRect(-w * 0.14, -h * 0.5, w * 0.28, h)

  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.arc(0, 0, h * 0.26, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#0F172A'
  ctx.font = `900 ${Math.round(h * 0.34)}px "Inter", system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('$', 0, 1)
}

function drawMoneyVortexAndShower(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
) {
  if (t < 4.2) return

  const cx = viewW * 0.5
  const cy = viewH * 0.5

  // Act 3 - 4 (4.2s - 7.1s): 3 cincin orrery (hijau, pink, biru) mengunci pusaran uang
  const vIn = easeOutCubic(clamp((t - 4.2) / 0.75, 0, 1))
  const baseR = Math.min(viewW, viewH) * 0.3 * lerp(1.5, 0.85, vIn)
  const ringColors = ['#10B981', '#F472B6', '#3B82F6']

  ctx.save()
  ctx.globalAlpha = vIn
  ctx.translate(cx, cy)
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.rotate(t * (i % 2 === 0 ? 1.9 : -2.1) + i * 1.05)
    ctx.strokeStyle = ringColors[i] ?? '#10B981'
    ctx.lineWidth = 2.8
    ctx.beginPath()
    ctx.ellipse(0, 0, baseR * (1 - i * 0.15), baseR * (0.58 - i * 0.08), 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
  ctx.restore()

  // Kipas Uang Kertas + Koin Besar Berputar di Tengah (tanpa card)
  if (t < 4.55) return
  const emblemP = clamp((t - 4.55) / 0.85, 0, 1)
  const emblemScale = Math.max(0.05, easeOutBack(emblemP, 1.5))
  const billW = clamp(Math.min(viewW, viewH) * 0.28, 120, 190)
  const billH = billW * 0.54

  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(emblemScale, emblemScale)

  // 3 lembar uang kertas mengipas di belakang koin
  const fan = [
    { angle: -0.42, fill: '#3B82F6', stripe: '#F472B6', y: 10 },
    { angle: 0.42, fill: '#F472B6', stripe: '#10B981', y: 10 },
    { angle: 0.0, fill: '#10B981', stripe: '#38BDF8', y: -6 },
  ]
  for (const f of fan) {
    ctx.save()
    ctx.translate(0, f.y)
    ctx.rotate(f.angle + Math.sin(t * 2.5 + f.angle) * 0.05)
    drawBanknoteVector(ctx, billW, billH, f.fill, f.stripe)
    ctx.restore()
  }

  // Koin raksasa berputar di depan kipas uang
  const coinR = billH * 0.62
  const spinX = Math.max(0.32, Math.abs(Math.cos((t - 4.55) * 2.2)))
  ctx.save()
  ctx.translate(0, 12)
  ctx.scale(spinX, 1)

  ctx.fillStyle = '#0F172A'
  ctx.beginPath()
  ctx.arc(5, 5, coinR, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#34D399'
  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, coinR, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 2.4
  ctx.beginPath()
  ctx.arc(0, 0, coinR * 0.74, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = '#0F172A'
  ctx.font = `900 ${Math.round(coinR * 0.85)}px "Inter", system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('$', 0, 2)
  ctx.restore()

  ctx.restore()

  // Hujan uang kertas & koin beterbangan di sekitar pusaran (4.8s - 7.3s)
  const showerCount = lowEnd ? 10 : 18
  const showerAlpha = easeOutCubic(clamp((t - 4.8) / 0.5, 0, 1))
  for (let i = 0; i < showerCount; i++) {
    const a = (i / showerCount) * Math.PI * 2 + t * 0.55
    const dist = lerp(40, Math.min(viewW, viewH) * 0.44, ((t - 4.8 + i * 0.13) % 1.4) / 1.4)
    const bx = cx + Math.cos(a) * dist
    const by = cy + Math.sin(a) * dist * 0.78
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(a + t * 2.2)
    ctx.globalAlpha = showerAlpha * 0.9
    if (i % 3 === 0) {
      ctx.fillStyle = POP_COLORS[i % POP_COLORS.length] ?? '#10B981'
      ctx.strokeStyle = '#0F172A'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.arc(0, 0, 11, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    } else {
      drawBanknoteVector(
        ctx,
        36,
        20,
        POP_COLORS[i % POP_COLORS.length] ?? '#10B981',
        POP_COLORS[(i + 2) % POP_COLORS.length] ?? '#F472B6',
      )
    }
    ctx.restore()
  }

  // Kilatan drawStarSparkle
  if (t >= 5.2 && t <= 7.2) {
    const sp = Math.sin(clamp((t - 5.2) / 1.2, 0, 1) * Math.PI)
    drawStarSparkle(ctx, cx - billW * 0.45, cy - billH * 0.55, 22 * sp, '#10B981', sp, t)
    drawStarSparkle(ctx, cx + billW * 0.48, cy + billH * 0.4, 20 * sp, '#F472B6', sp, -t)
  }
}

function drawEditorialBackground(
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

  // Garis grid tipis geometris (rgba(15, 23, 42, 0.06))
  const gridStep = lowEnd ? 72 : 54
  const gxOffset = ((-cam.x * 0.15) % gridStep + gridStep) % gridStep
  const gyOffset = ((-cam.y * 0.15) % gridStep + gridStep) % gridStep
  ctx.save()
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = gxOffset; x < viewW; x += gridStep) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x, viewH)
  }
  for (let y = gyOffset; y < viewH; y += gridStep) {
    ctx.moveTo(0, y)
    ctx.lineTo(viewW, y)
  }
  ctx.stroke()
  ctx.restore()

  // Partikel koin pipih, plus (+), segitiga, konfeti warna hijau-pink-biru (tanpa teks besar)
  const step = lowEnd ? 2 : 1
  const { worldScale } = layout
  for (let i = 0; i < confetti.length; i += step) {
    const p = confetti[i]
    if (!p) continue
    const pFactor = p.layer === 0 ? 0.22 : 0.45
    const zoomFactor = lerp(1.0, cam.zoom, pFactor)
    const yLoop = ((p.y - t * p.driftSpeed + 460) % 920) - 460
    const sx = viewW * 0.5 + (p.x - cam.x * pFactor + Math.sin(t + p.phase) * 12) * worldScale * zoomFactor
    const sy = viewH * 0.5 + (yLoop - cam.y * pFactor) * worldScale * zoomFactor
    if (sx < -30 || sx > viewW + 30 || sy < -30 || sy > viewH + 30) continue

    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(p.rot0 + t * p.rotSpeed)
    ctx.globalAlpha = p.layer === 1 ? 0.78 : 0.48
    ctx.fillStyle = p.color
    ctx.strokeStyle = '#0F172A'
    ctx.lineWidth = 1.2

    const s = p.size
    if (p.kind === 'bill') {
      // Uang kertas vektor (hijau/pink/biru) dengan outline tegas
      const bw = s * 2.1
      const bh = s * 1.15
      ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh)
      ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh)
      ctx.fillStyle = '#FFFFFF'
      ctx.beginPath()
      ctx.arc(0, 0, bh * 0.28, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    } else if (p.kind === 'coin') {
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.78, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.arc(0, 0, s * 0.48, 0, Math.PI * 2)
      ctx.stroke()
    } else if (p.kind === 'dollar') {
      ctx.font = `900 ${Math.round(s * 1.4)}px "Inter", system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('$', 0, 0)
    } else if (p.kind === 'plus') {
      ctx.fillRect(-s * 0.7, -s * 0.22, s * 1.4, s * 0.44)
      ctx.fillRect(-s * 0.22, -s * 0.7, s * 0.44, s * 1.4)
    } else {
      ctx.beginPath()
      ctx.moveTo(0, -s * 0.85)
      ctx.lineTo(s * 0.78, s * 0.65)
      ctx.lineTo(-s * 0.78, s * 0.65)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }
}

function drawStonksStaircaseActor(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
) {
  const { x, y } = layout.stairsPos
  const hitElapsed = t - 1.6
  const fadeOut = 1 - smoothstep(4.2, 5.05, t)
  if (fadeOut <= 0.01) return

  const bars = [
    { dx: -48, h: 36, color: '#3B82F6', delay: 0.0 },
    { dx: -16, h: 56, color: '#F472B6', delay: 0.06 },
    { dx: 16, h: 78, color: '#10B981', delay: 0.12 },
    { dx: 48, h: 102, color: '#34D399', delay: 0.18 },
  ]

  ctx.save()
  ctx.globalAlpha = fadeOut
  for (const b of bars) {
    const bounce = Math.abs(springWave(hitElapsed - b.delay, 12.0, 3.8)) * 22
    const bh = b.h + bounce
    const bx = x + b.dx - 12
    const by = y - bh + 34

    // Bayangan editorial tegas
    ctx.fillStyle = '#0F172A'
    ctx.fillRect(bx + 4, by + 4, 24, bh)

    ctx.fillStyle = b.color
    ctx.strokeStyle = '#0F172A'
    ctx.lineWidth = 2.2
    ctx.fillRect(bx, by, 24, bh)
    ctx.strokeRect(bx, by, 24, bh)
  }

  // Percikan star sparkle & kepingan berlian saat dilewati pesawat (t = 1.6s)
  if (hitElapsed > 0 && hitElapsed < 1.6) {
    const bp = clamp(hitElapsed / 1.25, 0, 1)
    drawStarSparkle(ctx, x + 48, y - 78, 28 * (1 - bp * 0.6), '#10B981', (1 - bp) * 0.95, t * 2)

    const shardStep = lowEnd ? 2 : 1
    for (let i = 0; i < diamondShards.length; i += shardStep) {
      const sh = diamondShards[i]
      if (!sh) continue
      const dist = easeOutCubic(bp) * sh.speed
      const sx = x + 16 + Math.cos(sh.angle) * dist
      const sy = y - 48 + Math.sin(sh.angle) * dist
      ctx.save()
      ctx.translate(sx, sy)
      ctx.rotate(sh.angle + t * 3)
      ctx.globalAlpha = (1 - bp) * fadeOut
      ctx.fillStyle = sh.color
      ctx.strokeStyle = '#0F172A'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(0, -sh.size)
      ctx.lineTo(sh.size * 0.7, 0)
      ctx.lineTo(0, sh.size)
      ctx.lineTo(-sh.size * 0.7, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
  }
  ctx.restore()
}

function drawCoinAndPrismActor(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
) {
  const { x, y } = layout.coinPos
  const hitElapsed = t - 3.2
  const bounce = springWave(hitElapsed, 11.0, 3.6) * 0.16
  const fadeOut = 1 - smoothstep(4.3, 5.15, t)
  if (fadeOut <= 0.01) return

  const r = 36 * (1 + bounce)
  const spinX = Math.max(0.28, Math.abs(Math.cos(t * 2.4)))

  ctx.save()
  ctx.globalAlpha = fadeOut

  // Prism Biru-Pink di belakang koin
  ctx.save()
  ctx.translate(x + 28, y - 24)
  ctx.rotate(t * 1.3)
  ctx.fillStyle = '#38BDF8'
  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(0, -24)
  ctx.lineTo(20, 12)
  ctx.lineTo(-20, 12)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // Koin Geometris 2D Berputar
  ctx.save()
  ctx.translate(x - 10, y + 6)
  ctx.scale(spinX, 1)

  ctx.fillStyle = '#0F172A'
  ctx.beginPath()
  ctx.arc(4, 4, r, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#34D399'
  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2)
  ctx.stroke()

  // Simbol berlian di tengah koin
  ctx.fillStyle = '#F472B6'
  ctx.beginPath()
  ctx.moveTo(0, -14)
  ctx.lineTo(11, 0)
  ctx.lineTo(0, 14)
  ctx.lineTo(-11, 0)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.restore()

  // Gelombang pulsa 3 warna & percikan bintang (t = 3.2s)
  if (hitElapsed > 0 && hitElapsed < 1.6) {
    const pulseColors = ['#10B981', '#F472B6', '#3B82F6']
    for (let i = 0; i < 3; i++) {
      const pt = hitElapsed - i * 0.1
      if (pt <= 0 || pt > 1.2) continue
      const p = pt / 1.2
      ctx.strokeStyle = pulseColors[i] ?? '#10B981'
      ctx.globalAlpha = (1 - p) * 0.85 * fadeOut
      ctx.lineWidth = lerp(3.4, 1.0, p)
      ctx.beginPath()
      ctx.arc(x, y, lerp(r, r * 3.1, easeOutCubic(p)), 0, Math.PI * 2)
      ctx.stroke()
    }
    drawStarSparkle(ctx, x, y, 30 * (1 - clamp(hitElapsed / 1.2, 0, 1)), '#0F172A', 0.85 * fadeOut, t * 2)
  }

  ctx.restore()
}

function drawOrigamiMoneyJet(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
) {
  if (t > 5.05) return
  const jetWaypoints = getJetWaypoints(layout)
  const steps = lowEnd ? 10 : 18
  const pts: Array<{ x: number; y: number }> = []
  for (let i = 0; i <= steps; i++) {
    const st = Math.max(0, t - (i / steps) * 0.36)
    const pos = sampleHermite(jetWaypoints, st)
    pts.push({ x: pos.x, y: pos.y })
  }

  const fadeOut = 1 - smoothstep(4.5, 5.0, t)
  const cur = sampleHermite(jetWaypoints, t)
  const prev = sampleHermite(jetWaypoints, Math.max(0, t - 0.03))
  const angle = Math.atan2(cur.y - prev.y, cur.x - prev.x)

  ctx.save()
  ctx.globalAlpha = fadeOut

  // Jejak pita 3 warna (hijau, pink, biru)
  if (pts.length >= 2) {
    const offsets = [
      { dy: -5, color: '#10B981', width: 4.2 },
      { dy: 0, color: '#F472B6', width: 4.8 },
      { dy: 5, color: '#3B82F6', width: 4.2 },
    ]
    for (const off of offsets) {
      const shifted = pts.map((p) => ({
        x: p.x - Math.sin(angle) * off.dy,
        y: p.y + Math.cos(angle) * off.dy,
      }))
      drawTaperedRibbon(ctx, shifted, shifted.length, off.width, off.color)
    }
  }

  // Origami Money Jet (Hijau Emerald-Biru + Garis Pink + Outline #0F172A)
  ctx.translate(cur.x, cur.y)
  ctx.rotate(angle)

  // Sayap atas (Hijau Emerald)
  ctx.fillStyle = '#10B981'
  ctx.strokeStyle = '#0F172A'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(34, 0)
  ctx.lineTo(-24, -22)
  ctx.lineTo(-14, 0)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Sayap bawah (Biru Cobalt)
  ctx.fillStyle = '#3B82F6'
  ctx.beginPath()
  ctx.moveTo(34, 0)
  ctx.lineTo(-14, 0)
  ctx.lineTo(-24, 22)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Lipatan tengah (Pink Chic)
  ctx.fillStyle = '#F472B6'
  ctx.beginPath()
  ctx.moveTo(34, 0)
  ctx.lineTo(-16, -5)
  ctx.lineTo(-16, 5)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.restore()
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
    const grad = cachedCtx.createLinearGradient(0, 0, viewW, viewH)
    grad.addColorStop(0, '#F0FDF4')
    grad.addColorStop(0.5, '#EFF6FF')
    grad.addColorStop(1, '#FFF1F2')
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

  drawEditorialBackground(ctx, viewW, viewH, t, cam, layout, cachedBgGrad)

  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(cam.roll)
  const scale = layout.worldScale * cam.zoom
  ctx.scale(scale, scale)
  ctx.translate(-cam.x, -cam.y)

  drawStonksStaircaseActor(ctx, layout, t)
  drawCoinAndPrismActor(ctx, layout, t)
  drawOrigamiMoneyJet(ctx, layout, t)

  ctx.restore()

  drawMoneyVortexAndShower(ctx, viewW, viewH, t)

  // Act 5 (7.1s - 8.0s): Crisp 3-Color Shockwave Handoff
  const act5Start = Math.max(0, duration - 0.9)
  if (t >= act5Start) {
    const p = clamp((t - act5Start) / (duration - act5Start), 0, 1)
    const cx = viewW * 0.5
    const cy = viewH * 0.5
    const maxR = Math.hypot(cx, cy) * 1.15
    const ringColors = ['#10B981', '#F472B6', '#3B82F6']

    for (let i = 0; i < 3; i++) {
      const rp = clamp(p - i * 0.08, 0, 1)
      if (rp <= 0) continue
      ctx.strokeStyle = ringColors[i] ?? '#10B981'
      ctx.globalAlpha = (1 - rp) * 0.9
      ctx.lineWidth = lerp(5, 1.2, rp)
      ctx.beginPath()
      ctx.arc(cx, cy, lerp(20, maxR * 0.9, easeOutCubic(rp)), 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    const washR = Math.max(12, easeOutCubic(p) * maxR)
    const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, washR)
    wash.addColorStop(0, `rgba(255, 255, 255, ${clamp(p * 1.3, 0, 1)})`)
    wash.addColorStop(0.55, `rgba(240, 253, 244, ${clamp(p * 1.05, 0, 1)})`)
    wash.addColorStop(1, 'rgba(239, 246, 255, 0)')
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
  <div ref="stageRef" class="hanna-money-stage">
    <canvas ref="canvasRef" class="hanna-money-canvas" />
  </div>
</template>

<style scoped>
.hanna-money-stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  width: 100dvw;
  height: 100vh;
  height: 100dvh;
  background: #f0fdf4;
  overflow: hidden;
  pointer-events: none;
  z-index: 50;
}

.hanna-money-canvas {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
