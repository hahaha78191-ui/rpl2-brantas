<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { isLowEndDevice, useGsapContext } from '@/composables/useGsapAnimations'
import redIntroAudio from "@/assets/spesialCard/habib/red'.mp3"
import zeroOneAudio from '@/assets/spesialCard/habib/zeroOne.mp3'

export interface DialBeatPayload {
  index: number
  digit: '0' | '1'
  label: 'Zero' | 'One'
  time: number
}

const props = withDefaults(
  defineProps<{
    enableSynthClick?: boolean
  }>(),
  {
    enableSynthClick: false,
  },
)

const emit = defineEmits<{
  complete: []
  sequenceStart: []
  beat: [payload: DialBeatPayload]
}>()

const stageRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const audioNeedsGesture = ref(false)
const audioError = ref('')
const { gsap, initGsap } = useGsapContext(() => stageRef.value)
const lowEnd = isLowEndDevice()

// Pengaturan timing ketukan 0-1-0-1 (ubah SEQ_STEP jika perlu menyesuaikan durasi audio)
const SEQ_START = 4.30
const SEQ_STEP = 0.45
const THROW_START = SEQ_START + SEQ_STEP * 3 // 6.10s
const DURATION_SEC = THROW_START + 1.5 // 7.60s

interface HermiteWaypoint {
  t: number
  x: number
  y: number
  z: number
  w?: number
}

interface Star {
  x: number
  y: number
  size: number
  layer: 0 | 1
  color: string
  twinkleSpeed: number
  twinklePhase: number
  isSparkle: boolean
  baseAlpha: number
}

interface Building2D {
  xRatio: number
  wRatio: number
  hRatio: number
  layer: 'back' | 'mid' | 'front'
  color: string
  roofColor: string
  hasWindows: boolean
  hasHelipad?: boolean
}

interface LayoutMetrics {
  rx: number
  ry: number
  worldScale: number
  hoverPos: { x: number; y: number }
  helipadPos: { x: number; y: number }
  towerPos: { x: number; y: number }
}

// ---------------------------------------------------------------------------
// Math & Easing Helpers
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

function easeInQuad(x: number): number {
  const t = clamp(x, 0, 1)
  return t * t
}

function easeInExpo(x: number): number {
  const t = clamp(x, 0, 1)
  return t === 0 ? 0 : Math.pow(2, 10 * t - 10)
}

function easeOutBack(x: number, overshoot = 1.70158): number {
  const t = clamp(x, 0, 1) - 1
  return 1 + (overshoot + 1) * t * t * t + overshoot * t * t
}

function springWave(elapsedAfterTrigger: number, freq = 11.0, decay = 4.2): number {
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
      const d = Math.max(b.t - a.t, 1e-4)
      return (getVal(b) - getVal(a)) / d
    }
    if (k === n - 1) {
      const a = points[n - 2]
      const b = points[n - 1]
      if (!a || !b) return 0
      const d = Math.max(b.t - a.t, 1e-4)
      return (getVal(b) - getVal(a)) / d
    }
    const prev = points[k - 1]
    const cur = points[k]
    const next = points[k + 1]
    if (!prev || !cur || !next) return 0
    const dPrev = Math.max(cur.t - prev.t, 1e-4)
    const dNext = Math.max(next.t - cur.t, 1e-4)
    return 0.5 * ((getVal(cur) - getVal(prev)) / dPrev + (getVal(next) - getVal(cur)) / dNext)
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
const STAR_PALETTE = ['#F8FAFC', '#FFE7C4', '#CFE5FF', '#FDE68A']
const stars: Star[] = []

const BUILDINGS: Building2D[] = [
  { xRatio: -0.68, wRatio: 0.14, hRatio: 0.44, layer: 'back', color: '#0F172A', roofColor: '#1E293B', hasWindows: true },
  { xRatio: -0.46, wRatio: 0.16, hRatio: 0.58, layer: 'back', color: '#131D35', roofColor: '#253558', hasWindows: true },
  { xRatio: -0.22, wRatio: 0.13, hRatio: 0.36, layer: 'back', color: '#0E1629', roofColor: '#1E293B', hasWindows: true },
  { xRatio: 0.18, wRatio: 0.15, hRatio: 0.46, layer: 'back', color: '#131D35', roofColor: '#253558', hasWindows: true },
  { xRatio: 0.52, wRatio: 0.16, hRatio: 0.52, layer: 'back', color: '#0F172A', roofColor: '#1E293B', hasWindows: true },

  { xRatio: -0.32, wRatio: 0.11, hRatio: 0.52, layer: 'mid', color: '#0B1222', roofColor: '#334155', hasWindows: true },
  { xRatio: 0.0, wRatio: 0.18, hRatio: 0.25, layer: 'mid', color: '#111A2E', roofColor: '#38BDF8', hasWindows: true, hasHelipad: true },
  { xRatio: 0.36, wRatio: 0.12, hRatio: 0.56, layer: 'mid', color: '#0A101E', roofColor: '#334155', hasWindows: true },

  { xRatio: -0.58, wRatio: 0.10, hRatio: 0.62, layer: 'front', color: '#060A14', roofColor: '#1E293B', hasWindows: false },
  { xRatio: 0.62, wRatio: 0.11, hRatio: 0.60, layer: 'front', color: '#060A14', roofColor: '#1E293B', hasWindows: false },
]

function buildSceneData() {
  stars.length = 0
  const rng = createRng(20261212)
  for (let i = 0; i < 160; i++) {
    const isNear = i >= 100
    const isSparkle = isNear && rng() > 0.74
    stars.push({
      x: (rng() - 0.5) * 1950,
      y: -80 - rng() * 760,
      size: isSparkle ? 2.2 + rng() * 1.8 : isNear ? 1.1 + rng() * 1.3 : 0.7 + rng() * 0.9,
      layer: isNear ? 1 : 0,
      color: STAR_PALETTE[Math.floor(rng() * STAR_PALETTE.length)] ?? '#F8FAFC',
      twinkleSpeed: 1.5 + rng() * 3.0,
      twinklePhase: rng() * Math.PI * 2,
      isSparkle,
      baseAlpha: isNear ? 0.55 + rng() * 0.42 : 0.25 + rng() * 0.45,
    })
  }
}

buildSceneData()

// ---------------------------------------------------------------------------
// Layout, Camera & Plane Choreography
// ---------------------------------------------------------------------------
function getLayout(viewW: number, viewH: number): LayoutMetrics {
  const aspect = clamp(viewW / Math.max(viewH, 1), 0.45, 2.2)
  let rx = 1.0
  let ry = 0.85

  if (aspect >= 1.0) {
    const k = clamp((aspect - 1.0) / 0.85, 0, 1)
    rx = 1.0
    ry = lerp(0.92, 0.78, k)
  } else {
    const k = clamp((aspect - 0.45) / 0.55, 0, 1)
    rx = lerp(0.52, 1.0, k)
    ry = lerp(1.28, 0.92, k)
  }

  const worldScale = Math.min(viewW / (640 * rx + 180), viewH / (390 * ry + 180))

  return {
    rx,
    ry,
    worldScale,
    hoverPos: { x: 0, y: -38 * ry },
    helipadPos: { x: 0, y: 122 * ry },
    towerPos: { x: 275 * rx, y: 18 * ry },
  }
}

function getPlaneWaypoints(layout: LayoutMetrics): HermiteWaypoint[] {
  const { rx, ry, hoverPos } = layout
  return [
    { t: -0.3, x: -460 * rx, y: 16 * ry, z: 16, w: -0.05 },
    { t: 0.0, x: -380 * rx, y: 12 * ry, z: 18, w: -0.04 },
    { t: 0.9, x: -40 * rx, y: -10 * ry, z: -22, w: -0.06 },
    { t: 1.75, x: 365 * rx, y: 20 * ry, z: 24, w: -0.05 },
    { t: 2.08, x: 382 * rx, y: -92 * ry, z: 28, w: -Math.PI * 0.58 },
    { t: 2.38, x: 145 * rx, y: -165 * ry, z: 24, w: -Math.PI * 1.25 },
    { t: 2.66, x: -162 * rx, y: -74 * ry, z: 20, w: -Math.PI * 2.0 },
    { t: 3.02, x: -82 * rx, y: -46 * ry, z: 18, w: -Math.PI * 2.0 },
    { t: 3.35, x: hoverPos.x, y: hoverPos.y, z: 18, w: -Math.PI * 2.0 },
  ]
}

const BEATS: DialBeatPayload[] = [
  { index: 0, digit: '0', label: 'Zero', time: SEQ_START },
  { index: 1, digit: '1', label: 'One', time: SEQ_START + SEQ_STEP },
  { index: 2, digit: '0', label: 'Zero', time: SEQ_START + SEQ_STEP * 2 },
  { index: 3, digit: '1', label: 'One', time: SEQ_START + SEQ_STEP * 3 },
]

const STEP_BEATS: Array<{
  digit: '0' | '1'
  start: number
  end: number
  hasRing: boolean
  hasSparkle: boolean
}> = [
  { digit: '0', start: SEQ_START, end: SEQ_START + SEQ_STEP, hasRing: true, hasSparkle: false },
  { digit: '1', start: SEQ_START + SEQ_STEP, end: SEQ_START + SEQ_STEP * 2, hasRing: false, hasSparkle: false },
  { digit: '0', start: SEQ_START + SEQ_STEP * 2, end: SEQ_START + SEQ_STEP * 3, hasRing: false, hasSparkle: true },
  { digit: '1', start: SEQ_START + SEQ_STEP * 3, end: THROW_START + 0.02, hasRing: false, hasSparkle: false },
]

function getCameraFrames(layout: LayoutMetrics): HermiteWaypoint[] {
  const { rx, ry, hoverPos } = layout
  return [
    { t: 0.0, x: -340 * rx, y: 12 * ry, z: 1.82, w: -0.035 },
    { t: 0.9, x: -35 * rx, y: -8 * ry, z: 1.62, w: -0.015 },
    { t: 1.75, x: 325 * rx, y: 14 * ry, z: 1.48, w: 0.03 },
    { t: 2.38, x: 125 * rx, y: -100 * ry, z: 1.25, w: 0.018 },
    { t: 2.95, x: -55 * rx, y: -42 * ry, z: 1.32, w: 0.005 },
    { t: 3.35, x: hoverPos.x, y: hoverPos.y - 6 * ry, z: 1.85, w: 0.0 },
    { t: SEQ_START, x: hoverPos.x, y: hoverPos.y - 8 * ry, z: 1.72, w: 0.0 },
    { t: THROW_START, x: hoverPos.x, y: hoverPos.y - 8 * ry, z: 1.78, w: 0.0 },
    { t: DURATION_SEC, x: 0, y: 0, z: 1.0, w: 0.0 },
  ]
}

function getCameraState(t: number, camFrames: HermiteWaypoint[]) {
  const sampled = sampleHermite(camFrames, t)
  return { x: sampled.x, y: sampled.y, zoom: sampled.z, roll: sampled.w }
}

// ---------------------------------------------------------------------------
// Synth Click Audio
// ---------------------------------------------------------------------------
let audioCtx: AudioContext | null = null

function playDialClickSound(digit: '0' | '1') {
  if (!props.enableSynthClick) return
  try {
    if (!audioCtx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (AudioCtor) audioCtx = new AudioCtor()
    }
    if (!audioCtx) return
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {})
    }

    const now = audioCtx.currentTime
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()

    osc.type = 'triangle'
    osc.frequency.setValueAtTime(digit === '0' ? 540 : 810, now)
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.08)

    gain.gain.setValueAtTime(0.16, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09)

    osc.connect(gain)
    gain.connect(audioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.09)
  } catch {
    // Abaikan bila autoplay diblokir browser
  }
}

// ---------------------------------------------------------------------------
// Drawing Helpers (Pure 2D Flat Vector)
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
  if (alpha <= 0.01) return
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rot)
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

function drawSkyAndConstellation(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  cam: { x: number; y: number; zoom: number; roll: number },
  layout: LayoutMetrics,
  skyGrad: CanvasGradient,
) {
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, viewW, viewH)

  const openReveal = easeOutCubic(clamp(t / 0.38, 0, 1))
  const { worldScale } = layout
  const starStep = lowEnd ? 2 : 1

  for (let i = 0; i < stars.length; i += starStep) {
    const s = stars[i]
    if (!s) continue
    const pFactor = s.layer === 0 ? 0.16 : 0.34
    const zoomFactor = lerp(1.0, cam.zoom, pFactor)
    const sx = viewW * 0.5 + (s.x - cam.x * pFactor) * worldScale * zoomFactor
    const sy = viewH * 0.5 + (s.y - cam.y * pFactor) * worldScale * zoomFactor
    if (sx < -40 || sx > viewW + 40 || sy < -40 || sy > viewH + 40) continue

    const twinkle = 0.72 + 0.28 * Math.sin(t * s.twinkleSpeed + s.twinklePhase)
    const alpha = s.baseAlpha * twinkle * openReveal

    if (s.isSparkle && !lowEnd) {
      drawStarSparkle(ctx, sx, sy, s.size * 2.1, s.color, alpha)
    } else {
      ctx.globalAlpha = alpha
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1

  const cx = viewW * 0.5 - cam.x * worldScale * 0.22
  const cy = viewH * 0.16 - cam.y * worldScale * 0.22
  const vPts: Array<[number, number]> = [
    [cx - 88, cy - 34],
    [cx - 42, cy - 10],
    [cx, cy + 36],
    [cx + 42, cy - 10],
    [cx + 88, cy - 34],
  ]

  ctx.save()
  ctx.globalAlpha = 0.34 * openReveal
  ctx.strokeStyle = '#93C5FD'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  vPts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)))
  ctx.stroke()

  vPts.forEach(([px, py]) => {
    drawStarSparkle(ctx, px, py, 6.5, '#E0F2FE', 0.95)
  })
  ctx.restore()
}

function drawVectorTower(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { x, y } = layout.towerPos
  const baseY = 230 * layout.ry
  const topY = y - 168 * layout.ry
  const totalH = baseY - topY
  const baseW = 64

  ctx.save()
  const segments = [
    { f0: 0.0, f1: 0.35, w0: baseW, w1: baseW * 0.54, col: '#DC2626' },
    { f0: 0.35, f1: 0.56, w0: baseW * 0.54, w1: baseW * 0.36, col: '#F1F5F9' },
    { f0: 0.56, f1: 0.78, w0: baseW * 0.36, w1: baseW * 0.22, col: '#DC2626' },
    { f0: 0.78, f1: 1.0, w0: baseW * 0.22, w1: baseW * 0.09, col: '#F1F5F9' },
  ]

  for (const seg of segments) {
    const y0 = baseY - totalH * seg.f0
    const y1 = baseY - totalH * seg.f1
    ctx.fillStyle = seg.col
    ctx.beginPath()
    ctx.moveTo(x - seg.w0 * 0.5, y0)
    ctx.lineTo(x + seg.w0 * 0.5, y0)
    ctx.lineTo(x + seg.w1 * 0.5, y1)
    ctx.lineTo(x - seg.w1 * 0.5, y1)
    ctx.closePath()
    ctx.fill()
  }

  const deckY = baseY - totalH * 0.56
  ctx.fillStyle = '#FBBF24'
  ctx.fillRect(x - baseW * 0.28, deckY - 5, baseW * 0.56, 8)

  ctx.strokeStyle = '#F8FAFC'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(x, topY)
  ctx.lineTo(x, topY - 22)
  ctx.stroke()

  const beacon = 0.4 + 0.6 * Math.abs(Math.sin(t * 4.5))
  ctx.fillStyle = `rgba(248, 113, 113, ${beacon})`
  ctx.beginPath()
  ctx.arc(x, topY - 24, 3.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawBuildingsByLayer(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  layer: 'back' | 'mid' | 'front',
  t: number,
  alphaScale = 1,
) {
  const { rx, ry } = layout
  const groundY = 235 * ry
  const worldW = 960 * rx
  const worldH = 440 * ry

  ctx.save()
  ctx.globalAlpha = alphaScale

  for (let idx = 0; idx < BUILDINGS.length; idx++) {
    const b = BUILDINGS[idx]
    if (!b || b.layer !== layer) continue

    const bw = b.wRatio * worldW
    const bh = b.hRatio * worldH
    const bx = b.xRatio * worldW - bw * 0.5
    const by = groundY - bh

    ctx.fillStyle = b.color
    ctx.fillRect(bx, by, bw, bh)

    ctx.fillStyle = b.roofColor
    ctx.fillRect(bx, by, bw, 4)

    if (b.hasWindows) {
      const cols = 3
      const rows = Math.max(2, Math.floor(bh / 26))
      const padX = bw * 0.16
      const gap = 5
      const winW = Math.max(4, (bw - padX * 2 - (cols - 1) * gap) / cols)
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if ((r + c + idx) % 3 === 0) continue
          ctx.fillStyle = (r * c + idx) % 4 === 0 ? '#FDE047' : 'rgba(250, 204, 21, 0.34)'
          ctx.fillRect(bx + padX + c * (winW + gap), by + r * 20, winW, 7)
        }
      }
    }

    if (b.hasHelipad) {
      const hx = bx + bw * 0.5
      const hy = by + 2
      const pulse = 0.55 + 0.45 * Math.sin(t * 5)

      ctx.strokeStyle = `rgba(56, 189, 248, ${0.75 * pulse})`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(hx, hy, bw * 0.34, 7, 0, 0, Math.PI * 2)
      ctx.stroke()

      ctx.fillStyle = '#E0F2FE'
      ctx.font = '800 10px "Inter", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('H', hx, hy + 0.5)
    }
  }

  ctx.restore()
}

function drawSearchlights2D(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  targetX: number,
  targetY: number,
  intensity: number,
) {
  if (intensity <= 0.01) return
  const groundY = 235 * layout.ry
  const sources = [layout.helipadPos.x - 150 * layout.rx, layout.helipadPos.x + 150 * layout.rx]

  ctx.save()
  for (const sx of sources) {
    const grad = ctx.createLinearGradient(sx, groundY, targetX, targetY)
    grad.addColorStop(0, `rgba(253, 224, 71, ${0.34 * intensity})`)
    grad.addColorStop(1, `rgba(253, 224, 71, ${0.05 * intensity})`)

    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.moveTo(sx - 14, groundY)
    ctx.lineTo(sx + 14, groundY)
    ctx.lineTo(targetX + 46, targetY)
    ctx.lineTo(targetX - 46, targetY)
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

function drawRedDialFighter2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tiltRad: number,
  dialAngleRad: number,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.rotate(tiltRad)

  ctx.fillStyle = '#FBBF24'
  ctx.beginPath()
  ctx.moveTo(-64, -5)
  ctx.lineTo(-92, 0)
  ctx.lineTo(-64, 6)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#38BDF8'
  ctx.beginPath()
  ctx.moveTo(-64, -2.5)
  ctx.lineTo(-80, 0)
  ctx.lineTo(-64, 2.5)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#991B1B'
  ctx.beginPath()
  ctx.moveTo(-48, -8)
  ctx.lineTo(-70, -32)
  ctx.lineTo(-38, -28)
  ctx.lineTo(-20, -8)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#DC2626'
  ctx.beginPath()
  ctx.moveTo(-64, -9)
  ctx.lineTo(26, -13)
  ctx.lineTo(82, 3)
  ctx.lineTo(62, 16)
  ctx.lineTo(-58, 14)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#B91C1C'
  ctx.beginPath()
  ctx.moveTo(-58, 4)
  ctx.lineTo(82, 3)
  ctx.lineTo(62, 16)
  ctx.lineTo(-58, 14)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = '#FCA5A5'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-64, -9)
  ctx.lineTo(26, -13)
  ctx.lineTo(82, 3)
  ctx.stroke()

  ctx.fillStyle = '#F59E0B'
  ctx.beginPath()
  ctx.moveTo(10, 2)
  ctx.lineTo(36, 2)
  ctx.lineTo(31, 11)
  ctx.lineTo(7, 11)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#FBBF24'
  ctx.beginPath()
  ctx.moveTo(68, 3)
  ctx.lineTo(90, 1)
  ctx.lineTo(74, 10)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#38BDF8'
  ctx.beginPath()
  ctx.moveTo(4, -11)
  ctx.lineTo(40, -9)
  ctx.lineTo(58, 0)
  ctx.lineTo(14, 0)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
  ctx.beginPath()
  ctx.moveTo(13, -9)
  ctx.lineTo(30, -8)
  ctx.lineTo(22, -2)
  ctx.lineTo(8, -2)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#991B1B'
  ctx.beginPath()
  ctx.moveTo(-30, 8)
  ctx.lineTo(-8, 26)
  ctx.lineTo(22, 22)
  ctx.lineTo(14, 9)
  ctx.closePath()
  ctx.fill()

  ctx.save()
  ctx.translate(-12, -13)

  ctx.fillStyle = '#0F172A'
  ctx.fillRect(-26, -4, 52, 6)

  ctx.fillStyle = '#1E293B'
  ctx.beginPath()
  ctx.moveTo(-18, -4)
  ctx.lineTo(-21, -36)
  ctx.lineTo(21, -36)
  ctx.lineTo(18, -4)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#EF4444'
  ctx.fillRect(-18.5, -12, 37, 6)

  ctx.save()
  ctx.translate(0, -23)
  ctx.rotate(dialAngleRad)

  ctx.fillStyle = '#0F172A'
  ctx.strokeStyle = '#FBBF24'
  ctx.lineWidth = 2.0
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    const hx = Math.cos(a) * 9.5
    const hy = Math.sin(a) * 9.5
    if (i === 0) ctx.moveTo(hx, hy)
    else ctx.lineTo(hx, hy)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.strokeStyle = '#FDE047'
  ctx.lineWidth = 1.6
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 2.5, Math.sin(a) * 2.5)
    ctx.lineTo(Math.cos(a) * 7.8, Math.sin(a) * 7.8)
    ctx.stroke()
  }

  ctx.fillStyle = '#38BDF8'
  ctx.beginPath()
  ctx.arc(0, -5.5, 2.0, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
  ctx.restore()
  ctx.restore()
}

/**
 * Tulisan 0 1 0 1 muncul 1 per 1 tepat di atas topi pesawat,
 * berwarna merah hanya garis border/outline saja (tanpa isi padat).
 */
function drawZeroOneSingleStep(
  ctx: CanvasRenderingContext2D,
  planeX: number,
  planeY: number,
  t: number,
) {
  // Tepat di atas topi pesawat (-12 adalah posisi sumbu X topi)
  const bx = planeX - 12
  const by = planeY - 82

  for (const b of STEP_BEATS) {
    if (t < b.start || t >= b.end) continue

    const dur = b.end - b.start
    const elapsed = t - b.start
    const fadeOut = 1 - smoothstep(dur - 0.09, dur, elapsed)
    const popScale =
      easeOutBack(clamp(elapsed / 0.18, 0, 1)) * lerp(1, 0.76, smoothstep(dur - 0.09, dur, elapsed))

    if (b.hasRing && elapsed < 0.4) {
      const rp = elapsed / 0.4
      ctx.save()
      ctx.strokeStyle = `rgba(239, 35, 35, ${(1 - rp) * 0.9})`
      ctx.lineWidth = lerp(3.2, 1.0, rp)
      ctx.beginPath()
      ctx.arc(bx, by, lerp(12, 42, easeOutCubic(rp)), 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    if (b.hasSparkle && elapsed < 0.38) {
      const sp = elapsed / 0.38
      drawStarSparkle(ctx, bx + 20, by - 18, lerp(10, 26, sp), '#FCA5A5', 1 - sp, sp * 1.4)
    }

    ctx.save()
    ctx.translate(bx, by)
    ctx.scale(popScale, popScale)
    ctx.globalAlpha = fadeOut

    ctx.font = '900 48px "Inter", "Segoe UI", system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    if (lowEnd) {
      ctx.lineWidth = 7.5
      ctx.strokeStyle = 'rgba(239, 35, 35, 0.32)'
      ctx.strokeText(b.digit, 0, 0)
    } else {
      ctx.shadowColor = 'rgba(239, 35, 35, 0.9)'
      ctx.shadowBlur = 10
    }

    // Hanya border/outline warna merah (tanpa fill padat)
    ctx.lineWidth = 3.2
    ctx.strokeStyle = '#EF2323'
    ctx.strokeText(b.digit, 0, 0)
    ctx.restore()
  }

  // Kilatan energi ke bawah memicu lemparan kartu
  if (t >= THROW_START - 0.14 && t <= THROW_START + 0.08) {
    const beamEnv = Math.sin(clamp((t - (THROW_START - 0.14)) / 0.22, 0, 1) * Math.PI)
    ctx.save()
    ctx.strokeStyle = `rgba(239, 35, 35, ${beamEnv * 0.95})`
    ctx.lineWidth = 4.6 * beamEnv
    ctx.beginPath()
    ctx.moveTo(planeX, planeY - 40)
    ctx.lineTo(planeX, planeY + 28)
    ctx.stroke()
    ctx.restore()
  }
}

/**
 * Logo "V" Merah-Hitam Sesuai Referensi User
 */
function drawLupinVCrest(ctx: CanvasRenderingContext2D, scale: number) {
  ctx.save()
  ctx.scale(scale, scale)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  ctx.fillStyle = '#080808'
  ctx.strokeStyle = '#050505'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(-36, 30)
  ctx.lineTo(-84, 34)
  ctx.lineTo(-104, 10)
  ctx.lineTo(-90, 44)
  ctx.lineTo(-20, 62)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#EF2323'
  ctx.beginPath()
  ctx.moveTo(-40, 31)
  ctx.lineTo(-84, 34)
  ctx.lineTo(-103, 12)
  ctx.lineTo(-88, 41)
  ctx.lineTo(-76, 44)
  ctx.lineTo(-92, 27)
  ctx.lineTo(-78, 39)
  ctx.lineTo(-36, 36)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#EF2323'
  ctx.strokeStyle = '#050505'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(36, 30)
  ctx.lineTo(84, 34)
  ctx.lineTo(104, 10)
  ctx.lineTo(90, 44)
  ctx.lineTo(20, 62)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#070707'
  ctx.beginPath()
  ctx.moveTo(0, -54)
  ctx.lineTo(-26, -63)
  ctx.quadraticCurveTo(-40, -45, -24, -22)
  ctx.lineTo(0, 20)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#EF2323'
  ctx.beginPath()
  ctx.moveTo(0, -54)
  ctx.lineTo(26, -63)
  ctx.quadraticCurveTo(40, -45, 24, -22)
  ctx.lineTo(0, 20)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = '#050505'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.moveTo(-26, -63)
  ctx.lineTo(0, -54)
  ctx.lineTo(26, -63)
  ctx.stroke()

  ctx.fillStyle = '#EF2323'
  ctx.strokeStyle = '#050505'
  ctx.lineWidth = 3.8
  ctx.beginPath()
  ctx.moveTo(-100, -86)
  ctx.lineTo(-20, -64)
  ctx.quadraticCurveTo(-36, -46, -24, -22)
  ctx.lineTo(0, 20)
  ctx.lineTo(0, 88)
  ctx.lineTo(-14, 74)
  ctx.lineTo(-78, -68)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#070707'
  ctx.beginPath()
  ctx.moveTo(-76, -68)
  ctx.lineTo(-34, -56)
  ctx.quadraticCurveTo(-44, -44, -34, -24)
  ctx.lineTo(0, 38)
  ctx.lineTo(0, 62)
  ctx.lineTo(-12, 50)
  ctx.closePath()
  ctx.fill()

  ctx.fillStyle = '#EF2323'
  ctx.strokeStyle = '#050505'
  ctx.lineWidth = 4.2
  ctx.beginPath()
  ctx.moveTo(100, -86)
  ctx.lineTo(20, -64)
  ctx.quadraticCurveTo(36, -46, 24, -22)
  ctx.lineTo(0, 20)
  ctx.lineTo(0, 88)
  ctx.lineTo(14, 74)
  ctx.lineTo(78, -68)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#070707'
  ctx.beginPath()
  ctx.moveTo(100, -86)
  ctx.lineTo(78, -68)
  ctx.lineTo(14, 74)
  ctx.lineTo(0, 88)
  ctx.lineTo(0, 74)
  ctx.lineTo(10, 66)
  ctx.lineTo(68, -62)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = '#050505'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, -54)
  ctx.lineTo(0, 88)
  ctx.stroke()

  ctx.restore()
}

function drawThrownCallingCard2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cardW: number,
  cardH: number,
  rotRad: number,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotRad)

  const bgGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, cardH * 0.68)
  bgGrad.addColorStop(0, '#4C0509')
  bgGrad.addColorStop(1, '#240204')
  ctx.fillStyle = bgGrad
  ctx.fillRect(-cardW * 0.5, -cardH * 0.5, cardW, cardH)

  ctx.strokeStyle = '#991B1B'
  ctx.lineWidth = 4
  ctx.strokeRect(-cardW * 0.5 + 4, -cardH * 0.5 + 4, cardW - 8, cardH - 8)

  ctx.strokeStyle = '#EF2323'
  ctx.lineWidth = 1.6
  ctx.strokeRect(-cardW * 0.5 + 10, -cardH * 0.5 + 10, cardW - 20, cardH - 20)

  drawLupinVCrest(ctx, cardW / 245)

  ctx.restore()
}

function drawSpeedLines2D(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  intensity: number,
  t: number,
) {
  if (intensity <= 0.01) return
  const cx = viewW * 0.5
  const cy = viewH * 0.5
  const maxR = Math.hypot(cx, cy)
  const count = lowEnd ? 14 : 24

  ctx.save()
  ctx.globalAlpha = intensity * 0.72
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.sin(t * 20 + i) * 0.03
    const inner = maxR * (0.28 + ((i * 7) % 5) * 0.05)
    const outer = maxR * 1.15
    ctx.strokeStyle = i % 3 === 0 ? '#FDE047' : i % 2 === 0 ? '#EF4444' : '#FFFFFF'
    ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.8
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner)
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer)
    ctx.stroke()
  }
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Main Frame Loop & Lifecycle (GSAP-driven)
// ---------------------------------------------------------------------------
let completed = false
let sequenceStartedEmitted = false
let lastBeatTriggered = -1
let resizeObserver: ResizeObserver | null = null

let cachedViewW = 0
let cachedViewH = 0
let cachedCtx: CanvasRenderingContext2D | null = null
let cachedLayout: LayoutMetrics | null = null
let cachedPlaneWaypoints: HermiteWaypoint[] | null = null
let cachedCamFrames: HermiteWaypoint[] | null = null
let cachedSkyGrad: CanvasGradient | null = null
let lastBlurActive = false
const trailPtsBuf: Array<{ x: number; y: number }> = Array.from({ length: 24 }, () => ({ x: 0, y: 0 }))

let openingAudio: HTMLAudioElement | null = null
let activeAudio: HTMLAudioElement | null = null
let retryAudio: HTMLAudioElement | null = null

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
  if (sizeChanged || !cachedLayout) {
    cachedLayout = getLayout(viewW, viewH)
    cachedPlaneWaypoints = getPlaneWaypoints(cachedLayout)
    cachedCamFrames = getCameraFrames(cachedLayout)
    if (cachedCtx) {
      const bg = cachedCtx.createLinearGradient(0, 0, 0, viewH)
      bg.addColorStop(0, '#040712')
      bg.addColorStop(0.6, '#0B132B')
      bg.addColorStop(1, '#162244')
      cachedSkyGrad = bg
    }
  }
}

function handleAudioError() {
  audioError.value = 'Audio intro Habib gagal dimuat.'
  console.error('Failed to load a Habib intro audio file.')
}

function playAudio(audio: HTMLAudioElement) {
  retryAudio = audio
  void audio
    .play()
    .then(() => {
      audioNeedsGesture.value = false
      audioError.value = ''
    })
    .catch((error: unknown) => {
      if (!activeAudio) return
      if (error instanceof DOMException && error.name === 'AbortError') return
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        audioNeedsGesture.value = true
        return
      }

      audioError.value = 'Audio intro Habib gagal diputar.'
      console.error('Failed to play a Habib intro audio file.', error)
    })
}

function playZeroOneAudio() {
  if (!activeAudio) return

  activeAudio.pause()
  activeAudio.currentTime = 0
  playAudio(activeAudio)
}

function retryPendingAudio() {
  if (!retryAudio) return

  retryAudio.pause()
  retryAudio.currentTime = 0
  playAudio(retryAudio)
}

function drawFrame(rawTimeSec: number) {
  const canvas = canvasRef.value
  if (!canvas) return
  if (
    cachedViewW === 0 ||
    cachedViewH === 0 ||
    !cachedLayout ||
    !cachedPlaneWaypoints ||
    !cachedCamFrames ||
    !cachedSkyGrad
  ) {
    syncCanvasSize()
  }

  const ctx = cachedCtx ?? canvas.getContext('2d', { alpha: false })
  if (!ctx || !cachedLayout || !cachedPlaneWaypoints || !cachedCamFrames || !cachedSkyGrad) return
  cachedCtx = ctx

  const viewW = cachedViewW
  const viewH = cachedViewH
  const dpr = canvas.width / Math.max(viewW, 1)
  const t = clamp(rawTimeSec, 0, DURATION_SEC)

  ctx.save()
  ctx.scale(dpr, dpr)

  if (t >= DURATION_SEC - 0.06) {
    if (lastBlurActive) {
      canvas.style.filter = ''
      canvas.style.transform = ''
      lastBlurActive = false
    }
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, viewW, viewH)
    ctx.restore()
    return
  }

  // Efek blur + punch zoom saat pesawat mengerem/mendarat ke posisi hover
  const landingBlurEnv =
    t >= 3.05 && t <= 3.85 ? Math.sin(clamp((t - 3.05) / 0.8, 0, 1) * Math.PI) : 0
  if (landingBlurEnv > 0.03) {
    const blurPx = landingBlurEnv * (lowEnd ? 2.5 : 4.5)
    const punchScale = 1 + landingBlurEnv * 0.045
    canvas.style.filter = `blur(${blurPx.toFixed(1)}px)`
    canvas.style.transform = `scale(${punchScale.toFixed(3)})`
    lastBlurActive = true
  } else if (lastBlurActive) {
    canvas.style.filter = ''
    canvas.style.transform = ''
    lastBlurActive = false
  }

  const layout = cachedLayout
  const cam = getCameraState(t, cachedCamFrames)
  const planeWaypoints = cachedPlaneWaypoints

  if (t >= SEQ_START && !sequenceStartedEmitted) {
    sequenceStartedEmitted = true
    if (activeAudio) {
      activeAudio.pause()
      activeAudio.currentTime = 0
      playZeroOneAudio()
    }
    emit('sequenceStart')
  }

  let dialAngle = 0
  for (const b of BEATS) {
    if (t >= b.time) {
      const rotP = clamp((t - b.time) / 0.18, 0, 1)
      dialAngle += easeOutBack(rotP) * (Math.PI / 2)
      if (lastBeatTriggered < b.index) {
        lastBeatTriggered = b.index
        playDialClickSound(b.digit)
        emit('beat', b)
      }
    }
  }

  drawSkyAndConstellation(ctx, viewW, viewH, t, cam, layout, cachedSkyGrad)

  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(cam.roll)
  const scale = layout.worldScale * cam.zoom
  ctx.scale(scale, scale)
  ctx.translate(-cam.x, -cam.y)

  drawVectorTower(ctx, layout, t)
  drawBuildingsByLayer(ctx, layout, 'back', t, 1)

  let planeX = layout.hoverPos.x
  let planeY = layout.hoverPos.y
  let planeZ = 18
  let planeTilt = 0
  let showPlane = true
  let searchlightIntensity = 0
  let trailCount = 0

  if (t < 3.35) {
    const pos = sampleHermite(planeWaypoints, t)
    planeX = pos.x
    planeY = pos.y
    planeZ = pos.z
    planeTilt = pos.w

    const steps = lowEnd ? 10 : 20
    for (let i = 0; i <= steps; i++) {
      const st = t - (i / steps) * 0.34
      const pt = sampleHermite(planeWaypoints, st)
      const tailOffsetX = -Math.cos(pt.w) * 56
      const tailOffsetY = -Math.sin(pt.w) * 56
      const slot = trailPtsBuf[trailCount++]
      if (slot) {
        slot.x = pt.x + tailOffsetX
        slot.y = pt.y + tailOffsetY
      }
    }
  } else if (t < SEQ_START) {
    const elapsed = t - 3.35
    const wave = springWave(elapsed, 11.0, 4.2)
    planeX = layout.hoverPos.x + wave * 18
    planeY = layout.hoverPos.y - wave * 11
    planeTilt = wave * 0.08
    searchlightIntensity = easeOutCubic(clamp(elapsed / 0.75, 0, 1))
  } else if (t < THROW_START) {
    planeX = layout.hoverPos.x
    planeY = layout.hoverPos.y + Math.sin((t - SEQ_START) * 3.0) * 3.2
    searchlightIntensity = 1
  } else if (t < THROW_START + 1.1) {
    const p = easeInQuad(clamp((t - THROW_START) / 0.9, 0, 1))
    planeX = lerp(layout.hoverPos.x, 520 * layout.rx, p)
    planeY = lerp(layout.hoverPos.y, -260 * layout.ry, p)
    planeTilt = -0.24 * p
    searchlightIntensity = 1 - p

    const steps = lowEnd ? 8 : 14
    for (let i = 0; i <= steps; i++) {
      const sp = easeInQuad(clamp((t - (i / steps) * 0.2 - THROW_START) / 0.9, 0, 1))
      const slot = trailPtsBuf[trailCount++]
      if (slot) {
        slot.x = lerp(layout.hoverPos.x, 520 * layout.rx, sp) - 56
        slot.y = lerp(layout.hoverPos.y, -260 * layout.ry, sp) + 1
      }
    }
  } else {
    showPlane = false
  }

  drawSearchlights2D(ctx, layout, planeX, planeY, searchlightIntensity)

  const renderPlaneAndTrail = () => {
    if (trailCount >= 2) {
      const tHead = trailPtsBuf[0]
      const tTail = trailPtsBuf[trailCount - 1]
      if (tHead && tTail) {
        const g = ctx.createLinearGradient(tHead.x, tHead.y, tTail.x, tTail.y)
        g.addColorStop(0, 'rgba(239, 68, 68, 0.92)')
        g.addColorStop(0.55, 'rgba(251, 191, 36, 0.75)')
        g.addColorStop(1, 'rgba(251, 191, 36, 0)')
        drawTaperedRibbon(ctx, trailPtsBuf, trailCount, 7.8, g)
      }
    }
    drawRedDialFighter2D(ctx, planeX, planeY, 1.0, planeTilt, dialAngle)
  }

  if (planeZ < 0 && showPlane) renderPlaneAndTrail()
  drawBuildingsByLayer(ctx, layout, 'mid', t, 1)
  if (planeZ >= 0 && showPlane) renderPlaneAndTrail()

  drawBuildingsByLayer(ctx, layout, 'front', t, t < 3.35 ? 1.0 : 0.45)

  if (t >= SEQ_START && t <= THROW_START + 0.08) {
    drawZeroOneSingleStep(ctx, planeX, planeY, t)
  }

  ctx.restore()

  // Lempar Kartu Kenceng ke Kamera Full (Tanpa Flip)
  if (t >= THROW_START) {
    const throwP = clamp((t - THROW_START) / 0.85, 0, 1)
    const fastCurve = easeInExpo(throwP)

    const baseCardH = Math.min(viewH * 0.84, 540)
    const baseCardW = baseCardH * 0.7

    const startY = viewH * 0.5 + (layout.hoverPos.y - cam.y) * scale
    const cardY = lerp(startY, viewH * 0.5, easeOutCubic(throwP))
    const cardScale = lerp(0.12, 2.35, fastCurve)
    const cardRot = lerp(-0.22, 0.06, easeOutCubic(throwP))

    drawSpeedLines2D(ctx, viewW, viewH, Math.sin(throwP * Math.PI), t)

    ctx.save()
    ctx.translate(viewW * 0.5, cardY)
    ctx.scale(cardScale, cardScale)
    drawThrownCallingCard2D(ctx, 0, 0, baseCardW, baseCardH, cardRot)
    ctx.restore()
  }

  // Transisi Gelap Handoff (Hitam)
  const flashStart = THROW_START + 0.78
  if (t > flashStart) {
    const radialReveal = easeOutCubic(clamp((t - flashStart) / 0.52, 0, 1))
    const fullBlack = smoothstep(flashStart + 0.27, DURATION_SEC - 0.08, t)
    const maxDist = Math.hypot(viewW * 0.5, viewH * 0.5)

    if (radialReveal > 0.005) {
      const wash = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.5,
        0,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(10, radialReveal * maxDist * 1.2),
      )
      wash.addColorStop(0, '#000000')
      wash.addColorStop(0.55, `rgba(4, 7, 18, ${clamp(radialReveal * 1.2, 0, 1)})`)
      wash.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = wash
      ctx.fillRect(0, 0, viewW, viewH)
    }

    if (fullBlack > 0.001) {
      ctx.fillStyle = `rgba(0, 0, 0, ${fullBlack})`
      ctx.fillRect(0, 0, viewW, viewH)
    }
  }

  ctx.restore()
}

onMounted(() => {
  activeAudio = new Audio(zeroOneAudio)
  activeAudio.preload = 'auto'
  activeAudio.volume = 1
  activeAudio.addEventListener('error', handleAudioError)
  activeAudio.load()

  openingAudio = new Audio(redIntroAudio)
  openingAudio.preload = 'auto'
  openingAudio.volume = 1
  openingAudio.addEventListener('error', handleAudioError)
  openingAudio.load()
  playAudio(openingAudio)

  syncCanvasSize()
  drawFrame(0)

  const playhead = { t: 0 }
  initGsap(() => {
    gsap.to(playhead, {
      t: DURATION_SEC,
      duration: DURATION_SEC,
      ease: 'none',
      onUpdate: () => {
        drawFrame(playhead.t)
      },
      onComplete: () => {
        if (!completed) {
          completed = true
          emit('complete')
        }
      },
    })
  })

  if (stageRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => syncCanvasSize())
    resizeObserver.observe(stageRef.value)
  }
  window.addEventListener('resize', syncCanvasSize)
})

onUnmounted(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('resize', syncCanvasSize)
  if (canvasRef.value) {
    canvasRef.value.style.filter = ''
    canvasRef.value.style.transform = ''
    canvasRef.value.width = 0
    canvasRef.value.height = 0
  }
  lastBlurActive = false
  cachedCtx = null
  cachedLayout = null
  cachedPlaneWaypoints = null
  cachedCamFrames = null
  cachedSkyGrad = null
  if (activeAudio) {
    activeAudio.pause()
    activeAudio.removeEventListener('error', handleAudioError)
    activeAudio.removeAttribute('src')
    activeAudio.load()
    activeAudio = null
  }
  if (openingAudio) {
    openingAudio.pause()
    openingAudio.removeEventListener('error', handleAudioError)
    openingAudio.removeAttribute('src')
    openingAudio.load()
    openingAudio = null
  }
  retryAudio = null
  if (audioCtx) {
    audioCtx.close().catch(() => {})
    audioCtx = null
  }
})
</script>

<template>
  <div ref="stageRef" class="lupin-stage">
    <canvas ref="canvasRef" class="lupin-canvas" />
    <button
      v-if="audioNeedsGesture || audioError"
      type="button"
      class="lupin-audio-button"
      @click="retryPendingAudio"
    >
      {{ audioNeedsGesture ? 'Aktifkan audio' : 'Coba audio lagi' }}
    </button>
    <p v-if="audioError" class="lupin-audio-status" role="status">{{ audioError }}</p>
  </div>
</template>

<style scoped>
.lupin-stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  width: 100dvw;
  height: 100vh;
  height: 100dvh;
  background-color: #040712;
  overflow: hidden;
  pointer-events: none;
  z-index: 50;
}

.lupin-canvas {
  width: 100%;
  height: 100%;
  display: block;
}

.lupin-audio-button {
  position: absolute;
  top: max(16px, env(safe-area-inset-top));
  left: max(16px, env(safe-area-inset-left));
  z-index: 5;
  min-height: 44px;
  padding: 10px 14px;
  border: 1px solid #EF4444;
  background: #040712;
  color: #FFFFFF;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  pointer-events: auto;
}

.lupin-audio-button:hover {
  background: #240204;
}

.lupin-audio-button:focus-visible {
  outline: 2px solid #FFFFFF;
  outline-offset: 3px;
}

.lupin-audio-status {
  position: absolute;
  top: calc(max(16px, env(safe-area-inset-top)) + 52px);
  left: max(16px, env(safe-area-inset-left));
  z-index: 5;
  max-width: min(280px, 75vw);
  margin: 0;
  padding: 8px 10px;
  background: #040712;
  color: #FFFFFF;
  font-size: 12px;
  pointer-events: none;
}
</style>