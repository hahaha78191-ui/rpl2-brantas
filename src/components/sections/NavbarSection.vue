<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import erp2eelLogoUrl from '@/assets/erp2eel-logo.png'
import { classInfo } from '@/data/classData'
import { isLowEndDevice, useGsapContext } from '@/composables/useGsapAnimations'
import {
  renderGlyphGrid,
  sampleLogoGrid,
  type GlyphGridState,
} from '@/utils/glyphMatrix'

const props = withDefaults(
  defineProps<{
    activePage?: 'home' | 'homeroom' | 'members' | 'huda-esport'
  }>(),
  {
    activePage: 'home',
  },
)

const emit = defineEmits<{
  openHome: [target?: string]
  openMembers: []
  openHomeroom: []
  openHudaEsport: []
  openSection: [target: string]
}>()

const navLinks = [
  { label: 'Home', href: '#hero' },
  { label: 'About Us', href: '#about' },
  { label: 'Info Kelas', href: '#info-kelas' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Acak Siswa / Kelompok', href: '#randomizer' },
  { label: 'Wali Kelas', href: '#wali-kelas' },
  { label: 'Human Danger', href: '#huda-esport' },
  { label: 'View Members', href: '#members' },
]

const navRef = ref<HTMLElement | null>(null)
const triggerRef = ref<HTMLButtonElement | null>(null)
const overlayRef = ref<HTMLElement | null>(null)
const glyphWrapRef = ref<HTMLElement | null>(null)
const glyphCanvasRef = ref<HTMLCanvasElement | null>(null)

const isMenuOpen = ref(false)
const isPastHero = ref(false)

const { gsap, initGsap } = useGsapContext(() => navRef.value)
const lowEnd = isLowEndDevice()

let prefersReduced = false
let overlayTween: gsap.core.Tween | null = null
let glyphImg: HTMLImageElement | null = null
let glyphState: GlyphGridState | null = null
let glyphRafId = 0
let glyphResizeObserver: ResizeObserver | null = null

const buildOverlayGlyph = () => {
  const wrap = glyphWrapRef.value
  const canvas = glyphCanvasRef.value
  if (!wrap || !canvas || !glyphImg || !glyphImg.complete) return

  const rect = wrap.getBoundingClientRect()
  const w = Math.floor(rect.width)
  const h = Math.floor(rect.height)
  if (w <= 0 || h <= 0) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  glyphState = sampleLogoGrid(glyphImg, w, h, {
    cellSize: w < 380 ? 8 : 10,
    maxWidthRatio: 0.92,
    maxHeightRatio: 0.88,
  })
  renderOverlayGlyph(performance.now(), true)
}

const renderOverlayGlyph = (now: number, isStatic = false) => {
  const canvas = glyphCanvasRef.value
  if (!canvas || !glyphState) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  renderGlyphGrid(ctx, glyphState, {
    now,
    isStatic,
    revealProgress: 1,
    ambientDotAlpha: 0.05,
    baseAlphaMultiplier: 0.9,
  })
}

const tickOverlayGlyph = (now: number) => {
  if (!isMenuOpen.value) {
    glyphRafId = 0
    return
  }
  renderOverlayGlyph(now, false)
  glyphRafId = requestAnimationFrame(tickOverlayGlyph)
}

const stopOverlayGlyph = () => {
  if (glyphRafId) {
    cancelAnimationFrame(glyphRafId)
    glyphRafId = 0
  }
}

const setOverlayState = (open: boolean, restoreFocus = false) => {
  const overlay = overlayRef.value
  if (!overlay) return

  overlayTween?.kill()
  isMenuOpen.value = open

  if (open) {
    nextTick(() => {
      buildOverlayGlyph()
      if (!prefersReduced && !lowEnd && !glyphRafId) {
        glyphRafId = requestAnimationFrame(tickOverlayGlyph)
      }
    })
  } else {
    stopOverlayGlyph()
    if (restoreFocus) {
      nextTick(() => triggerRef.value?.focus())
    }
  }

  if (prefersReduced || lowEnd) {
    gsap.set(overlay, {
      clipPath: open ? 'inset(0 0 0% 0)' : 'inset(0 0 100% 0)',
      opacity: open ? 1 : 0,
    })
    const items = overlay.querySelectorAll('.overlay-link')
    gsap.set(items, { opacity: 1, y: 0 })
    return
  }

  if (open) {
    const items = overlay.querySelectorAll('.overlay-link')
    gsap.set(items, { opacity: 0, y: 14 })

    overlayTween = gsap.fromTo(
      overlay,
      { clipPath: 'inset(0 0 100% 0)', opacity: 0.6 },
      {
        clipPath: 'inset(0 0 0% 0)',
        opacity: 1,
        duration: 0.4,
        ease: 'power3.out',
        onComplete: () => {
          overlayTween = null
        },
      },
    )

    gsap.to(items, {
      opacity: 1,
      y: 0,
      duration: 0.28,
      stagger: 0.028,
      delay: 0.1,
      ease: 'power2.out',
      overwrite: 'auto',
      clearProps: 'transform,opacity',
    })
  } else {
    overlayTween = gsap.to(overlay, {
      clipPath: 'inset(0 0 100% 0)',
      opacity: 0,
      duration: 0.26,
      ease: 'power2.inOut',
      onComplete: () => {
        overlayTween = null
      },
    })
  }
}

const closeMenu = (restoreFocus = false) => {
  if (!isMenuOpen.value) return
  setOverlayState(false, restoreFocus)
}

const toggleMenu = () => {
  setOverlayState(!isMenuOpen.value)
}

const onRowHover = (enter: boolean, e: MouseEvent) => {
  if (prefersReduced || lowEnd) return
  const row = e.currentTarget as HTMLElement | null
  if (!row) return
  const label = row.querySelector('.overlay-label')
  if (label) {
    gsap.to(label, {
      x: enter ? 10 : 0,
      duration: enter ? 0.2 : 0.18,
      ease: 'power2.out',
      overwrite: 'auto',
    })
  }
}

const handleNavClick = (event: MouseEvent, href: string) => {
  closeMenu()
  event.preventDefault()

  if (href === '#members') {
    emit('openMembers')
  } else if (href === '#wali-kelas') {
    emit('openHomeroom')
  } else if (href === '#huda-esport') {
    emit('openHudaEsport')
  } else if (href === '#hero') {
    emit('openHome', href)
  } else {
    emit('openSection', href)
  }
}

const isLinkActive = (href: string) => {
  if (props.activePage === 'homeroom') return href === '#wali-kelas'
  if (props.activePage === 'members') return href === '#members'
  if (props.activePage === 'huda-esport') return href === '#huda-esport'
  return href === '#hero'
}

const handleScroll = () => {
  if (props.activePage !== 'home') {
    isPastHero.value = true
    return
  }
  isPastHero.value = window.scrollY > window.innerHeight * 0.72
}

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isMenuOpen.value) {
    closeMenu(true)
  }
}

watch(
  () => props.activePage,
  () => {
    handleScroll()
  },
)

onMounted(async () => {
  prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  window.addEventListener('scroll', handleScroll, { passive: true })
  window.addEventListener('keydown', handleKeyDown)
  handleScroll()

  const img = new Image()
  img.src = erp2eelLogoUrl
  img.onload = () => {
    glyphImg = img
    if (isMenuOpen.value) buildOverlayGlyph()
  }

  await nextTick()

  if (glyphWrapRef.value) {
    glyphResizeObserver = new ResizeObserver(() => {
      if (isMenuOpen.value) buildOverlayGlyph()
    })
    glyphResizeObserver.observe(glyphWrapRef.value)
  }

  initGsap(() => {
    if (overlayRef.value) {
      gsap.set(overlayRef.value, { clipPath: 'inset(0 0 100% 0)', opacity: 0 })
    }

    if (prefersReduced || lowEnd) return

    gsap.from('.brand, .nav-trigger', {
      y: -14,
      opacity: 0,
      duration: 0.55,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    })
  })
})

onUnmounted(() => {
  overlayTween?.kill()
  stopOverlayGlyph()
  glyphResizeObserver?.disconnect()
  glyphResizeObserver = null
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('keydown', handleKeyDown)
})
</script>

<template>
  <header
    ref="navRef"
    class="navbar"
    :class="{ 'past-hero': isPastHero, 'menu-open': isMenuOpen }"
  >
    <div class="container nav-inner">
      <a
        href="#hero"
        class="brand"
        aria-label="XI RPL 2 ERP2EEL Home"
        @click="handleNavClick($event, '#hero')"
      >
        <img :src="erp2eelLogoUrl" alt="ERP2EEL" class="brand-logo" />
      </a>

      <button
        ref="triggerRef"
        type="button"
        class="nav-trigger"
        :class="{ open: isMenuOpen }"
        :aria-label="isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'"
        aria-controls="main-navigation"
        :aria-expanded="isMenuOpen"
        @click="toggleMenu"
      >
        <span class="trigger-label">{{ isMenuOpen ? 'CLOSE' : 'MENU' }}</span>
        <span class="trigger-bars" aria-hidden="true">
          <span></span>
          <span></span>
        </span>
      </button>
    </div>

    <nav
      id="main-navigation"
      ref="overlayRef"
      class="nav-overlay"
      :class="{ open: isMenuOpen }"
      aria-label="Main navigation"
      :aria-hidden="!isMenuOpen"
    >
      <div class="container overlay-grid">
        <div class="overlay-meta" aria-hidden="true">
          <div ref="glyphWrapRef" class="overlay-glyph-wrap">
            <canvas ref="glyphCanvasRef" class="overlay-glyph-canvas"></canvas>
          </div>
          <p class="overlay-school">{{ classInfo.school }} / {{ classInfo.academicYear }}</p>
          <p class="overlay-tagline">{{ classInfo.tagline }}</p>
        </div>

        <ul class="overlay-list">
          <li v-for="(link, idx) in navLinks" :key="link.href" class="overlay-item">
            <a
              :href="link.href"
              class="overlay-link"
              :class="{ 'is-active': isLinkActive(link.href) }"
              :tabindex="isMenuOpen ? 0 : -1"
              @mouseenter="onRowHover(true, $event)"
              @mouseleave="onRowHover(false, $event)"
              @click="handleNavClick($event, link.href)"
            >
              <span class="overlay-index">{{ String(idx + 1).padStart(2, '0') }}</span>
              <span class="overlay-label">{{ link.label }}</span>
            </a>
          </li>
        </ul>
      </div>
    </nav>
  </header>
</template>

<style scoped>
.navbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 65;
  background: transparent;
  border-bottom: 1px solid transparent;
  transition:
    background-color 0.25s ease,
    border-color 0.25s ease;
}

.navbar.past-hero,
.navbar.menu-open {
  background: rgba(0, 0, 0, 0.88);
  border-bottom-color: var(--border);
}

.nav-inner {
  position: relative;
  z-index: 67;
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 70px;
}

.brand {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  min-width: 44px;
  padding: 0 0.25rem;
  border-radius: 2px;
}

.brand:focus-visible {
  outline: 2px solid var(--accent-secondary);
  outline-offset: 2px;
}

.brand-logo {
  display: block;
  height: clamp(24px, 3vw, 32px);
  width: auto;
  aspect-ratio: 486 / 246;
  object-fit: contain;
}

.nav-trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 44px;
  padding: 0 1rem;
  background: var(--surface);
  color: var(--text-primary);
  border: 1px solid var(--border);
  border-radius: 2px;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.nav-trigger:hover,
.nav-trigger.open {
  border-color: var(--accent-secondary);
  background: var(--surface-hover);
}

.nav-trigger:focus-visible {
  outline: 2px solid var(--accent-secondary);
  outline-offset: 2px;
}

.trigger-label {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  line-height: 1;
}

.trigger-bars {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  justify-content: center;
  width: 16px;
  height: 12px;
  gap: 5px;
}

.trigger-bars span {
  display: block;
  width: 100%;
  height: 1.5px;
  background: currentColor;
  transform-origin: center;
  transition:
    transform 0.22s ease,
    background-color 0.22s ease;
}

.nav-trigger.open .trigger-bars span:first-child {
  transform: translateY(3.25px) rotate(45deg);
}

.nav-trigger.open .trigger-bars span:last-child {
  transform: translateY(-3.25px) rotate(-45deg);
}

.nav-overlay {
  position: fixed;
  inset: 0;
  z-index: 66;
  padding-top: 70px;
  background-color: #000000;
  background-image:
    linear-gradient(rgba(147, 197, 253, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(147, 197, 253, 0.05) 1px, transparent 1px);
  background-size: 64px 64px;
  overflow-y: auto;
  pointer-events: none;
}

.nav-overlay.open {
  pointer-events: auto;
}

.overlay-grid {
  min-height: calc(100dvh - 70px);
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  align-items: center;
  gap: clamp(2rem, 5vw, 4.5rem);
  padding-top: 2rem;
  padding-bottom: 2.5rem;
}

.overlay-meta {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding-right: 1rem;
}

.overlay-glyph-wrap {
  width: 100%;
  max-width: 440px;
  height: clamp(140px, 22vw, 220px);
}

.overlay-glyph-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.overlay-school {
  margin: 0;
  font-size: 0.88rem;
  color: var(--text-muted);
}

.overlay-tagline {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  color: var(--accent-secondary);
}

.overlay-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--border);
}

.overlay-item {
  border-bottom: 1px solid var(--border);
}

.overlay-link {
  display: flex;
  align-items: center;
  gap: 1.25rem;
  min-height: 56px;
  padding: 0.85rem 0.75rem;
  color: var(--text-primary);
  text-decoration: none;
  border-left: 2px solid transparent;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.overlay-link:hover {
  background: rgba(147, 197, 253, 0.06);
  border-left-color: var(--accent-secondary);
  color: #ffffff;
}

.overlay-link:focus-visible {
  outline: 2px solid var(--accent-secondary);
  outline-offset: -2px;
}

.overlay-link.is-active {
  border-left-color: var(--accent-secondary);
  background: rgba(59, 130, 246, 0.12);
}

.overlay-index {
  flex-shrink: 0;
  min-width: 1.8rem;
  font-family: var(--font-mono);
  font-size: 0.76rem;
  color: var(--text-muted);
}

.overlay-link.is-active .overlay-index,
.overlay-link:hover .overlay-index {
  color: var(--accent-secondary);
}

.overlay-label {
  display: inline-block;
  font-size: clamp(1.1rem, 2.2vw, 1.5rem);
  font-weight: 600;
  letter-spacing: -0.01em;
}

@media (max-width: 820px) {
  .overlay-grid {
    grid-template-columns: 1fr;
    align-items: start;
    gap: 1.5rem;
    padding-top: 1.5rem;
  }

  .overlay-meta {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .navbar,
  .nav-trigger,
  .trigger-bars span,
  .overlay-link {
    transition: none;
  }
}
</style>
