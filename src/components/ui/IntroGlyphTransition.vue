<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import gsap from 'gsap'
import erp2eelLogoUrl from '@/assets/erp2eel-logo.png'
import { isLowEndDevice } from '@/composables/useGsapAnimations'
import {
  renderGlyphGrid,
  sampleLogoGrid,
  type GlyphGridState,
} from '@/utils/glyphMatrix'

const emit = defineEmits<{
  done: []
}>()

const overlayRef = ref<HTMLElement | null>(null)
const wrapRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)

const isExiting = ref(false)
const state = {
  reveal: 0,
  exit: 0,
  showGlyphs: false,
}

let rafId = 0
let resizeObserver: ResizeObserver | null = null
let timeline: gsap.core.Timeline | null = null
let logoImg: HTMLImageElement | null = null
let gridState: GlyphGridState | null = null
let isDisposed = false
let staticOnly = false

function buildGrid() {
  const wrap = wrapRef.value
  const canvas = canvasRef.value
  if (!wrap || !canvas || !logoImg || !logoImg.complete) return

  const rect = wrap.getBoundingClientRect()
  const w = Math.max(240, Math.floor(rect.width))
  const h = Math.max(110, Math.floor(rect.height))
  if (w === 0 || h === 0) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  gridState = sampleLogoGrid(logoImg, w, h, {
    maxWidthRatio: 0.94,
    maxHeightRatio: 0.9,
  })
}

function drawCurrentFrame(now: number) {
  const canvas = canvasRef.value
  if (!canvas || !gridState) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  if (!state.showGlyphs) {
    ctx.clearRect(0, 0, gridState.width, gridState.height)
    return
  }

  renderGlyphGrid(ctx, gridState, {
    now,
    isStatic: staticOnly,
    revealProgress: state.reveal,
    exitProgress: state.exit,
    ambientDotAlpha: 0.06,
  })
}

function tick(now: number) {
  if (isDisposed) return
  drawCurrentFrame(now)
  rafId = requestAnimationFrame(tick)
}

function completeNow() {
  if (isDisposed) return
  isDisposed = true
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  emit('done')
}

function skipTransition() {
  if (isExiting.value || isDisposed) return
  isExiting.value = true
  timeline?.kill()
  const overlay = overlayRef.value
  if (!overlay || staticOnly) {
    completeNow()
    return
  }
  gsap.to(state, {
    exit: 1,
    duration: 0.28,
    ease: 'power2.in',
  })
  gsap.to(overlay, {
    opacity: 0,
    duration: 0.34,
    ease: 'power2.out',
    onComplete: completeNow,
  })
}

function runSequence() {
  const overlay = overlayRef.value
  if (!overlay || isDisposed) return

  timeline?.kill()
  timeline = gsap.timeline({
    onComplete: completeNow,
  })

  if (staticOnly) {
    state.showGlyphs = false
    state.reveal = 1
    state.exit = 0
    timeline
      .to({}, { duration: 0.24 })
      .add(() => {
        state.showGlyphs = true
        drawCurrentFrame(performance.now())
      })
      .to({}, { duration: 0.45 })
      .add(() => {
        isExiting.value = true
      })
      .to(overlay, {
        opacity: 0,
        duration: 0.3,
        ease: 'power2.out',
      })
    return
  }

  // Stage 1: pure blank #000000 pause (0.00s - 0.35s)
  // Stage 2: ERP2EEL Matrix Glyph decode (0.35s - 1.45s)
  // Stage 3: glyph scramble out + overlay reveal into HeroSection (1.45s - 2.15s)
  timeline
    .to({}, { duration: 0.35 })
    .add(() => {
      state.showGlyphs = true
    })
    .fromTo(
      state,
      { reveal: 0 },
      { reveal: 1, duration: 1.05, ease: 'power2.out' },
    )
    .to('.intro-glyph-skip', { opacity: 1, duration: 0.25, ease: 'power2.out' }, '-=0.85')
    .to({}, { duration: 0.14 })
    .add(() => {
      isExiting.value = true
    })
    .to(state, { exit: 1, duration: 0.52, ease: 'power2.in' })
    .to(
      overlay,
      { opacity: 0, duration: 0.58, ease: 'power2.inOut' },
      '<+0.12',
    )
}

onMounted(() => {
  const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  staticOnly = prefersReduced || isLowEndDevice()

  const wrap = wrapRef.value
  if (wrap) {
    resizeObserver = new ResizeObserver(() => {
      buildGrid()
      if (staticOnly) drawCurrentFrame(performance.now())
    })
    resizeObserver.observe(wrap)
  }

  if (!staticOnly) {
    rafId = requestAnimationFrame(tick)
  }

  const img = new Image()
  img.src = erp2eelLogoUrl
  img.onload = () => {
    logoImg = img
    buildGrid()
  }
  img.onerror = () => {
    completeNow()
  }

  runSequence()
})

onUnmounted(() => {
  isDisposed = true
  timeline?.kill()
  timeline = null
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
  resizeObserver?.disconnect()
  resizeObserver = null
})
</script>

<template>
  <div
    ref="overlayRef"
    class="intro-glyph-overlay"
    :class="{ exiting: isExiting }"
    role="presentation"
  >
    <div ref="wrapRef" class="intro-glyph-stage" aria-hidden="true">
      <canvas ref="canvasRef" class="intro-glyph-canvas"></canvas>
    </div>

    <button
      type="button"
      class="intro-glyph-skip"
      @click="skipTransition"
    >
      Skip
    </button>
  </div>
</template>

<style scoped>
.intro-glyph-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: #000000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
}

.intro-glyph-overlay.exiting {
  pointer-events: none;
}

.intro-glyph-stage {
  width: min(92vw, 960px);
  height: clamp(140px, 32vw, 480px);
}

.intro-glyph-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.intro-glyph-skip {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  min-width: 72px;
  min-height: 44px;
  padding: 0 1rem;
  border-radius: 2px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  opacity: 0;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.intro-glyph-skip:hover {
  border-color: var(--accent-secondary);
  background: var(--surface-hover);
}

.intro-glyph-skip:focus-visible {
  outline: 2px solid var(--accent-secondary);
  outline-offset: 2px;
  opacity: 1;
}
</style>
