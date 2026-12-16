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

interface AmbientMote {
  x: number
  y: number
  size: number
  driftSpeed: number
  phase: number
  alpha: number
}

interface DandelionSeed {
  angle: number
  delay: number
  vx: number
  vy: number
  flutterFreq: number
  flutterPhase: number
  spinSpeed: number
}

interface LayoutMetrics {
  rx: number
  ry: number
  worldScale: number
  sunGap: { x: number; y: number }
  fern: { x: number; y: number }
  fernTip: { x: number; y: number }
  streamDrop: { x: number; y: number }
  reed: { x: number; y: number }
  dandelion: { x: number; y: number }
  mill: { x: number; y: number }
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

function easeInCubic(x: number): number {
  const t = clamp(x, 0, 1)
  return t * t * t
}

function easeOutBack(x: number, overshoot = 1.70158): number {
  const t = clamp(x, 0, 1) - 1
  return 1 + (overshoot + 1) * t * t * t + overshoot * t * t
}

function springWave(elapsedAfterTrigger: number, freq = 11.0, decay = 3.8): number {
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
const ambientMotes: AmbientMote[] = []
const dandelionSeeds: DandelionSeed[] = []
const pinePositions: Array<{ xRatio: number; h: number; shade: number }> = []

function buildSceneData() {
  ambientMotes.length = 0
  dandelionSeeds.length = 0
  pinePositions.length = 0

  const rng = createRng(7122026)

  for (let i = 0; i < 65; i++) {
    ambientMotes.push({
      x: (rng() - 0.5) * 1600,
      y: (rng() - 0.5) * 1100,
      size: 1.0 + rng() * 1.8,
      driftSpeed: 10 + rng() * 20,
      phase: rng() * Math.PI * 2,
      alpha: 0.22 + rng() * 0.45,
    })
  }

  for (let i = 0; i < 14; i++) {
    const angle = -Math.PI * 0.95 + (i / 13) * Math.PI * 1.45 + (rng() - 0.5) * 0.14
    dandelionSeeds.push({
      angle,
      delay: i * 0.045,
      vx: 36 + rng() * 58,
      vy: -26 - rng() * 48,
      flutterFreq: 3.2 + rng() * 2.4,
      flutterPhase: rng() * Math.PI * 2,
      spinSpeed: (rng() > 0.5 ? 1 : -1) * (0.4 + rng() * 0.6),
    })
  }

  for (let i = 0; i < 18; i++) {
    pinePositions.push({
      xRatio: -0.52 + (i / 17) * 1.04 + (rng() - 0.5) * 0.03,
      h: 20 + rng() * 22,
      shade: rng(),
    })
  }
}

buildSceneData()

// ---------------------------------------------------------------------------
// Layout, Camera & Breeze Choreography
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
    rx = lerp(0.48, 1.0, k)
    ry = lerp(1.34, 0.92, k)
  }

  const worldScale = Math.min(viewW / (620 * rx + 245), viewH / (370 * ry + 230))

  const sunGap = { x: 0, y: -44 * ry }
  const fern = { x: -295 * rx, y: 92 * ry }
  const fernTip = { x: fern.x + 56, y: fern.y - 34 }
  const streamDrop = { x: fernTip.x + 2, y: fern.y + 42 }
  const reed = { x: -138 * rx, y: 118 * ry }
  const dandelion = { x: -14 * rx, y: 88 * ry }
  const mill = { x: 242 * rx, y: -16 * ry }

  return {
    rx,
    ry,
    worldScale,
    sunGap,
    fern,
    fernTip,
    streamDrop,
    reed,
    dandelion,
    mill,
  }
}

function getCameraState(t: number, layout: LayoutMetrics) {
  const { rx, ry, sunGap, fern, streamDrop, reed, dandelion, mill } = layout
  const frames: HermiteWaypoint[] = [
    { t: 0.0, x: fern.x + 14, y: fern.y - 16, z: 1.98, w: -0.024 },
    { t: 1.25, x: streamDrop.x + 24, y: streamDrop.y - 14, z: 1.8, w: 0.0 },
    { t: 1.95, x: reed.x + 16, y: reed.y - 38, z: 1.88, w: 0.028 },
    { t: 2.68, x: dandelion.x + 14, y: dandelion.y - 38, z: 1.76, w: 0.016 },
    { t: 3.66, x: mill.x - 14, y: mill.y - 16, z: 1.66, w: -0.026 },
    { t: 4.65, x: 56 * rx, y: -12 * ry, z: 1.15, w: -0.008 },
    { t: 5.45, x: 0, y: 10 * ry, z: 0.96, w: 0.0 },
    { t: 6.1, x: sunGap.x, y: sunGap.y + 12, z: 1.07, w: 0.0 },
    { t: 7.0, x: sunGap.x, y: sunGap.y + 4, z: 1.14, w: 0.0 },
  ]
  const sampled = sampleHermite(frames, t)
  return { x: sampled.x, y: sampled.y, zoom: sampled.z, roll: sampled.w }
}

function getBreezeWaypoints(layout: LayoutMetrics): HermiteWaypoint[] {
  const { rx, ry, sunGap, fern, streamDrop, reed, dandelion, mill } = layout
  return [
    { t: -0.3, x: fern.x - 165 * rx, y: fern.y - 105 * ry, z: 0 },
    { t: 0.0, x: fern.x - 90 * rx, y: fern.y - 68 * ry, z: 0 },
    // Brushes Fern frond at t=0.75s -> shakes loose 3 dewdrops
    { t: 0.75, x: fern.x + 38, y: fern.y - 30, z: 0 },
    // Skims stream ripple at t=1.45s
    { t: 1.45, x: streamDrop.x + 48, y: streamDrop.y - 10, z: 0 },
    // Wakes Dragonfly on reed at t=1.88s
    { t: 1.88, x: reed.x + 10, y: reed.y - 46, z: 0 },
    // Sweeps Dandelion head at t=2.48s -> releases 14 seeds
    { t: 2.48, x: dandelion.x + 8, y: dandelion.y - 42, z: 0 },
    // Climbs across misty valley
    { t: 3.08, x: 112 * rx, y: -34 * ry, z: 0 },
    // Spins Alpine Mill & Chimes at t=3.62s -> launches swallows
    { t: 3.62, x: mill.x - 8, y: mill.y - 14, z: 0 },
    // Loops gracefully above ridge into valley mist
    { t: 4.45, x: 162 * rx, y: -95 * ry, z: 0 },
    { t: 5.15, x: -55 * rx, y: -62 * ry, z: 0 },
    // Parts mist directly at Sunbreak Gap
    { t: 5.88, x: sunGap.x, y: sunGap.y - 10, z: 0 },
    { t: 6.35, x: sunGap.x + 65 * rx, y: sunGap.y - 95 * ry, z: 0 },
  ]
}

// ---------------------------------------------------------------------------
// Drawing Helpers (100% Cross-Browser Canvas 2D)
// ---------------------------------------------------------------------------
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
    const frac = i / (pts.length - 1)
    const env = Math.sin(frac * Math.PI) * (1 - frac * 0.45)
    const hw = baseHalfWidth * Math.max(0.08, env)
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

function drawPineTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  h: number,
  color: string,
) {
  ctx.fillStyle = color
  const tiers = [
    { top: -h, bot: -h * 0.48, w: h * 0.24 },
    { top: -h * 0.72, bot: -h * 0.22, w: h * 0.34 },
    { top: -h * 0.44, bot: 0, w: h * 0.44 },
  ]
  for (const tier of tiers) {
    ctx.beginPath()
    ctx.moveTo(x, y + tier.top)
    ctx.lineTo(x + tier.w, y + tier.bot)
    ctx.lineTo(x - tier.w, y + tier.bot)
    ctx.closePath()
    ctx.fill()
  }
}

// ---------------------------------------------------------------------------
// Soft-Blue Sky, Morning Sun & Layered Mountains
// ---------------------------------------------------------------------------
function drawSkyAndSun(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  cam: { x: number; y: number; zoom: number; roll: number },
  layout: LayoutMetrics,
) {
  // Progressive dawn transition: serene pre-dawn misty blue -> soft pastel sky blue -> bright morning
  const morning = smoothstep(0.4, 5.6, t)
  const dawnBreak = smoothstep(4.5, 6.4, t)

  const topR = Math.round(lerp(36, 138, morning))
  const topG = Math.round(lerp(66, 192, morning))
  const topB = Math.round(lerp(106, 236, morning))

  const midR = Math.round(lerp(72, 188, morning))
  const midG = Math.round(lerp(116, 224, morning))
  const midB = Math.round(lerp(164, 248, morning))

  const botR = Math.round(lerp(142, 242, morning))
  const botG = Math.round(lerp(184, 248, morning))
  const botB = Math.round(lerp(220, 255, morning))

  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH)
  skyGrad.addColorStop(0, `rgb(${topR}, ${topG}, ${topB})`)
  skyGrad.addColorStop(0.55, `rgb(${midR}, ${midG}, ${midB})`)
  skyGrad.addColorStop(1, `rgb(${botR}, ${botG}, ${botB})`)
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, viewW, viewH)

  // Soft stylized horizontal morning cloud bands (clean tapered arcs, zero noisy FBM)
  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(cam.roll * 0.25)
  const driftX = -cam.x * layout.worldScale * 0.14
  const driftY = -cam.y * layout.worldScale * 0.14
  const clouds = [
    { x: -240, y: -210, w: 230, h: 24, a: 0.22 },
    { x: 180, y: -245, w: 260, h: 26, a: 0.2 },
    { x: -70, y: -155, w: 190, h: 18, a: 0.16 },
  ]
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i]
    if (!c) continue
    const cx = driftX + (c.x + t * (6 + i * 2.5)) * layout.worldScale
    const cy = driftY + c.y * layout.worldScale
    ctx.fillStyle = `rgba(255, 255, 255, ${c.a + dawnBreak * 0.15})`
    ctx.beginPath()
    ctx.ellipse(
      cx,
      cy,
      c.w * layout.worldScale * 0.5,
      c.h * layout.worldScale * 0.5,
      0,
      0,
      Math.PI * 2,
    )
    ctx.fill()
  }
  ctx.restore()

  // Sunbreak rising behind the twin-peak mountain gap (drawn in world-parallax BEFORE mountain silhouettes!)
  const sunLift = smoothstep(4.2, 6.2, t)
  const scale = layout.worldScale * cam.zoom
  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(cam.roll)
  ctx.scale(scale, scale)
  ctx.translate(-cam.x, -cam.y)

  const sx = layout.sunGap.x
  const sy = lerp(layout.sunGap.y + 44, layout.sunGap.y - 12, sunLift)
  const sunR = 46

  // Warm atmospheric halo behind the peaks
  drawRadialGlow(ctx, sx, sy, sunR * 0.5, sunR * (2.6 + dawnBreak * 1.4), [
    [0, `rgba(255, 253, 240, ${0.45 + dawnBreak * 0.5})`],
    [0.45, `rgba(255, 232, 163, ${0.24 + dawnBreak * 0.3})`],
    [1, 'rgba(220, 240, 255, 0)'],
  ])

  // Sun disc itself
  const sunDisc = ctx.createRadialGradient(sx, sy, 4, sx, sy, sunR)
  sunDisc.addColorStop(0, '#FFFFFF')
  sunDisc.addColorStop(0.65, '#FFFBEB')
  sunDisc.addColorStop(1, '#FDE68A')
  ctx.globalAlpha = 0.55 + sunLift * 0.45
  ctx.fillStyle = sunDisc
  ctx.beginPath()
  ctx.arc(sx, sy, sunR, 0, Math.PI * 2)
  ctx.fill()

  // Crisp vector sunbeams fanning upward as sun crests the gap (t = 5.2s -> 6.6s)
  const rayEnv = smoothstep(5.05, 5.95, t)
  if (rayEnv > 0.01) {
    ctx.save()
    ctx.translate(sx, sy)
    ctx.globalAlpha = rayEnv * 0.34
    const rayAngles = [-1.15, -0.78, -0.42, -0.12, 0.22, 0.58, 0.96]
    for (let i = 0; i < rayAngles.length; i++) {
      const ang = rayAngles[i]
      if (ang === undefined) continue
      ctx.save()
      ctx.rotate(ang - Math.PI * 0.5 + Math.sin(t * 0.8 + i) * 0.03)
      const rg = ctx.createLinearGradient(sunR * 0.8, 0, 320, 0)
      rg.addColorStop(0, 'rgba(255, 252, 235, 0.85)')
      rg.addColorStop(1, 'rgba(255, 252, 235, 0)')
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.moveTo(sunR * 0.7, -5)
      ctx.lineTo(320, -24)
      ctx.lineTo(320, 24)
      ctx.lineTo(sunR * 0.7, 5)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  ctx.restore()
}

function drawMountainsAndWaterfall(
  ctx: CanvasRenderingContext2D,
  layout: LayoutMetrics,
  t: number,
  cam: { x: number; y: number },
) {
  const { rx, ry, sunGap } = layout
  const sunGlow = smoothstep(4.6, 6.2, t)

  // Far Twin-Peak Alpine Range (parallax 0.65 relative to world foreground)
  const pxFar = (cam.x - 0) * 0.22
  const pyFar = (cam.y - 0) * 0.14
  ctx.save()
  ctx.translate(pxFar, pyFar)

  ctx.fillStyle = '#5F93C2'
  ctx.beginPath()
  ctx.moveTo(-780 * rx, 320 * ry)
  ctx.lineTo(-780 * rx, -30 * ry)
  ctx.lineTo(-420 * rx, -135 * ry)
  ctx.lineTo(-210 * rx, -150 * ry)
  ctx.lineTo(-70 * rx, -82 * ry)
  ctx.lineTo(sunGap.x, sunGap.y + 38) // Twin-peak V-gap!
  ctx.lineTo(75 * rx, -88 * ry)
  ctx.lineTo(240 * rx, -162 * ry)
  ctx.lineTo(480 * rx, -110 * ry)
  ctx.lineTo(780 * rx, -20 * ry)
  ctx.lineTo(780 * rx, 320 * ry)
  ctx.closePath()
  ctx.fill()

  // Crisp morning snow/mist ridge highlight
  ctx.strokeStyle = `rgba(240, 249, 255, ${0.42 + sunGlow * 0.45})`
  ctx.lineWidth = 2.0
  ctx.beginPath()
  ctx.moveTo(-420 * rx, -135 * ry)
  ctx.lineTo(-210 * rx, -150 * ry)
  ctx.lineTo(-70 * rx, -82 * ry)
  ctx.lineTo(sunGap.x, sunGap.y + 38)
  ctx.lineTo(75 * rx, -88 * ry)
  ctx.lineTo(240 * rx, -162 * ry)
  ctx.lineTo(480 * rx, -110 * ry)
  ctx.stroke()

  // Midground Misty Ridge + Animated Cliff Waterfall
  const midGrad = ctx.createLinearGradient(0, -100 * ry, 0, 140 * ry)
  midGrad.addColorStop(0, '#3C6E9C')
  midGrad.addColorStop(1, '#79ABD6')
  ctx.fillStyle = midGrad
  ctx.beginPath()
  ctx.moveTo(-780 * rx, 320 * ry)
  ctx.lineTo(-780 * rx, 20 * ry)
  ctx.lineTo(-390 * rx, -52 * ry)
  ctx.lineTo(-165 * rx, 22 * ry)
  ctx.lineTo(25 * rx, -28 * ry)
  ctx.lineTo(220 * rx, -44 * ry)
  ctx.lineTo(395 * rx, -88 * ry)
  ctx.lineTo(780 * rx, 10 * ry)
  ctx.lineTo(780 * rx, 320 * ry)
  ctx.closePath()
  ctx.fill()

  // Slender silver-blue waterfall cascading down mid-left cliff
  const wfX = -215 * rx
  const wfTopY = -12 * ry
  const wfBotY = 66 * ry
  ctx.fillStyle = 'rgba(224, 245, 255, 0.62)'
  ctx.fillRect(wfX - 4, wfTopY, 8, wfBotY - wfTopY)

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.lineWidth = 1.6
  for (let k = 0; k < 4; k++) {
    const prog = (t * 1.45 + k * 0.25) % 1
    const y0 = lerp(wfTopY, wfBotY - 12, prog)
    const xOff = -2 + k * 1.3
    ctx.beginPath()
    ctx.moveTo(wfX + xOff, y0)
    ctx.lineTo(wfX + xOff, Math.min(wfBotY, y0 + 12))
    ctx.stroke()
  }
  // Waterfall splash mist circles at base
  for (let m = 0; m < 3; m++) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.5 + m * 2.1)
    ctx.fillStyle = `rgba(240, 249, 255, ${0.35 + pulse * 0.25})`
    ctx.beginPath()
    ctx.arc(wfX + (m - 1) * 7, wfBotY, 4 + pulse * 3, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()

  // Foreground Valley Meadow Banks & Pine Silhouette Belt
  const bankGrad = ctx.createLinearGradient(0, 20 * ry, 0, 260 * ry)
  bankGrad.addColorStop(0, '#2C5885')
  bankGrad.addColorStop(0.5, '#20446B')
  bankGrad.addColorStop(1, '#163150')
  ctx.fillStyle = bankGrad
  ctx.beginPath()
  ctx.moveTo(-780 * rx, 360 * ry)
  ctx.lineTo(-780 * rx, 45 * ry)
  ctx.quadraticCurveTo(-320 * rx, 10 * ry, -90 * rx, 65 * ry)
  ctx.quadraticCurveTo(95 * rx, 105 * ry, 285 * rx, 25 * ry)
  ctx.quadraticCurveTo(490 * rx, -30 * ry, 780 * rx, 30 * ry)
  ctx.lineTo(780 * rx, 360 * ry)
  ctx.closePath()
  ctx.fill()

  // Soft sunlit grass/ridge crest line
  ctx.strokeStyle = `rgba(198, 232, 252, ${0.35 + sunGlow * 0.45})`
  ctx.lineWidth = 2.0
  ctx.beginPath()
  ctx.moveTo(-780 * rx, 45 * ry)
  ctx.quadraticCurveTo(-320 * rx, 10 * ry, -90 * rx, 65 * ry)
  ctx.quadraticCurveTo(95 * rx, 105 * ry, 285 * rx, 25 * ry)
  ctx.quadraticCurveTo(490 * rx, -30 * ry, 780 * rx, 30 * ry)
  ctx.stroke()

  // Crisp soft-blue pine silhouettes along the rolling hills
  for (const pine of pinePositions) {
    const px = pine.xRatio * 740 * rx
    // Match y softly to hill contour
    const py =
      px < 0
        ? lerp(34 * ry, 68 * ry, clamp((px + 400 * rx) / (400 * rx), 0, 1))
        : lerp(68 * ry, 18 * ry, clamp(px / (400 * rx), 0, 1))
    const col = pine.shade > 0.5 ? '#234970' : '#1A3B5E'
    drawPineTree(ctx, px, py + 4, pine.h, col)
  }
}

// ---------------------------------------------------------------------------
// Stream, Ripples & Valley Mist
// ---------------------------------------------------------------------------
function drawStream(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { rx, ry, streamDrop } = layout
  const sunShimmer = smoothstep(4.8, 6.2, t)

  // Meandering calm mountain river
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-780 * rx, 125 * ry)
  ctx.bezierCurveTo(-320 * rx, 112 * ry, -120 * rx, 148 * ry, 110 * rx, 132 * ry)
  ctx.bezierCurveTo(320 * rx, 118 * ry, 520 * rx, 152 * ry, 780 * rx, 140 * ry)
  ctx.lineTo(780 * rx, 340 * ry)
  ctx.lineTo(-780 * rx, 340 * ry)
  ctx.closePath()

  const waterGrad = ctx.createLinearGradient(0, 110 * ry, 0, 260 * ry)
  waterGrad.addColorStop(0, sunShimmer > 0.1 ? '#9CD3F2' : '#7CBCE4')
  waterGrad.addColorStop(0.35, '#599FD1')
  waterGrad.addColorStop(1, '#2D6294')
  ctx.fillStyle = waterGrad
  ctx.fill()

  // Bright shoreline edge
  ctx.strokeStyle = `rgba(224, 245, 255, ${0.55 + sunShimmer * 0.35})`
  ctx.lineWidth = 2.0
  ctx.beginPath()
  ctx.moveTo(-780 * rx, 125 * ry)
  ctx.bezierCurveTo(-320 * rx, 112 * ry, -120 * rx, 148 * ry, 110 * rx, 132 * ry)
  ctx.bezierCurveTo(320 * rx, 118 * ry, 520 * rx, 152 * ry, 780 * rx, 140 * ry)
  ctx.stroke()

  // Gentle flowing current lines
  ctx.strokeStyle = `rgba(240, 249, 255, ${0.32 + sunShimmer * 0.25})`
  ctx.lineWidth = 1.3
  for (let i = 0; i < 9; i++) {
    const flowX = ((-340 + i * 95 + t * 24) % 820) - 410
    const flowY = 148 * ry + (i % 3) * 14
    const len = 24 + (i % 2) * 16
    ctx.beginPath()
    ctx.moveTo(flowX * rx, flowY)
    ctx.lineTo(flowX * rx + len, flowY + 1.5)
    ctx.stroke()
  }

  // Sun reflection shimmer path across the water during Sunbreak
  if (sunShimmer > 0.02) {
    ctx.fillStyle = `rgba(255, 250, 224, ${0.28 * sunShimmer})`
    for (let s = 0; s < 5; s++) {
      const sy = 136 * ry + s * 11
      const sw = 34 + s * 12 + Math.sin(t * 4 + s) * 6
      ctx.beginPath()
      ctx.ellipse(Math.sin(t * 2 + s) * 6, sy, sw, 2.5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Concentric elliptical ripples triggered by the 3 falling dewdrops (t = 1.18s, 1.30s, 1.42s)
  const dropHits = [1.18, 1.3, 1.42]
  for (let i = 0; i < dropHits.length; i++) {
    const hitTime = dropHits[i]
    if (hitTime === undefined) continue
    const dt = t - hitTime
    if (dt > 0 && dt < 2.2) {
      const p = dt / 2.2
      const rxRipple = 4 + easeOutCubic(p) * (62 - i * 8)
      const ryRipple = rxRipple * 0.28
      const alpha = (1 - p) * 0.82
      ctx.strokeStyle = `rgba(240, 251, 255, ${alpha})`
      ctx.lineWidth = 1.8 * (1 - p * 0.5)
      ctx.beginPath()
      ctx.ellipse(streamDrop.x + i * 7, streamDrop.y + i * 2, rxRipple, ryRipple, 0, 0, Math.PI * 2)
      ctx.stroke()

      // Secondary bounce droplet right after impact
      if (dt < 0.28) {
        const bp = dt / 0.28
        const arcY = -Math.sin(bp * Math.PI) * 11
        ctx.fillStyle = `rgba(255, 255, 255, ${1 - bp})`
        ctx.beginPath()
        ctx.arc(streamDrop.x + i * 7, streamDrop.y + arcY, 2.0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  ctx.restore()
}

// ---------------------------------------------------------------------------
// Botanical Actors: Fern + Dew, Reeds + Dragonfly, Dandelion + Seeds
// ---------------------------------------------------------------------------
function drawFernAndDew(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { fern, fernTip, streamDrop } = layout
  const dx = fernTip.x - fern.x
  const dy = fernTip.y - fern.y

  // Elastic spring whip when breeze hits at t = 0.75s
  const whip = springWave(t - 0.75, 11.5, 3.2)
  const bend = whip * 12

  ctx.save()

  // Main curved botanical stem
  const ctrlX = fern.x + dx * 0.45
  const ctrlY = fern.y + dy * 0.95 - 12 + bend * 0.4
  const tipX = fernTip.x + bend * 0.3
  const tipY = fernTip.y + bend

  ctx.strokeStyle = '#9AD2F5'
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(fern.x, fern.y)
  ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY)
  ctx.stroke()

  // 10 pairs of crisp tapered fern leaflets along the curve
  for (let i = 1; i <= 10; i++) {
    const u = i / 11
    const inv = 1 - u
    const sx = inv * inv * fern.x + 2 * inv * u * ctrlX + u * u * tipX
    const sy = inv * inv * fern.y + 2 * inv * u * ctrlY + u * u * tipY
    const leafLen = (1 - u * 0.55) * 14
    const flutter = Math.sin(t * 9 - i * 0.45) * Math.min(1, Math.max(0, t - 0.75)) * 0.14

    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(sx, sy)
      ctx.rotate(-0.55 + side * 0.85 + flutter)
      ctx.fillStyle = i % 2 === 0 ? '#7CC4EE' : '#B5E2FA'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.quadraticCurveTo(leafLen * 0.5, -2.6, leafLen, 0)
      ctx.quadraticCurveTo(leafLen * 0.5, 2.6, 0, 0)
      ctx.fill()
      ctx.restore()
    }
  }

  // 3 crystal-clear dewdrops hanging & falling vertically into the stream
  const drops = [
    { release: 0.82, hit: 1.18, offX: 0, r: 3.4 },
    { release: 0.92, hit: 1.3, offX: 7, r: 2.8 },
    { release: 1.02, hit: 1.42, offX: 14, r: 2.4 },
  ]
  for (const d of drops) {
    if (t > d.hit) continue
    let dropX = tipX + d.offX * 0.4
    let dropY = tipY + 4
    let stretchY = 1.0

    if (t > d.release) {
      const p = clamp((t - d.release) / (d.hit - d.release), 0, 1)
      const fall = easeInCubic(p)
      dropX = lerp(tipX + d.offX * 0.4, streamDrop.x + d.offX, p)
      dropY = lerp(tipY + 4, streamDrop.y, fall)
      stretchY = 1.0 + p * 0.85
    }

    ctx.save()
    ctx.translate(dropX, dropY)
    ctx.scale(1 / Math.sqrt(stretchY), stretchY)
    ctx.fillStyle = '#E0F7FF'
    ctx.beginPath()
    ctx.arc(0, 0, d.r, 0, Math.PI * 2)
    ctx.fill()

    // Specular highlight
    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.arc(-d.r * 0.3, -d.r * 0.3, d.r * 0.35, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}

function drawReedAndDragonfly(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { reed } = layout

  // Reeds sway gently + kick back when breeze wakes dragonfly at t=1.80s
  const wakeWave = springWave(t - 1.8, 9.5, 3.2) * 8

  const stalks = [
    { dx: -14, h: 42, lean: -6 },
    { dx: 0, h: 56, lean: 4 + wakeWave },
    { dx: 12, h: 36, lean: 10 },
  ]

  for (let i = 0; i < stalks.length; i++) {
    const s = stalks[i]
    if (!s) continue
    const gentle = Math.sin(t * 1.8 + i) * 2.5
    const topX = reed.x + s.dx + s.lean + gentle
    const topY = reed.y - s.h

    ctx.strokeStyle = i === 1 ? '#5EA5D9' : '#3C7DB3'
    ctx.lineWidth = i === 1 ? 2.2 : 1.6
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(reed.x + s.dx, reed.y)
    ctx.quadraticCurveTo(reed.x + s.dx + (s.lean + gentle) * 0.4, reed.y - s.h * 0.55, topX, topY)
    ctx.stroke()

    if (i === 0 || i === 1) {
      ctx.fillStyle = '#1E466E'
      ctx.beginPath()
      ctx.ellipse(topX, topY + 6, 2.4, 6.5, 0.1, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Stylized Soft-Blue Dragonfly (rests on tall reed tip until t=1.74s, then darts up toward dandelion & sun)
  const perchX = reed.x + 8 + wakeWave * 0.4 + Math.sin(t * 1.8 + 1) * 2.5
  const perchY = reed.y - 54
  const flyFrames: HermiteWaypoint[] = [
    { t: 0.0, x: perchX, y: perchY, z: 0, w: -0.35 },
    { t: 1.74, x: perchX, y: perchY, z: 0, w: -0.35 },
    // Slight anticipation crouch before burst
    { t: 1.86, x: perchX - 4, y: perchY + 4, z: 0, w: -0.52 },
    // Darts past Dandelion at t=2.40s
    { t: 2.42, x: layout.dandelion.x - 10, y: layout.dandelion.y - 58, z: 0, w: -0.18 },
    // Swoops gracefully across mid-sky
    { t: 3.45, x: layout.dandelion.x + 125 * layout.rx, y: -62 * layout.ry, z: 0, w: -0.25 },
    { t: 4.85, x: 45 * layout.rx, y: -96 * layout.ry, z: 0, w: -0.12 },
    { t: 6.2, x: -35 * layout.rx, y: -125 * layout.ry, z: 0, w: -0.2 },
  ]
  const df = sampleHermite(flyFrames, t)
  const isFlying = t > 1.75
  const flap = isFlying ? Math.sin(t * 72) : Math.sin(t * 3.0) * 0.12

  ctx.save()
  ctx.translate(df.x, df.y)
  ctx.rotate(df.w)

  // Translucent iridescent mesh wings (upper & lower pair)
  ctx.fillStyle = 'rgba(224, 247, 255, 0.68)'
  ctx.strokeStyle = 'rgba(147, 213, 250, 0.9)'
  ctx.lineWidth = 0.8
  for (const wSide of [-1, 1]) {
    ctx.save()
    ctx.scale(1, (0.35 + flap * 0.65) * wSide)
    ctx.beginPath()
    ctx.ellipse(-2, -9, 3.2, 10.5, -0.25, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(-5, -7, 2.4, 8.2, -0.55, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  // Slender cerulean dragonfly body & head
  ctx.strokeStyle = '#38BDF8'
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-12, 0)
  ctx.lineTo(4, 0)
  ctx.stroke()

  ctx.fillStyle = '#E0F2FE'
  ctx.beginPath()
  ctx.arc(5, 0, 2.5, 0, Math.PI * 2)
  ctx.fill()

  ctx.restore()
}

function drawDandelionAndSeeds(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { dandelion } = layout
  const hitT = t - 2.48
  const sway = springWave(hitT, 10.5, 3.0) * 10
  const headX = dandelion.x + 6 + sway
  const headY = dandelion.y - 44

  // Slender dandelion stem
  ctx.strokeStyle = '#7CC0E8'
  ctx.lineWidth = 1.9
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(dandelion.x, dandelion.y)
  ctx.quadraticCurveTo(dandelion.x + sway * 0.35, dandelion.y - 22, headX, headY)
  ctx.stroke()

  // Seed core receptacle
  ctx.fillStyle = '#BAE6FD'
  ctx.beginPath()
  ctx.arc(headX, headY, 3.2, 0, Math.PI * 2)
  ctx.fill()

  // Remaining docked halo filaments (thin softly as seeds fly off)
  const remainAlpha = 1 - smoothstep(2.48, 3.25, t)
  if (remainAlpha > 0.02) {
    ctx.save()
    ctx.strokeStyle = `rgba(240, 249, 255, ${0.75 * remainAlpha})`
    ctx.lineWidth = 1.0
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      ctx.beginPath()
      ctx.moveTo(headX, headY)
      ctx.lineTo(headX + Math.cos(a) * 11, headY + Math.sin(a) * 11)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 14 individual parachute pappus seeds (docked before t=2.48, scatter dynamically along breeze after!)
  for (let i = 0; i < dandelionSeeds.length; i++) {
    const s = dandelionSeeds[i]
    if (!s) continue
    const flightT = hitT - s.delay
    let sx = headX + Math.cos(s.angle) * 10
    let sy = headY + Math.sin(s.angle) * 10
    let rot = s.angle + Math.PI * 0.5
    let alpha = 0.92

    if (flightT > 0) {
      const p = flightT / 3.4
      const drift = easeOutCubic(Math.min(p, 1))
      sx += s.vx * flightT * 0.55 + Math.sin(flightT * s.flutterFreq + s.flutterPhase) * 9 * drift
      sy +=
        s.vy * flightT * 0.45 + Math.cos(flightT * s.flutterFreq * 0.8 + s.flutterPhase) * 6 * drift
      rot += Math.sin(flightT * 2.5 + s.flutterPhase) * 0.45 + flightT * s.spinSpeed
      alpha = 0.92 * (1 - smoothstep(5.6, 6.4, t))
    }

    if (alpha <= 0.02) continue

    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(rot)
    ctx.globalAlpha = alpha

    // Seed stem & umbrella bristles (crisp geometric pappus!)
    ctx.strokeStyle = '#F0F9FF'
    ctx.lineWidth = 0.95
    ctx.beginPath()
    ctx.moveTo(0, 4)
    ctx.lineTo(0, -3)
    ctx.moveTo(-4, -6)
    ctx.lineTo(0, -3)
    ctx.lineTo(4, -6)
    ctx.moveTo(-2, -6.8)
    ctx.lineTo(0, -3)
    ctx.lineTo(2, -6.8)
    ctx.stroke()

    ctx.fillStyle = '#FFFFFF'
    ctx.beginPath()
    ctx.arc(0, 4.2, 1.1, 0, Math.PI * 2)
    ctx.fill()

    ctx.restore()
  }
}

// ---------------------------------------------------------------------------
// Alpine Cliffside Windmill / Chimes & Flocking Swallows
// ---------------------------------------------------------------------------
function drawAlpineMill(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { x, y } = layout.mill
  const spinT = Math.max(0, t - 3.62)

  // Windmill smoothly accelerates with breeze impulse at t = 3.62s
  const wheelAngle = t * 0.25 + spinT * spinT * 1.45 - Math.max(0, spinT - 1.6) * 0.8
  const chimeSway = springWave(spinT, 7.5, 1.4) * 0.32

  ctx.save()
  ctx.translate(x, y)

  // Cliff outcrop & pavilion support base
  ctx.fillStyle = '#1E3F66'
  ctx.beginPath()
  ctx.moveTo(-28, 32)
  ctx.lineTo(-16, 4)
  ctx.lineTo(20, 4)
  ctx.lineTo(34, 32)
  ctx.closePath()
  ctx.fill()

  // Timber frame tower
  ctx.strokeStyle = '#93C5FD'
  ctx.lineWidth = 2.0
  ctx.beginPath()
  ctx.moveTo(-9, 8)
  ctx.lineTo(-3, -16)
  ctx.lineTo(3, -16)
  ctx.lineTo(9, 8)
  ctx.stroke()

  // Slanted gable roof eaves
  ctx.fillStyle = '#163150'
  ctx.strokeStyle = '#BAE6FD'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-18, -12)
  ctx.lineTo(0, -24)
  ctx.lineTo(18, -12)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Hanging 3-bar wind chimes under right eave
  const chimeBars = [
    { ox: 12, len: 10, freq: 1.0 },
    { ox: 15.5, len: 13, freq: 1.18 },
    { ox: 19, len: 8.5, freq: 0.85 },
  ]
  for (const cb of chimeBars) {
    ctx.save()
    ctx.translate(cb.ox, -11)
    ctx.rotate(chimeSway * cb.freq + Math.sin(t * 2.5 + cb.ox) * 0.04)
    ctx.strokeStyle = '#E0F2FE'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, cb.len)
    ctx.stroke()
    ctx.restore()
  }

  // Acoustic chime ripple ring right when breeze strikes at t = 3.62s
  if (spinT > 0 && spinT < 0.85) {
    const p = spinT / 0.85
    ctx.strokeStyle = `rgba(224, 247, 255, ${(1 - p) * 0.72})`
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(0, -14, 12 + easeOutCubic(p) * 44, 0, Math.PI * 2)
    ctx.stroke()
  }

  // 6-Blade Alpine Wind-Turbine Wheel
  ctx.save()
  ctx.translate(0, -14)
  ctx.rotate(wheelAngle)
  for (let b = 0; b < 6; b++) {
    ctx.save()
    ctx.rotate((b / 6) * Math.PI * 2)
    ctx.fillStyle = b % 2 === 0 ? '#E0F2FE' : '#93C5FD'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(3.5, -24)
    ctx.lineTo(-1.5, -24)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = '#FFFBEB'
  ctx.beginPath()
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.restore()
}

function drawSwallows(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { mill, sunGap, rx, ry } = layout
  const launchT = t - 3.68
  if (launchT < -0.2) return

  const birds = [
    { delay: 0.0, offX: -8, offY: -6, scale: 1.0, phase: 0.0 },
    { delay: 0.12, offX: 8, offY: -12, scale: 0.88, phase: 1.4 },
    { delay: 0.22, offX: -16, offY: 2, scale: 0.82, phase: 2.7 },
    { delay: 0.32, offX: 16, offY: -2, scale: 0.74, phase: 4.0 },
  ]

  const sunRim = smoothstep(5.0, 6.2, t)

  for (const b of birds) {
    const bt = launchT - b.delay
    const flightPts: HermiteWaypoint[] = [
      { t: 0.0, x: mill.x + b.offX, y: mill.y - 26 + b.offY, z: 0 },
      { t: 0.65, x: mill.x - 42 * rx + b.offX, y: mill.y - 68 * ry + b.offY, z: 0 },
      { t: 1.55, x: 45 * rx + b.offX * 1.4, y: sunGap.y - 16 + b.offY, z: 0 },
      { t: 2.55, x: sunGap.x - 18 * rx + b.offX * 1.8, y: sunGap.y - 34 + b.offY, z: 0 },
      { t: 3.5, x: sunGap.x - 120 * rx + b.offX * 2.0, y: sunGap.y - 72 + b.offY, z: 0 },
    ]
    const pos = sampleHermite(flightPts, Math.max(0, bt))
    const flap = bt > 0 ? Math.sin(bt * 13.5 + b.phase) : 0.2

    ctx.save()
    ctx.translate(pos.x, pos.y)
    ctx.scale(b.scale, b.scale)

    // Crisp swallow silhouette with sunlit golden rim on sunbreak
    ctx.strokeStyle = sunRim > 0.3 ? '#E0F2FE' : '#163150'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-11, -4 * flap - 2)
    ctx.quadraticCurveTo(-5, -7 * flap - 4, 0, 0)
    ctx.quadraticCurveTo(5, -7 * flap - 4, 11, -4 * flap - 2)
    ctx.stroke()

    if (sunRim > 0.2) {
      ctx.strokeStyle = `rgba(254, 240, 138, ${sunRim * 0.75})`
      ctx.lineWidth = 1.0
      ctx.stroke()
    }

    ctx.restore()
  }
}

// ---------------------------------------------------------------------------
// Breeze Ribbon & Ambient Motes & Mist Curtains
// ---------------------------------------------------------------------------
function drawBreezeRibbon(ctx: CanvasRenderingContext2D, waypoints: HermiteWaypoint[], t: number) {
  if (t > 6.3) return
  const headFade = 1 - smoothstep(5.92, 6.28, t)
  if (headFade <= 0.01) return

  const sampleCount = 30
  const span = 0.52
  const pts: Array<{ x: number; y: number }> = []
  const subPts: Array<{ x: number; y: number }> = []

  for (let i = 0; i <= sampleCount; i++) {
    const frac = i / sampleCount
    const st = t - frac * span
    const pt = sampleHermite(waypoints, st)
    pts.push({ x: pt.x, y: pt.y })
    // Companion secondary silk thread weaving gently around main breeze
    const wave = Math.sin(st * 11 + frac * 4) * 5.5 * Math.sin(frac * Math.PI)
    subPts.push({ x: pt.x, y: pt.y + wave })
  }

  ctx.save()
  ctx.globalAlpha = headFade

  const startPt = pts[0]
  const tip = pts[pts.length - 1]
  if (!startPt || !tip) {
    ctx.restore()
    return
  }
  const grad = ctx.createLinearGradient(startPt.x, startPt.y, tip.x, tip.y)
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)')
  grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.65)')
  grad.addColorStop(1, 'rgba(186, 230, 253, 0)')
  drawTaperedRibbon(ctx, pts, 4.4, grad)

  ctx.strokeStyle = 'rgba(240, 249, 255, 0.45)'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  subPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
  ctx.stroke()

  // Crisp glowing breeze head droplet
  drawRadialGlow(ctx, startPt.x, startPt.y, 0, 14, [
    [0, 'rgba(255, 255, 255, 0.95)'],
    [0.5, 'rgba(186, 230, 253, 0.4)'],
    [1, 'rgba(186, 230, 253, 0)'],
  ])

  ctx.restore()
}

function drawMistAndMotes(ctx: CanvasRenderingContext2D, layout: LayoutMetrics, t: number) {
  const { rx, ry } = layout
  // Morning valley mist parts gracefully left & right between t=4.4s and 6.0s
  const mistPart = smoothstep(4.4, 5.95, t)
  const mistAlpha = (1 - smoothstep(5.4, 6.25, t)) * 0.34
  if (mistAlpha > 0.01) {
    ctx.save()
    ctx.fillStyle = `rgba(232, 244, 253, ${mistAlpha})`
    ctx.beginPath()
    ctx.ellipse((-120 - mistPart * 220) * rx, -12 * ry, 210 * rx, 26 * ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse((120 + mistPart * 220) * rx, -22 * ry, 210 * rx, 24 * ry, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // Gentle drifting morning pollen/mist motes in foreground
  const moteFade = 1 - smoothstep(6.2, 6.7, t)
  if (moteFade > 0.01) {
    ctx.save()
    for (const m of ambientMotes) {
      const mx = m.x + t * m.driftSpeed
      const my = m.y + Math.sin(t * 1.4 + m.phase) * 14
      ctx.globalAlpha = m.alpha * moteFade
      ctx.fillStyle = '#F0F9FF'
      ctx.beginPath()
      ctx.arc(mx, my, m.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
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
  const breezeWaypoints = getBreezeWaypoints(layout)

  // 1. Sky gradient, cloud bands & rising morning sun
  drawSkyAndSun(ctx, viewW, viewH, t, cam, layout)

  // 2. World-space camera transform
  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.rotate(cam.roll)
  const scale = layout.worldScale * cam.zoom
  ctx.scale(scale, scale)
  ctx.translate(-cam.x, -cam.y)

  drawMountainsAndWaterfall(ctx, layout, t, cam)
  drawStream(ctx, layout, t)
  drawAlpineMill(ctx, layout, t)
  drawFernAndDew(ctx, layout, t)
  drawReedAndDragonfly(ctx, layout, t)
  drawDandelionAndSeeds(ctx, layout, t)
  drawSwallows(ctx, layout, t)
  drawBreezeRibbon(ctx, breezeWaypoints, t)
  drawMistAndMotes(ctx, layout, t)

  ctx.restore()

  // 3. Expanding Morning Sunburst Wave & Pure White Reveal (t = 6.08 -> 6.95)
  if (t > 6.05) {
    const sunScreenX =
      viewW * 0.5 +
      ((layout.sunGap.x - cam.x) * Math.cos(cam.roll) -
        (layout.sunGap.y - cam.y) * Math.sin(cam.roll)) *
        scale
    const sunScreenY =
      viewH * 0.5 +
      ((layout.sunGap.x - cam.x) * Math.sin(cam.roll) +
        (layout.sunGap.y - cam.y) * Math.cos(cam.roll)) *
        scale

    const maxDist = Math.hypot(
      Math.max(sunScreenX, viewW - sunScreenX),
      Math.max(sunScreenY, viewH - sunScreenY),
    )

    const waveP = easeOutCubic(clamp((t - 6.05) / 0.85, 0, 1))
    const fullWhite = smoothstep(6.5, 6.94, t)

    if (waveP > 0.005) {
      const wash = ctx.createRadialGradient(
        sunScreenX,
        sunScreenY,
        0,
        sunScreenX,
        sunScreenY,
        Math.max(12, waveP * maxDist * 1.18),
      )
      wash.addColorStop(0, '#FFFFFF')
      wash.addColorStop(0.52, `rgba(255, 253, 245, ${clamp(waveP * 1.25, 0, 1)})`)
      wash.addColorStop(1, 'rgba(240, 249, 255, 0)')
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
  <div ref="stageRef" class="nature-stage">
    <canvas ref="canvasRef" class="nature-canvas" />
  </div>
</template>

<style scoped>
.nature-stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  width: 100dvw;
  height: 100vh;
  height: 100dvh;
  background-color: #24426a;
  overflow: hidden;
  pointer-events: none;
}

.nature-canvas {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
