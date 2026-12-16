<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  complete: []
}>()

const stageRef = ref<HTMLDivElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)

const DURATION_SEC = 7.0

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

interface ConstellationLink {
  a: number
  b: number
}

interface Asteroid {
  xRatio: number
  yRatio: number
  parallax: number
  radius: number
  rot0: number
  rotSpeed: number
  driftVx: number
  driftVy: number
  isTarget: boolean
  vertices: Array<{ a: number; r: number }>
  baseColor: string
  litColor: string
  darkColor: string
}

interface RingShard {
  angle0: number
  speed: number
  band: number
  size: number
  color: string
}

interface LayoutMetrics {
  rx: number
  ry: number
  worldScale: number
  ringed: { x: number; y: number }
  satellite: { x: number; y: number }
  bluePlanet: { x: number; y: number }
  sun: { x: number; y: number }
  beamCtrl: { x: number; y: number }
  targetAsteroidOrigin: { x: number; y: number }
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

function easeOutBack(x: number, overshoot = 1.70158): number {
  const t = clamp(x, 0, 1) - 1
  return 1 + (overshoot + 1) * t * t * t + overshoot * t * t
}

function springWave(elapsedAfterTrigger: number, freq = 11.5, decay = 4.6): number {
  if (elapsedAfterTrigger <= 0) return 0
  return Math.exp(-decay * elapsedAfterTrigger) * Math.sin(elapsedAfterTrigger * freq)
}

function quadBezierPoint(
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
  u: number,
): { x: number; y: number } {
  const inv = 1 - u
  return {
    x: inv * inv * ax + 2 * inv * u * cx + u * u * bx,
    y: inv * inv * ay + 2 * inv * u * cy + u * u * by,
  }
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
const STAR_PALETTE = ['#F8FAFC', '#FFE7C4', '#CFE5FF', '#FFF3D6', '#A7D8FF']
const stars: Star[] = []
const constellationLinks: ConstellationLink[] = []
const ringShards: RingShard[] = []
const asteroids: Asteroid[] = []

function buildSceneData() {
  stars.length = 0
  constellationLinks.length = 0
  ringShards.length = 0
  asteroids.length = 0

  const rng = createRng(20261207)

  for (let i = 0; i < 225; i++) {
    const isNear = i >= 145
    const isSparkle = isNear && rng() > 0.72
    stars.push({
      x: (rng() - 0.5) * 2350,
      y: (rng() - 0.5) * 1950,
      size: isSparkle ? 2.2 + rng() * 2.0 : isNear ? 1.1 + rng() * 1.4 : 0.65 + rng() * 1.1,
      layer: isNear ? 1 : 0,
      color: STAR_PALETTE[Math.floor(rng() * STAR_PALETTE.length)] ?? '#F8FAFC',
      twinkleSpeed: 1.4 + rng() * 3.2,
      twinklePhase: rng() * Math.PI * 2,
      isSparkle,
      baseAlpha: isNear ? 0.58 + rng() * 0.42 : 0.24 + rng() * 0.5,
    })
  }

  const brightIndices = stars
    .map((s, idx) => ({ s, idx }))
    .filter((entry) => entry.s.layer === 1 && entry.s.size > 1.7)
  for (let i = 0; i < brightIndices.length; i++) {
    const entryA = brightIndices[i]
    if (!entryA) continue
    for (let j = i + 1; j < brightIndices.length; j++) {
      const entryB = brightIndices[j]
      if (!entryB) continue
      const d = Math.hypot(entryA.s.x - entryB.s.x, entryA.s.y - entryB.s.y)
      if (d > 80 && d < 185 && constellationLinks.length < 22) {
        constellationLinks.push({ a: entryA.idx, b: entryB.idx })
      }
    }
  }

  const shardColors = ['#99F6E4', '#5EEAD4', '#E0F2FE', '#FDE68A']
  for (let i = 0; i < 34; i++) {
    ringShards.push({
      angle0: (i / 34) * Math.PI * 2 + rng() * 0.25,
      speed: 0.44 + rng() * 0.35,
      band: 1.38 + rng() * 0.78,
      size: 1.1 + rng() * 1.8,
      color: shardColors[i % shardColors.length] ?? '#99F6E4',
    })
  }

  const makePolygon = (sides: number) => {
    const verts: Array<{ a: number; r: number }> = []
    for (let k = 0; k < sides; k++) {
      verts.push({
        a: (k / sides) * Math.PI * 2 + (rng() - 0.5) * 0.25,
        r: 0.68 + rng() * 0.34,
      })
    }
    return verts
  }

  const asteroidSpecs = [
    // Target asteroid sits directly on the Satellite -> BluePlanet pulse beam at u=0.36 (t=2.52s)
    { xr: 0.0, yr: 0.0, p: 1.0, r: 13.5, isTarget: true, vx: -6, vy: -5 },
    // Surrounding belt companions
    { xr: 0.09, yr: -0.19, p: 1.0, r: 9.2, isTarget: false, vx: 4, vy: -6 },
    { xr: -0.09, yr: -0.15, p: 1.0, r: 7.4, isTarget: false, vx: -5, vy: 4 },
    { xr: 0.15, yr: -0.31, p: 1.0, r: 8.6, isTarget: false, vx: 6, vy: 5 },
    { xr: 0.02, yr: -0.35, p: 1.0, r: 6.2, isTarget: false, vx: -4, vy: -3 },
    { xr: -0.21, yr: -0.04, p: 1.0, r: 6.8, isTarget: false, vx: 3, vy: 6 },
    { xr: 0.22, yr: -0.05, p: 1.0, r: 7.8, isTarget: false, vx: -6, vy: 5 },
    // Foreground depth silhouettes timed cleanly to sweep past corners during pans and clear Act 4 Orrery
    { xr: -0.16, yr: 0.12, p: 1.45, r: 21.0, isTarget: false, vx: -155, vy: 110 },
    { xr: 0.3, yr: 0.34, p: 1.4, r: 18.0, isTarget: false, vx: 110, vy: 85 },
  ]

  asteroidSpecs.forEach((spec, i) => {
    const isWarm = i % 2 === 0
    asteroids.push({
      xRatio: spec.xr,
      yRatio: spec.yr,
      parallax: spec.p,
      radius: spec.r,
      rot0: rng() * Math.PI * 2,
      rotSpeed: (rng() > 0.5 ? 1 : -1) * (0.48 + rng() * 0.65),
      driftVx: spec.vx,
      driftVy: spec.vy,
      isTarget: spec.isTarget,
      vertices: makePolygon(6 + (i % 3)),
      baseColor: isWarm ? '#6F4E4B' : '#4E5D78',
      litColor: isWarm ? '#C88E7B' : '#93A7C9',
      darkColor: isWarm ? '#2B1F26' : '#1E2538',
    })
  })
}

buildSceneData()

// ---------------------------------------------------------------------------
// Layout, Camera & Comet Choreography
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
    rx = lerp(0.46, 1.0, k)
    ry = lerp(1.36, 0.92, k)
  }

  const worldScale = Math.min(viewW / (620 * rx + 245), viewH / (370 * ry + 230))

  const ringed = { x: -305 * rx, y: 138 * ry }
  const satellite = { x: -168 * rx, y: -162 * ry }
  const bluePlanet = { x: 278 * rx, y: 104 * ry }
  const sun = { x: 0, y: -16 * ry }

  // Control point for Satellite -> BluePlanet beam; target asteroid sits cleanly on u=0.36
  const beamCtrl = {
    x: (satellite.x + bluePlanet.x) * 0.5 + 36 * rx,
    y: satellite.y - 42 * ry,
  }
  const targetAsteroidOrigin = quadBezierPoint(
    satellite.x,
    satellite.y,
    beamCtrl.x,
    beamCtrl.y,
    bluePlanet.x,
    bluePlanet.y,
    0.36,
  )

  return {
    rx,
    ry,
    worldScale,
    ringed,
    satellite,
    bluePlanet,
    sun,
    beamCtrl,
    targetAsteroidOrigin,
  }
}

function getCameraState(t: number, layout: LayoutMetrics) {
  const { rx, ry, ringed, satellite, bluePlanet, sun } = layout
  const camFrames: HermiteWaypoint[] = [
    { t: 0.0, x: ringed.x - 36 * rx, y: ringed.y - 20 * ry, z: 2.08, w: -0.052 },
    { t: 1.15, x: ringed.x + 18 * rx, y: ringed.y - 6 * ry, z: 1.72, w: -0.018 },
    { t: 1.98, x: satellite.x + 16 * rx, y: satellite.y + 12 * ry, z: 1.88, w: 0.046 },
    { t: 2.75, x: 18 * rx, y: -96 * ry, z: 1.62, w: 0.026 },
    { t: 3.68, x: bluePlanet.x - 14 * rx, y: bluePlanet.y + 6 * ry, z: 1.64, w: -0.036 },
    { t: 4.58, x: 64 * rx, y: 22 * ry, z: 1.16, w: -0.008 },
    { t: 5.45, x: sun.x, y: sun.y + 10 * ry, z: 0.96, w: 0.0 },
    { t: 6.02, x: sun.x + 12, y: sun.y - 10, z: 1.07, w: 0.0 },
    { t: 6.45, x: sun.x + 22, y: sun.y - 18, z: 1.01, w: 0.0 },
    { t: 7.0, x: sun.x + 26, y: sun.y - 22, z: 1.05, w: 0.0 },
  ]
  const sampled = sampleHermite(camFrames, t)
  return { x: sampled.x, y: sampled.y, zoom: sampled.z, roll: sampled.w }
}

function getCometWaypoints(layout: LayoutMetrics): HermiteWaypoint[] {
  const { rx, ry, ringed, satellite, bluePlanet, sun } = layout
  return [
    { t: -0.35, x: ringed.x - 270 * rx, y: ringed.y - 235 * ry, z: 0 },
    { t: 0.0, x: ringed.x - 195 * rx, y: ringed.y - 175 * ry, z: 4 },
    { t: 0.62, x: ringed.x - 65 * rx, y: ringed.y - 82 * ry, z: 12 },
    // Skims outer upper-right ring tip of RingedPlanet
    { t: 1.08, x: ringed.x + 74, y: ringed.y - 29, z: 22 },
    // Swoops cleanly past Relay Satellite
    { t: 1.88, x: satellite.x + 54, y: satellite.y + 62, z: 16 },
    // Threads Asteroid Belt above Target Asteroid
    { t: 2.62, x: 42 * rx, y: -148 * ry, z: 10 },
    // Dives into BluePlanet slingshot
    { t: 3.24, x: bluePlanet.x - 58, y: bluePlanet.y - 64, z: 6 },
    // Periapsis BEHIND BluePlanet (z < 0!)
    { t: 3.66, x: bluePlanet.x + 56, y: bluePlanet.y + 6, z: -48 },
    // Slingshot exit IN FRONT of BluePlanet (z > 0!)
    { t: 4.08, x: bluePlanet.x - 30, y: bluePlanet.y + 62, z: 36 },
    // Grand sweeping convergence arc toward Sun/Eclipse
    { t: 4.92, x: -95 * rx, y: 92 * ry, z: 20 },
    { t: 5.48, x: -102 * rx, y: -76 * ry, z: 12 },
    // Strikes the exact Diamond Ring rim at Totality
    { t: 5.95, x: sun.x + 39, y: sun.y - 39, z: 4 },
    { t: 6.38, x: sun.x + 150, y: sun.y - 140, z: 24 },
  ]
}

// ---------------------------------------------------------------------------
// Drawing Helpers (100% Cross-Browser Canvas 2D)
// ---------------------------------------------------------------------------
function drawPill(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  const halfLen = Math.max(0, w * 0.5 - h * 0.5)
  ctx.lineCap = 'round'
  ctx.lineWidth = h
  ctx.beginPath()
  ctx.moveTo(cx - halfLen, cy)
  ctx.lineTo(cx + halfLen, cy)
  ctx.stroke()
}

function drawStarSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
) {
  if (alpha <= 0.01) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawRadialGlow(
  _ctx: CanvasRenderingContext2D,
  _x: number,
  _y: number,
  _rInner: number,
  _rOuter: number,
  _stops: Array<[number, string]>,
) {
  return
}

function drawEnergyPacket(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
  progress: number,
  color: string,
  alpha: number,
) {
  if (progress <= 0 || progress >= 1 || alpha <= 0.01) return
  const head = quadBezierPoint(ax, ay, cx, cy, bx, by, progress)
  const tail = quadBezierPoint(ax, ay, cx, cy, bx, by, Math.max(0, progress - 0.14))

  ctx.save()
  ctx.globalAlpha = alpha
  const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(1, color)
  ctx.strokeStyle = grad
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(tail.x, tail.y)
  ctx.lineTo(head.x, head.y)
  ctx.stroke()

  drawStarSparkle(ctx, head.x, head.y, 6.8, '#FFFFFF', alpha)
  ctx.restore()
}

function drawTaperedRibbon(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  baseHalfWidth: number,
  fillStyle: string | CanvasGradient,
) {
  if (pts.length < 2) return
  const leftSide: Array<{ x: number; y: number }> = []
  const rightSide: Array<{ x: number; y: number }> = []

  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i]
    const pPrev = pts[Math.max(0, i - 1)]
    const pNext = pts[Math.min(pts.length - 1, i + 1)]
    if (!pt || !pPrev || !pNext) continue
    const dx = pNext.x - pPrev.x
    const dy = pNext.y - pPrev.y
    const len = Math.max(Math.hypot(dx, dy), 1e-4)
    const nx = -dy / len
    const ny = dx / len
    const frac = i / (pts.length - 1) // 0 = head, 1 = tip
    const hw = baseHalfWidth * Math.pow(1 - frac, 1.35)
    leftSide.push({ x: pt.x + nx * hw, y: pt.y + ny * hw })
    rightSide.push({ x: pt.x - nx * hw, y: pt.y - ny * hw })
  }

  const head = leftSide[0]
  if (!head) return
  ctx.fillStyle = fillStyle
  ctx.beginPath()
  ctx.moveTo(head.x, head.y)
  for (let i = 1; i < leftSide.length; i++) {
    const p = leftSide[i]
    if (p) ctx.lineTo(p.x, p.y)
  }
  for (let i = rightSide.length - 1; i >= 0; i--) {
    const p = rightSide[i]
    if (p) ctx.lineTo(p.x, p.y)
  }
  ctx.closePath()
  ctx.fill()
}

// ---------------------------------------------------------------------------
// Celestial Actor Renderers
// ---------------------------------------------------------------------------
function drawSkyAndStars(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  cam: { x: number; y: number; zoom: number; roll: number },
  camVel: { x: number; y: number },
  layout: LayoutMetrics,
) {
  const { worldScale, sun } = layout
  const bg = ctx.createLinearGradient(0, 0, viewW * 0.4, viewH)
  bg.addColorStop(0, '#040712')
  bg.addColorStop(0.55, '#081024')
  bg.addColorStop(1, '#050A18')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, viewW, viewH)

  const openReveal = easeOutCubic(clamp(t / 0.45, 0, 1))
  const totalSpeed = Math.hypot(camVel.x, camVel.y)
  const streakScale = clamp((totalSpeed - 120) / 520, 0, 1)

  // Clean translucent celestial sweep band (no noisy FBM clouds)
  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(-cam.roll * 0.45 - 0.36)
  ctx.translate(-cam.x * worldScale * 0.14, -cam.y * worldScale * 0.14)
  ctx.globalAlpha = 0.22 * openReveal
  const band = ctx.createLinearGradient(-viewW, -160, viewW, 180)
  band.addColorStop(0, 'rgba(20, 40, 82, 0)')
  band.addColorStop(0.35, 'rgba(30, 64, 118, 0.38)')
  band.addColorStop(0.65, 'rgba(22, 78, 99, 0.30)')
  band.addColorStop(1, 'rgba(15, 23, 42, 0)')
  ctx.fillStyle = band
  ctx.beginPath()
  ctx.ellipse(0, 0, viewW * 1.1, Math.max(viewH * 0.28, 180), 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Subtle solar horizon warmth rising smoothly as camera converges toward Central Sun
  const solarWarmth = smoothstep(3.6, 5.8, t) * (1 - smoothstep(6.2, 6.6, t))
  if (solarWarmth > 0.01) {
    const sunScreenX = viewW * 0.5 + (sun.x - cam.x) * worldScale * cam.zoom
    const sunScreenY = viewH * 0.5 + (sun.y - cam.y) * worldScale * cam.zoom
    drawRadialGlow(ctx, sunScreenX, sunScreenY, 20, Math.max(viewW, viewH) * 0.65, [
      [0, `rgba(245, 158, 11, ${0.14 * solarWarmth})`],
      [0.45, `rgba(180, 83, 9, ${0.06 * solarWarmth})`],
      [1, 'rgba(15, 23, 42, 0)'],
    ])
  }

  const starScreenPos: Array<{ x: number; y: number; visible: boolean }> = new Array(stars.length)
  const margin = 80

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i]
    if (!s) continue
    const pFactor = s.layer === 0 ? 0.15 : 0.34
    const zoomFactor = lerp(1.0, cam.zoom, pFactor)
    const sx = viewW * 0.5 + (s.x - cam.x * pFactor) * worldScale * zoomFactor
    const sy = viewH * 0.5 + (s.y - cam.y * pFactor) * worldScale * zoomFactor
    const visible = sx >= -margin && sx <= viewW + margin && sy >= -margin && sy <= viewH + margin
    starScreenPos[i] = { x: sx, y: sy, visible }
    if (!visible) continue

    const twinkle = 0.72 + 0.28 * Math.sin(t * s.twinkleSpeed + s.twinklePhase)
    const alpha = s.baseAlpha * twinkle * openReveal

    if (streakScale > 0.04 && s.layer === 1) {
      const dx = -camVel.x * 0.018 * streakScale
      const dy = -camVel.y * 0.018 * streakScale
      ctx.save()
      ctx.globalAlpha = alpha * 0.75
      ctx.strokeStyle = s.color
      ctx.lineWidth = Math.max(1, s.size * 0.65)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(sx - dx, sy - dy)
      ctx.lineTo(sx + dx * 0.35, sy + dy * 0.35)
      ctx.stroke()
      ctx.restore()
    } else if (s.isSparkle) {
      drawStarSparkle(ctx, sx, sy, s.size * 2.2, s.color, alpha)
    } else {
      ctx.globalAlpha = alpha
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1

  const constAlpha = smoothstep(0.35, 1.3, t) * 0.16 * (1 - smoothstep(6.2, 6.7, t))
  if (constAlpha > 0.005) {
    ctx.save()
    ctx.strokeStyle = '#93C5FD'
    ctx.lineWidth = 0.85
    ctx.globalAlpha = constAlpha
    ctx.beginPath()
    for (const edge of constellationLinks) {
      const a = starScreenPos[edge.a]
      const b = starScreenPos[edge.b]
      if (!a || !b || (!a.visible && !b.visible)) continue
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
    }
    ctx.stroke()
    ctx.restore()
  }

  const meteorWindows = [
    { start: 0.65, dur: 0.65, x0: 0.78, y0: 0.16, dx: -0.26, dy: 0.14 },
    { start: 3.85, dur: 0.58, x0: 0.18, y0: 0.14, dx: 0.24, dy: 0.16 },
  ]
  for (const m of meteorWindows) {
    const p = (t - m.start) / m.dur
    if (p > 0 && p < 1) {
      const u = easeOutCubic(p)
      const tailU = Math.max(0, u - 0.24)
      const hx = (m.x0 + m.dx * u) * viewW
      const hy = (m.y0 + m.dy * u) * viewH
      const tx = (m.x0 + m.dx * tailU) * viewW
      const ty = (m.y0 + m.dy * tailU) * viewH
      const fade = Math.sin(p * Math.PI)
      const mg = ctx.createLinearGradient(tx, ty, hx, hy)
      mg.addColorStop(0, 'rgba(255,255,255,0)')
      mg.addColorStop(1, `rgba(224,242,254,${0.8 * fade})`)
      ctx.strokeStyle = mg
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(hx, hy)
      ctx.stroke()
    }
  }
}

function drawRingedPlanet(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
  shockRimBoost: number,
) {
  const { x, y } = layout.ringed
  const r = 42
  const ringTilt = -0.34
  const ringSquash = 0.33

  const rippleT = t - 1.08
  const ripple = springWave(rippleT, 12.0, 3.6)
  const ringWobbleAngle = ringTilt + ripple * 0.085
  const ringExpand = 1 + Math.max(0, ripple) * 0.065

  const lightAngle = Math.atan2(layout.sun.y - y, layout.sun.x - x)

  const moonAAngle = -0.55 + t * 0.78 + smoothstep(1.08, 1.85, t) * 0.35
  const moonAX = Math.cos(moonAAngle) * (r * 2.55)
  const moonAY = Math.sin(moonAAngle) * (r * 0.88)
  const moonAInFront = Math.sin(moonAAngle) >= 0

  const moonBAngle = 2.1 + t * 1.45
  const moonBX = Math.cos(moonBAngle) * (r * 1.56)
  const moonBY = Math.sin(moonBAngle) * (r * 0.54)
  const moonBInFront = Math.sin(moonBAngle) >= 0

  const drawMoon = (mx: number, my: number, mr: number, isMoonA: boolean) => {
    ctx.save()
    ctx.translate(mx, my)
    ctx.rotate(lightAngle - ringWobbleAngle)

    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, mr, 0, Math.PI * 2)
    ctx.clip()

    ctx.fillStyle = isMoonA ? '#E2E8F0' : '#CBD5E1'
    ctx.fillRect(-mr, -mr, mr * 2, mr * 2)

    ctx.fillStyle = '#0F172A'
    ctx.beginPath()
    ctx.arc(-mr * 0.65, 0, mr * 0.98, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    if (isMoonA) {
      const glintEnv = Math.sin(clamp((t - 1.42) / 0.42, 0, 1) * Math.PI)
      if (glintEnv > 0.01) {
        ctx.rotate(-(lightAngle - ringWobbleAngle))
        drawRadialGlow(ctx, mr * 0.35, -mr * 0.2, 0, mr * 3.4, [
          [0, `rgba(255, 245, 200, ${0.95 * glintEnv})`],
          [0.45, `rgba(125, 211, 252, ${0.35 * glintEnv})`],
          [1, 'rgba(125, 211, 252, 0)'],
        ])
        drawStarSparkle(ctx, mr * 0.35, -mr * 0.2, mr * 3.6 * glintEnv, '#FFFBEB', glintEnv)
      }
    }
    ctx.restore()
  }

  const drawRingHalf = (isFront: boolean) => {
    const startA = isFront ? 0 : Math.PI
    const endA = isFront ? Math.PI : Math.PI * 2
    ctx.save()
    ctx.rotate(ringWobbleAngle)

    ctx.strokeStyle =
      rippleT > 0 && rippleT < 1.2 ? 'rgba(165, 243, 252, 0.48)' : 'rgba(148, 226, 232, 0.34)'
    ctx.lineWidth = 7.5 * ringExpand
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 2.15 * ringExpand, r * 2.15 * ringSquash * ringExpand, 0, startA, endA)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(226, 248, 250, 0.72)'
    ctx.lineWidth = 4.2
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 1.76 * ringExpand, r * 1.76 * ringSquash * ringExpand, 0, startA, endA)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(253, 224, 148, 0.56)'
    ctx.lineWidth = 2.0
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 1.44, r * 1.44 * ringSquash, 0, startA, endA)
    ctx.stroke()

    // Moon A brief orbital guide arc as it swings forward to reflect sunlight
    const arcEnv = smoothstep(1.05, 1.35, t) * (1 - smoothstep(1.65, 1.95, t))
    if (isFront && arcEnv > 0.01) {
      ctx.strokeStyle = `rgba(253, 224, 148, ${0.35 * arcEnv})`
      ctx.lineWidth = 1.1
      ctx.setLineDash([4, 5])
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 2.55, r * 0.88, 0, -0.35, 0.85)
      ctx.stroke()
      ctx.setLineDash([])
    }

    for (const shard of ringShards) {
      const ang = shard.angle0 + t * shard.speed
      const s = Math.sin(ang)
      if ((isFront && s >= 0) || (!isFront && s < 0)) {
        const sx = Math.cos(ang) * r * shard.band * ringExpand
        const sy = s * r * shard.band * ringSquash * ringExpand
        ctx.fillStyle = shard.color
        ctx.globalAlpha = isFront ? 0.88 : 0.45
        ctx.beginPath()
        ctx.arc(sx, sy, shard.size, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1

    if (isFront && rippleT > 0 && rippleT < 1.35) {
      const p = rippleT / 1.35
      const fade = 1 - p
      for (let k = 0; k < 8; k++) {
        const baseA = -0.35 + (k - 3.5) * 0.13
        const dist = r * 2.18 + p * (24 + (k % 3) * 14)
        const px = Math.cos(baseA) * dist
        const py = Math.sin(baseA) * dist * ringSquash - p * 12 * Math.sin(k * 1.7)
        ctx.fillStyle = k % 2 === 0 ? '#FEF08A' : '#A5F3FC'
        ctx.globalAlpha = fade * 0.9
        ctx.fillRect(px - 1.3, py - 1.3, 2.6, 2.6)
      }
      ctx.globalAlpha = 1
    }
    ctx.restore()
  }

  ctx.save()
  ctx.translate(x, y)

  drawRadialGlow(ctx, 0, 0, r * 0.9, r * 2.1, [
    [0, 'rgba(45, 212, 191, 0.16)'],
    [1, 'rgba(45, 212, 191, 0)'],
  ])

  ctx.save()
  ctx.rotate(ringWobbleAngle)
  if (!moonAInFront) drawMoon(moonAX, moonAY, 8.2, true)
  if (!moonBInFront) drawMoon(moonBX, moonBY, 5.0, false)
  ctx.restore()
  drawRingHalf(false)

  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.clip()

  const bodyGrad = ctx.createLinearGradient(-r, -r, r, r)
  bodyGrad.addColorStop(0, '#134E4A')
  bodyGrad.addColorStop(0.55, '#1E6B7B')
  bodyGrad.addColorStop(1, '#5EEAD4')
  ctx.fillStyle = bodyGrad
  ctx.fillRect(-r, -r, r * 2, r * 2)

  ctx.save()
  ctx.rotate(ringTilt)
  const bands = [
    { y: -22, h: 7, col: 'rgba(153, 246, 228, 0.25)' },
    { y: -8, h: 10, col: 'rgba(253, 230, 138, 0.22)' },
    { y: 7, h: 6, col: 'rgba(15, 118, 110, 0.45)' },
    { y: 19, h: 8, col: 'rgba(125, 211, 252, 0.20)' },
  ]
  for (const b of bands) {
    ctx.fillStyle = b.col
    ctx.fillRect(-r * 1.2, b.y, r * 2.4, b.h)
  }
  ctx.restore()

  ctx.save()
  ctx.rotate(lightAngle)
  const shadowGrad = ctx.createLinearGradient(r * 0.55, 0, -r * 0.9, 0)
  shadowGrad.addColorStop(0, 'rgba(6, 12, 26, 0)')
  shadowGrad.addColorStop(0.55, 'rgba(6, 12, 26, 0.55)')
  shadowGrad.addColorStop(1, 'rgba(4, 8, 20, 0.94)')
  ctx.fillStyle = shadowGrad
  ctx.fillRect(-r, -r, r * 2, r * 2)

  ctx.strokeStyle = `rgba(255, 245, 210, ${0.42 + shockRimBoost * 0.55})`
  ctx.lineWidth = 2.6 + shockRimBoost * 2.2
  ctx.beginPath()
  ctx.arc(0, 0, r - 1, -1.05, 1.05)
  ctx.stroke()
  ctx.restore()

  ctx.restore()

  drawRingHalf(true)
  ctx.save()
  ctx.rotate(ringWobbleAngle)
  if (moonAInFront) drawMoon(moonAX, moonAY, 8.2, true)
  if (moonBInFront) drawMoon(moonBX, moonBY, 5.0, false)
  ctx.restore()

  ctx.restore()

  return {
    moonAPos: {
      x: x + Math.cos(ringWobbleAngle) * moonAX - Math.sin(ringWobbleAngle) * moonAY,
      y: y + Math.sin(ringWobbleAngle) * moonAX + Math.cos(ringWobbleAngle) * moonAY,
    },
  }
}

function drawRelaySatellite(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
  shockRimBoost: number,
) {
  const { x, y } = layout.satellite

  const wakeT = t - 1.72
  const unfoldMain = wakeT > 0 ? easeOutBack(clamp(wakeT / 0.65, 0, 1), 1.45) : 0
  const unfoldOuter = wakeT > 0.25 ? easeOutBack(clamp((wakeT - 0.25) / 0.55, 0, 1), 1.35) : 0
  // Pivots smoothly from listening down-left (Moon A) to aiming down-right (BluePlanet)
  const pivotAngle = lerp(0.42, -0.92, smoothstep(1.75, 2.38, t))

  const bobX = Math.sin(t * 1.4) * 3.5
  const bobY = Math.cos(t * 1.1) * 4.0

  ctx.save()
  ctx.translate(x + bobX, y + bobY)

  if (wakeT > 0 && wakeT < 0.72) {
    const p = wakeT / 0.72
    ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - p) * 0.85})`
    ctx.lineWidth = 2.0 * (1 - p * 0.5)
    ctx.beginPath()
    ctx.arc(0, 0, 14 + easeOutCubic(p) * 58, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.rotate(pivotAngle)

  if (unfoldMain > 0.05) {
    ctx.save()
    ctx.rotate(t * 1.8 * unfoldMain)
    ctx.strokeStyle = `rgba(253, 224, 148, ${0.42 * clamp(unfoldMain, 0, 1)})`
    ctx.lineWidth = 1.2
    ctx.setLineDash([8, 6, 2, 6])
    ctx.beginPath()
    ctx.arc(0, 0, 26, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  for (const side of [-1, 1]) {
    ctx.save()
    const wingAngle = side * lerp(Math.PI * 0.44, 0, clamp(unfoldMain, 0, 1))
    ctx.translate(side * 10, 0)
    ctx.rotate(wingAngle)

    ctx.strokeStyle = '#94A3B8'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(side * (12 + 24 * clamp(unfoldMain, 0, 1.15)), 0)
    ctx.stroke()

    const panelW = 18 * clamp(unfoldMain, 0.18, 1.15)
    const panelH = 15
    ctx.fillStyle = '#0F2942'
    ctx.strokeStyle = '#38BDF8'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.rect(side > 0 ? 5 : -5 - panelW, -panelH * 0.5, panelW, panelH)
    ctx.fill()
    ctx.stroke()

    if (panelW > 7) {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.42)'
      ctx.lineWidth = 0.8
      const px = side > 0 ? 5 : -5 - panelW
      ctx.beginPath()
      ctx.moveTo(px + panelW * 0.5, -panelH * 0.5)
      ctx.lineTo(px + panelW * 0.5, panelH * 0.5)
      ctx.moveTo(px, 0)
      ctx.lineTo(px + panelW, 0)
      ctx.stroke()
    }

    if (unfoldOuter > 0.02) {
      const outerW = 14 * clamp(unfoldOuter, 0, 1.1)
      const ox = side > 0 ? 5 + panelW + 2 : -5 - panelW - 2 - outerW
      ctx.fillStyle = '#1E3A5F'
      ctx.strokeStyle = '#7DD3FC'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.rect(ox, -panelH * 0.42, outerW, panelH * 0.84)
      ctx.fill()
      ctx.stroke()
    }
    ctx.restore()
  }

  const thrustEnv = smoothstep(1.78, 1.92, t) * (1 - smoothstep(2.3, 2.55, t))
  if (thrustEnv > 0.02) {
    const flicker = 0.78 + 0.22 * Math.sin(t * 48)
    ctx.save()
    ctx.globalAlpha = thrustEnv * 0.85
    ctx.fillStyle = '#BAE6FD'
    ctx.beginPath()
    ctx.moveTo(-7, -11)
    ctx.lineTo(-18 * flicker - 6, -18 * flicker - 8)
    ctx.lineTo(-4, -14)
    ctx.closePath()
    ctx.fill()

    ctx.beginPath()
    ctx.moveTo(7, 11)
    ctx.lineTo(18 * flicker + 6, 18 * flicker + 8)
    ctx.lineTo(4, 14)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  ctx.fillStyle = '#E2E8F0'
  ctx.strokeStyle = shockRimBoost > 0.1 ? '#FFFBEB' : '#94A3B8'
  ctx.lineWidth = 1.5 + shockRimBoost * 1.2
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6
    const hx = Math.cos(a) * 11.5
    const hy = Math.sin(a) * 11.5
    if (i === 0) ctx.moveTo(hx, hy)
    else ctx.lineTo(hx, hy)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#F59E0B'
  ctx.beginPath()
  ctx.arc(0, 0, 5.4, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#F8FAFC'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.arc(0, 12, 7.5, Math.PI * 0.15, Math.PI * 0.85)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(0, 12)
  ctx.lineTo(0, 18)
  ctx.stroke()

  const isAwake = wakeT > 0.15
  const dormantBlink = 0.25 + 0.75 * Math.max(0, Math.sin(t * 7.5))
  ctx.fillStyle = isAwake ? '#67E8F9' : `rgba(251, 191, 36, ${dormantBlink})`
  ctx.beginPath()
  ctx.arc(0, 18.5, isAwake ? 2.6 : 2.0, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

function drawAsteroids(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
  cam: { x: number; y: number },
  isForegroundPass: boolean,
) {
  const { rx, ry, sun, targetAsteroidOrigin } = layout

  for (const ast of asteroids) {
    const isFg = ast.parallax > 1.1
    if (isFg !== isForegroundPass) continue

    let ax = ast.isTarget
      ? targetAsteroidOrigin.x + ast.driftVx * (t - 2.52) * 0.15
      : ast.xRatio * 740 * rx + ast.driftVx * (t - 2.5) * 0.22
    let ay = ast.isTarget
      ? targetAsteroidOrigin.y + ast.driftVy * (t - 2.52) * 0.15
      : ast.yRatio * 480 * ry + ast.driftVy * (t - 2.5) * 0.22

    if (isFg) {
      ax += (cam.x - ax) * (1 - ast.parallax) * 0.35
      ay += (cam.y - ay) * (1 - ast.parallax) * 0.35
    }

    // Target asteroid is struck directly by the Satellite telemetry pulse at t = 2.52s!
    const nudgeT = ast.isTarget ? Math.max(0, t - 2.52) : 0
    if (ast.isTarget && nudgeT > 0) {
      ax += easeOutCubic(Math.min(nudgeT / 1.35, 1)) * 28
      ay -= easeOutCubic(Math.min(nudgeT / 1.35, 1)) * 34
    }

    const rot = ast.rot0 + ast.rotSpeed * t + (ast.isTarget ? nudgeT * 2.4 : 0)
    const lightAng = Math.atan2(sun.y - ay, sun.x - ax)

    ctx.save()
    ctx.translate(ax, ay)

    const pts = ast.vertices.map((v) => ({
      x: Math.cos(v.a + rot) * ast.radius * v.r,
      y: Math.sin(v.a + rot) * ast.radius * v.r,
    }))

    ctx.fillStyle = isFg ? '#0B1120' : ast.baseColor
    ctx.beginPath()
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
    ctx.closePath()
    ctx.fill()

    if (!isFg) {
      const lx = Math.cos(lightAng)
      const ly = Math.sin(lightAng)
      for (let k = 0; k < pts.length; k++) {
        const p1 = pts[k]
        const p2 = pts[(k + 1) % pts.length]
        if (!p1 || !p2) continue
        const mx = (p1.x + p2.x) * 0.5
        const my = (p1.y + p2.y) * 0.5
        const len = Math.max(Math.hypot(mx, my), 1)
        const facing = (mx / len) * lx + (my / len) * ly

        ctx.fillStyle = facing > 0.2 ? ast.litColor : facing < -0.15 ? ast.darkColor : ast.baseColor
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(p1.x, p1.y)
        ctx.lineTo(p2.x, p2.y)
        ctx.closePath()
        ctx.fill()
      }

      ctx.strokeStyle = 'rgba(255, 240, 210, 0.38)'
      ctx.lineWidth = 1.0
      ctx.beginPath()
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
      ctx.closePath()
      ctx.stroke()
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)'
      ctx.lineWidth = 1.4
      ctx.stroke()
    }

    // Impact spark & rock chips when Satellite pulse hits target asteroid at t = 2.52s
    if (ast.isTarget && nudgeT > 0 && nudgeT < 1.25) {
      const p = nudgeT / 1.25
      if (nudgeT < 0.35) {
        const flash = Math.sin((nudgeT / 0.35) * Math.PI)
        drawStarSparkle(ctx, -4, 4, 22 * flash, '#67E8F9', flash)
      }
      ctx.globalAlpha = 1 - p
      for (let c = 0; c < 6; c++) {
        const ca = -0.8 + c * 0.65
        const cd = ast.radius * 0.8 + p * (24 + c * 6)
        ctx.fillStyle = c % 2 === 0 ? '#67E8F9' : '#FDE68A'
        ctx.fillRect(Math.cos(ca) * cd - 1.4, Math.sin(ca) * cd - 1.4, 2.8, 2.8)
      }
      ctx.globalAlpha = 1
    }

    ctx.restore()
  }
}

function drawBluePlanet(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
  shockRimBoost: number,
) {
  const { x, y } = layout.bluePlanet
  const r = 34
  const lightAngle = Math.atan2(layout.sun.y - y, layout.sun.x - x)

  // Satellite pulse hits BluePlanet at t = 3.13s, Comet periapsis at t = 3.66s
  const beamHitT = t - 3.13
  const slingT = t - 3.66
  const atmoWave = smoothstep(3.13, 4.1, t)

  ctx.save()
  ctx.translate(x, y)

  // Illuminated dashed gravitational slingshot arc triggered when Satellite pulse arrives (t=3.13s)
  const guideEnv = smoothstep(3.08, 3.25, t) * (1 - smoothstep(4.25, 4.75, t))
  if (guideEnv > 0.01) {
    ctx.save()
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.58 * guideEnv})`
    ctx.lineWidth = 1.6
    ctx.setLineDash([5, 6])
    ctx.lineDashOffset = -t * 45
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.72, -Math.PI * 0.78, Math.PI * 0.62)
    ctx.stroke()
    ctx.restore()
  }

  // Brief reception ping when Satellite pulse reaches BluePlanet (t = 3.13s)
  if (beamHitT > 0 && beamHitT < 0.55) {
    const p = beamHitT / 0.55
    ctx.strokeStyle = `rgba(103, 232, 249, ${(1 - p) * 0.75})`
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.arc(0, 0, r + easeOutCubic(p) * 26, 0, Math.PI * 2)
    ctx.stroke()
  }

  drawRadialGlow(ctx, 0, 0, r * 0.85, r * 1.65, [
    [0, 'rgba(56, 189, 248, 0.24)'],
    [1, 'rgba(56, 189, 248, 0)'],
  ])

  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.clip()

  const oceanGrad = ctx.createLinearGradient(-r, -r, r, r)
  oceanGrad.addColorStop(0, '#0C2D48')
  oceanGrad.addColorStop(0.55, '#1D63B8')
  oceanGrad.addColorStop(1, '#38BDF8')
  ctx.fillStyle = oceanGrad
  ctx.fillRect(-r, -r, r * 2, r * 2)

  const drift = ((t * 14) % 90) - 45
  ctx.fillStyle = 'rgba(94, 234, 212, 0.42)'
  ctx.beginPath()
  ctx.ellipse(-10 + drift * 0.35, -8, 14, 7, 0.25, 0, Math.PI * 2)
  ctx.ellipse(14 + drift * 0.35, 11, 12, 6, -0.2, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(240, 249, 255, 0.65)'
  const cloudPills = [
    { x: -18 + drift * 0.6, y: -15, w: 22, h: 4.5 },
    { x: 4 + drift * 0.5, y: 2, w: 26, h: 5 },
    { x: -24 + drift * 0.55, y: 16, w: 19, h: 4 },
  ]
  for (const cp of cloudPills) {
    drawPill(ctx, cp.x, cp.y, cp.w, cp.h)
  }

  ctx.save()
  ctx.rotate(lightAngle)
  const shGrad = ctx.createLinearGradient(r * 0.55, 0, -r * 0.9, 0)
  shGrad.addColorStop(0, 'rgba(6, 12, 28, 0)')
  shGrad.addColorStop(0.55, 'rgba(6, 12, 28, 0.58)')
  shGrad.addColorStop(1, 'rgba(4, 8, 22, 0.95)')
  ctx.fillStyle = shGrad
  ctx.fillRect(-r, -r, r * 2, r * 2)

  ctx.strokeStyle = `rgba(224, 247, 255, ${0.48 + shockRimBoost * 0.5})`
  ctx.lineWidth = 2.4 + shockRimBoost * 2.0
  ctx.beginPath()
  ctx.arc(0, 0, r - 1, -1.05, 1.05)
  ctx.stroke()
  ctx.restore()

  ctx.restore()

  // Atmospheric pressure shockwave triggered at Comet slingshot periapsis (t = 3.66s)
  if (slingT > 0 && slingT < 0.95) {
    const p = slingT / 0.95
    ctx.strokeStyle = `rgba(165, 243, 252, ${(1 - p) * 0.85})`
    ctx.lineWidth = 2.4 * (1 - p * 0.4)
    ctx.beginPath()
    ctx.arc(0, 0, r + easeOutCubic(p) * 34, 0, Math.PI * 2)
    ctx.stroke()
  }

  const moonAng = -0.8 + t * 1.45
  const mx = Math.cos(moonAng) * (r * 1.48)
  const my = Math.sin(moonAng) * (r * 0.62)
  ctx.save()
  ctx.rotate(-0.28)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.ellipse(0, 0, r * 1.48, r * 0.62, 0, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = atmoWave > 0.2 ? '#FEF08A' : '#E2E8F0'
  ctx.beginPath()
  ctx.arc(mx, my, 4.2, 0, Math.PI * 2)
  ctx.fill()
  if (slingT > 0 && slingT < 0.55) {
    const flash = Math.sin((slingT / 0.55) * Math.PI)
    drawStarSparkle(ctx, mx, my, 13 * flash, '#67E8F9', flash)
  }
  ctx.restore()

  ctx.restore()
}

function drawConstellationRelay(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  moonAPos: { x: number; y: number },
  t: number,
) {
  const { ringed, satellite, bluePlanet, sun, beamCtrl } = layout

  // 1. Mirror Glint Trigger Beam: Moon A -> Satellite (t = 1.50 -> 1.84)
  const p1 = (t - 1.5) / 0.34
  if (p1 > 0 && p1 < 1.05) {
    drawEnergyPacket(
      ctx,
      moonAPos.x,
      moonAPos.y,
      (moonAPos.x + satellite.x) * 0.5 - 24,
      (moonAPos.y + satellite.y) * 0.5,
      satellite.x,
      satellite.y,
      clamp(p1, 0, 0.999),
      '#FEF08A',
      0.94,
    )
  }

  // 2. Satellite Pulse Beam -> Target Asteroid (t=2.52s) -> BluePlanet (t=3.13s)
  const p2 = (t - 2.18) / 0.95
  if (p2 > 0 && p2 < 1.05) {
    drawEnergyPacket(
      ctx,
      satellite.x,
      satellite.y,
      beamCtrl.x,
      beamCtrl.y,
      bluePlanet.x,
      bluePlanet.y,
      clamp(p2, 0, 0.999),
      '#67E8F9',
      0.92,
    )
  }

  // 3. Grand Constellation Network Sync (t = 4.35 -> 6.10)
  const netReveal = smoothstep(4.35, 5.15, t) * (1 - smoothstep(6.1, 6.45, t))
  if (netReveal > 0.01) {
    const links = [
      { a: ringed, b: satellite, cOff: { x: -35, y: 0 }, t0: 4.45, col: '#5EEAD4' },
      { a: satellite, b: bluePlanet, cOff: { x: 40, y: -45 }, t0: 4.55, col: '#67E8F9' },
      { a: ringed, b: sun, cOff: { x: -30, y: 35 }, t0: 4.75, col: '#FDE68A' },
      { a: satellite, b: sun, cOff: { x: -10, y: -32 }, t0: 4.88, col: '#7DD3FC' },
      { a: bluePlanet, b: sun, cOff: { x: 25, y: 38 }, t0: 4.98, col: '#FDE047' },
    ]

    ctx.save()
    for (const l of links) {
      const cx = (l.a.x + l.b.x) * 0.5 + l.cOff.x
      const cy = (l.a.y + l.b.y) * 0.5 + l.cOff.y

      ctx.strokeStyle = l.col
      ctx.globalAlpha = 0.26 * netReveal
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.moveTo(l.a.x, l.a.y)
      ctx.quadraticCurveTo(cx, cy, l.b.x, l.b.y)
      ctx.stroke()

      const lp = (t - l.t0) / 0.72
      drawEnergyPacket(ctx, l.a.x, l.a.y, cx, cy, l.b.x, l.b.y, lp, l.col, 0.9 * netReveal)
    }
    ctx.restore()
  }
}

function drawSunAndEclipse(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { x, y } = layout.sun
  const sunR = 55
  const moonR = 53.8

  const eclipseProgress = smoothstep(3.2, 5.86, t)
  const moonAlpha = smoothstep(3.2, 3.85, t)
  const moonOffsetX = lerp(-sunR * 3.55, 0, eclipseProgress)
  const moonOffsetY = lerp(sunR * 0.48, 0, eclipseProgress)
  const totality = smoothstep(5.65, 5.9, t)

  const orreryReveal = smoothstep(3.85, 4.55, t)
  const lock1 = easeOutBack(clamp((t - 4.75) / 0.8, 0, 1), 1.35)
  const lock2 = easeOutBack(clamp((t - 4.95) / 0.8, 0, 1), 1.35)
  const lock3 = easeOutBack(clamp((t - 5.15) / 0.8, 0, 1), 1.35)

  ctx.save()
  ctx.translate(x, y)

  if (orreryReveal > 0.01) {
    const rings = [
      { rad: 96, lock: lock1, tilt: -0.45, rot: t * 0.45, color: '#FDE68A', ticks: 12 },
      { rad: 124, lock: lock2, tilt: 0.35, rot: -t * 0.32, color: '#7DD3FC', ticks: 24 },
      { rad: 152, lock: lock3, tilt: -0.22, rot: t * 0.22, color: '#CBD5E1', ticks: 36 },
    ]
    for (const rg of rings) {
      const squash = lerp(0.38, 1.0, clamp(rg.lock, 0, 1.06))
      const tilt = lerp(rg.tilt, 0, clamp(rg.lock, 0, 1))
      ctx.save()
      ctx.rotate(tilt)
      ctx.globalAlpha = orreryReveal * (0.28 + 0.32 * clamp(rg.lock, 0, 1))
      ctx.strokeStyle = rg.color
      ctx.lineWidth = 1.15
      ctx.beginPath()
      ctx.ellipse(0, 0, rg.rad, rg.rad * squash, 0, 0, Math.PI * 2)
      ctx.stroke()

      for (let k = 0; k < rg.ticks; k++) {
        const a = (k / rg.ticks) * Math.PI * 2 + rg.rot
        const px = Math.cos(a) * rg.rad
        const py = Math.sin(a) * rg.rad * squash
        const isMajor = k % 6 === 0
        ctx.fillStyle = rg.color
        if (isMajor) {
          ctx.beginPath()
          ctx.arc(px, py, 2.3, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillRect(px - 0.7, py - 0.7, 1.4, 1.4)
        }
      }
      ctx.restore()
    }
  }

  const coronaExpand = 1 + totality * 0.25 + smoothstep(5.95, 6.45, t) * 0.65
  drawRadialGlow(ctx, 0, 0, sunR * 0.7, sunR * 2.7 * coronaExpand, [
    [0, 'rgba(255, 250, 225, 0.95)'],
    [0.32, `rgba(255, 198, 92, ${0.55 + totality * 0.25})`],
    [0.65, `rgba(255, 120, 62, ${0.18 + totality * 0.14})`],
    [1, 'rgba(255, 100, 50, 0)'],
  ])

  if (totality > 0.05) {
    ctx.save()
    ctx.rotate(t * 0.16)
    ctx.globalAlpha = totality * 0.45
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2
      const len = sunR * (1.55 + (i % 2) * 0.48 + 0.12 * Math.sin(t * 4 + i))
      ctx.save()
      ctx.rotate(a)
      const rayG = ctx.createLinearGradient(sunR * 0.85, 0, len, 0)
      rayG.addColorStop(0, 'rgba(255, 244, 204, 0.8)')
      rayG.addColorStop(1, 'rgba(255, 200, 120, 0)')
      ctx.fillStyle = rayG
      ctx.beginPath()
      ctx.moveTo(sunR * 0.88, -6)
      ctx.lineTo(len, 0)
      ctx.lineTo(sunR * 0.88, 6)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  const sunGrad = ctx.createRadialGradient(-10, -10, 4, 0, 0, sunR)
  sunGrad.addColorStop(0, '#FFFFFF')
  sunGrad.addColorStop(0.55, '#FEF08A')
  sunGrad.addColorStop(0.88, '#F59E0B')
  sunGrad.addColorStop(1, '#EA580C')
  ctx.fillStyle = sunGrad
  ctx.beginPath()
  ctx.arc(0, 0, sunR, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255, 251, 235, 0.9)'
  ctx.lineWidth = 2.0
  ctx.stroke()

  if (moonAlpha > 0.005) {
    ctx.save()
    ctx.globalAlpha = moonAlpha
    ctx.translate(moonOffsetX, moonOffsetY)

    // Clip to 3D lunar sphere so it reads as a textured moon gliding in, never a flat black cutout
    ctx.save()
    ctx.beginPath()
    ctx.arc(0, 0, moonR, 0, Math.PI * 2)
    ctx.clip()

    const coreR = Math.round(lerp(22, 13, totality))
    const coreG = Math.round(lerp(32, 19, totality))
    const coreB = Math.round(lerp(56, 36, totality))
    const moonBase = ctx.createRadialGradient(
      moonR * 0.28,
      -moonR * 0.15,
      moonR * 0.1,
      0,
      0,
      moonR * 1.15,
    )
    moonBase.addColorStop(0, `rgb(${coreR}, ${coreG}, ${coreB})`)
    moonBase.addColorStop(0.65, '#0B1120')
    moonBase.addColorStop(1, '#070B16')
    ctx.fillStyle = moonBase
    ctx.fillRect(-moonR, -moonR, moonR * 2, moonR * 2)

    // Subtle lunar mare / crater silhouettes
    ctx.fillStyle = 'rgba(30, 43, 72, 0.42)'
    const craters = [
      { cx: -moonR * 0.25, cy: -moonR * 0.2, cr: moonR * 0.26 },
      { cx: moonR * 0.22, cy: moonR * 0.26, cr: moonR * 0.19 },
      { cx: -moonR * 0.15, cy: moonR * 0.35, cr: moonR * 0.12 },
    ]
    for (const c of craters) {
      ctx.beginPath()
      ctx.arc(c.cx, c.cy, c.cr, 0, Math.PI * 2)
      ctx.fill()
    }

    // Warm sunlit crescent on the side facing the Sun as the moon approaches (fades cleanly into totality rim)
    const approachLit = (1 - totality) * clamp(-moonOffsetX / (sunR * 1.4), 0, 1)
    if (approachLit > 0.02) {
      const sunDir = Math.atan2(-moonOffsetY, -moonOffsetX)
      ctx.save()
      ctx.rotate(sunDir)
      const rimGrad = ctx.createLinearGradient(moonR * 0.45, 0, moonR, 0)
      rimGrad.addColorStop(0, 'rgba(253, 224, 148, 0)')
      rimGrad.addColorStop(1, `rgba(254, 240, 180, ${0.52 * approachLit})`)
      ctx.fillStyle = rimGrad
      ctx.fillRect(-moonR, -moonR, moonR * 2, moonR * 2)
      ctx.restore()
    }
    ctx.restore()

    // Crisp backlit chromosphere / atmospheric rim
    ctx.strokeStyle = `rgba(253, 224, 148, ${0.28 + totality * 0.62})`
    ctx.lineWidth = 1.6 + totality * 0.6
    ctx.beginPath()
    ctx.arc(0, 0, moonR, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  const burstT = t - 5.95
  if (burstT > 0) {
    const dx = 39
    const dy = -39

    const wave1 = clamp(burstT / 0.72, 0, 1)
    if (wave1 < 1) {
      ctx.strokeStyle = `rgba(255, 251, 235, ${(1 - wave1) * 0.92})`
      ctx.lineWidth = 4.0 * (1 - wave1 * 0.65)
      ctx.beginPath()
      ctx.arc(dx, dy, 10 + easeOutCubic(wave1) * 490, 0, Math.PI * 2)
      ctx.stroke()
    }

    const wave2 = clamp((burstT - 0.1) / 0.68, 0, 1)
    if (wave2 > 0 && wave2 < 1) {
      ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - wave2) * 0.75})`
      ctx.lineWidth = 2.5 * (1 - wave2 * 0.5)
      ctx.beginPath()
      ctx.arc(dx, dy, 8 + easeOutCubic(wave2) * 420, 0, Math.PI * 2)
      ctx.stroke()
    }

    const flareGrowth = easeOutCubic(clamp(burstT / 0.42, 0, 1))
    const flareRadius = 18 + flareGrowth * 195
    drawRadialGlow(ctx, dx, dy, 0, flareRadius, [
      [0, 'rgba(255, 255, 255, 1)'],
      [0.35, 'rgba(255, 248, 214, 0.85)'],
      [0.7, 'rgba(253, 210, 130, 0.35)'],
      [1, 'rgba(255, 255, 255, 0)'],
    ])

    drawStarSparkle(ctx, dx, dy, 45 + flareGrowth * 240, '#FFFFFF', 0.95)
    ctx.save()
    ctx.translate(dx, dy)
    ctx.rotate(Math.PI / 4)
    drawStarSparkle(ctx, 0, 0, 26 + flareGrowth * 110, '#FEF08A', 0.8)
    ctx.restore()
  }

  ctx.restore()
}

function drawComet(
  ctx: CanvasRenderingContext2D,
  waypoints: HermiteWaypoint[],
  t: number,
  pass: 'behind' | 'front',
) {
  if (t > 6.18) return
  const head = sampleHermite(waypoints, t)
  const isBehind = head.z < 0

  const sampleCount = 28
  const trailSpan = 0.44
  const trailPts: Array<{ x: number; y: number; z: number; frac: number }> = []

  for (let i = 0; i <= sampleCount; i++) {
    const frac = i / sampleCount
    const st = t - frac * trailSpan
    const pt = sampleHermite(waypoints, st)
    trailPts.push({ x: pt.x, y: pt.y, z: pt.z, frac })
  }

  const headFade = 1 - smoothstep(5.96, 6.16, t)
  if (headFade <= 0.01) return

  // Collect contiguous trail runs matching the current depth pass ('behind' vs 'front')
  ctx.save()
  ctx.globalAlpha = headFade
  const runs: Array<Array<{ x: number; y: number }>> = []
  let activeRun: Array<{ x: number; y: number }> = []

  for (let i = 0; i < trailPts.length; i++) {
    const pt = trailPts[i]
    if (!pt) continue
    if ((pass === 'behind') === pt.z < 0) {
      activeRun.push({ x: pt.x, y: pt.y })
    } else if (activeRun.length > 0) {
      if (activeRun.length >= 2) runs.push(activeRun)
      activeRun = []
    }
  }
  if (activeRun.length >= 2) runs.push(activeRun)

  for (const run of runs) {
    const start = run[0]
    const tip = run[run.length - 1]
    if (!start || !tip) continue
    const outerGrad = ctx.createLinearGradient(start.x, start.y, tip.x, tip.y)
    outerGrad.addColorStop(0, 'rgba(125, 211, 252, 0.72)')
    outerGrad.addColorStop(1, 'rgba(125, 211, 252, 0)')
    drawTaperedRibbon(ctx, run, 7.2, outerGrad)

    const innerGrad = ctx.createLinearGradient(start.x, start.y, tip.x, tip.y)
    innerGrad.addColorStop(0, 'rgba(255, 251, 235, 0.96)')
    innerGrad.addColorStop(0.55, 'rgba(254, 240, 138, 0.65)')
    innerGrad.addColorStop(1, 'rgba(254, 240, 138, 0)')
    drawTaperedRibbon(ctx, run, 3.2, innerGrad)
  }

  // Deterministic geometric sparks shedding along the wake
  for (let s = 0; s < 10; s++) {
    const phase = (t * 2.2 + s * 0.37) % 1
    const st = t - phase * trailSpan * 0.9
    const pt = sampleHermite(waypoints, st)
    if ((pass === 'behind') !== pt.z < 0) continue
    const spread = (s % 2 === 0 ? 1 : -1) * (4 + (s % 4) * 3.5) * phase
    const sx = pt.x + Math.sin(s * 3.1 + t * 2) * spread
    const sy = pt.y + Math.cos(s * 2.7 + t * 2) * spread
    ctx.fillStyle = s % 2 === 0 ? '#FFFFFF' : '#FDE047'
    ctx.globalAlpha = (1 - phase) * 0.85 * headFade
    ctx.fillRect(sx - 1.2, sy - 1.2, 2.4, 2.4)
  }
  ctx.globalAlpha = 1

  if ((pass === 'behind') === isBehind) {
    ctx.globalAlpha = headFade
    drawRadialGlow(ctx, head.x, head.y, 1, 22, [
      [0, 'rgba(255, 255, 255, 1)'],
      [0.35, 'rgba(254, 240, 138, 0.85)'],
      [0.7, 'rgba(103, 232, 249, 0.25)'],
      [1, 'rgba(103, 232, 249, 0)'],
    ])
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.arc(head.x, head.y, 5.2, 0, Math.PI * 2)
    ctx.fill()
    drawStarSparkle(ctx, head.x, head.y, 15, '#FFFBEB', 0.9 * headFade)
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Main Frame Renderer
// ---------------------------------------------------------------------------
let rafId = 0
let startTime = 0
let completed = false
let resizeObserver: ResizeObserver | null = null

let cachedViewW = 0
let cachedViewH = 0

function syncCanvasSize() {
  const canvas = canvasRef.value
  const stage = stageRef.value
  if (!canvas || !stage) return

  const rect = stage.getBoundingClientRect()
  const viewW = Math.max(1, Math.round(rect.width))
  const viewH = Math.max(1, Math.round(rect.height))
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  cachedViewW = viewW
  cachedViewH = viewH

  const targetW = Math.round(viewW * dpr)
  const targetH = Math.round(viewH * dpr)
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
  }
}

function getShockwaveBoostAt(
  body: { x: number; y: number },
  layout: LayoutMetrics,
  t: number,
): number {
  const burstT = t - 5.95
  if (burstT <= 0 || burstT >= 0.92) return 0
  const waveRadius = 10 + easeOutCubic(clamp(burstT / 0.72, 0, 1)) * 490
  const dist = Math.hypot(body.x - (layout.sun.x + 39), body.y - (layout.sun.y - 39))
  const diff = Math.abs(dist - waveRadius)
  return clamp(1 - diff / 65, 0, 1)
}

function drawFrame(rawTimeSec: number) {
  const canvas = canvasRef.value
  if (!canvas) return
  if (cachedViewW === 0 || cachedViewH === 0) syncCanvasSize()

  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return

  const viewW = cachedViewW
  const viewH = cachedViewH
  const dpr = canvas.width / Math.max(viewW, 1)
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
  const camPrev = getCameraState(Math.max(0, t - 0.03), layout)
  const camVel = {
    x: (cam.x - camPrev.x) / 0.03,
    y: (cam.y - camPrev.y) / 0.03,
  }
  const cometWaypoints = getCometWaypoints(layout)

  const ringedBoost = getShockwaveBoostAt(layout.ringed, layout, t)
  const satBoost = getShockwaveBoostAt(layout.satellite, layout, t)
  const blueBoost = getShockwaveBoostAt(layout.bluePlanet, layout, t)

  // 1. Background sky, parallax stars & distant constellations
  drawSkyAndStars(ctx, viewW, viewH, t, cam, camVel, layout)

  // 2. World-space camera transform
  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(cam.roll)
  const scale = layout.worldScale * cam.zoom
  ctx.scale(scale, scale)
  ctx.translate(-cam.x, -cam.y)

  drawSunAndEclipse(ctx, layout, t)
  drawAsteroids(ctx, layout, t, cam, false)
  drawComet(ctx, cometWaypoints, t, 'behind')

  const { moonAPos } = drawRingedPlanet(ctx, layout, t, ringedBoost)
  drawBluePlanet(ctx, layout, t, blueBoost)
  drawConstellationRelay(ctx, layout, moonAPos, t)
  drawRelaySatellite(ctx, layout, t, satBoost)
  drawComet(ctx, cometWaypoints, t, 'front')
  drawAsteroids(ctx, layout, t, cam, true)

  ctx.restore()

  // 3. Final Luminous Diamond Reveal Transition (t = 6.32 -> 6.95)
  if (t > 6.32) {
    const sunScreenX =
      viewW * 0.5 +
      ((layout.sun.x + 39 - cam.x) * Math.cos(cam.roll) -
        (layout.sun.y - 39 - cam.y) * Math.sin(cam.roll)) *
        scale
    const sunScreenY =
      viewH * 0.5 +
      ((layout.sun.x + 39 - cam.x) * Math.sin(cam.roll) +
        (layout.sun.y - 39 - cam.y) * Math.cos(cam.roll)) *
        scale

    const maxDist = Math.hypot(
      Math.max(sunScreenX, viewW - sunScreenX),
      Math.max(sunScreenY, viewH - sunScreenY),
    )

    const radialReveal = easeOutCubic(clamp((t - 6.32) / 0.58, 0, 1))
    const fullWhite = smoothstep(6.54, 6.94, t)

    if (radialReveal > 0.005) {
      const wash = ctx.createRadialGradient(
        sunScreenX,
        sunScreenY,
        0,
        sunScreenX,
        sunScreenY,
        Math.max(10, radialReveal * maxDist * 1.18),
      )
      wash.addColorStop(0, '#FFFFFF')
      wash.addColorStop(0.55, `rgba(255, 252, 244, ${clamp(radialReveal * 1.25, 0, 1)})`)
      wash.addColorStop(1, 'rgba(255, 255, 255, 0)')
      ctx.fillStyle = wash
      ctx.fillRect(0, 0, viewW, viewH)
    }

    if (fullWhite > 0.001) {
      ctx.fillStyle = `rgba(255, 255, 255, ${fullWhite})`
      ctx.fillRect(0, 0, viewW, viewH)
    }
  }

  ctx.restore()
}

function tick(now: number) {
  if (!startTime) startTime = now
  const elapsedSec = Math.min((now - startTime) / 1000, DURATION_SEC)

  drawFrame(elapsedSec)

  if (elapsedSec < DURATION_SEC) {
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
})
</script>

<template>
  <div ref="stageRef" class="cosmos-stage">
    <canvas ref="canvasRef" class="cosmos-canvas" />
  </div>
</template>

<style scoped>
.cosmos-stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  width: 100dvw;
  height: 100vh;
  height: 100dvh;
  background-color: #040712;
  overflow: hidden;
  pointer-events: none;
}

.cosmos-canvas {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
