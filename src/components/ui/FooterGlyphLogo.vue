<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import erp2eelLogoUrl from '@/assets/erp2eel-logo.png'
import { isLowEndDevice } from '@/composables/useGsapAnimations'

interface GlyphCell {
  x: number
  y: number
  inLogo: boolean
  alpha: number
  r: number
  g: number
  b: number
  baseChar: string
  curChar: string
  phase: number
  energy: number
  edgeFade: number
  revealThreshold: number
}

const GLYPHS = ['·', ':', '-', '=', '+', '*', '#', '%'] as const
const SCRAMBLE_GLYPHS = [':', '-', '=', '+', '*', '#', '%'] as const
const LOGO_ASPECT = 486 / 246

const wrapRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)

let rafId = 0
let resizeObserver: ResizeObserver | null = null
let intersectionObserver: IntersectionObserver | null = null
let pointerActive = false
let pointerX = -9999
let pointerY = -9999
let isVisible = false
let hasEntered = false
let revealStartMs = 0
let logoImg: HTMLImageElement | null = null
let cells: GlyphCell[] = []
let canvasW = 0
let canvasH = 0
let cellSize = 10

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function pickGlyph(alpha: number, phase: number): string {
  const n = clamp01(alpha * 0.72 + Math.sin(phase) * 0.14 + 0.16)
  const idx = Math.min(GLYPHS.length - 1, Math.max(1, Math.round(n * (GLYPHS.length - 1))))
  return GLYPHS[idx] ?? '+'
}

function buildGrid() {
  const wrap = wrapRef.value
  const canvas = canvasRef.value
  if (!wrap || !canvas || !logoImg || !logoImg.complete) return

  const rect = wrap.getBoundingClientRect()
  const w = Math.max(280, Math.floor(rect.width))
  const h = Math.max(120, Math.floor(rect.height))
  if (w === 0 || h === 0) return

  canvasW = w
  canvasH = h

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  // Responsive monospace cell size for crisp glyph spacing across large footer widths
  cellSize = w < 520 ? 7 : w < 860 ? 9 : w < 1280 ? 11 : 12.5
  const cols = Math.floor(w / cellSize)
  const rows = Math.floor(h / cellSize)

  // Oversized full-width logo spanning cleanly edge-to-edge (op.al footer scale)
  const maxLogoW = w * 0.98
  const maxLogoH = h * 0.94
  const targetLogoW = Math.min(maxLogoW, maxLogoH * LOGO_ASPECT)
  const targetLogoH = targetLogoW / LOGO_ASPECT
  const logoLeft = (w - targetLogoW) / 2
  const logoTop = (h - targetLogoH) / 2

  // Sample logo into grid coordinates using an offscreen canvas
  const off = document.createElement('canvas')
  off.width = Math.max(1, cols)
  off.height = Math.max(1, rows)
  const offCtx = off.getContext('2d')
  if (!offCtx) return

  const scaleX = cols / w
  const scaleY = rows / h
  offCtx.drawImage(
    logoImg,
    logoLeft * scaleX,
    logoTop * scaleY,
    targetLogoW * scaleX,
    targetLogoH * scaleY,
  )

  const imgData = offCtx.getImageData(0, 0, cols, rows).data
  const nextCells: GlyphCell[] = []

  for (let row = 0; row < rows; row++) {
    const ny = rows > 1 ? row / (rows - 1) : 0.5
    const y = (row + 0.5) * cellSize

    for (let col = 0; col < cols; col++) {
      const nx = cols > 1 ? col / (cols - 1) : 0.5
      const x = (col + 0.5) * cellSize
      const idx = (row * cols + col) * 4

      const rRaw = imgData[idx] ?? 0
      const gRaw = imgData[idx + 1] ?? 0
      const bRaw = imgData[idx + 2] ?? 0
      const aRaw = (imgData[idx + 3] ?? 0) / 255

      const inLogo = aRaw > 0.14
      const phase = col * 0.37 + row * 0.61 + ((col * 17 + row * 31) % 13) * 0.45

      // Soft radial fade for subtle ambient dim dot matrix
      const dx = (nx - 0.5) * 2
      const dy = (ny - 0.5) * 2
      const edgeDist = Math.sqrt(dx * dx + dy * dy)
      const edgeFade = clamp01(1 - edgeDist * 0.92)

      // Slightly brighten blue gradient so glyphs pop crisply against #000000
      const r = Math.min(255, Math.round(lerp(56, rRaw, 0.72) + 18))
      const g = Math.min(255, Math.round(lerp(148, gRaw, 0.78) + 22))
      const b = Math.min(255, Math.round(lerp(248, bRaw, 0.82) + 12))

      const baseChar = inLogo ? pickGlyph(aRaw, phase) : '·'
      // Horizontal + pseudo-random threshold for left-to-center decode reveal
      const revealThreshold = clamp01(Math.abs(nx - 0.5) * 1.15 + ((col * 13 + row * 29) % 11) * 0.03)

      nextCells.push({
        x,
        y,
        inLogo,
        alpha: aRaw,
        r,
        g,
        b,
        baseChar,
        curChar: baseChar,
        phase,
        energy: 0,
        edgeFade,
        revealThreshold,
      })
    }
  }

  cells = nextCells
  renderFrame(performance.now(), true)
}

function renderFrame(now: number, isStatic = false) {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, canvasW, canvasH)

  const t = now * 0.001
  const fontSize = Math.max(7, Math.round(cellSize * 0.92))
  ctx.font = `600 ${fontSize}px "JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const revealProgress =
    isStatic || !hasEntered ? 1 : clamp01((now - revealStartMs) / 900)

  const hoverRadius = Math.max(110, Math.min(240, canvasW * 0.16))
  const hoverRadiusSq = hoverRadius * hoverRadius

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]
    if (!cell) continue

    if (!isStatic && pointerActive) {
      const dx = cell.x - pointerX
      const dy = cell.y - pointerY
      const dSq = dx * dx + dy * dy
      if (dSq < hoverRadiusSq) {
        const force = Math.pow(1 - Math.sqrt(dSq) / hoverRadius, 1.15)
        if (force > cell.energy) cell.energy = force
      }
    }

    if (!isStatic) {
      cell.energy *= 0.94
      if (cell.energy < 0.004) cell.energy = 0
    }

    if (!cell.inLogo) {
      // Subtle dim dot matrix background
      if (cell.edgeFade <= 0.02 && cell.energy <= 0.01) continue
      const dotAlpha = Math.min(0.45, cell.edgeFade * 0.09 + cell.energy * 0.24)
      if (dotAlpha <= 0.01) continue
      const dotChar = cell.energy > 0.42 ? '+' : '·'
      ctx.fillStyle = `rgba(147, 197, 253, ${dotAlpha.toFixed(3)})`
      ctx.fillText(dotChar, cell.x, cell.y)
      continue
    }

    // Logo glyph cell
    if (revealProgress < 1) {
      const localReveal = clamp01((revealProgress - cell.revealThreshold * 0.65) / 0.35)
      if (localReveal <= 0.02) continue
      const char =
        localReveal < 0.85
          ? (SCRAMBLE_GLYPHS[Math.floor((now * 0.03 + i) % SCRAMBLE_GLYPHS.length)] ?? '+')
          : cell.baseChar
      ctx.fillStyle = `rgba(${cell.r}, ${cell.g}, ${cell.b}, ${(cell.alpha * localReveal * 0.95).toFixed(3)})`
      ctx.fillText(char, cell.x, cell.y)
      continue
    }

    let char = cell.baseChar
    let brightnessBoost = 0

    if (!isStatic) {
      const wave = Math.sin(t * 1.3 + cell.phase)
      if (wave > 0.96) {
        char = SCRAMBLE_GLYPHS[Math.floor(t * 4 + i) % SCRAMBLE_GLYPHS.length] ?? cell.baseChar
        brightnessBoost = 0.22
      } else {
        brightnessBoost = Math.max(0, wave) * 0.08
      }

      if (cell.energy > 0.08) {
        char =
          SCRAMBLE_GLYPHS[Math.floor(t * 18 + i + cell.energy * 5) % SCRAMBLE_GLYPHS.length] ??
          cell.baseChar
      }
    }

    const mix = clamp01(cell.energy * 0.82 + brightnessBoost)
    const r = Math.round(lerp(cell.r, 240, mix))
    const g = Math.round(lerp(cell.g, 249, mix))
    const b = Math.round(lerp(cell.b, 255, mix))
    const alpha = clamp01(cell.alpha * (0.86 + mix * 0.2))

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`
    ctx.fillText(char, cell.x, cell.y)
  }
}

function tick(now: number) {
  if (!isVisible) {
    rafId = 0
    return
  }
  renderFrame(now, false)
  rafId = requestAnimationFrame(tick)
}

function startLoop(staticOnly: boolean) {
  if (staticOnly) {
    renderFrame(performance.now(), true)
    return
  }
  if (!rafId && isVisible) {
    rafId = requestAnimationFrame(tick)
  }
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

const handlePointerMove = (e: PointerEvent) => {
  const wrap = wrapRef.value
  if (!wrap) return
  const rect = wrap.getBoundingClientRect()
  pointerX = e.clientX - rect.left
  pointerY = e.clientY - rect.top
  pointerActive = true
}

const handlePointerLeave = () => {
  pointerActive = false
  pointerX = -9999
  pointerY = -9999
}

onMounted(() => {
  const wrap = wrapRef.value
  if (!wrap) return

  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  const staticOnly = prefersReduced || isLowEndDevice()

  const img = new Image()
  img.src = erp2eelLogoUrl
  img.onload = () => {
    logoImg = img
    buildGrid()
    if (isVisible) startLoop(staticOnly)
  }

  resizeObserver = new ResizeObserver(() => {
    buildGrid()
  })
  resizeObserver.observe(wrap)

  intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0]
      if (!entry) return
      isVisible = entry.isIntersecting
      if (isVisible) {
        if (!hasEntered) {
          hasEntered = true
          revealStartMs = performance.now()
        }
        startLoop(staticOnly)
      } else {
        stopLoop()
      }
    },
    { threshold: 0.08 },
  )
  intersectionObserver.observe(wrap)
})

onUnmounted(() => {
  stopLoop()
  resizeObserver?.disconnect()
  intersectionObserver?.disconnect()
  resizeObserver = null
  intersectionObserver = null
})
</script>

<template>
  <div
    ref="wrapRef"
    class="glyph-logo-wrap"
    role="img"
    aria-label="ERP2EEL — XI RPL 2"
    @pointermove="handlePointerMove"
    @pointerleave="handlePointerLeave"
  >
    <canvas ref="canvasRef" class="glyph-logo-canvas"></canvas>
  </div>
</template>

<style scoped>
.glyph-logo-wrap {
  position: relative;
  width: 100%;
  height: clamp(190px, 42vw, 560px);
  overflow: hidden;
  user-select: none;
  touch-action: pan-y;
}

.glyph-logo-canvas {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
