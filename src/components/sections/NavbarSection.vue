<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { classInfo } from '@/data/classData'
import { isLowEndDevice, useGsapContext } from '@/composables/useGsapAnimations'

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

interface NavItem {
  label: string
  href: string
}

const navLinks: NavItem[] = [
  { label: 'Wali Kelas', href: '#wali-kelas' },
  { label: 'Home', href: '#hero' },
  { label: 'About Us', href: '#about' },
  { label: 'Info Kelas', href: '#info-kelas' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Acak Siswa / Kelompok', href: '#randomizer' },
  { label: 'Huda Esport', href: '#huda-esport' },
  { label: 'View Members', href: '#members' },
]

const navRef = ref<HTMLElement | null>(null)
const projectorRigRef = ref<HTMLElement | null>(null)
const screenSheetRef = ref<HTMLElement | null>(null)
const bottomDowelRef = ref<HTMLElement | null>(null)
const pullHandleRef = ref<HTMLElement | null>(null)

const isMenuOpen = ref(false)
const isDragging = ref(false)
const isPastHero = ref(false)
const isAboutActive = ref(false)
const hoveredHref = ref<string | null>(null)

const { gsap, initGsap } = useGsapContext(() => navRef.value)
const lowEnd = isLowEndDevice()

let prefersReduced = false
let progressProxy = { p: 0 }
let activeTween: gsap.core.Tween | null = null
let rowsRevealTriggered = false
let dragStartY = 0
let dragStartP = 0
let dragMoved = false
let suppressNextClick = false

const screenHeight = computed(() => {
  const el = screenSheetRef.value
  return el ? Math.max(260, el.scrollHeight) : 416
})

const applyScreenProgress = (p: number) => {
  const clamped = Math.max(0, Math.min(1, p))
  progressProxy.p = clamped
  const sheet = screenSheetRef.value
  const dowel = bottomDowelRef.value
  if (!sheet || !dowel) return

  const h = sheet.scrollHeight || 416
  const insetBottom = ((1 - clamped) * 100).toFixed(3)
  gsap.set(sheet, { clipPath: `inset(0 0 ${insetBottom}% 0)` })
  gsap.set(dowel, { y: clamped * h })
}

const resetRowsHidden = () => {
  const sheet = screenSheetRef.value
  if (!sheet) return
  rowsRevealTriggered = false
  const rows = sheet.querySelectorAll('.screen-link-row')
  gsap.set(rows, { opacity: prefersReduced || lowEnd ? 1 : 0, y: 0 })
}

const animateRowsIn = () => {
  if (rowsRevealTriggered) return
  rowsRevealTriggered = true
  const sheet = screenSheetRef.value
  if (!sheet) return
  const rows = sheet.querySelectorAll('.screen-link-row')
  if (prefersReduced || lowEnd) {
    gsap.set(rows, { opacity: 1, y: 0 })
    return
  }
  gsap.fromTo(
    rows,
    { opacity: 0, y: -8 },
    {
      opacity: 1,
      y: 0,
      duration: 0.24,
      stagger: 0.028,
      ease: 'power2.out',
      overwrite: 'auto',
      clearProps: 'transform,opacity',
    },
  )
}

const setScreenOpen = (open: boolean, animateRows = true) => {
  activeTween?.kill()
  isMenuOpen.value = open

  const target = open ? 1 : 0
  const duration = prefersReduced ? 0.01 : open ? 0.48 : 0.36
  const ease = open ? 'back.out(1.06)' : 'power3.inOut'

  if (open && animateRows && !rowsRevealTriggered && progressProxy.p < 0.7) {
    resetRowsHidden()
  }

  activeTween = gsap.to(progressProxy, {
    p: target,
    duration,
    ease,
    onUpdate: () => {
      applyScreenProgress(progressProxy.p)
      if (open && animateRows && !rowsRevealTriggered && progressProxy.p >= 0.7) {
        animateRowsIn()
      }
    },
    onComplete: () => {
      applyScreenProgress(target)
      if (open && animateRows && !rowsRevealTriggered) {
        animateRowsIn()
      }
      if (!open) {
        resetRowsHidden()
      }
      activeTween = null
    },
  })
}

const closeMenu = () => {
  if (progressProxy.p <= 0.01 && !isMenuOpen.value) return
  hoveredHref.value = null
  setScreenOpen(false, false)
}

const toggleMenu = () => {
  if (suppressNextClick) {
    suppressNextClick = false
    return
  }
  setScreenOpen(!isMenuOpen.value, true)
}

// Drag-to-unroll on the projector pull handle (also supports simple click)
const onHandlePointerDown = (e: PointerEvent) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return
  activeTween?.kill()

  isDragging.value = true
  dragMoved = false
  dragStartY = e.clientY
  dragStartP = progressProxy.p
  if (dragStartP < 0.15) {
    resetRowsHidden()
  }

  const handle = pullHandleRef.value
  handle?.setPointerCapture(e.pointerId)
}

const onHandlePointerMove = (e: PointerEvent) => {
  if (!isDragging.value) return
  const dy = e.clientY - dragStartY
  if (Math.abs(dy) > 5) dragMoved = true

  const h = screenHeight.value
  const nextP = Math.max(0, Math.min(1, dragStartP + dy / h))
  applyScreenProgress(nextP)
  isMenuOpen.value = nextP > 0.25

  if (nextP >= 0.72 && !rowsRevealTriggered) {
    animateRowsIn()
  }
}

const onHandlePointerUp = (e: PointerEvent) => {
  if (!isDragging.value) return
  isDragging.value = false

  const handle = pullHandleRef.value
  if (handle?.hasPointerCapture(e.pointerId)) {
    handle.releasePointerCapture(e.pointerId)
  }

  if (dragMoved) {
    suppressNextClick = true
    const shouldOpen =
      dragStartP < 0.5 ? progressProxy.p >= 0.2 : progressProxy.p >= 0.72
    setScreenOpen(shouldOpen, shouldOpen && !rowsRevealTriggered)
  }
}

const onRowHover = (href: string, enter: boolean, e: MouseEvent) => {
  hoveredHref.value = enter ? href : hoveredHref.value === href ? null : hoveredHref.value
  if (prefersReduced || lowEnd) return

  const row = e.currentTarget as HTMLElement | null
  if (!row) return
  const label = row.querySelector('.row-label')
  const arrow = row.querySelector('.row-arrow-pill')

  if (enter) {
    if (label) gsap.to(label, { x: 10, duration: 0.2, ease: 'power2.out', overwrite: 'auto' })
    if (arrow) {
      gsap.to(arrow, {
        scale: 1,
        opacity: 1,
        x: 0,
        duration: 0.22,
        ease: 'back.out(1.8)',
        overwrite: 'auto',
      })
    }
  } else {
    if (label) gsap.to(label, { x: 0, duration: 0.18, ease: 'power2.out', overwrite: 'auto' })
    if (arrow) {
      gsap.to(arrow, {
        scale: 0.6,
        opacity: 0,
        x: -6,
        duration: 0.16,
        ease: 'power2.in',
        overwrite: 'auto',
      })
    }
  }
}

const handleNavClick = (event: MouseEvent, href: string) => {
  closeMenu()
  if (href === '#members') {
    event.preventDefault()
    emit('openMembers')
  } else if (href === '#wali-kelas') {
    event.preventDefault()
    emit('openHomeroom')
  } else if (href === '#huda-esport') {
    event.preventDefault()
    emit('openHudaEsport')
  } else {
    event.preventDefault()
    if (href === '#hero') {
      emit('openHome', href)
    } else {
      emit('openSection', href)
    }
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
    isAboutActive.value = false
    return
  }

  isPastHero.value = window.scrollY > window.innerHeight * 0.75
  const aboutSection = document.getElementById('about')
  const viewportMiddle = window.innerHeight / 2
  isAboutActive.value = Boolean(
    aboutSection &&
      aboutSection.getBoundingClientRect().top <= viewportMiddle &&
      aboutSection.getBoundingClientRect().bottom >= viewportMiddle,
  )
}

const handleKeyDown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isMenuOpen.value) {
    closeMenu()
  }
}

const handleOutsidePointerDown = (e: PointerEvent) => {
  if (!isMenuOpen.value || isDragging.value) return
  const rig = projectorRigRef.value
  if (rig && e.target instanceof Node && !rig.contains(e.target)) {
    closeMenu()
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
  window.addEventListener('pointerdown', handleOutsidePointerDown)
  handleScroll()

  await nextTick()

  initGsap(() => {
    applyScreenProgress(0)
    gsap.from('.brand', {
      y: -20,
      opacity: 0,
      duration: 0.65,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    })
    gsap.from('.projector-housing, .projector-dowel-wrap', {
      y: -28,
      opacity: 0,
      duration: 0.7,
      ease: 'power3.out',
      clearProps: 'opacity',
    })
  })
})

onUnmounted(() => {
  activeTween?.kill()
  window.removeEventListener('scroll', handleScroll)
  window.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('pointerdown', handleOutsidePointerDown)
})
</script>

<template>
  <header
    ref="navRef"
    class="navbar"
    :class="{ 'past-hero': isPastHero, 'about-active': isAboutActive }"
  >
    <div class="container nav-inner">
      <a href="#hero" class="brand" @click="handleNavClick($event, '#hero')">
        <span class="brand-text">{{ classInfo.name }}</span>
      </a>
    </div>

    <!-- Top-Right Roller Projector Screen Navigation -->
    <div
      ref="projectorRigRef"
      class="projector-rig"
      :class="{ 'is-open': isMenuOpen, 'is-dragging': isDragging }"
    >
      <!-- Top Metallic Roller Housing -->
      <div class="projector-housing" aria-hidden="true">
        <span class="housing-cap housing-cap-left"></span>
        <div class="housing-body">
          <span class="housing-led" :class="{ active: isMenuOpen }"></span>
          <span class="housing-slot"></span>
        </div>
        <span class="housing-cap housing-cap-right"></span>
      </div>

      <!-- Unrolling Cartoon Projector Screen -->
      <nav
        id="main-navigation"
        ref="screenSheetRef"
        class="projector-screen"
        aria-label="Main navigation"
        :aria-hidden="!isMenuOpen"
      >
        <ul class="screen-link-list">
          <li v-for="link in navLinks" :key="link.href" class="screen-link-item">
            <a
              :href="link.href"
              class="screen-link-row"
              :class="{ 'is-active': isLinkActive(link.href) }"
              :tabindex="isMenuOpen ? 0 : -1"
              @mouseenter="onRowHover(link.href, true, $event)"
              @mouseleave="onRowHover(link.href, false, $event)"
              @click="handleNavClick($event, link.href)"
            >
              <span class="row-label">{{ link.label }}</span>

              <span class="row-arrow-pill" aria-hidden="true">
                &gt;&gt;
              </span>
            </a>
          </li>
        </ul>
      </nav>

      <!-- Weighted Bottom Dowel Rod + Attached Pull-Down Handle -->
      <div ref="bottomDowelRef" class="projector-dowel-wrap">
        <div class="dowel-bar" aria-hidden="true">
          <span class="dowel-tip"></span>
          <span class="dowel-rod"></span>
          <span class="dowel-tip"></span>
        </div>

        <button
          ref="pullHandleRef"
          type="button"
          class="pull-handle"
          :class="{ open: isMenuOpen, dragging: isDragging }"
          :aria-label="isMenuOpen ? 'Retract navigation screen' : 'Pull down navigation screen'"
          aria-controls="main-navigation"
          :aria-expanded="isMenuOpen"
          @pointerdown="onHandlePointerDown"
          @pointermove="onHandlePointerMove"
          @pointerup="onHandlePointerUp"
          @pointercancel="onHandlePointerUp"
          @click="toggleMenu"
        >
          <span class="pull-strap" aria-hidden="true"></span>
          <span class="pull-ring" aria-hidden="true"></span>
          <span class="pull-tag">{{ isMenuOpen ? 'ROLL UP' : 'PULL ME' }}</span>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.navbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 55;
  background: transparent;
  pointer-events: none;
}

.nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 70px;
}

.brand {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  font-weight: 700;
  font-size: 1.1rem;
  color: #ffffff;
  text-shadow: 0 2px 10px rgba(15, 23, 42, 0.35);
  transition:
    color 0.25s ease,
    text-shadow 0.25s ease;
}

.navbar.past-hero .brand {
  color: var(--text-primary);
  text-shadow: none;
}

.navbar.about-active .brand {
  color: #ffffff;
  text-shadow: 0 2px 10px rgba(15, 23, 42, 0.35);
}

/* Top-Right Roller Projector Rig */
.projector-rig {
  position: fixed;
  top: 0;
  right: 1.25rem;
  width: min(356px, calc(100vw - 1.5rem));
  z-index: 56;
  pointer-events: none;
}

.projector-rig.is-open {
  pointer-events: auto;
}

/* Cartoon Roller Casing at Top Edge */
.projector-housing {
  position: relative;
  z-index: 3;
  display: flex;
  align-items: stretch;
  height: 26px;
  pointer-events: auto;
  filter: drop-shadow(4px 4px 0 rgba(9, 13, 22, 0.75));
}

.housing-cap {
  width: 14px;
  background: #334155;
  border: 2.5px solid #090d16;
}

.housing-cap-left {
  border-radius: 0 0 0 8px;
}

.housing-cap-right {
  border-radius: 0 0 8px 0;
}

.housing-body {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0 0.7rem;
  background: #1e293b;
  border-top: 2px solid #475569;
  border-bottom: 2.5px solid #090d16;
}

.housing-led {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  border-radius: 50%;
  background: #64748b;
  border: 1.5px solid #090d16;
  transition:
    background-color 0.2s ease,
    transform 0.2s ease;
}

.housing-led.active {
  background: #38bdf8;
  transform: scale(1.15);
}

.housing-slot {
  flex: 1;
  height: 4px;
  border-radius: 999px;
  background: #090d16;
}

/* Flat Cartoon Off-White Projector Screen */
.projector-screen {
  position: relative;
  z-index: 2;
  margin: 0 8px;
  background: #fffdf7;
  border-left: 2.5px solid #090d16;
  border-right: 2.5px solid #090d16;
  box-shadow: 6px 6px 0 rgba(2, 132, 199, 0.45);
  clip-path: inset(0 0 100% 0);
  pointer-events: none;
  overflow: hidden;
}

.projector-rig.is-open .projector-screen {
  pointer-events: auto;
}

.screen-link-list {
  position: relative;
  z-index: 1;
  list-style: none;
  margin: 0;
  padding: 0.35rem 0.9rem;
}

.screen-link-item {
  border-bottom: 2px solid rgba(9, 13, 22, 0.16);
}

.screen-link-item:last-child {
  border-bottom: none;
}

.screen-link-row {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 0.42rem 2.25rem 0.42rem 0;
  color: #090d16;
  font-size: 0.96rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  text-decoration: none;
}

.screen-link-row.is-active {
  color: #075985;
}

.screen-link-row:focus-visible {
  outline: 2px solid #075985;
  outline-offset: -2px;
  border-radius: 4px;
}

.row-label {
  display: inline-block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  will-change: transform;
}

.row-arrow-pill {
  position: absolute;
  right: 0;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #38bdf8;
  color: #090d16;
  border: 2px solid #090d16;
  font-family: var(--font-mono);
  font-size: 0.66rem;
  font-weight: 900;
  letter-spacing: -0.06em;
  opacity: 0;
  transform: scale(0.6) translateX(-6px);
  pointer-events: none;
}

/* Cartoon Bottom Dowel Rod & Attached Pull-Me Handle */
.projector-dowel-wrap {
  position: absolute;
  top: 26px;
  left: 0;
  right: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  pointer-events: none;
}

.dowel-bar {
  width: 100%;
  height: 12px;
  display: flex;
  align-items: center;
  filter: drop-shadow(3px 3px 0 rgba(9, 13, 22, 0.7));
}

.dowel-tip {
  width: 12px;
  height: 12px;
  border-radius: 4px;
  background: #334155;
  border: 2.5px solid #090d16;
}

.dowel-rod {
  flex: 1;
  height: 8px;
  background: #e2e8f0;
  border-top: 2.5px solid #090d16;
  border-bottom: 2.5px solid #090d16;
}

.pull-handle {
  pointer-events: auto;
  min-width: 44px;
  min-height: 44px;
  margin-right: 12px;
  padding: 0 0 8px;
  border: 0;
  background: transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: grab;
  touch-action: none;
}

.pull-handle.dragging {
  cursor: grabbing;
}

.pull-strap {
  width: 4px;
  height: 9px;
  background: #090d16;
}

.pull-ring {
  width: 20px;
  height: 11px;
  border: 2.5px solid #090d16;
  border-radius: 999px;
  background: #38bdf8;
  transition: transform 0.16s ease;
}

.pull-tag {
  margin-top: -2px;
  padding: 0.28rem 0.65rem;
  border-radius: 7px;
  background: #fffdf7;
  color: #090d16;
  border: 2.5px solid #090d16;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  box-shadow: 3px 3px 0 #090d16;
  transition:
    background-color 0.16s ease,
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.pull-handle:hover .pull-tag {
  background: #38bdf8;
  transform: translate(1px, 2px);
  box-shadow: 2px 1px 0 #090d16;
}

.pull-handle:hover .pull-ring {
  transform: translateY(1px);
}

.pull-handle:focus-visible {
  outline: 2px solid #38bdf8;
  outline-offset: 4px;
  border-radius: 8px;
}

@media (max-width: 768px) {
  .projector-rig {
    right: 0.75rem;
    width: min(328px, calc(100vw - 1.5rem));
  }

  .screen-link-row {
    min-height: 44px;
    font-size: 0.88rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pull-tag,
  .pull-ring,
  .housing-led {
    transition: none;
  }
}
</style>
