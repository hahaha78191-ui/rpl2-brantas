<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import erp2eelLogoUrl from '@/assets/erp2eel-logo.png'
import { isLowEndDevice } from '@/composables/useGsapAnimations'
import {
  clamp01,
  renderGlyphGrid,
  sampleLogoGrid,
  type GlyphGridState,
} from '@/utils/glyphMatrix'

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
let gridState: GlyphGridState | null = null

function buildGrid() {
  const wrap = wrapRef.value
  const canvas = canvasRef.value
  if (!wrap || !canvas || !logoImg || !logoImg.complete) return

  const rect = wrap.getBoundingClientRect()
  const w = Math.max(280, Math.floor(rect.width))
  const h = Math.max(120, Math.floor(rect.height))
  if (w === 0 || h === 0) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  gridState = sampleLogoGrid(logoImg, w, h)
  renderFrame(performance.now(), true)
}

function renderFrame(now: number, isStatic = false) {
  const canvas = canvasRef.value
  if (!canvas || !gridState) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const revealProgress =
    isStatic || !hasEntered ? 1 : clamp01((now - revealStartMs) / 900)

  renderGlyphGrid(ctx, gridState, {
    now,
    isStatic,
    revealProgress,
    pointerActive,
    pointerX,
    pointerY,
    ambientDotAlpha: 0.09,
  })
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
    aria-label="ERP2EEL XI RPL 2"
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
