<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { isLowEndDevice } from '@/utils/deviceCapabilities'

const props = withDefaults(
  defineProps<{
    durationSec?: number
    centerTitle?: string
    subtitle?: string
  }>(),
  {
    durationSec: 8.0,
    centerTitle: 'DESI EKA WATI',
    subtitle: 'OSIS • TACTICAL UNIT',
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

interface Star {
  x: number
  y: number
  size: number
  color: string
  twinkleSpeed: number
  twinklePhase: number
  baseAlpha: number
  isSparkle: boolean
}

interface Asteroid {
  u: number
  offsetY: number
  radius: number
  rot: number
  rotSpeed: number
  vertices: Array<{ a: number; r: number }>
  isCenterTarget?: boolean
}

interface CityBuilding {
  xRatio: number
  wRatio: number
  hRatio: number
  hasAntenna?: boolean
  isWatchtower?: boolean
  windows: Array<{ rx: number; ry: number }>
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

function easeOutBack(x: number, overshoot = 1.70158): number {
  const t = clamp(x, 0, 1) - 1
  return 1 + (overshoot + 1) * t * t * t + overshoot * t * t
}

function springWave(elapsedAfterTrigger: number, freq = 10.0, decay = 3.8): number {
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
const STAR_COLORS = ['#F8FAFC', '#CFE5FF', '#BAE6FD', '#FDE68A']
const stars: Star[] = []
const asteroids: Asteroid[] = []
const cityBuildings: CityBuilding[] = []

function buildSceneData() {
  stars.length = 0
  asteroids.length = 0
  cityBuildings.length = 0

  const rng = createRng(1202612)

  for (let i = 0; i < 140; i++) {
    const isSparkle = i >= 110 && rng() > 0.55
    stars.push({
      x: rng(),
      y: rng() * 0.78,
      size: isSparkle ? 2.0 + rng() * 1.4 : 0.7 + rng() * 1.3,
      color: STAR_COLORS[Math.floor(rng() * STAR_COLORS.length)] ?? '#F8FAFC',
      twinkleSpeed: 1.6 + rng() * 2.8,
      twinklePhase: rng() * Math.PI * 2,
      baseAlpha: 0.35 + rng() * 0.6,
      isSparkle,
    })
  }

  // Sabuk asteroid diagonal dari kiri bawah ke kanan atas
  for (let i = 0; i < 19; i++) {
    const u = i / 18
    const isCenterTarget = i === 9
    const radius = isCenterTarget ? 24 : 7 + rng() * 14
    const sides = isCenterTarget ? 8 : 6 + Math.floor(rng() * 3)
    const vertices: Array<{ a: number; r: number }> = []
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2
      vertices.push({ a, r: radius * (0.74 + rng() * 0.42) })
    }
    asteroids.push({
      u,
      offsetY: isCenterTarget ? 0 : (rng() - 0.5) * 64,
      radius,
      rot: rng() * Math.PI * 2,
      rotSpeed: (rng() - 0.5) * 0.9,
      vertices,
      isCenterTarget,
    })
  }

  // Siluet kota futuristik + 2 menara pengawas tinggi kiri & kanan
  const specs: Array<{ x: number; w: number; h: number; ant?: boolean; tower?: boolean }> = [
    { x: 0.04, w: 0.06, h: 0.36, tower: true },
    { x: 0.12, w: 0.08, h: 0.22 },
    { x: 0.21, w: 0.07, h: 0.27, ant: true },
    { x: 0.30, w: 0.09, h: 0.18 },
    { x: 0.41, w: 0.08, h: 0.24 },
    { x: 0.51, w: 0.09, h: 0.20, ant: true },
    { x: 0.62, w: 0.08, h: 0.25 },
    { x: 0.72, w: 0.09, h: 0.19 },
    { x: 0.82, w: 0.07, h: 0.26, ant: true },
    { x: 0.91, w: 0.06, h: 0.37, tower: true },
  ]

  for (const sp of specs) {
    const windows: Array<{ rx: number; ry: number }> = []
    const rows = sp.tower ? 8 : 5
    const cols = sp.tower ? 2 : 3
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (rng() > 0.45) {
          windows.push({
            rx: (c + 0.5) / cols,
            ry: 0.12 + (r / rows) * 0.75,
          })
        }
      }
    }
    cityBuildings.push({
      xRatio: sp.x,
      wRatio: sp.w,
      hRatio: sp.h,
      hasAntenna: sp.ant,
      isWatchtower: sp.tower,
      windows,
    })
  }
}

buildSceneData()

// ---------------------------------------------------------------------------
// Drawing Helpers (Procedural 2D Geometric Vectors)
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
    const hw = baseHalfWidth * Math.pow(1 - frac, 1.4)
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

function drawCosmicSkyAndShieldConstellation(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  camX: number,
  camY: number,
  skyGrad: CanvasGradient,
) {
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, viewW, viewH)

  const openReveal = easeOutCubic(clamp(t / 1.1, 0, 1))
  const parallax = 0.2
  const ox = -camX * parallax
  const oy = -camY * parallax

  const step = lowEnd ? 2 : 1
  for (let i = 0; i < stars.length; i += step) {
    const s = stars[i]
    if (!s) continue
    const sx = s.x * viewW + ox * 0.65
    const sy = s.y * viewH + oy * 0.65
    const twinkle = 0.7 + 0.3 * Math.sin(t * s.twinkleSpeed + s.twinklePhase)
    const alpha = s.baseAlpha * twinkle * openReveal

    if (s.isSparkle && !lowEnd) {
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
}

function drawRingedPlanetAndEclipse(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  camX: number,
  camY: number,
) {
  const parallax = 0.6
  const ox = -camX * parallax
  const oy = -camY * parallax
  const reveal = easeOutCubic(clamp((t - 0.3) / 1.4, 0, 1))
  if (reveal <= 0.01) return

  // 1) Planet Bercincin di Kiri
  const px = viewW * 0.19 + ox
  const py = viewH * 0.42 + oy
  const pr = Math.min(viewW, viewH) * 0.095

  ctx.save()
  ctx.globalAlpha = reveal
  ctx.translate(px, py)

  // Cincin belakang
  ctx.save()
  ctx.rotate(-0.34)
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)'
  ctx.lineWidth = pr * 0.12
  ctx.beginPath()
  ctx.ellipse(0, 0, pr * 2.05, pr * 0.5, 0, Math.PI, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)'
  ctx.lineWidth = pr * 0.06
  ctx.beginPath()
  ctx.ellipse(0, 0, pr * 1.72, pr * 0.4, 0, Math.PI, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  // Bola planet dengan garis teal-emas via clip path
  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, pr, 0, Math.PI * 2)
  ctx.clip()

  const pGrad = ctx.createLinearGradient(-pr, -pr, pr, pr)
  pGrad.addColorStop(0, '#0F766E')
  pGrad.addColorStop(0.55, '#115E59')
  pGrad.addColorStop(1, '#042F2E')
  ctx.fillStyle = pGrad
  ctx.fillRect(-pr, -pr, pr * 2, pr * 2)

  // Garis-garis atmosfer teal-emas
  ctx.fillStyle = 'rgba(251, 191, 36, 0.32)'
  ctx.fillRect(-pr, -pr * 0.45, pr * 2, pr * 0.14)
  ctx.fillStyle = 'rgba(45, 212, 191, 0.28)'
  ctx.fillRect(-pr, -pr * 0.12, pr * 2, pr * 0.18)
  ctx.fillStyle = 'rgba(253, 224, 71, 0.22)'
  ctx.fillRect(-pr, pr * 0.26, pr * 2, pr * 0.12)

  // Bayangan sisi kanan-bawah
  const shade = ctx.createRadialGradient(-pr * 0.35, -pr * 0.35, pr * 0.2, 0, 0, pr * 1.15)
  shade.addColorStop(0, 'rgba(255, 255, 255, 0.12)')
  shade.addColorStop(0.65, 'rgba(4, 7, 18, 0.1)')
  shade.addColorStop(1, 'rgba(4, 7, 18, 0.72)')
  ctx.fillStyle = shade
  ctx.fillRect(-pr, -pr, pr * 2, pr * 2)
  ctx.restore()

  // Cincin depan + serpihan batu mengorbit
  ctx.save()
  ctx.rotate(-0.34)
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)'
  ctx.lineWidth = pr * 0.12
  ctx.beginPath()
  ctx.ellipse(0, 0, pr * 2.05, pr * 0.5, 0, 0, Math.PI)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)'
  ctx.lineWidth = pr * 0.06
  ctx.beginPath()
  ctx.ellipse(0, 0, pr * 1.72, pr * 0.4, 0, 0, Math.PI)
  ctx.stroke()

  for (let i = 0; i < 6; i++) {
    const ang = t * 0.75 + i * 1.05
    const rx = Math.cos(ang) * pr * (1.65 + (i % 2) * 0.32)
    const ry = Math.sin(ang) * pr * (0.38 + (i % 2) * 0.08)
    ctx.fillStyle = i % 2 === 0 ? '#FDE68A' : '#94A3B8'
    ctx.fillRect(rx - 2, ry - 2, 4, 3)
  }
  ctx.restore()
  ctx.restore()

  // 2) Matahari & Gerhana Total di Tengah Langit
  const sx = viewW * 0.5 + ox
  const sy = viewH * 0.35 + oy
  const sr = Math.min(viewW, viewH) * 0.095

  const eclipseProg = smoothstep(4.5, 6.5, t)
  const totality = smoothstep(6.1, 6.7, t)

  ctx.save()
  ctx.globalAlpha = reveal

  // Halo matahari oranye-emas
  const corona = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * (2.2 + totality * 0.7))
  corona.addColorStop(0, 'rgba(254, 240, 138, 0.9)')
  corona.addColorStop(0.35, 'rgba(245, 158, 11, 0.48)')
  corona.addColorStop(0.7, 'rgba(56, 189, 248, 0.15)')
  corona.addColorStop(1, 'rgba(4, 7, 18, 0)')
  ctx.fillStyle = corona
  ctx.beginPath()
  ctx.arc(sx, sy, sr * (2.2 + totality * 0.7), 0, Math.PI * 2)
  ctx.fill()

  // Cakram Matahari
  const sunGrad = ctx.createRadialGradient(sx - sr * 0.2, sy - sr * 0.2, sr * 0.1, sx, sy, sr)
  sunGrad.addColorStop(0, '#FEF08A')
  sunGrad.addColorStop(0.7, '#F59E0B')
  sunGrad.addColorStop(1, '#D97706')
  ctx.fillStyle = sunGrad
  ctx.beginPath()
  ctx.arc(sx, sy, sr, 0, Math.PI * 2)
  ctx.fill()

  // Bulan gelap bergerak menutupi matahari
  const moonOffsetX = lerp(sr * 2.15, 0, eclipseProg)
  const moonOffsetY = lerp(-sr * 0.65, 0, eclipseProg)
  ctx.fillStyle = '#040712'
  ctx.beginPath()
  ctx.arc(sx + moonOffsetX, sy + moonOffsetY, sr * 0.96, 0, Math.PI * 2)
  ctx.fill()

  // Cincin gelombang cahaya cyan di sekitar gerhana (4.5s - 6.8s)
  if (t >= 4.7 && t <= 7.1) {
    const waveP = clamp((t - 4.7) / 1.9, 0, 1)
    const ringR = lerp(sr * 1.02, sr * 2.6, easeOutCubic(waveP))
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - waveP) * 0.85})`
    ctx.lineWidth = lerp(3.5, 1.0, waveP)
    ctx.beginPath()
    ctx.arc(sx, sy, ringR, 0, Math.PI * 2)
    ctx.stroke()
  }

  // Diamond ring flare di tepi gerhana
  if (eclipseProg > 0.55) {
    const flarePulse = 0.7 + 0.3 * Math.sin(t * 9)
    const flareScale = smoothstep(0.55, 0.98, eclipseProg) * (t > 6.8 ? 1 + (t - 6.8) * 1.4 : 1)
    drawStarSparkle(
      ctx,
      sx - sr * 0.72,
      sy - sr * 0.66,
      sr * 0.52 * flarePulse * flareScale,
      '#FFFFFF',
      0.95,
      t * 0.4,
    )
  }

  ctx.restore()
}

function drawMotionStreaks(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  intensity: number,
  angleRad: number,
  t: number,
) {
  if (intensity <= 0.02) return
  const count = lowEnd ? 10 : 18
  const cx = viewW * 0.5
  const cy = viewH * 0.5
  const cos = Math.cos(angleRad)
  const sin = Math.sin(angleRad)
  const span = Math.hypot(viewW, viewH) * 0.65

  ctx.save()
  ctx.globalAlpha = intensity * 0.38
  for (let i = 0; i < count; i++) {
    const lane = ((i / (count - 1)) - 0.5) * span * 1.15
    const phase = ((t * 2.4 + i * 0.37) % 1) - 0.5
    const dist = phase * span
    const len = 55 + (i % 4) * 32
    const px = cx + -sin * lane + cos * dist
    const py = cy + cos * lane + sin * dist

    ctx.strokeStyle = i % 3 === 0 ? '#BAE6FD' : '#38BDF8'
    ctx.lineWidth = i % 3 === 0 ? 2.0 : 1.1
    ctx.beginPath()
    ctx.moveTo(px - cos * len * 0.5, py - sin * len * 0.5)
    ctx.lineTo(px + cos * len * 0.5, py + sin * len * 0.5)
    ctx.stroke()
  }
  ctx.restore()
}

function drawAsteroidBeltAndComet(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  camX: number,
  camY: number,
) {
  const parallax = 1.0
  const ox = -camX * parallax
  const oy = -camY * parallax

  const p0x = viewW * 0.05 + ox
  const p0y = viewH * 0.78 + oy
  const p1x = viewW * 0.95 + ox
  const p1y = viewH * 0.16 + oy

  const cometHitTime = 3.25
  const hitWave = springWave(t - cometHitTime, 12.0, 3.6)

  // Sabuk asteroid diagonal
  const astReveal = easeOutCubic(clamp((t - 0.5) / 1.2, 0, 1))
  if (astReveal > 0.01) {
    ctx.save()
    ctx.globalAlpha = astReveal
    for (const ast of asteroids) {
      const ax = lerp(p0x, p1x, ast.u) + (ast.isCenterTarget ? hitWave * 6 : 0)
      const ay = lerp(p0y, p1y, ast.u) + ast.offsetY - (ast.isCenterTarget ? hitWave * 5 : 0)

      ctx.save()
      ctx.translate(ax, ay)
      ctx.rotate(ast.rot + t * ast.rotSpeed)
      ctx.fillStyle = ast.isCenterTarget ? '#334155' : '#1E293B'
      ctx.strokeStyle = ast.isCenterTarget ? '#38BDF8' : '#475569'
      ctx.lineWidth = ast.isCenterTarget ? 1.6 : 1.0
      ctx.beginPath()
      ast.vertices.forEach((v, idx) => {
        const vx = Math.cos(v.a) * v.r
        const vy = Math.sin(v.a) * v.r
        if (idx === 0) ctx.moveTo(vx, vy)
        else ctx.lineTo(vx, vy)
      })
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()
  }

  // Percikan energi saat komet melewati asteroid tengah
  if (t >= cometHitTime && t <= cometHitTime + 1.1) {
    const sp = (t - cometHitTime) / 1.1
    const targetX = lerp(p0x, p1x, 0.5)
    const targetY = lerp(p0y, p1y, 0.5)

    ctx.save()
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - sp) * 0.9})`
    ctx.lineWidth = lerp(3.0, 0.8, sp)
    ctx.beginPath()
    ctx.arc(targetX, targetY, lerp(14, 72, easeOutCubic(sp)), 0, Math.PI * 2)
    ctx.stroke()

    drawStarSparkle(ctx, targetX, targetY, lerp(28, 8, sp), '#FDE68A', 1 - sp, sp * 2.2)
    ctx.restore()
  }

  // Komet bercahaya cyan-emas melesat melengkung dari kiri atas menuju tepi gerhana di tengah
  const cometStart = 1.8
  const cometEnd = 4.8
  if (t >= cometStart && t <= cometEnd + 0.35) {
    const cometPath: HermiteWaypoint[] = [
      { t: cometStart, x: viewW * 0.06 + ox, y: viewH * 0.16 + oy, z: 0 },
      { t: 2.65, x: viewW * 0.25 + ox, y: viewH * 0.38 + oy, z: 0 },
      { t: cometHitTime, x: lerp(p0x, p1x, 0.5), y: lerp(p0y, p1y, 0.5), z: 0 },
      { t: cometEnd, x: viewW * 0.5 + ox, y: viewH * 0.35 + oy, z: 0 },
    ]

    const steps = lowEnd ? 10 : 18
    const pts: Array<{ x: number; y: number }> = []
    for (let i = 0; i <= steps; i++) {
      const st = Math.max(cometStart, t - (i / steps) * 0.42)
      const pt = sampleHermite(cometPath, st)
      pts.push({ x: pt.x, y: pt.y })
    }

    const head = pts[0]
    const tail = pts[pts.length - 1]
    if (head && tail) {
      const fadeOut = 1 - smoothstep(cometEnd - 0.25, cometEnd + 0.25, t)
      ctx.save()
      ctx.globalAlpha = fadeOut
      const grad = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y)
      grad.addColorStop(0, '#FEF08A')
      grad.addColorStop(0.35, '#38BDF8')
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)')
      drawTaperedRibbon(ctx, pts, pts.length, 8.5, grad)
      drawStarSparkle(ctx, head.x, head.y, 16, '#FFFFFF', 0.95, t * 4)
      ctx.restore()
    }
  }
}

function drawFuturisticCity(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
  camX: number,
  camY: number,
) {
  const parallax = 1.25
  const riseP = easeOutCubic(clamp(t / 1.9, 0, 1))
  const riseOffset = lerp(viewH * 0.28, 0, riseP)
  const ox = -camX * parallax
  const oy = -camY * parallax + riseOffset
  const groundY = viewH + oy

  ctx.save()
  for (const b of cityBuildings) {
    const bw = b.wRatio * viewW
    const bh = b.hRatio * viewH
    const bx = b.xRatio * viewW - bw * 0.5 + ox
    const by = groundY - bh

    ctx.fillStyle = '#061022'
    ctx.fillRect(bx, by, bw, bh + 40)

    // Garis atap cyan halus
    ctx.fillStyle = b.isWatchtower ? '#38BDF8' : '#1E3A5F'
    ctx.fillRect(bx, by, bw, b.isWatchtower ? 3 : 2)

    if (b.isWatchtower) {
      // Dek atas menara pengawas
      ctx.fillStyle = '#0A192F'
      ctx.fillRect(bx - bw * 0.14, by + 12, bw * 1.28, 8)
      ctx.fillStyle = '#FBBF24'
      ctx.fillRect(bx - bw * 0.08, by + 14, bw * 1.16, 2)
    }

    if (b.hasAntenna || b.isWatchtower) {
      const ax = bx + bw * 0.5
      const antH = b.isWatchtower ? 28 : 18
      ctx.strokeStyle = '#38BDF8'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(ax, by)
      ctx.lineTo(ax, by - antH)
      ctx.stroke()

      const blink = 0.45 + 0.55 * Math.abs(Math.sin(t * 4.2 + b.xRatio * 10))
      ctx.fillStyle = `rgba(251, 191, 36, ${blink})`
      ctx.beginPath()
      ctx.arc(ax, by - antH - 2, 2.4, 0, Math.PI * 2)
      ctx.fill()
    }

    // Jendela kuning hangat (#FDE68A)
    ctx.fillStyle = '#FDE68A'
    for (const win of b.windows) {
      const wx = bx + win.rx * bw - 2
      const wy = by + win.ry * bh
      ctx.fillRect(wx, wy, 4, 3)
    }
  }
  ctx.restore()
}

function drawTacticalHudFrame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  t: number,
) {
  const pad = Math.max(14, Math.min(viewW, viewH) * 0.028)
  const cham = Math.max(16, Math.min(viewW, viewH) * 0.036)
  const laserProg = easeOutCubic(clamp(t / 1.5, 0, 1))

  const pts: Array<[number, number]> = [
    [pad + cham, pad],
    [viewW - pad - cham, pad],
    [viewW - pad, pad + cham],
    [viewW - pad, viewH - pad - cham],
    [viewW - pad - cham, viewH - pad],
    [pad + cham, viewH - pad],
    [pad, viewH - pad - cham],
    [pad, pad + cham],
  ]

  // Hitung total keliling untuk efek garis laser
  let totalLen = 0
  const segLens: number[] = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!
    const b = pts[(i + 1) % pts.length]!
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    segLens.push(d)
    totalLen += d
  }

  ctx.save()
  ctx.strokeStyle = '#38BDF8'
  ctx.lineWidth = 2
  ctx.beginPath()
  let remaining = totalLen * laserProg
  ctx.moveTo(pts[0]![0], pts[0]![1])
  for (let i = 0; i < pts.length && remaining > 0; i++) {
    const a = pts[i]!
    const b = pts[(i + 1) % pts.length]!
    const d = segLens[i]!
    if (remaining >= d) {
      ctx.lineTo(b[0], b[1])
      remaining -= d
    } else {
      const f = remaining / Math.max(d, 1e-4)
      ctx.lineTo(lerp(a[0], b[0], f), lerp(a[1], b[1], f))
      remaining = 0
    }
  }
  ctx.stroke()

  // Aksen garis emas (#FBBF24) & strip kecil merah-putih di sudut atas & bawah
  const accentAlpha = easeOutBack(clamp((t - 0.6) / 0.6, 0, 1))
  if (accentAlpha > 0.01) {
    ctx.globalAlpha = clamp(accentAlpha, 0, 1)
    ctx.strokeStyle = '#FBBF24'
    ctx.lineWidth = 2.4

    // Siku emas kiri-atas & kanan-bawah
    ctx.beginPath()
    ctx.moveTo(pad + cham + 12, pad + 6)
    ctx.lineTo(pad + cham + 64, pad + 6)
    ctx.moveTo(viewW - pad - cham - 12, viewH - pad - 6)
    ctx.lineTo(viewW - pad - cham - 64, viewH - pad - 6)
    ctx.stroke()

    // Strip kecil merah-putih di sudut kanan-atas & kiri-bawah
    const stripW = 24
    const stripH = 4
    ctx.fillStyle = '#EF4444'
    ctx.fillRect(viewW - pad - cham - stripW - 8, pad + 5, stripW, stripH)
    ctx.fillStyle = '#F8FAFC'
    ctx.fillRect(viewW - pad - cham - stripW - 8, pad + 5 + stripH, stripW, stripH)

    ctx.fillStyle = '#EF4444'
    ctx.fillRect(pad + cham + 8, viewH - pad - 5 - stripH * 2, stripW, stripH)
    ctx.fillStyle = '#F8FAFC'
    ctx.fillRect(pad + cham + 8, viewH - pad - 5 - stripH, stripW, stripH)
  }

  ctx.restore()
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
let cachedSkyGrad: CanvasGradient | null = null
let lastBlurActive = false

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
  if ((sizeChanged || !cachedSkyGrad) && cachedCtx) {
    const grad = cachedCtx.createLinearGradient(0, 0, 0, viewH)
    grad.addColorStop(0, '#040712')
    grad.addColorStop(1, '#0B1D3A')
    cachedSkyGrad = grad
  }
}

function drawFrame(rawTimeSec: number) {
  const canvas = canvasRef.value
  if (!canvas) return
  if (cachedViewW === 0 || cachedViewH === 0 || !cachedSkyGrad) {
    syncCanvasSize()
  }

  const ctx = cachedCtx ?? canvas.getContext('2d', { alpha: false })
  if (!ctx || !cachedSkyGrad) return
  cachedCtx = ctx

  const viewW = cachedViewW
  const viewH = cachedViewH
  const dpr = canvas.width / Math.max(viewW, 1)
  const duration = Math.max(1, props.durationSec)
  const t = clamp(rawTimeSec, 0, duration)

  ctx.save()
  ctx.scale(dpr, dpr)

  // Kamera mengikuti lintasan bintang/komet + zoom in bertahap ke gerhana di tengah
  const camFrames: HermiteWaypoint[] = [
    { t: 0.0, x: 0, y: 24, z: 1.0 },
    { t: 1.8, x: -viewW * 0.24, y: -viewH * 0.14, z: 1.12 },
    { t: 2.65, x: -viewW * 0.14, y: -viewH * 0.06, z: 1.28 },
    { t: 3.25, x: 0, y: 0, z: 1.42 },
    { t: 4.8, x: 0, y: -viewH * 0.1, z: 1.58 },
    { t: 6.8, x: 0, y: -viewH * 0.12, z: 1.68 },
    { t: duration, x: 0, y: -viewH * 0.12, z: 1.75 },
  ]
  const cam = sampleHermite(camFrames, t)
  const camPrev = sampleHermite(camFrames, Math.max(0, t - 0.04))
  const camVx = (cam.x - camPrev.x) / 0.04
  const camVy = (cam.y - camPrev.y) / 0.04
  const moveSpeed = Math.hypot(camVx, camVy)
  const moveAngle = Math.atan2(camVy, camVx)

  // Efek move blur yang bergerak mengikuti kecepatan kamera + lintasan bintang
  const chaseEnv =
    t >= 1.7 && t <= 5.0 ? Math.sin(clamp((t - 1.7) / 3.3, 0, 1) * Math.PI) : 0
  const blurFactor = clamp((moveSpeed / 260) * 0.75 + chaseEnv * 0.65, 0, 1)
  if (blurFactor > 0.04) {
    const blurPx = blurFactor * (lowEnd ? 2.4 : 4.4)
    const zoomPunch = 1 + blurFactor * 0.035
    canvas.style.filter = `blur(${blurPx.toFixed(1)}px)`
    canvas.style.transform = `scale(${zoomPunch.toFixed(3)})`
    lastBlurActive = true
  } else if (lastBlurActive) {
    canvas.style.filter = ''
    canvas.style.transform = ''
    lastBlurActive = false
  }

  ctx.save()
  ctx.translate(viewW * 0.5, viewH * 0.5)
  ctx.scale(cam.z, cam.z)
  ctx.translate(-viewW * 0.5, -viewH * 0.5)

  drawCosmicSkyAndShieldConstellation(ctx, viewW, viewH, t, cam.x, cam.y, cachedSkyGrad)
  drawRingedPlanetAndEclipse(ctx, viewW, viewH, t, cam.x, cam.y)
  drawAsteroidBeltAndComet(ctx, viewW, viewH, t, cam.x, cam.y)
  drawMotionStreaks(ctx, viewW, viewH, blurFactor, moveAngle, t)
  drawFuturisticCity(ctx, viewW, viewH, t, cam.x, cam.y)

  ctx.restore()

  drawTacticalHudFrame(ctx, viewW, viewH, t)

  // 6.8s - 8.0s: Shockwave ring & radial wash lembut dari gerhana di tengah
  const finaleStart = Math.max(0, duration - 1.2)
  if (t >= finaleStart) {
    const p = clamp((t - finaleStart) / (duration - finaleStart), 0, 1)
    const sx = viewW * 0.5 - cam.x * 0.6
    const sy = viewH * 0.35 - cam.y * 0.6
    const maxR = Math.hypot(viewW, viewH) * 1.15

    // Shockwave ring
    const ringR = lerp(24, maxR * 0.85, easeOutCubic(p))
    ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - p) * 0.9})`
    ctx.lineWidth = lerp(6, 1.5, p)
    ctx.beginPath()
    ctx.arc(sx, sy, ringR, 0, Math.PI * 2)
    ctx.stroke()

    // Radial wash lembut yang menutup layar sebelum emit('complete')
    const washR = Math.max(12, easeOutCubic(p) * maxR)
    const wash = ctx.createRadialGradient(sx, sy, 0, sx, sy, washR)
    wash.addColorStop(0, `rgba(224, 242, 254, ${clamp(p * 1.25, 0, 1)})`)
    wash.addColorStop(0.55, `rgba(56, 189, 248, ${clamp(p * 0.85, 0, 0.85)})`)
    wash.addColorStop(1, 'rgba(4, 7, 18, 0)')
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, viewW, viewH)

    const endFade = smoothstep(0.68, 0.98, p)
    if (endFade > 0.005) {
      ctx.fillStyle = `rgba(5, 11, 23, ${endFade})`
      ctx.fillRect(0, 0, viewW, viewH)
    }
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
    canvasRef.value.style.filter = ''
    canvasRef.value.style.transform = ''
    canvasRef.value.width = 0
    canvasRef.value.height = 0
  }
  lastBlurActive = false
  cachedCtx = null
  cachedSkyGrad = null
})
</script>

<template>
  <div ref="stageRef" class="desi-eclipse-stage">
    <canvas ref="canvasRef" class="desi-eclipse-canvas" />
  </div>
</template>

<style scoped>
.desi-eclipse-stage {
  position: fixed;
  inset: 0;
  width: 100vw;
  width: 100dvw;
  height: 100vh;
  height: 100dvh;
  background: #040712;
  overflow: hidden;
  pointer-events: none;
  z-index: 50;
}

.desi-eclipse-canvas {
  width: 100%;
  height: 100%;
  display: block;
}
</style>
