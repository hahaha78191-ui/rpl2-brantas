<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { isLowEndDevice } from '@/utils/deviceCapabilities'

const emit = defineEmits<{
  complete: []
}>()

const stageRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const lowEnd = isLowEndDevice()

const DURATION_SEC = 7.0

interface HermiteWaypoint {
  t: number
  x: number
  y: number
  z: number
  w?: number
}

interface Star {
  xRatio: number
  yRatio: number
  r: number
  twinklePhase: number
  alpha: number
}

interface Pebble {
  ox: number
  oy: number
  vx: number
  vy: number
  gravity: number
  size: number
  rotSpeed: number
  shade: number
}

interface SakuraPetal {
  ox: number
  oy: number
  delay: number
  vx: number
  vy: number
  flutterFreq: number
  flutterPhase: number
  spinSpeed: number
  size: number
  shade: number
}

interface Rhododendron {
  x: number
  y: number
  s: number
  blooms: Array<{ dx: number; dy: number; r: number; col: string }>
}

interface CloudDeckStratum {
  yBase: number
  parallax: number
  driftDir: number
  color: string
  alpha: number
  puffs: Array<{ x: number; y: number; rx: number; ry: number }>
}

interface SeaOfCloudsLayer {
  y: number
  fill: string
  rim: string
  amp: number
  count: number
  speed: number
  billows: Array<{ x: number; r: number; yOff: number }>
}

interface LayoutMetrics {
  rx: number
  ry: number
  worldScale: number
  ledge: { x: number; y: number }
  switchbackPts: Array<{ x: number; y: number }>
  deadwood: { x: number; y: number }
  summit: { x: number; y: number }
  pillar: { x: number; y: number }
}

interface CameraState {
  x: number
  y: number
  zoom: number
  roll: number
}

// ---------------------------------------------------------------------------
// Math, Easing & Spline Helpers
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

function springWave(elapsed: number, freq = 11.0, decay = 3.6): number {
  if (elapsed <= 0) return 0
  return Math.exp(-decay * elapsed) * Math.sin(elapsed * freq)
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
  if (!first || !last) return { x: 0, y: 0, z: 1, w: 0 }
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
    const nxt = points[k + 1]
    if (!prev || !cur || !nxt) return 0
    const dPrev = Math.max(cur.t - prev.t, 1e-4)
    const dNext = Math.max(nxt.t - cur.t, 1e-4)
    return 0.5 * ((getVal(cur) - getVal(prev)) / dPrev + (getVal(nxt) - getVal(cur)) / dNext)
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
// Deterministic Scene Data (Mulberry32)
// ---------------------------------------------------------------------------
function createSceneData() {
  const stars: Star[] = []
  const pebbles: Pebble[] = []
  const sakuraPetals: SakuraPetal[] = []
  const rhododendrons: Rhododendron[] = []
  const cloudDeckStrata: CloudDeckStratum[] = []
  const seaOfCloudsLayers: SeaOfCloudsLayer[] = []

  const rng = createRng(12112026)

  for (let i = 0; i < 48; i++) {
    stars.push({
      xRatio: rng(),
      yRatio: rng() * 0.58,
      r: 0.7 + rng() * 1.4,
      twinklePhase: rng() * Math.PI * 2,
      alpha: 0.25 + rng() * 0.65,
    })
  }

  for (let i = 0; i < 14; i++) {
    const dir = rng() > 0.4 ? 1 : -1
    pebbles.push({
      ox: (rng() - 0.5) * 18,
      oy: (rng() - 0.5) * 5,
      vx: dir * (16 + rng() * 52),
      vy: -32 - rng() * 68,
      gravity: 210 + rng() * 90,
      size: 1.6 + rng() * 2.4,
      rotSpeed: (rng() - 0.5) * 9,
      shade: i % 3,
    })
  }

  for (let i = 0; i < 16; i++) {
    sakuraPetals.push({
      ox: (rng() - 0.5) * 28,
      oy: (rng() - 0.5) * 18,
      delay: i * 0.035,
      vx: -18 + rng() * 62,
      vy: -42 - rng() * 58,
      flutterFreq: 3.4 + rng() * 2.8,
      flutterPhase: rng() * Math.PI * 2,
      spinSpeed: (rng() > 0.5 ? 1 : -1) * (1.2 + rng() * 1.6),
      size: 3.2 + rng() * 2.4,
      shade: i % 3,
    })
  }

  const bushAnchors = [
    { x: -78, y: 245, s: 1.05 },
    { x: 64, y: 185, s: 0.92 },
    { x: -62, y: 122, s: 1.1 },
    { x: 52, y: 58, s: 0.95 },
    { x: -45, y: 12, s: 0.85 },
  ]
  for (const b of bushAnchors) {
    const blooms: Array<{ dx: number; dy: number; r: number; col: string }> = []
    for (let k = 0; k < 7; k++) {
      blooms.push({
        dx: (rng() - 0.5) * 26 * b.s,
        dy: -4 - rng() * 14 * b.s,
        r: 1.8 + rng() * 1.6,
        col: k % 2 === 0 ? '#F9B4CB' : '#FF4D8D',
      })
    }
    rhododendrons.push({ ...b, blooms })
  }

  for (let i = 0; i < 7; i++) {
    const puffs: Array<{ x: number; y: number; rx: number; ry: number }> = []
    for (let p = -6; p <= 6; p++) {
      puffs.push({
        x: p * 78 + (rng() - 0.5) * 28,
        y: (rng() - 0.5) * 16,
        rx: 56 + rng() * 44,
        ry: 24 + rng() * 18,
      })
    }
    cloudDeckStrata.push({
      yBase: -18 - i * 32,
      parallax: 0.85 + i * 0.12,
      driftDir: i % 2 === 0 ? 1 : -1,
      color: i % 3 === 0 ? '#FFF0F5' : i % 3 === 1 ? '#FFD8E4' : '#F9B4CB',
      alpha: 0.72 + (i % 2) * 0.16,
      puffs,
    })
  }

  const seaConfigs = [
    { y: -252, fill: '#EC8FB0', rim: '#FFF0F5', amp: 14, count: 15, speed: 6 },
    { y: -234, fill: '#F9B4CB', rim: '#FFF9FB', amp: 18, count: 13, speed: -8 },
    { y: -214, fill: '#FFD8E4', rim: '#FFFFFF', amp: 20, count: 12, speed: 10 },
    { y: -192, fill: '#FFF0F5', rim: '#FFFFFF', amp: 22, count: 11, speed: -12 },
  ]
  for (const sc of seaConfigs) {
    const billows: Array<{ x: number; r: number; yOff: number }> = []
    for (let i = 0; i < sc.count; i++) {
      const frac = i / (sc.count - 1)
      billows.push({
        x: lerp(-580, 580, frac) + (rng() - 0.5) * 32,
        r: 58 + rng() * 38,
        yOff: (rng() - 0.5) * sc.amp,
      })
    }
    seaOfCloudsLayers.push({ ...sc, billows })
  }

  return {
    stars,
    pebbles,
    sakuraPetals,
    rhododendrons,
    cloudDeckStrata,
    seaOfCloudsLayers,
  }
}

const sceneData = createSceneData()

// ---------------------------------------------------------------------------
// Vertical Aspect-Ratio-Adaptive Layout & 4D Hermite Camera
// ---------------------------------------------------------------------------
function getLayout(viewW: number, viewH: number): LayoutMetrics {
  const aspect = clamp(viewW / Math.max(viewH, 1), 0.45, 2.2)
  const rx = aspect >= 1.0 ? 1.0 : lerp(0.68, 1.0, clamp((aspect - 0.45) / 0.55, 0, 1))
  const ry = 1.0
  const worldScale = Math.min(viewW / (460 * rx + 120), viewH / 420)

  return {
    rx,
    ry,
    worldScale,
    ledge: { x: -16 * rx, y: 330 },
    switchbackPts: [
      { x: -16 * rx, y: 330 },
      { x: 46 * rx, y: 264 },
      { x: -42 * rx, y: 192 },
      { x: 44 * rx, y: 118 },
      { x: -24 * rx, y: 42 },
      { x: 18 * rx, y: -12 },
    ],
    deadwood: { x: 48 * rx, y: 108 },
    summit: { x: 0, y: -302 },
    pillar: { x: 26 * rx, y: -304 },
  }
}

function getCameraState(t: number, layout: LayoutMetrics): CameraState {
  const { rx } = layout
  const frames: HermiteWaypoint[] = [
    { t: 0.0, x: -14 * rx, y: 318, z: 1.92, w: -0.04 },
    { t: 0.55, x: -10 * rx, y: 314, z: 1.9, w: -0.032 },
    { t: 1.55, x: 10 * rx, y: 282, z: 1.76, w: 0.015 },
    { t: 2.35, x: -18 * rx, y: 168, z: 1.56, w: 0.042 },
    { t: 3.15, x: 22 * rx, y: 68, z: 1.42, w: -0.032 },
    { t: 3.55, x: 4 * rx, y: 10, z: 1.38, w: -0.02 },
    { t: 4.18, x: 0, y: -148, z: 1.24, w: 0.012 },
    { t: 4.75, x: 0, y: -275, z: 1.06, w: 0.0 },
    { t: 5.45, x: 0, y: -292, z: 0.94, w: 0.0 },
    { t: 6.1, x: 0, y: -300, z: 0.96, w: 0.0 },
    { t: 7.0, x: 0, y: -304, z: 1.04, w: 0.0 },
  ]
  const s = sampleHermite(frames, t)
  return { x: s.x, y: s.y, zoom: s.z, roll: s.w }
}

// ---------------------------------------------------------------------------
// 1. Altitude-Driven Sky, Zenith Stars & Crescent Moon
// ---------------------------------------------------------------------------
function drawSkyAndZenith(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  cam: CameraState,
) {
  const alt = clamp((330 - cam.y) / 630, 0, 1)
  const dawn = smoothstep(0.15, 0.95, alt)

  const topR = Math.round(lerp(29, 110, dawn))
  const topG = Math.round(lerp(12, 47, dawn))
  const topB = Math.round(lerp(27, 85, dawn))

  const midR = Math.round(lerp(74, 236, dawn))
  const midG = Math.round(lerp(30, 143, dawn))
  const midB = Math.round(lerp(62, 176, dawn))

  const botR = Math.round(lerp(150, 255, dawn))
  const botG = Math.round(lerp(70, 216, dawn))
  const botB = Math.round(lerp(112, 228, dawn))

  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH)
  skyGrad.addColorStop(0, `rgb(${topR}, ${topG}, ${topB})`)
  skyGrad.addColorStop(0.56, `rgb(${midR}, ${midG}, ${midB})`)
  skyGrad.addColorStop(1, `rgb(${botR}, ${botG}, ${botB})`)
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, viewW, viewH)

  const starVis = lerp(0.85, 0.25, smoothstep(0.55, 1.0, alt))
  if (starVis > 0.02) {
    ctx.save()
    for (const st of sceneData.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(t * 2.8 + st.twinklePhase)
      ctx.globalAlpha = st.alpha * starVis * twinkle
      ctx.fillStyle = '#FFF9FB'
      ctx.beginPath()
      ctx.arc(st.xRatio * viewW, st.yRatio * viewH, st.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  const moonAlpha = smoothstep(0.25, 0.78, alt)
  if (moonAlpha > 0.01) {
    const mx = viewW * 0.24 - cam.x * 0.04
    const my = viewH * 0.2 + (1 - alt) * 42
    const mr = Math.min(viewW, viewH) * 0.036

    ctx.save()
    ctx.globalAlpha = moonAlpha * 0.92
    ctx.fillStyle = '#FFF9FB'
    ctx.beginPath()
    ctx.arc(mx, my, mr, -Math.PI * 0.35, Math.PI * 0.85, false)
    ctx.arc(mx + mr * 0.42, my - mr * 0.16, mr * 0.86, Math.PI * 0.72, -Math.PI * 0.28, true)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
}

// ---------------------------------------------------------------------------
// Helper: Articulated Flat-Vector Hiker Silhouette
// ---------------------------------------------------------------------------
function drawHiker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: number,
  walkPhase: number,
  polePlantSpring: number,
  scale = 1.0,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(facing * scale, scale)

  const stride = Math.sin(walkPhase)
  const lift = Math.max(0, Math.cos(walkPhase))
  const lean = 0.14 + Math.abs(stride) * 0.04

  ctx.save()
  ctx.strokeStyle = '#F9B4CB'
  ctx.lineWidth = 1.6
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-2, -23)
  ctx.lineTo(-10 - stride * 5, 1)
  ctx.stroke()
  ctx.restore()

  ctx.strokeStyle = '#2E1329'
  ctx.lineWidth = 3.4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(-1, -15)
  ctx.lineTo(-4 - stride * 4.5, -7)
  ctx.lineTo(-6 - stride * 7, 0)
  ctx.stroke()

  ctx.strokeStyle = '#1D0C1B'
  ctx.lineWidth = 3.6
  ctx.beginPath()
  ctx.moveTo(1, -15)
  ctx.lineTo(4 + stride * 4.5, -7 - lift * 1.5)
  ctx.lineTo(5 + stride * 7, -lift * 2)
  ctx.stroke()

  ctx.save()
  ctx.translate(0, -15)
  ctx.rotate(lean)

  ctx.fillStyle = '#4A1E3E'
  ctx.strokeStyle = '#F9B4CB'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.roundRect(-12, -17, 9, 15, 2.5)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#C96A90'
  ctx.beginPath()
  ctx.roundRect(-11.5, -20, 8, 3.2, 1.5)
  ctx.fill()

  const mugSwing = Math.sin(walkPhase * 1.0 - 0.7) * 0.28 + polePlantSpring * 0.3
  ctx.save()
  ctx.translate(-11, -5)
  ctx.rotate(mugSwing)
  ctx.fillStyle = '#FFF0F5'
  ctx.fillRect(-2, 0, 3.6, 3.8)
  ctx.restore()

  ctx.fillStyle = '#1D0C1B'
  ctx.beginPath()
  ctx.roundRect(-3.5, -16, 8.5, 16, 3)
  ctx.fill()

  ctx.fillStyle = '#1D0C1B'
  ctx.beginPath()
  ctx.arc(1.5, -20.5, 4.2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#FF4D8D'
  ctx.beginPath()
  ctx.arc(1.2, -21.8, 3.6, Math.PI, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#1D0C1B'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(2, -12)
  ctx.lineTo(7 + stride * 2.5, -6)
  ctx.stroke()

  ctx.strokeStyle = '#FFF0F5'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(7 + stride * 2.5, -7)
  ctx.lineTo(13 + stride * 4 + polePlantSpring * 2, 15)
  ctx.stroke()

  ctx.restore()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Act 1 & Act 2: Canyon Cliffs, Basalt Ledge, Switchback Ridge & Flora
// ---------------------------------------------------------------------------
function drawCanyonAndSwitchback(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { rx, ledge, switchbackPts, deadwood } = layout

  ctx.save()
  ctx.fillStyle = '#2E1329'
  ctx.beginPath()
  ctx.moveTo(-420 * rx, 460)
  ctx.lineTo(-420 * rx, -40)
  ctx.lineTo(-140 * rx, -20)
  ctx.lineTo(-60 * rx, 60)
  ctx.lineTo(50 * rx, -10)
  ctx.lineTo(190 * rx, 30)
  ctx.lineTo(420 * rx, -45)
  ctx.lineTo(420 * rx, 460)
  ctx.closePath()
  ctx.fill()

  const leftWallGrad = ctx.createLinearGradient(-260 * rx, 0, -40 * rx, 360)
  leftWallGrad.addColorStop(0, '#4A1E3E')
  leftWallGrad.addColorStop(0.5, '#2E1329')
  leftWallGrad.addColorStop(1, '#1D0C1B')
  ctx.fillStyle = leftWallGrad
  ctx.beginPath()
  ctx.moveTo(-460 * rx, 460)
  ctx.lineTo(-460 * rx, -30)
  ctx.lineTo(-155 * rx, 15)
  ctx.lineTo(-115 * rx, 110)
  ctx.lineTo(-140 * rx, 195)
  ctx.lineTo(-92 * rx, 275)
  ctx.lineTo(-118 * rx, 360)
  ctx.lineTo(-85 * rx, 460)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(249, 180, 203, 0.5)'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(-155 * rx, 15)
  ctx.lineTo(-115 * rx, 110)
  ctx.lineTo(-140 * rx, 195)
  ctx.lineTo(-92 * rx, 275)
  ctx.lineTo(-118 * rx, 360)
  ctx.stroke()

  const rightWallGrad = ctx.createLinearGradient(40 * rx, 0, 260 * rx, 360)
  rightWallGrad.addColorStop(0, '#6E2F55')
  rightWallGrad.addColorStop(0.55, '#3E1834')
  rightWallGrad.addColorStop(1, '#1D0C1B')
  ctx.fillStyle = rightWallGrad
  ctx.beginPath()
  ctx.moveTo(460 * rx, 460)
  ctx.lineTo(460 * rx, -35)
  ctx.lineTo(148 * rx, 20)
  ctx.lineTo(105 * rx, 105)
  ctx.lineTo(132 * rx, 190)
  ctx.lineTo(95 * rx, 280)
  ctx.lineTo(122 * rx, 365)
  ctx.lineTo(90 * rx, 460)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(255, 216, 228, 0.55)'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(148 * rx, 20)
  ctx.lineTo(105 * rx, 105)
  ctx.lineTo(132 * rx, 190)
  ctx.lineTo(95 * rx, 280)
  ctx.lineTo(122 * rx, 365)
  ctx.stroke()

  const ridgeGrad = ctx.createLinearGradient(0, -10, 0, 380)
  ridgeGrad.addColorStop(0, '#6E2F55')
  ridgeGrad.addColorStop(0.5, '#4A1E3E')
  ridgeGrad.addColorStop(1, '#2E1329')
  ctx.fillStyle = ridgeGrad
  ctx.beginPath()
  ctx.moveTo(-110 * rx, 450)
  ctx.lineTo(-76 * rx, 325)
  ctx.lineTo(-90 * rx, 220)
  ctx.lineTo(-68 * rx, 118)
  ctx.lineTo(-52 * rx, 18)
  ctx.lineTo(20 * rx, -16)
  ctx.lineTo(72 * rx, 48)
  ctx.lineTo(84 * rx, 152)
  ctx.lineTo(96 * rx, 274)
  ctx.lineTo(112 * rx, 450)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = '#C96A90'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  switchbackPts.forEach((pt, idx) => {
    if (idx === 0) ctx.moveTo(pt.x, pt.y)
    else ctx.lineTo(pt.x, pt.y)
  })
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 240, 245, 0.65)'
  ctx.lineWidth = 1.6
  ctx.setLineDash([6, 7])
  ctx.stroke()
  ctx.setLineDash([])

  for (const b of sceneData.rhododendrons) {
    const bx = b.x * rx
    const by = b.y
    ctx.fillStyle = '#1D0C1B'
    ctx.beginPath()
    ctx.arc(bx, by, 13 * b.s, Math.PI, Math.PI * 2)
    ctx.arc(bx - 10 * b.s, by + 2, 10 * b.s, Math.PI, Math.PI * 2)
    ctx.arc(bx + 10 * b.s, by + 2, 10 * b.s, Math.PI, Math.PI * 2)
    ctx.fill()

    for (const bl of b.blooms) {
      ctx.fillStyle = bl.col
      ctx.beginPath()
      ctx.arc(bx + bl.dx, by + bl.dy, bl.r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const strikeT = t - 0.42
  const blazeGlow = smoothstep(0.42, 0.72, t)

  ctx.save()
  ctx.translate(ledge.x, ledge.y)

  ctx.fillStyle = '#2E1329'
  ctx.strokeStyle = '#EC8FB0'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(-48, 26)
  ctx.lineTo(-34, -2)
  ctx.lineTo(36, -4)
  ctx.lineTo(52, 24)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#4A1E3E'
  ctx.beginPath()
  ctx.moveTo(16, 12)
  ctx.lineTo(22, -16)
  ctx.lineTo(44, -12)
  ctx.lineTo(48, 14)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 216, 228, 0.55)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.save()
  ctx.translate(33, -3)
  ctx.rotate(0.12)
  ctx.fillStyle = blazeGlow > 0.05 ? '#FF4D8D' : '#964670'
  ctx.fillRect(-6, -4.5, 12, 3.2)
  ctx.fillStyle = blazeGlow > 0.05 ? '#FFF5F8' : '#C96A90'
  ctx.fillRect(-6, 0.8, 12, 3.2)
  ctx.restore()

  if (strikeT > 0 && strikeT < 1.35) {
    const p = strikeT / 1.35
    const r1 = 6 + easeOutCubic(p) * 52
    const r2 = 3 + easeOutCubic(clamp((strikeT - 0.1) / 1.2, 0, 1)) * 38
    ctx.strokeStyle = `rgba(255, 77, 141, ${(1 - p) * 0.9})`
    ctx.lineWidth = 2.0 * (1 - p * 0.5)
    ctx.beginPath()
    ctx.ellipse(0, 0, r1, r1 * 0.34, 0, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = `rgba(255, 245, 248, ${(1 - p) * 0.8})`
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.ellipse(0, 0, r2, r2 * 0.34, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (t < 1.55) {
    const entry = easeOutCubic(clamp(t / 0.42, 0, 1))
    const exitFade = 1 - smoothstep(1.2, 1.55, t)
    const poleVib = springWave(strikeT, 24.0, 4.5)

    ctx.save()
    ctx.globalAlpha = exitFade

    const bootY = lerp(-28, -2, entry)
    ctx.fillStyle = '#1D0C1B'
    ctx.strokeStyle = '#FFD8E4'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-24, bootY - 12)
    ctx.lineTo(-10, bootY - 12)
    ctx.lineTo(-4, bootY - 2)
    ctx.lineTo(-24, bootY - 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    const poleTipY = lerp(-42, -1, entry)
    ctx.strokeStyle = '#FFF0F5'
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(4 + poleVib * 3.5, poleTipY - 58)
    ctx.lineTo(1, poleTipY)
    ctx.stroke()

    ctx.strokeStyle = '#FF4D8D'
    ctx.lineWidth = 2.0
    ctx.beginPath()
    ctx.moveTo(-4, poleTipY - 7)
    ctx.lineTo(6, poleTipY - 7)
    ctx.stroke()

    ctx.restore()
  }

  if (strikeT > 0 && strikeT < 2.1) {
    const shades = ['#FFD8E4', '#EC8FB0', '#FFF0F5']
    for (const pb of sceneData.pebbles) {
      const px = pb.ox + pb.vx * strikeT
      const py = pb.oy + pb.vy * strikeT + 0.5 * pb.gravity * strikeT * strikeT
      const alpha = 1 - smoothstep(1.1, 2.0, strikeT)
      if (alpha <= 0.02) continue
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(strikeT * pb.rotSpeed)
      ctx.globalAlpha = alpha
      ctx.fillStyle = shades[pb.shade] ?? '#FFD8E4'
      ctx.beginPath()
      ctx.moveTo(0, -pb.size)
      ctx.lineTo(pb.size, 0)
      ctx.lineTo(0, pb.size * 0.8)
      ctx.lineTo(-pb.size * 0.85, 0)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
  }

  ctx.restore()

  if (t >= 1.45 && t <= 3.7) {
    const climbP = clamp((t - 1.45) / 2.2, 0, 1)
    const totalSegs = Math.max(1, switchbackPts.length - 1)
    const segF = climbP * totalSegs
    const segIdx = Math.min(Math.floor(segF), totalSegs - 1)
    const u = segF - segIdx
    const pA = switchbackPts[segIdx]
    const pB = switchbackPts[segIdx + 1]
    if (pA && pB) {
      const hx = lerp(pA.x, pB.x, u)
      const hy = lerp(pA.y, pB.y, u)
      const facing = pB.x >= pA.x ? 1 : -1
      const fade = smoothstep(1.45, 1.65, t) * (1 - smoothstep(3.45, 3.68, t))

      ctx.save()
      ctx.globalAlpha = fade
      drawHiker(ctx, hx, hy, facing, t * 7.5, 0, 0.88)
      ctx.restore()
    }
  }

  const ribbonT = t - 2.6
  const snap = springWave(ribbonT, 13.0, 2.8)

  ctx.save()
  ctx.translate(deadwood.x, deadwood.y)

  ctx.strokeStyle = '#2E1329'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(48, 8)
  ctx.quadraticCurveTo(22, 6, 0, -4)
  ctx.lineTo(-14, -10)
  ctx.stroke()
  ctx.strokeStyle = '#EC8FB0'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(46, 6)
  ctx.quadraticCurveTo(22, 4, 0, -5.5)
  ctx.stroke()

  const drawTail = (len: number, phaseOff: number, color: string, width: number) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-4, -5)
    for (let i = 1; i <= 8; i++) {
      const frac = i / 8
      const wave =
        Math.sin(t * 10.5 - frac * 5.2 + phaseOff) * (3.5 + (ribbonT > 0 ? 5.5 : 0)) * frac +
        snap * 12 * frac
      const tx = -4 - frac * len
      const ty = -5 + frac * 14 + wave
      ctx.lineTo(tx, ty)
    }
    ctx.stroke()
  }
  drawTail(26, 0, '#FF4D8D', 2.6)
  drawTail(20, 1.4, '#FFF5F8', 1.7)

  if (ribbonT > 0 && ribbonT < 2.6) {
    const petalShades = ['#FFF0F5', '#F9B4CB', '#FF4D8D']
    for (const p of sceneData.sakuraPetals) {
      const pt = ribbonT - p.delay
      if (pt <= 0) continue
      const px = p.ox + p.vx * pt * 0.55 + Math.sin(pt * p.flutterFreq + p.flutterPhase) * 12
      const py = p.oy + p.vy * pt * 0.65 + Math.cos(pt * p.flutterFreq * 0.8) * 6
      const alpha = 0.92 * (1 - smoothstep(1.5, 2.3, pt))
      if (alpha <= 0.02) continue

      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(pt * p.spinSpeed + p.flutterPhase)
      ctx.globalAlpha = alpha
      ctx.fillStyle = petalShades[p.shade] ?? '#FFF0F5'
      ctx.beginPath()
      ctx.moveTo(0, -p.size)
      ctx.quadraticCurveTo(p.size * 0.85, 0, 0, p.size)
      ctx.quadraticCurveTo(-p.size * 0.85, 0, 0, -p.size)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
  }

  ctx.restore()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Act 4: Above the Sea of Clouds, Solitary Volcanic Crag, Tugu Puncak & Swifts
// ---------------------------------------------------------------------------
function drawSummitAndSeaOfClouds(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
  cam: CameraState,
) {
  const { rx, summit, pillar } = layout

  for (let i = 0; i < sceneData.seaOfCloudsLayers.length; i++) {
    const layer = sceneData.seaOfCloudsLayers[i]
    if (!layer) continue
    const parX = cam.x * (0.25 - i * 0.05)
    ctx.save()
    ctx.translate(parX, 0)

    ctx.fillStyle = layer.fill
    ctx.beginPath()
    ctx.moveTo(-680 * rx, 120)
    ctx.lineTo(-680 * rx, layer.y)
    for (const b of layer.billows) {
      const bx = b.x * rx + Math.sin(t * 0.4 + b.x * 0.01) * layer.speed
      const by = layer.y + b.yOff
      ctx.arc(bx, by, b.r, Math.PI, Math.PI * 2, false)
    }
    ctx.lineTo(680 * rx, layer.y)
    ctx.lineTo(680 * rx, 120)
    ctx.closePath()
    ctx.fill()

    ctx.strokeStyle = layer.rim
    ctx.lineWidth = 1.6
    ctx.beginPath()
    for (const b of layer.billows) {
      const bx = b.x * rx + Math.sin(t * 0.4 + b.x * 0.01) * layer.speed
      const by = layer.y + b.yOff
      ctx.moveTo(bx - b.r * 0.82, by - b.r * 0.52)
      ctx.arc(bx, by, b.r, Math.PI * 1.18, Math.PI * 1.82, false)
    }
    ctx.stroke()

    ctx.restore()
  }

  ctx.save()
  const cragGrad = ctx.createLinearGradient(0, summit.y, 0, summit.y + 135)
  cragGrad.addColorStop(0, '#4A1E3E')
  cragGrad.addColorStop(0.55, '#2E1329')
  cragGrad.addColorStop(1, '#1D0C1B')
  ctx.fillStyle = cragGrad
  ctx.beginPath()
  ctx.moveTo(-125 * rx, summit.y + 125)
  ctx.lineTo(-66 * rx, summit.y + 38)
  ctx.lineTo(-26 * rx, summit.y + 4)
  ctx.lineTo(38 * rx, summit.y - 2)
  ctx.lineTo(86 * rx, summit.y + 44)
  ctx.lineTo(138 * rx, summit.y + 125)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = '#FFD8E4'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(-66 * rx, summit.y + 38)
  ctx.lineTo(-26 * rx, summit.y + 4)
  ctx.lineTo(38 * rx, summit.y - 2)
  ctx.lineTo(86 * rx, summit.y + 44)
  ctx.stroke()

  ctx.save()
  ctx.translate(pillar.x, pillar.y)
  ctx.fillStyle = '#FFF0F5'
  ctx.strokeStyle = '#6E2F55'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(-7, 2)
  ctx.lineTo(-4.5, -24)
  ctx.lineTo(4.5, -24)
  ctx.lineTo(7, 2)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#FF4D8D'
  ctx.fillRect(-5.2, -16, 10.4, 4.5)
  ctx.restore()

  if (t >= 4.7) {
    const stepP = easeOutCubic(clamp((t - 4.7) / 0.35, 0, 1))
    const plantT = t - 5.05
    const flagSpring = springWave(plantT, 13.5, 3.0)
    const hx = lerp(-34 * rx, -4 * rx, stepP)
    const hy = lerp(summit.y + 12, summit.y + 1, stepP)

    drawHiker(ctx, hx, hy, 1, stepP < 1 ? t * 7.5 : 0.2, flagSpring, 0.92)

    if (plantT > -0.02) {
      const pop = easeOutCubic(clamp(plantT / 0.25, 0, 1))
      ctx.save()
      ctx.translate(hx + 12, hy)
      ctx.rotate(flagSpring * 0.14)

      const poleH = 38 * Math.max(0.1, pop)
      ctx.strokeStyle = '#FFF9FB'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0, -poleH)
      ctx.stroke()

      if (pop > 0.2) {
        const fw = 24 * pop
        const flutter = Math.sin(t * 12.5) * 2.5
        ctx.fillStyle = '#FF4D8D'
        ctx.beginPath()
        ctx.moveTo(0, -poleH)
        ctx.quadraticCurveTo(fw * 0.5, -poleH + 2 + flutter * 0.5, fw, -poleH + 5.5 + flutter)
        ctx.quadraticCurveTo(fw * 0.5, -poleH + 9 + flutter * 0.5, 0, -poleH + 11)
        ctx.closePath()
        ctx.fill()

        ctx.strokeStyle = '#FFF5F8'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.moveTo(0, -poleH + 5.5)
        ctx.quadraticCurveTo(
          fw * 0.5,
          -poleH + 5.5 + flutter * 0.5,
          fw * 0.85,
          -poleH + 5.5 + flutter,
        )
        ctx.stroke()
      }
      ctx.restore()
    }
  }

  if (t > 4.65) {
    const st = t - 4.65
    const swifts = [
      { radiusX: 110 * rx, radiusY: 36, speed: 0.55, phase: 0.2, scale: 0.95 },
      { radiusX: 135 * rx, radiusY: 42, speed: 0.48, phase: 1.1, scale: 0.8 },
      { radiusX: 90 * rx, radiusY: 28, speed: 0.62, phase: 2.3, scale: 0.72 },
    ]
    const fade = smoothstep(4.65, 5.15, t)
    for (const sw of swifts) {
      const ang = sw.phase + st * sw.speed
      const bx = -40 * rx + Math.cos(ang) * sw.radiusX
      const by = summit.y - 88 + Math.sin(ang) * sw.radiusY
      const flap = Math.sin(t * 11 + sw.phase * 4)

      ctx.save()
      ctx.translate(bx, by)
      ctx.scale(sw.scale, sw.scale)
      ctx.globalAlpha = fade * 0.9
      ctx.strokeStyle = '#2E1329'
      ctx.lineWidth = 2.0
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-10, -3 * flap - 2)
      ctx.quadraticCurveTo(-4, -6 * flap - 3, 0, 0)
      ctx.quadraticCurveTo(4, -6 * flap - 3, 10, -3 * flap - 2)
      ctx.stroke()
      ctx.restore()
    }
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Act 3: Cloud-Deck Breakthrough (Vertical Rush + Hairline Topographic Contours)
// ---------------------------------------------------------------------------
function drawCloudDeckBreakthrough(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
  cam: CameraState,
) {
  const { rx } = layout
  const deckVis = smoothstep(3.15, 3.65, t) * (1 - smoothstep(4.6, 5.05, t))
  if (deckVis <= 0.01) return

  ctx.save()
  ctx.globalAlpha = deckVis

  ctx.strokeStyle = 'rgba(255, 240, 245, 0.35)'
  ctx.lineWidth = 1.0
  for (let k = 0; k < 5; k++) {
    const cy = -45 - k * 46
    ctx.beginPath()
    for (let x = -380 * rx; x <= 380 * rx; x += 28) {
      const y = cy + Math.sin(x * 0.016 + k * 1.4 + t * 0.9) * 14
      if (x === -380 * rx) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  for (const stratum of sceneData.cloudDeckStrata) {
    const yPar = stratum.yBase + (cam.y + 130) * (1 - stratum.parallax)
    ctx.save()
    ctx.globalAlpha = deckVis * stratum.alpha
    ctx.fillStyle = stratum.color
    ctx.beginPath()
    for (const p of stratum.puffs) {
      const px = p.x * rx + t * 14 * stratum.driftDir
      const py = yPar + p.y
      ctx.moveTo(px + p.rx, py)
      ctx.ellipse(px, py, p.rx, p.ry, 0, 0, Math.PI * 2)
    }
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  dpr: number,
  rawTimeSec: number,
) {
  const t = clamp(rawTimeSec, 0, DURATION_SEC)

  ctx.save()
  ctx.scale(dpr, dpr)

  if (t >= 6.95) {
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, viewW, viewH)
    ctx.restore()
    return
  }

  const layout = getLayout(viewW, viewH)
  const cam = getCameraState(t, layout)

  drawSkyAndZenith(ctx, viewW, viewH, t, cam)

  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(cam.roll)
  const scale = layout.worldScale * cam.zoom
  ctx.scale(scale, scale)
  ctx.translate(-cam.x, -cam.y)

  drawCanyonAndSwitchback(ctx, layout, t)
  drawSummitAndSeaOfClouds(ctx, layout, t, cam)
  drawCloudDeckBreakthrough(ctx, layout, t, cam)

  ctx.restore()

  if (t > 6.08) {
    const beaconX =
      viewW * 0.5 +
      ((layout.pillar.x - cam.x) * Math.cos(cam.roll) -
        (layout.pillar.y - 16 - cam.y) * Math.sin(cam.roll)) *
        scale
    const beaconY =
      viewH * 0.5 +
      ((layout.pillar.x - cam.x) * Math.sin(cam.roll) +
        (layout.pillar.y - 16 - cam.y) * Math.cos(cam.roll)) *
        scale

    const maxDist = Math.hypot(
      Math.max(beaconX, viewW - beaconX),
      Math.max(beaconY, viewH - beaconY),
    )

    const washAlpha = smoothstep(6.22, 6.88, t)
    const pureWhite = smoothstep(6.65, 6.95, t)

    if (washAlpha > 0.002) {
      ctx.fillStyle = `rgba(255, 244, 248, ${washAlpha})`
      ctx.fillRect(0, 0, viewW, viewH)
    }

    for (let rIdx = 0; rIdx < 4; rIdx++) {
      const rp = clamp((t - (6.1 + rIdx * 0.08)) / 0.72, 0, 1)
      if (rp <= 0.005) continue
      const radius = easeOutCubic(rp) * maxDist * 1.15
      const ringAlpha = (1 - rp) * 0.72
      ctx.save()
      ctx.strokeStyle =
        rIdx % 2 === 0
          ? `rgba(255, 77, 141, ${ringAlpha})`
          : `rgba(201, 106, 144, ${ringAlpha})`
      ctx.lineWidth = rIdx === 0 ? 2.2 : 1.4
      ctx.beginPath()
      ctx.arc(beaconX, beaconY, radius, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }

    if (pureWhite > 0.002) {
      ctx.fillStyle = `rgba(255, 255, 255, ${pureWhite})`
      ctx.fillRect(0, 0, viewW, viewH)
    }
  }

  ctx.restore()
}

let cleanup: (() => void) | null = null

onMounted(() => {
  const stage = stageRef.value
  const canvas = canvasRef.value
  if (!stage || !canvas) return

  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) {
    emit('complete')
    return
  }

  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  let cachedViewW = 0
  let cachedViewH = 0
  let cachedDpr = 1

  const syncCanvasSize = () => {
    const rect = stage.getBoundingClientRect()
    const viewW = Math.max(1, Math.round(rect.width))
    const viewH = Math.max(1, Math.round(rect.height))
    const dpr = Math.min(window.devicePixelRatio || 1, lowEnd ? 1.25 : 2)

    cachedViewW = viewW
    cachedViewH = viewH
    cachedDpr = dpr

    const targetW = Math.round(viewW * dpr)
    const targetH = Math.round(viewH * dpr)
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }
  }

  syncCanvasSize()

  if (prefersReduced) {
    drawFrame(ctx, cachedViewW, cachedViewH, cachedDpr, 5.45)
    const reducedTimer = window.setTimeout(() => emit('complete'), 1600)
    const onResize = () => {
      syncCanvasSize()
      drawFrame(ctx, cachedViewW, cachedViewH, cachedDpr, 5.45)
    }
    window.addEventListener('resize', onResize)
    cleanup = () => {
      clearTimeout(reducedTimer)
      window.removeEventListener('resize', onResize)
    }
    return
  }

  let rafId = 0
  let completed = false
  const startNow = performance.now()

  const tick = (now: number) => {
    const t = Math.min((now - startNow) / 1000, DURATION_SEC)
    drawFrame(ctx, cachedViewW, cachedViewH, cachedDpr, t)

    if (t >= DURATION_SEC) {
      if (!completed) {
        completed = true
        emit('complete')
      }
      return
    }

    rafId = requestAnimationFrame(tick)
  }

  const ro =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => syncCanvasSize())
      : null
  ro?.observe(stage)
  window.addEventListener('resize', syncCanvasSize)

  rafId = requestAnimationFrame(tick)

  cleanup = () => {
    cancelAnimationFrame(rafId)
    ro?.disconnect()
    window.removeEventListener('resize', syncCanvasSize)
  }
})

onUnmounted(() => cleanup?.())
</script>

<template>
  <div ref="stageRef" class="ascent-stage">
    <canvas ref="canvasRef" class="ascent-canvas"></canvas>
  </div>
</template>

<style scoped>
.ascent-stage {
  position: relative;
  width: 100vw;
  width: 100dvw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  background-color: #1d0c1b;
}

.ascent-canvas {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
