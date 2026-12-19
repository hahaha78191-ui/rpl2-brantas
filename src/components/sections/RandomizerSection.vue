<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { specialIntroAbsens, students, type MemberTheme, type Student } from '@/data/classData'
import { ScrollSmoother } from 'gsap/ScrollSmoother'
import { animateOnScroll, isLowEndDevice, useGsapContext } from '@/composables/useGsapAnimations'
import GroupRandomizerSection from './GroupRandomizerSection.vue'
import MusicBeatBars from '../ui/MusicBeatBars.vue'
import {
  playExplosionSfx,
  playSpecialBacksound,
  stopCardMusic,
  stopSpecialBacksound,
} from '@/utils/specialAudio'
import nahidaDeco from '@/assets/spesialCard/nahida_comment_deco_transparent.png'
import nahidaCurious from '@/assets/spesialCard/nahida_curious.png'
import nahidaFists from '@/assets/spesialCard/nahida_fists.png'
import nahidaFloating from '@/assets/spesialCard/nahida_floating_transparent.png'
import nahidaWink from '@/assets/spesialCard/nahida_wink.png'

import tanganNahidaAtas from '@/components/intros/nikko/assets/tangan_nahida_atas.png'

import tanganNahidaBawah from '@/components/intros/nikko/assets/tangan_nahida_bawah.png'
import waifuIchika from '@/components/intros/raihaan/assets/ichika.png'
import waifuNino from '@/components/intros/raihaan/assets/nino.png'
import waifuMiko from '@/components/intros/raihaan/assets/miko.png'
import waifuYotsuba from '@/components/intros/raihaan/assets/yotsuba.png'
import waifuItsuki from '@/components/intros/raihaan/assets/itsuki.png'
import habibHoverPhoto from '@/components/intros/habib/assets/habibTwoSide.png'

const HabibBlackholeIntro = defineAsyncComponent(() => import('../intros/habib/HabibBlackholeIntro.vue'))
const ArlanNavalIntro = defineAsyncComponent(() => import('../intros/arlan/ArlanNavalIntro.vue'))
const MubarokMasterballIntro = defineAsyncComponent(() => import('../intros/mubarok/MubarokMasterballIntro.vue'))
const AnanditaMathIntro = defineAsyncComponent(() => import('../intros/anandita/AnanditaMathIntro.vue'))
const NikkoNahidaIntro = defineAsyncComponent(() => import('../intros/nikko/NikkoNahidaIntro.vue'))
const AfaMailboxIntro = defineAsyncComponent(() => import('../intros/afa/AfaMailboxIntro.vue'))
const FadhilSpiderverseIntro = defineAsyncComponent(() => import('../intros/fadhil/FadhilSpiderverseIntro.vue'))
const LukluulRoseIntro = defineAsyncComponent(() => import('../intros/lukluul/LukluulRoseIntro.vue'))
const NaznaSunflowerIntro = defineAsyncComponent(() => import('../intros/nazna/NaznaSunflowerIntro.vue'))
const ChoerulNukeIntro = defineAsyncComponent(() => import('../intros/choerul/ChoerulNukeIntro.vue'))
const WibianLightningIntro = defineAsyncComponent(() => import('../intros/wibian/WibianLightningIntro.vue'))
const AhmadLineFollowerIntro = defineAsyncComponent(() => import('../intros/ahmad/AhmadLineFollowerIntro.vue'))
const ArkanaBinocularIntro = defineAsyncComponent(() => import('../intros/arkana/ArkanaBinocularIntro.vue'))
const IndiShutdownIntro = defineAsyncComponent(() => import('../intros/indi/IndiShutdownIntro.vue'))
const RaihaanIsekaiIntro = defineAsyncComponent(() => import('../intros/raihaan/RaihaanIsekaiIntro.vue'))
const DesiEclipseIntro = defineAsyncComponent(() => import('../intros/desi/DesiEclipseIntro.vue'))
const FhirlySkincareIntro = defineAsyncComponent(() => import('../intros/fhirly/FhirlySkincareIntro.vue'))
const HannaMoneyIntro = defineAsyncComponent(() => import('../intros/hanna/HannaMoneyIntro.vue'))
const JennyBotanicalIntro = defineAsyncComponent(() => import('../intros/jenny/JennyBotanicalIntro.vue'))
const MeldaRoseRidgeIntro = defineAsyncComponent(() => import('../intros/melda/MeldaRoseRidgeIntro.vue'))
const GrendyRetroOsIntro = defineAsyncComponent(() => import('../GrendyRetroOsIntro.vue'))

// Jika previewStudent diisi, komponen hanya menampilkan animasi + kartu siswa tersebut
// (tombol "Special Card" di halaman Members), tanpa panel acak & mystery box.
const props = defineProps<{ previewStudent?: Student }>()
const emit = defineEmits<{ close: [] }>()

type RandomMode = 'student' | 'group'
const sectionRef = ref<HTMLElement | null>(null)
const { gsap, initGsap } = useGsapContext(() => sectionRef.value)
const lowEnd = isLowEndDevice()
const mode = ref<RandomMode>('student')

// Mode 1: Acak Siswa (Interactive Mystery Box + Tema Portofolio)
const noRepeat = ref(true)
const isRolling = ref(false)
const isSpecialIntro = ref(false)
const selectedBoxIndex = ref<number | null>(null)
const currentPick = ref<Student | null>(null)
const pendingWinner = ref<Student | null>(null)
const openingWinner = ref<Student | null>(null)
const pickedHistory = ref<Student[]>([])
const showWinnerBurst = ref(false)
const showWinnerModal = ref(false)
let rollTimer: number | null = null
let suspenseTimer: number | null = null

const getWinnerThemeVars = (t?: MemberTheme) => ({
  '--w-bg': t?.bg ?? '#0b101b',
  '--w-surface': t?.surface ?? '#111827',
  '--w-text': t?.text ?? '#f8fafc',
  '--w-muted': t?.muted ?? '#94a3b8',
  '--w-accent': t?.accent ?? '#38bdf8',
  '--w-accent-text': t?.accentText ?? '#ffffff',
  '--w-border': t?.border ?? 'rgba(56, 189, 248, 0.35)',
  '--w-ghost': t?.ghost ?? 'rgba(56, 189, 248, 0.14)',
})

const activeRevealStudent = computed(() => openingWinner.value ?? currentPick.value)
const isSpecialPortfolioWinner = computed(() => Boolean(currentPick.value?.portfolio))
const winnerDecor = computed(() => activeRevealStudent.value?.theme?.decor ?? 'minimal')
const winnerThemeVars = computed(() => getWinnerThemeVars(activeRevealStudent.value?.theme))

const remainingStudents = computed(() => {
  if (!noRepeat.value) return students
  const pickedAbsens = new Set(pickedHistory.value.map((s) => s.absen))
  return students.filter((s) => !pickedAbsens.has(s.absen))
})

const clearSpinTimers = () => {
  if (rollTimer !== null) {
    clearTimeout(rollTimer)
    rollTimer = null
  }
  if (suspenseTimer !== null) {
    clearTimeout(suspenseTimer)
    suspenseTimer = null
  }
}

const commitWinner = (winner: Student) => {
  currentPick.value = winner
  openingWinner.value = null
  if (noRepeat.value && !pickedHistory.value.some((s) => s.absen === winner.absen)) {
    pickedHistory.value = [winner, ...pickedHistory.value]
  }
  showWinnerBurst.value = true
  playExplosionSfx(0.75)
}

const finishSpecialIntro = () => {
  clearSpinTimers()
  stopSpecialBacksound()
  const winner = openingWinner.value ?? currentPick.value
  isSpecialIntro.value = false
  if (winner) {
    commitWinner(winner)
  }
}

// Jalankan animasi khusus (kalau punya) lalu tampilkan kartu pemenang
const startReveal = (winner: Student, delay: number) => {
  openingWinner.value = winner

  rollTimer = window.setTimeout(() => {
    selectedBoxIndex.value = null

    // Siswa tanpa animasi: langsung muncul kartu Selamat
    if (!specialIntroAbsens.has(winner.absen)) {
      commitWinner(winner)
      return
    }

    isSpecialIntro.value = true
    if (winner.absen !== 14) {
      playSpecialBacksound(winner.absen)
    }


  }, delay)
}

const openMysteryBox = (boxIndex: number) => {
  const winner = pendingWinner.value
  if (!winner || selectedBoxIndex.value !== null) return

  selectedBoxIndex.value = boxIndex
  isRolling.value = false
  pendingWinner.value = null
  startReveal(winner, specialIntroAbsens.has(winner.absen) ? 450 : 550)
}

const replayPreview = () => {
  if (!props.previewStudent) return
  clearSpinTimers()
  stopSpecialBacksound()
  stopCardMusic()
  currentPick.value = null
  showWinnerBurst.value = false
  showWinnerModal.value = true
  startReveal(props.previewStudent, 0)
}

const pickRandomStudent = () => {
  const pool = remainingStudents.value
  if (pool.length === 0) return

  const winner = pool[Math.floor(Math.random() * pool.length)] ?? students[0]
  if (!winner) return

  clearSpinTimers()
  stopSpecialBacksound()
  stopCardMusic()
  isRolling.value = true
  isSpecialIntro.value = false
  selectedBoxIndex.value = null
  pendingWinner.value = winner
  openingWinner.value = null
  showWinnerBurst.value = false
  showWinnerModal.value = true
}

const closeWinnerModal = () => {
  if (isSpecialIntro.value || selectedBoxIndex.value !== null) return
  stopSpecialBacksound()
  stopCardMusic()
  isRolling.value = false
  pendingWinner.value = null
  openingWinner.value = null
  showWinnerModal.value = false
  if (props.previewStudent) emit('close')
}

const resetStudentHistory = () => {
  clearSpinTimers()
  stopSpecialBacksound()
  stopCardMusic()
  isRolling.value = false
  isSpecialIntro.value = false
  selectedBoxIndex.value = null
  showWinnerBurst.value = false
  showWinnerModal.value = false
  pendingWinner.value = null
  openingWinner.value = null
  pickedHistory.value = []
  currentPick.value = null
}

onMounted(() => {
  if (props.previewStudent) {
    replayPreview()
    return
  }

  initGsap(() => {
    animateOnScroll('.randomizer-header', '.randomizer-header', { y: 24, duration: 0.55 })
    animateOnScroll('.student-panel', '.student-panel', { y: 28, duration: 0.6 })
  })
})

// ===========================================================================
// Two-Layer Image Liquid Blob Cursor Reveal (Special Card Habib #18)
// ===========================================================================
const habibCardFrameRef = ref<HTMLDivElement | null>(null)
const habibCardCanvasRef = ref<HTMLCanvasElement | null>(null)

interface HabibBlobNode {
  x: number
  y: number
  vx: number
  vy: number
  baseR: number
}

const habibCardBlobs: HabibBlobNode[] = [{ x: 0.5, y: 0.5, vx: 0, vy: 0, baseR: 93 }]
let habibLiquidTickerActive = false
let habibLiquidHovering = false
let habibPointerX = 0.5
let habibPointerY = 0.5
let habibRevealStrength = 0
let habibRevealImg: HTMLImageElement | null = null
let habibRevealLoaded = false
let habibOffCanvas: HTMLCanvasElement | null = null
let habibMainCtx: CanvasRenderingContext2D | null = null
let habibOffCtx: CanvasRenderingContext2D | null = null

const isHabibCardActive = computed(
  () => showWinnerModal.value && currentPick.value?.absen === 18,
)

function loadHabibCardRevealImage() {
  const src = habibHoverPhoto || currentPick.value?.photo || ''
  if (!src) {
    habibRevealImg = null
    habibRevealLoaded = false
    return
  }
  if (habibRevealImg && habibRevealImg.src === src && habibRevealLoaded) return
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    habibRevealImg = img
    habibRevealLoaded = true
  }
  img.src = src
}

function updateHabibCardPointerPos(e: PointerEvent) {
  const frame = habibCardFrameRef.value
  if (!frame) return
  const rect = frame.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  habibPointerX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  habibPointerY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
}

function onHabibCardPointerEnter(e: PointerEvent) {
  if (!isHabibCardActive.value) return
  updateHabibCardPointerPos(e)
  habibLiquidHovering = true
  for (const b of habibCardBlobs) {
    b.x = habibPointerX
    b.y = habibPointerY
    b.vx = 0
    b.vy = 0
  }
  startHabibLiquidLoop()
}

function onHabibCardPointerMove(e: PointerEvent) {
  if (!isHabibCardActive.value) return
  updateHabibCardPointerPos(e)
  habibLiquidHovering = true
  startHabibLiquidLoop()
}

function onHabibCardPointerLeave() {
  habibLiquidHovering = false
}

function renderHabibCardLiquidTick(timeSec: number) {
  const canvas = habibCardCanvasRef.value
  const frame = habibCardFrameRef.value
  if (!canvas || !frame || !isHabibCardActive.value) {
    stopHabibLiquidLoop()
    return
  }

  const rect = frame.getBoundingClientRect()
  const w = Math.max(1, Math.round(rect.width))
  const h = Math.max(1, Math.round(rect.height))
  const dpr = Math.min(window.devicePixelRatio || 1, lowEnd ? 1 : 2)
  const targetW = Math.round(w * dpr)
  const targetH = Math.round(h * dpr)

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
    habibMainCtx = null
  }
  if (!habibOffCanvas) {
    habibOffCanvas = document.createElement('canvas')
    habibOffCtx = null
  }
  if (habibOffCanvas.width !== targetW || habibOffCanvas.height !== targetH) {
    habibOffCanvas.width = targetW
    habibOffCanvas.height = targetH
    habibOffCtx = null
  }

  const ctx = habibMainCtx ?? canvas.getContext('2d')
  const oCtx = habibOffCtx ?? habibOffCanvas.getContext('2d')
  if (!ctx || !oCtx) {
    stopHabibLiquidLoop()
    return
  }
  habibMainCtx = ctx
  habibOffCtx = oCtx

  const targetStrength = habibLiquidHovering ? 1 : 0
  habibRevealStrength += (targetStrength - habibRevealStrength) * (habibLiquidHovering ? 0.16 : 0.09)

  for (let i = 0; i < habibCardBlobs.length; i++) {
    const b = habibCardBlobs[i]
    if (!b) continue
    const targetX = i === 0 ? habibPointerX : (habibCardBlobs[i - 1]?.x ?? habibPointerX)
    const targetY = i === 0 ? habibPointerY : (habibCardBlobs[i - 1]?.y ?? habibPointerY)
    const follow = i === 0 ? 0.26 : Math.max(0.11, 0.23 - i * 0.022)
    const nx = b.x + (targetX - b.x) * follow
    const ny = b.y + (targetY - b.y) * follow
    b.vx = nx - b.x
    b.vy = ny - b.y
    b.x = nx
    b.y = ny
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, targetW, targetH)

  if (
    habibRevealStrength > 0.01 &&
    habibRevealImg &&
    habibRevealLoaded &&
    habibRevealImg.naturalWidth > 0
  ) {
    oCtx.setTransform(1, 0, 0, 1, 0, 0)
    oCtx.globalCompositeOperation = 'source-over'
    oCtx.clearRect(0, 0, targetW, targetH)
    oCtx.scale(dpr, dpr)

    const imgRatio = habibRevealImg.naturalWidth / habibRevealImg.naturalHeight
    const boxRatio = w / h
    let drawW = w
    let drawH = h
    if (imgRatio > boxRatio) {
      drawH = h
      drawW = h * imgRatio
    } else {
      drawW = w
      drawH = w / imgRatio
    }
    const drawX = (w - drawW) * 0.5
    const drawY = 0

    oCtx.drawImage(habibRevealImg, drawX, drawY, drawW, drawH)

    oCtx.globalCompositeOperation = 'destination-in'
    for (let i = 0; i < habibCardBlobs.length; i++) {
      const b = habibCardBlobs[i]
      if (!b) continue
      const cx = b.x * w
      const cy = b.y * h
      const wobble = 1 + 0.11 * Math.sin(timeSec * 5.5 + i * 1.45)
      const speedStretch = 1 + Math.min(0.28, Math.hypot(b.vx, b.vy) * 4.5)
      const r = b.baseR * wobble * speedStretch * habibRevealStrength
      if (r <= 1) continue

      const grad = oCtx.createRadialGradient(cx, cy, r * 0.14, cx, cy, r)
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
      grad.addColorStop(0.42, 'rgba(255, 255, 255, 0.88)')
      grad.addColorStop(0.72, 'rgba(255, 255, 255, 0.34)')
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)')

      oCtx.fillStyle = grad
      oCtx.beginPath()
      oCtx.arc(cx, cy, r, 0, Math.PI * 2)
      oCtx.fill()
    }
    oCtx.globalCompositeOperation = 'source-over'

    ctx.drawImage(habibOffCanvas, 0, 0)
  }

  if (!habibLiquidHovering && habibRevealStrength <= 0.01) {
    stopHabibLiquidLoop()
  }
}

function startHabibLiquidLoop() {
  if (!habibLiquidTickerActive && isHabibCardActive.value) {
    habibLiquidTickerActive = true
    gsap.ticker.add(renderHabibCardLiquidTick)
  }
}

function stopHabibLiquidLoop() {
  if (habibLiquidTickerActive) {
    gsap.ticker.remove(renderHabibCardLiquidTick)
    habibLiquidTickerActive = false
  }
  habibLiquidHovering = false
  habibRevealStrength = 0
}

function releaseHabibLiquidBuffers() {
  if (habibOffCanvas) {
    habibOffCanvas.width = 0
    habibOffCanvas.height = 0
    habibOffCanvas = null
  }
  habibOffCtx = null
  habibMainCtx = null
  if (habibCardCanvasRef.value) {
    habibCardCanvasRef.value.width = 0
    habibCardCanvasRef.value.height = 0
  }
}

watch(isHabibCardActive, (active) => {
  stopHabibLiquidLoop()
  if (active) {
    loadHabibCardRevealImage()
  } else {
    habibRevealImg = null
    habibRevealLoaded = false
    releaseHabibLiquidBuffers()
  }
})

watch(showWinnerModal, (open) => {
  ScrollSmoother.get()?.paused(open)
  if (typeof document !== 'undefined') {
    document.body.style.overflow = open ? 'hidden' : ''
  }
})

onUnmounted(() => {
  clearSpinTimers()
  stopSpecialBacksound()
  stopCardMusic()
  stopHabibLiquidLoop()
  releaseHabibLiquidBuffers()
  ScrollSmoother.get()?.paused(false)
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<template>
  <section
    v-if="!previewStudent"
    id="randomizer"
    ref="sectionRef"
    class="section randomizer-section"
  >
    <div class="container">
      <div class="section-header randomizer-header">
        <div class="randomizer-heading-row">
          <div>
            <span class="section-tag">Class Tools</span>
            <h2>Acak Siswa &amp; Kelompok</h2>
            <p>
              Pilih siswa secara acak atau bagi kelompok otomatis dari {{ students.length }} siswa
              XI RPL 2.
            </p>
          </div>

          <div class="mode-tabs" role="tablist" aria-label="Pilih mode pengacakan">
            <button
              type="button"
              role="tab"
              :aria-selected="mode === 'student'"
              class="mode-tab"
              :class="{ active: mode === 'student' }"
              @click="mode = 'student'"
            >
              Acak Siswa
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="mode === 'group'"
              class="mode-tab"
              :class="{ active: mode === 'group' }"
              @click="mode = 'group'"
            >
              Acak Kelompok
            </button>
          </div>
        </div>
      </div>

      <!-- Panel Acak Siswa -->
      <div v-if="mode === 'student'" class="card randomizer-panel student-panel">
        <div class="student-stage">
          <!-- Ringkasan Terpilih Terakhir -->
          <div class="student-result-card" :class="{ empty: !currentPick, burst: showWinnerBurst }">
            <template v-if="currentPick">
              <div class="picked-avatar-wrap">
                <img
                  :src="currentPick.photo"
                  :alt="currentPick.name"
                  decoding="async"
                  class="picked-avatar"
                />
              </div>
              <div class="picked-info">
                <span class="picked-badge">
                  TERPILIH TERAKHIR · ABSEN {{ String(currentPick.displayAbsen).padStart(2, '0') }}
                </span>
                <h3>{{ currentPick.name }}</h3>
                <p class="picked-role">{{ currentPick.nickname }} · {{ currentPick.role }}</p>
              </div>
              <button
                type="button"
                class="btn-secondary-action open-spotlight-btn"
                @click="showWinnerModal = true"
              >
                Perbesar Kartu
              </button>
            </template>
            <template v-else>
              <div class="empty-state">
                <p>Klik tombol <strong>Buka Mystery Box</strong> untuk memilih 1 kotak misteri.</p>
              </div>
            </template>
          </div>

          <div class="student-actions">
            <button
              type="button"
              class="btn-primary-action"
              :disabled="remainingStudents.length === 0"
              @click="pickRandomStudent"
            >
              {{ remainingStudents.length === 0 ? 'Semua Siswa Terpilih' : 'Buka Mystery Box' }}
            </button>

            <button
              v-if="pickedHistory.length > 0"
              type="button"
              class="btn-secondary-action"
              @click="resetStudentHistory"
            >
              Reset ({{ pickedHistory.length }})
            </button>

            <label class="repeat-toggle">
              <input v-model="noRepeat" type="checkbox" />
              <span>Jangan ulangi siswa terpilih</span>
            </label>
          </div>
        </div>

        <div v-if="pickedHistory.length > 0" class="history-bar">
          <span class="history-label">
            Terpilih ({{ pickedHistory.length }}/{{ students.length }}):
          </span>
          <div class="history-chips">
            <span v-for="s in pickedHistory" :key="s.absen" class="history-chip">
              <img :src="s.photo" :alt="s.nickname" decoding="async" class="history-chip-avatar" />
              <span>/{{ s.displayAbsen }} {{ s.nickname }}</span>
            </span>
          </div>
        </div>
      </div>

      <GroupRandomizerSection v-else />
    </div>
  </section>

    <!-- Modal Besar Roulette Slow-Mo + Selamat & Spotlight Siswa sesuai Tema Portofolio -->
    <Teleport to="body">
      <div
        v-if="showWinnerModal"
        class="winner-modal-backdrop"
        :class="{ 'is-fullpage-intro': isSpecialIntro }"
        role="dialog"
        aria-modal="true"
        :aria-label="isRolling ? 'Mengacak siswa' : `Selamat ${currentPick?.name ?? ''}`"
        @click.self="closeWinnerModal"
      >
        <!-- FASE 1: PILIH SALAH SATU MYSTERY BOX -->
        <div
          v-if="isRolling || selectedBoxIndex !== null"
          class="winner-modal-card winner-rolling-card"
        >
          <div class="rolling-head">
            <span class="rolling-pill">MYSTERY BOX XI RPL 2</span>
            <h3>
              {{
                selectedBoxIndex !== null
                  ? 'Membuka Mystery Box...'
                  : 'Pilih 1 Mystery Box untuk Dibuka'
              }}
            </h3>
          </div>

          <div class="mystery-boxes-grid">
            <button
              v-for="boxNum in 3"
              :key="boxNum"
              type="button"
              class="mystery-pick-box"
              :class="{
                'is-picked': selectedBoxIndex === boxNum - 1,
                'is-dimmed': selectedBoxIndex !== null && selectedBoxIndex !== boxNum - 1,
              }"
              :disabled="selectedBoxIndex !== null"
              @click="openMysteryBox(boxNum - 1)"
            >
              <div class="mystery-box-cube mystery-box-cube-sm">
                <span class="mystery-box-lid"></span>
                <span class="mystery-box-q">?</span>
              </div>
              <span class="mystery-box-title">BOX 0{{ boxNum }}</span>
            </button>
          </div>
        </div>

        <!-- FASE 2A: KHUSUS GRENDY (ERROR -> WINDOWS) & HABIB (BLACKHOLE) -->
        <div
          v-else-if="isSpecialIntro && openingWinner"
          class="winner-modal-card special-welcome-card"
          :class="[
            `winner-decor-${winnerDecor}`,
            {

              'habib-blackhole-mode': openingWinner.absen === 18,
            },
          ]"
          :style="winnerThemeVars"
        >
          <template v-if="openingWinner.absen === 18">
            <HabibBlackholeIntro :student="openingWinner" @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 8">
            <ArlanNavalIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 27">
            <MubarokMasterballIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 5">
            <AnanditaMathIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 7">
            <ArkanaBinocularIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 15">
            <NikkoNahidaIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 1">
            <AfaMailboxIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 2">
            <AhmadLineFollowerIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 14">
            <FadhilSpiderverseIntro :student="openingWinner" @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 24">
            <LukluulRoseIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 28">
            <NaznaSunflowerIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 11">
            <ChoerulNukeIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 36">
            <WibianLightningIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 20">
            <IndiShutdownIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 32">
            <RaihaanIsekaiIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 12">
            <DesiEclipseIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 16">
            <FhirlySkincareIntro
              :image-src="openingWinner.photo"
              :full-name="openingWinner.name"
              @complete="finishSpecialIntro"
            />
          </template>

          <template v-else-if="openingWinner.absen === 19">
            <HannaMoneyIntro
              :image-src="openingWinner.photo"
              :full-name="openingWinner.name"
              @complete="finishSpecialIntro"
            />
          </template>

          <template v-else-if="openingWinner.absen === 21">
            <JennyBotanicalIntro
              :image-src="openingWinner.photo"
              :full-name="openingWinner.name"
              @complete="finishSpecialIntro"
            />
          </template>

          <template v-else-if="openingWinner.absen === 17">
            <GrendyRetroOsIntro @complete="finishSpecialIntro" />
          </template>

          <template v-else-if="openingWinner.absen === 26">
            <MeldaRoseRidgeIntro @complete="finishSpecialIntro" />
          </template>
        </div>

        <!-- FASE 2B: HASIL TERPILIH SESUAI TEMA PORTOFOLIO SISWA -->
        <div
          v-else-if="currentPick"
          class="winner-modal-card"
          :class="[
            `winner-decor-${winnerDecor}`,
            {
              'has-portfolio-special': isSpecialPortfolioWinner,
              'has-nikko-card': currentPick.absen === 15,
              'has-fadhil-glitch': currentPick.absen === 14,
              'has-raihaan-card': currentPick.absen === 32,
              'has-ahmad-racing': currentPick.absen === 2,
              'has-anandita-moon': currentPick.absen === 5,
              'has-habib-card': currentPick.absen === 18,
              'has-grendy-win31': currentPick.absen === 17,
              'has-melda-rose-ridge': currentPick.absen === 26,
            },
          ]"
          :style="winnerThemeVars"
        >
          <!-- Ornamen Bulan, Gagak & Mawar Hitam Khusus Anandita (#05) -->
          <template v-if="currentPick.absen === 5">
            <div class="anandita-moon-ornaments" aria-hidden="true">
              <svg class="am-moon-svg" viewBox="0 0 180 180" fill="none">
                <defs>
                  <radialGradient id="cardMoonGrad" cx="38%" cy="34%" r="65%">
                    <stop offset="0%" stop-color="#f8fafc" />
                    <stop offset="60%" stop-color="#cbd5e1" />
                    <stop offset="100%" stop-color="#64748b" />
                  </radialGradient>
                  <mask id="cardCrescentMask">
                    <rect width="180" height="180" fill="black" />
                    <circle cx="90" cy="90" r="62" fill="white" />
                    <circle cx="110" cy="76" r="52" fill="black" />
                  </mask>
                </defs>
                <circle cx="90" cy="90" r="62" fill="url(#cardMoonGrad)" opacity="0.14" />
                <g mask="url(#cardCrescentMask)">
                  <circle cx="90" cy="90" r="62" fill="url(#cardMoonGrad)" />
                  <circle cx="60" cy="76" r="9" fill="#94a3b8" opacity="0.28" />
                  <circle cx="72" cy="116" r="12" fill="#64748b" opacity="0.25" />
                </g>
                <path
                  d="M90 10 L92 20 L102 22 L92 24 L90 34 L88 24 L78 22 L88 20 Z"
                  fill="#f8fafc"
                  opacity="0.9"
                />
              </svg>

              <svg class="am-rose-svg" viewBox="0 0 160 140" fill="none">
                <path
                  d="M80 112 C56 104, 24 88, 12 66 C36 68, 60 80, 80 104 Z"
                  fill="#27272a"
                  stroke="#e4e4e7"
                  stroke-width="1.4"
                />
                <path
                  d="M80 112 C104 104, 136 88, 148 66 C124 68, 100 80, 80 104 Z"
                  fill="#27272a"
                  stroke="#e4e4e7"
                  stroke-width="1.4"
                />
                <path
                  d="M80 108 C50 92, 30 66, 28 38 C52 52, 68 74, 80 102 Z"
                  fill="#3f3f46"
                  stroke="#e4e4e7"
                  stroke-width="1.4"
                />
                <path
                  d="M80 108 C110 92, 130 66, 132 38 C108 52, 92 74, 80 102 Z"
                  fill="#3f3f46"
                  stroke="#e4e4e7"
                  stroke-width="1.4"
                />
                <path
                  d="M80 106 C56 84, 48 56, 54 28 C70 46, 76 72, 80 102 Z"
                  fill="#52525b"
                  stroke="#f4f4f5"
                  stroke-width="1.3"
                />
                <path
                  d="M80 106 C104 84, 112 56, 106 28 C90 46, 84 72, 80 102 Z"
                  fill="#52525b"
                  stroke="#f4f4f5"
                  stroke-width="1.3"
                />
                <path
                  d="M80 106 C66 80, 66 48, 80 20 C94 48, 94 80, 80 106 Z"
                  fill="#09090b"
                  stroke="#f8fafc"
                  stroke-width="1.5"
                />
              </svg>

              <svg class="am-crow-svg" viewBox="0 0 140 90" fill="none">
                <path
                  d="M36 52 C50 38, 76 36, 94 42 C102 35, 112 34, 120 39 L134 43 L118 48 C112 56, 98 62, 78 64 C60 65, 44 60, 36 52 Z"
                  fill="#09090b"
                  stroke="#e2e8f0"
                  stroke-width="1.5"
                />
                <path
                  d="M70 46 C58 14, 30 6, 12 20 C32 24, 50 36, 62 50 Z"
                  fill="#18181b"
                  stroke="#cbd5e1"
                  stroke-width="1.4"
                />
                <circle cx="111" cy="41" r="1.8" fill="#f8fafc" />
              </svg>

              <span class="am-star am-star-1">✦</span>
              <span class="am-star am-star-2">✦</span>
              <span class="am-star am-star-3">✦</span>
            </div>
          </template>

          <!-- Ornamen Balapan Khusus Ahmad (#02) -->
          <template v-if="currentPick.absen === 2">
            <div class="ahmad-racing-ornaments" aria-hidden="true">
              <span class="ar-checkered-top"></span>
              <span class="ar-checkered-bottom"></span>
              <span class="ar-stripe ar-stripe-left"></span>
              <span class="ar-stripe ar-stripe-right"></span>
              <span class="ar-race-badge">🏁 V:138 · RACE SPEC</span>
            </div>
          </template>
          <!-- Efek Glitch Pinggir Kartu Khusus Fadhil (#14) -->
          <template v-if="currentPick.absen === 14">
            <div class="fadhil-edge-glitches" aria-hidden="true">
              <span class="fg-bar fg-top-left"></span>
              <span class="fg-bar fg-top-right"></span>
              <span class="fg-bar fg-left"></span>
              <span class="fg-bar fg-right"></span>
              <span class="fg-bar fg-bottom"></span>
            </div>
          </template>
          <!-- Ornamen & Tangan Anime L-Shape Khusus Nikko (#15) -->
          <template v-if="currentPick.absen === 15">
            <div class="nikko-ornaments-layer" aria-hidden="true">
              <!-- Tangan kiri-atas bentuk L (jempol & telunjuk membingkai) -->
              <img :src="tanganNahidaAtas" alt="" class="anime-hand-l anime-hand-tl" />
              <img :src="tanganNahidaBawah" alt="" class="anime-hand-l anime-hand-br" />

              <!-- Berbagai ornamen dari src/assets/spesialCard -->
              <img :src="nahidaDeco" alt="" class="nikko-orn nikko-orn-deco" />
              <img :src="nahidaFloating" alt="" class="nikko-orn nikko-orn-floating" />
              <img :src="nahidaWink" alt="" class="nikko-orn nikko-orn-wink" />
              <img :src="nahidaCurious" alt="" class="nikko-orn nikko-orn-curious" />
              <img :src="nahidaFists" alt="" class="nikko-orn nikko-orn-fists" />
            </div>
          </template>
          <!-- Ornamen Langit Malam, Konstelasi V & Siluet Kota Khusus Habib (#18) -->
          <template v-if="currentPick.absen === 18">
            <div class="habib-card-ornaments" aria-hidden="true">
              <svg class="hc-sky-svg" viewBox="0 0 760 540" preserveAspectRatio="xMidYMid slice" fill="none">
                <g fill="#F8FAFC" opacity="0.65">
                  <circle cx="72" cy="58" r="1.4" />
                  <circle cx="154" cy="112" r="1.1" fill="#CFE5FF" />
                  <circle cx="235" cy="46" r="1.7" fill="#FDE68A" />
                  <circle cx="530" cy="52" r="1.5" fill="#CFE5FF" />
                  <circle cx="624" cy="98" r="1.3" />
                  <circle cx="690" cy="64" r="1.8" fill="#FDE68A" />
                  <circle cx="110" cy="210" r="1.2" />
                  <circle cx="660" cy="220" r="1.2" fill="#FFE7C4" />
                </g>
                <g opacity="0.45">
                  <path d="M295 44 L336 68 L380 112 L424 68 L465 44" stroke="#93C5FD" stroke-width="1.3" />
                  <circle cx="295" cy="44" r="2.2" fill="#E0F2FE" />
                  <circle cx="336" cy="68" r="2" fill="#E0F2FE" />
                  <circle cx="380" cy="112" r="2.6" fill="#FDE68A" />
                  <circle cx="424" cy="68" r="2" fill="#E0F2FE" />
                  <circle cx="465" cy="44" r="2.2" fill="#E0F2FE" />
                </g>
                <g fill="#0A101E" opacity="0.55">
                  <rect x="0" y="425" width="76" height="115" />
                  <rect x="86" y="450" width="68" height="90" />
                  <rect x="604" y="446" width="72" height="94" />
                  <rect x="684" y="420" width="76" height="120" />
                </g>
              </svg>
            </div>
          </template>

          <!-- Ornamen Rose Ridge Khusus Melda (#26) -->
          <template v-if="currentPick.absen === 26">
            <div class="melda-ridge-ornaments" aria-hidden="true">
              <svg class="mr-topo-svg" viewBox="0 0 240 240" fill="none">
                <circle cx="170" cy="64" r="24" stroke="rgba(255, 77, 141, 0.35)" stroke-width="1.3" />
                <circle cx="170" cy="64" r="46" stroke="rgba(249, 180, 203, 0.25)" stroke-width="1.1" />
                <circle cx="170" cy="64" r="70" stroke="rgba(255, 77, 141, 0.18)" stroke-width="1" stroke-dasharray="4 6" />
                <circle cx="170" cy="64" r="96" stroke="rgba(249, 180, 203, 0.12)" stroke-width="1" />
                <path
                  d="M42 40 A14 14 0 1 0 54 62 A12 12 0 1 1 42 40 Z"
                  fill="#fff9fb"
                  opacity="0.82"
                />
              </svg>
              <svg class="mr-ridge-svg" viewBox="0 0 800 120" preserveAspectRatio="none" fill="none">
                <path
                  d="M0 120 L0 88 L95 62 L185 84 L295 46 L410 74 L525 38 L645 68 L740 44 L800 64 L800 120 Z"
                  fill="rgba(74, 30, 62, 0.55)"
                />
                <path
                  d="M0 120 L0 98 L120 76 L245 96 L365 64 L490 92 L610 58 L715 84 L800 72 L800 120 Z"
                  fill="rgba(29, 12, 27, 0.85)"
                  stroke="rgba(249, 180, 203, 0.36)"
                  stroke-width="1.4"
                />
              </svg>
              <span class="mr-elev-badge">ROSE RIDGE · 3,142m</span>
            </div>
          </template>

          <!-- Efek Dekorasi Tema Portofolio Siswa -->
          <div class="winner-decor-layer" aria-hidden="true">
            <template v-if="winnerDecor === 'cosmic' && currentPick.absen !== 18">
              <span class="w-orb w-orb-1"></span>
              <span class="w-orb w-orb-2"></span>
            </template>
            <template v-else-if="winnerDecor === 'grid'">
              <span class="w-grid-lines"></span>
              <span class="w-corner w-corner-tl"></span>
              <span class="w-corner w-corner-br"></span>
            </template>
            <template v-else-if="winnerDecor === 'retro'">
              <div class="w-retro-bar">
                <span>C:\XI_RPL_2\{{ currentPick.nickname.toUpperCase() }}.EXE</span>
                <span>_ □ ×</span>
              </div>
            </template>
            <template v-else-if="winnerDecor === 'terminal'">
              <span class="w-term-bracket w-term-left">[</span>
              <span class="w-term-bracket w-term-right">]</span>
            </template>
            <template v-else-if="winnerDecor === 'editorial'">
              <span class="w-editorial-ring"></span>
            </template>
            <template v-else-if="winnerDecor === 'neobrutal'">
              <span class="w-neo-block"></span>
            </template>
          </div>

          <!-- Confetti Sparkles -->
          <div class="winner-confetti" aria-hidden="true">
            <span v-for="n in 12" :key="n" class="confetti-dot" :class="`c-${n}`"></span>
          </div>

          <!-- Chrome Windows 3.1 Khusus Grendy (#17): Titlebar + Menu Bar -->
          <div v-if="currentPick.absen === 17" class="grendy-win31-chrome">
            <div class="grendy-win31-titlebar">
              <span class="gw31-ctrl-box" aria-hidden="true"></span>
              <span class="gw31-title">PORTRAIT.TXT - [GRENDY]</span>
              <div class="gw31-sys-btns">
                <span class="gw31-sys-btn" aria-hidden="true">▼</span>
                <span class="gw31-sys-btn" aria-hidden="true">▲</span>
                <button
                  type="button"
                  class="gw31-sys-btn gw31-close-btn"
                  aria-label="Tutup"
                  @click="closeWinnerModal"
                >
                  ×
                </button>
              </div>
            </div>
            <div class="grendy-win31-menubar" aria-hidden="true">
              <span><u>F</u>ile</span>
              <span><u>E</u>dit</span>
              <span><u>V</u>iew</span>
              <span><u>H</u>elp</span>
            </div>
          </div>

          <button
            v-else
            type="button"
            class="winner-close-btn"
            aria-label="Tutup"
            @click="closeWinnerModal"
          >
            ×
          </button>

          <!-- Layout Khusus Raihaan (#32): Di Tengah-Tengah 5 Waifu -->
          <div v-if="currentPick.absen === 32" class="raihaan-center-layout">
            <div class="raihaan-waifu-stage">
              <div class="waifu-slot waifu-slot-1 tier-outer from-top">
                <img :src="waifuNino" alt="Nino" decoding="async" class="waifu-char" />
              </div>
              <div class="waifu-slot waifu-slot-2 tier-mid from-bottom">
                <img :src="waifuYotsuba" alt="Yotsuba" decoding="async" class="waifu-char" />
              </div>
              <div class="waifu-slot waifu-slot-3 tier-center from-top">
                <img :src="waifuMiko" alt="Miko" decoding="async" class="waifu-char" />
              </div>
              <div class="raihaan-hero-portrait">
                <img
                  :src="currentPick.photo"
                  :alt="currentPick.name"
                  decoding="async"
                  class="winner-portrait-img"
                />
              </div>
              <div class="waifu-slot waifu-slot-4 tier-mid from-bottom">
                <img :src="waifuIchika" alt="Ichika" decoding="async" class="waifu-char" />
              </div>
              <div class="waifu-slot waifu-slot-5 tier-outer from-top">
                <img :src="waifuItsuki" alt="Itsuki" decoding="async" class="waifu-char" />
              </div>
            </div>

            <div class="raihaan-details">
              <div class="winner-pills-row">
                <span class="winner-congrats-pill">
                  {{ previewStudent ? 'SPECIAL CARD' : 'SELAMAT! KAMU TERPILIH' }}
                </span>
                <span v-if="isSpecialPortfolioWinner" class="winner-special-pill">
                  SPECIAL PORTFOLIO
                </span>
              </div>
              <span class="winner-absen-tag">
                ABSEN {{ String(currentPick.displayAbsen).padStart(2, '0') }} ·
                {{ currentPick.nickname }}
              </span>
              <h2 class="winner-fullname">{{ currentPick.name }}</h2>
              <p class="winner-role-line">{{ currentPick.role }}</p>

              <p v-if="currentPick.theme?.signature" class="winner-signature">
                “{{ currentPick.theme.signature }}”
              </p>

              <div v-if="currentPick.theme?.tags?.length" class="winner-tags">
                <span v-for="tag in currentPick.theme.tags" :key="tag" class="winner-tag-chip">
                  {{ tag }}
                </span>
              </div>

              <div class="winner-modal-actions">
                <button
                  type="button"
                  class="winner-btn-primary"
                  :disabled="!previewStudent && remainingStudents.length === 0"
                  @click="previewStudent ? replayPreview() : pickRandomStudent()"
                >
                  {{ previewStudent ? 'Putar Ulang' : 'Acak Lagi' }}
                </button>
                <a
                  v-if="currentPick.portfolio"
                  :href="currentPick.portfolio"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="winner-btn-secondary"
                >
                  Lihat Portofolio
                </a>
                <button type="button" class="winner-btn-secondary" @click="closeWinnerModal">
                  Tutup
                </button>
              </div>
            </div>
          </div>

          <!-- Layout Khusus Habib (#18): Gambar di Tengah + Two Images Mouse Follower Mask Reveal -->
          <div v-else-if="currentPick.absen === 18" class="habib-center-layout">
            <div
              ref="habibCardFrameRef"
              class="habib-card-portrait-frame"
              @pointerenter="onHabibCardPointerEnter"
              @pointerdown="onHabibCardPointerEnter"
              @pointermove="onHabibCardPointerMove"
              @pointerleave="onHabibCardPointerLeave"
            >
              <img
                :src="currentPick.photo"
                :alt="currentPick.name"
                decoding="async"
                class="winner-portrait-img"
              />
              <canvas
                ref="habibCardCanvasRef"
                class="habib-card-liquid-canvas"
                aria-hidden="true"
              />
            </div>

            <div class="habib-card-details">
              <div class="winner-pills-row">
                <span class="winner-congrats-pill">
                  {{ previewStudent ? 'SPECIAL CARD' : 'SELAMAT! KAMU TERPILIH' }}
                </span>
                <span v-if="isSpecialPortfolioWinner" class="winner-special-pill">
                  SPECIAL PORTFOLIO
                </span>
              </div>
              <span class="winner-absen-tag">
                ABSEN {{ String(currentPick.displayAbsen).padStart(2, '0') }} ·
                {{ currentPick.nickname }}
              </span>
              <h2 class="winner-fullname">{{ currentPick.name }}</h2>
              <p class="winner-role-line">{{ currentPick.role }}</p>

              <p v-if="currentPick.theme?.signature" class="winner-signature">
                “{{ currentPick.theme.signature }}”
              </p>

              <div v-if="currentPick.theme?.tags?.length" class="winner-tags">
                <span v-for="tag in currentPick.theme.tags" :key="tag" class="winner-tag-chip">
                  {{ tag }}
                </span>
              </div>

              <div class="winner-modal-actions">
                <button
                  type="button"
                  class="winner-btn-primary"
                  :disabled="!previewStudent && remainingStudents.length === 0"
                  @click="previewStudent ? replayPreview() : pickRandomStudent()"
                >
                  {{ previewStudent ? 'Putar Ulang' : 'Acak Lagi' }}
                </button>
                <a
                  v-if="currentPick.portfolio"
                  :href="currentPick.portfolio"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="winner-btn-secondary"
                >
                  Lihat Portofolio
                </a>
                <button type="button" class="winner-btn-secondary" @click="closeWinnerModal">
                  Tutup
                </button>
              </div>
            </div>
          </div>

          <div v-else class="winner-modal-content">
            <div class="winner-portrait-box">
              <img
                :src="currentPick.photo"
                :alt="currentPick.name"
                decoding="async"
                class="winner-portrait-img"
              />
              <span v-if="currentPick.absen === 17" class="gw31-crt-hud" aria-hidden="true">
                VGA 640×480
              </span>
            </div>

            <div class="winner-details">
              <div class="winner-pills-row">
                <span class="winner-congrats-pill">
                  {{ previewStudent ? 'SPECIAL CARD' : 'SELAMAT! KAMU TERPILIH' }}
                </span>
                <span v-if="isSpecialPortfolioWinner" class="winner-special-pill">
                  SPECIAL PORTFOLIO
                </span>
              </div>
              <span class="winner-absen-tag">
                ABSEN {{ String(currentPick.displayAbsen).padStart(2, '0') }} ·
                {{ currentPick.nickname }}
              </span>
              <h2 class="winner-fullname">{{ currentPick.name }}</h2>
              <p class="winner-role-line">{{ currentPick.role }}</p>

              <p v-if="currentPick.theme?.signature" class="winner-signature">
                “{{ currentPick.theme.signature }}”
              </p>

              <div v-if="currentPick.theme?.tags?.length" class="winner-tags">
                <span v-for="tag in currentPick.theme.tags" :key="tag" class="winner-tag-chip">
                  {{ tag }}
                </span>
              </div>

              <div class="winner-modal-actions">
                <button
                  type="button"
                  class="winner-btn-primary"
                  :disabled="!previewStudent && remainingStudents.length === 0"
                  @click="previewStudent ? replayPreview() : pickRandomStudent()"
                >
                  {{ previewStudent ? 'Putar Ulang' : 'Acak Lagi' }}
                </button>
                <a
                  v-if="currentPick.portfolio"
                  :href="currentPick.portfolio"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="winner-btn-secondary"
                >
                  Lihat Portofolio
                </a>
                <button type="button" class="winner-btn-secondary" @click="closeWinnerModal">
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <!-- Efek beat mengikuti lagu di kartu Nikko -->
      <MusicBeatBars v-if="showWinnerModal && !isSpecialIntro && currentPick?.absen === 15" />
    </Teleport>
</template>

<style scoped>
.randomizer-section {
  position: relative;
}

.randomizer-heading-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.25rem;
}

.mode-tabs {
  display: inline-flex;
  padding: 0.3rem;
  border-radius: 999px;
  background: #0b0e14;
  border: 1px solid var(--border);
  gap: 0.25rem;
}

.mode-tab {
  padding: 0.55rem 1.15rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
}

.mode-tab.active {
  background: #0284c7;
  color: #ffffff;
}

.randomizer-panel {
  padding: clamp(1.25rem, 3vw, 2rem);
}

.student-stage {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.roulette-viewport {
  position: relative;
  width: 100%;
  overflow: hidden;
  padding: 1.25rem 0 0.85rem;
  border-radius: 14px;
  background: #06080c;
  border: 1px solid var(--border);
  mask-image: linear-gradient(90deg, transparent 0%, #000 12%, #000 88%, transparent 100%);
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 12%, #000 88%, transparent 100%);
}

.roulette-viewport.active {
  border-color: rgba(56, 189, 248, 0.55);
}

.roulette-center-marker {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 118px;
  transform: translateX(-50%);
  border-left: 2px solid rgba(56, 189, 248, 0.55);
  border-right: 2px solid rgba(56, 189, 248, 0.55);
  background: rgba(56, 189, 248, 0.06);
  pointer-events: none;
  z-index: 2;
  display: flex;
  justify-content: center;
}

.marker-arrow {
  margin-top: 2px;
  font-size: 0.72rem;
  color: #38bdf8;
}

.roulette-track {
  display: flex;
  align-items: center;
  gap: 12px;
  will-change: transform;
}

.reel-card {
  flex: 0 0 112px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 0.55rem 0.45rem;
  border-radius: 12px;
  background: #0e131c;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.reel-card.is-winner-slot {
  border-color: #38bdf8;
}

.reel-avatar {
  width: 60px;
  height: 60px;
  border-radius: 10px;
  object-fit: cover;
  object-position: center top;
  background: #111827;
}

.reel-absen {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  color: #38bdf8;
}

.reel-name {
  font-size: 0.75rem;
  font-weight: 600;
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.student-result-card {
  display: flex;
  align-items: center;
  gap: 1.35rem;
  height: 136px;
  padding: 1.15rem 1.25rem;
  border-radius: 14px;
  background: #080b10;
  border: 1px solid rgba(56, 189, 248, 0.28);
  transition:
    border-color 0.2s ease,
    box-shadow 0.3s ease;
}

.student-result-card.burst {
  border-color: #38bdf8;
  box-shadow: 0 12px 36px rgba(2, 132, 199, 0.25);
  animation: winner-pop 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes winner-pop {
  0% {
    transform: scale(0.96);
  }
  60% {
    transform: scale(1.02);
  }
  100% {
    transform: scale(1);
  }
}

.spinning-dice {
  animation: dice-spin 0.6s linear infinite;
}

@keyframes dice-spin {
  to {
    transform: rotate(360deg);
  }
}

.picked-avatar-wrap {
  position: relative;
  flex: 0 0 auto;
}

.picked-avatar {
  position: relative;
  z-index: 1;
  width: 92px;
  height: 92px;
  border-radius: 14px;
  object-fit: cover;
  object-position: center top;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: #111827;
  display: block;
}

.history-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.25rem 0.65rem 0.25rem 0.3rem;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.25);
  font-size: 0.78rem;
  color: #bae6fd;
}

.history-chip-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  object-fit: cover;
  object-position: center top;
}

.student-result-card.empty {
  justify-content: center;
  border-style: dashed;
  border-color: var(--border);
}

.empty-state {
  text-align: center;
  color: var(--text-muted);
}

.empty-icon {
  display: block;
  font-size: 2rem;
  margin-bottom: 0.35rem;
}

.empty-state p {
  margin: 0;
  font-size: 0.94rem;
}

.picked-avatar {
  width: 88px;
  height: 88px;
  border-radius: 14px;
  object-fit: cover;
  object-position: center top;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: #111827;
  flex: 0 0 auto;
}

.picked-info h3 {
  margin: 0.25rem 0 0.2rem;
  font-size: clamp(1.15rem, 2.2vw, 1.55rem);
  color: #ffffff;
}

.picked-badge {
  display: inline-block;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #38bdf8;
}

.picked-role {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-muted);
}

.student-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.85rem;
}

.btn-primary-action {
  padding: 0.78rem 1.35rem;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(135deg, #0284c7, #38bdf8);
  color: #ffffff;
  font: inherit;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 0.18s ease,
    opacity 0.2s ease;
}

.btn-primary-action:hover:not(:disabled) {
  transform: translateY(-1px);
}

.btn-primary-action:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-secondary-action {
  padding: 0.72rem 1.05rem;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface-hover);
  color: var(--text-primary);
  font: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.2s ease;
}

.btn-secondary-action:hover:not(:disabled) {
  border-color: rgba(255, 255, 255, 0.35);
}

.repeat-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin-left: auto;
  font-size: 0.86rem;
  color: var(--text-muted);
  cursor: pointer;
}

.repeat-toggle input {
  accent-color: #38bdf8;
}

.history-bar {
  margin-top: 1.35rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.history-label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.history-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.history-chip {
  padding: 0.3rem 0.65rem;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.1);
  border: 1px solid rgba(56, 189, 248, 0.25);
  font-size: 0.78rem;
  color: #bae6fd;
}

/* Group Menu & Controls */
.group-menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
  margin-bottom: 1.15rem;
}

.menu-field {
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
}

.menu-field label {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.menu-input,
.menu-select {
  width: 100%;
  height: 40px;
  padding: 0 0.85rem;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: #080b10;
  color: #ffffff;
  font: inherit;
  font-size: 0.88rem;
}

.menu-input:focus,
.menu-select:focus {
  outline: none;
  border-color: #38bdf8;
}

.stepper {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: #080b10;
  overflow: hidden;
}

.stepper-btn {
  width: 40px;
  height: 100%;
  border: 0;
  background: transparent;
  color: #ffffff;
  font-size: 1.05rem;
  cursor: pointer;
}

.stepper-btn:hover {
  background: var(--surface-hover);
}

.stepper-input {
  width: 56px;
  border: 0;
  background: transparent;
  color: #ffffff;
  font-family: var(--font-mono);
  font-size: 0.92rem;
  font-weight: 700;
  text-align: center;
}

.student-picker-toggle {
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0 0.9rem;
}

.student-picker-drawer {
  margin-bottom: 1.25rem;
  padding: 1rem;
  border-radius: 14px;
  background: #080b10;
  border: 1px solid rgba(56, 189, 248, 0.25);
}

.drawer-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.85rem;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.drawer-actions {
  display: flex;
  gap: 0.75rem;
}

.drawer-link {
  border: 0;
  padding: 0;
  background: transparent;
  color: #38bdf8;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
}

.drawer-link:hover {
  text-decoration: underline;
}

.student-chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.student-select-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.65rem;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: #0f131a;
  color: var(--text-muted);
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background-color 0.18s ease,
    color 0.18s ease;
}

.student-select-chip.selected {
  background: rgba(2, 132, 199, 0.22);
  border-color: rgba(56, 189, 248, 0.55);
  color: #e0f2fe;
}

.chip-num {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  opacity: 0.8;
}

.group-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
  margin-bottom: 1.5rem;
  padding-top: 0.85rem;
  border-top: 1px solid var(--border);
}

.group-export-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.groups-ready-panel {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  padding: 1rem 1.1rem;
  border: 1px solid #343a3f;
  border-radius: 12px;
  background: #101316;
}

.groups-ready-panel > div {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.groups-ready-panel strong {
  color: #e6e9eb;
  font-size: 0.92rem;
}

.groups-ready-panel span {
  color: #9da5ab;
  font-size: 0.82rem;
}

.btn-export {
  padding: 0.68rem 0.95rem;
  border-radius: 999px;
  border: 1px solid #454d53;
  background: #191d20;
  color: #c4cacf;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease;
}

.btn-export:hover:not(:disabled) {
  background: #292f33;
  border-color: #747d83;
  color: #f0f2f3;
}

.btn-export:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-export-pdf {
  border-color: #55484a;
  color: #d0b9bb;
}

.btn-export-pdf:hover:not(:disabled) {
  background: #3a3032;
  border-color: #766366;
  color: #f0e5e6;
}

.groups-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1rem;
  perspective: 1000px;
}

.group-card {
  --group-accent: #38bdf8;
  position: relative;
  min-width: 0;
  padding: 1rem 1.1rem;
  border-radius: 14px;
  background: #080b10;
  border: 1px solid color-mix(in srgb, var(--group-accent) 42%, transparent);
  box-shadow: inset 0 1px 0 color-mix(in srgb, var(--group-accent) 12%, transparent);
  transition:
    border-color 0.25s ease,
    box-shadow 0.25s ease;
}

.is-celebrating .group-card {
  border-color: var(--group-accent);
  box-shadow: 0 0 24px color-mix(in srgb, var(--group-accent) 25%, transparent);
}

.group-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding-bottom: 0.65rem;
  margin-bottom: 0.65rem;
  border-bottom: 1px solid color-mix(in srgb, var(--group-accent) 26%, transparent);
}

.group-card-head h4 {
  margin: 0;
  font-size: 0.98rem;
  color: var(--group-accent);
}

.group-count-pill {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: color-mix(in srgb, var(--group-accent) 78%, white);
}

.group-member-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  gap: 0.65rem;
}

.group-member-item {
  --tilt-x: 0deg;
  --tilt-y: 0deg;
  position: relative;
  min-width: 0;
  height: 108px;
  transform-style: preserve-3d;
  will-change: transform;
}

.member-card-tilt,
.member-card-inner,
.member-card-face {
  position: absolute;
  inset: 0;
  border-radius: 11px;
}

.member-card-tilt {
  transform: rotateX(var(--tilt-y)) rotateY(var(--tilt-x));
  transform-style: preserve-3d;
  transition: transform 0.16s ease-out;
}

.member-card-inner {
  transform-style: preserve-3d;
}

.member-card-face {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  overflow: hidden;
  padding: 0.6rem 0.7rem;
  border: 1px solid color-mix(in srgb, var(--group-accent) 72%, transparent);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.member-card-back {
  align-items: center;
  background:
    radial-gradient(
      circle at 50% 50%,
      color-mix(in srgb, var(--group-accent) 15%, transparent),
      transparent 58%
    ),
    repeating-linear-gradient(45deg, transparent 0 8px, rgba(255, 255, 255, 0.025) 8px 9px), #080d17;
  box-shadow:
    inset 0 0 18px color-mix(in srgb, var(--group-accent) 16%, transparent),
    0 0 12px color-mix(in srgb, var(--group-accent) 16%, transparent);
}

.member-card-back::before,
.member-card-back::after {
  position: absolute;
  width: 70%;
  height: 1px;
  content: '';
  background: color-mix(in srgb, var(--group-accent) 38%, transparent);
  transform: rotate(45deg);
}

.member-card-back::after {
  transform: rotate(-45deg);
}

.member-card-back span {
  z-index: 1;
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--group-accent) 68%, transparent);
  border-radius: 50%;
  background: #09111d;
  color: var(--group-accent);
  font-size: 1.35rem;
  font-weight: 800;
  box-shadow: 0 0 15px color-mix(in srgb, var(--group-accent) 30%, transparent);
}

.member-card-front {
  gap: 0.2rem;
  background: linear-gradient(145deg, #121b2a, #080b10 78%);
  color: #f8fafc;
  transform: rotateY(180deg);
}

.member-card-badge {
  max-width: 100%;
  overflow: hidden;
  color: var(--group-accent);
  font-family: var(--font-mono);
  font-size: 0.56rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.member-absen {
  color: #94a3b8;
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-weight: 700;
}

.member-name {
  display: -webkit-box;
  width: 100%;
  overflow: hidden;
  color: #f8fafc;
  font-size: 0.78rem;
  font-weight: 750;
  line-height: 1.2;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.member-card-front::after {
  position: absolute;
  inset: -50% -80%;
  z-index: 1;
  pointer-events: none;
  content: '';
  opacity: 0;
  background: linear-gradient(
    115deg,
    transparent 42%,
    rgba(255, 255, 255, 0.5) 49%,
    transparent 56%
  );
  transform: translateX(-80%) rotate(9deg);
}

.group-member-item.is-open .member-card-front::after {
  animation: card-sheen 0.8s 0.08s ease-out both;
}

.group-member-item.is-open:hover .member-card-tilt {
  transform: translateY(-4px) rotateX(var(--tilt-y)) rotateY(var(--tilt-x));
}

.group-member-item.is-open:hover .member-card-front {
  box-shadow: 0 8px 22px color-mix(in srgb, var(--group-accent) 26%, transparent);
}

.group-confetti {
  position: absolute;
  inset: 0;
  z-index: 5;
  overflow: visible;
  pointer-events: none;
}

.group-confetti span {
  position: absolute;
  top: 54%;
  width: 8px;
  height: 12px;
  border-radius: 2px;
  background: var(--confetti-color, #38bdf8);
  animation: confetti-burst 0.72s var(--confetti-delay, 0s) ease-out both;
}

.group-confetti span:nth-child(6n + 1) {
  --confetti-color: #38bdf8;
  --confetti-delay: 0s;
}
.group-confetti span:nth-child(6n + 2) {
  --confetti-color: #fb7185;
  --confetti-delay: 0.025s;
}
.group-confetti span:nth-child(6n + 3) {
  --confetti-color: #fbbf24;
  --confetti-delay: 0.05s;
}
.group-confetti span:nth-child(6n + 4) {
  --confetti-color: #a78bfa;
  --confetti-delay: 0.075s;
}
.group-confetti span:nth-child(6n + 5) {
  --confetti-color: #34d399;
  --confetti-delay: 0.1s;
}
.group-confetti span:nth-child(odd) {
  left: 0;
}
.group-confetti span:nth-child(even) {
  right: 0;
}

.group-confetti span:nth-child(4n + 1) {
  --confetti-x: 145px;
  --confetti-y: -105px;
}
.group-confetti span:nth-child(4n + 2) {
  --confetti-x: -145px;
  --confetti-y: -135px;
}
.group-confetti span:nth-child(4n + 3) {
  --confetti-x: 220px;
  --confetti-y: -70px;
}
.group-confetti span:nth-child(4n) {
  --confetti-x: -220px;
  --confetti-y: -85px;
}

.is-celebrating-groups {
  animation: group-screen-shake 0.38s ease-in-out;
}

@keyframes card-sheen {
  0% {
    opacity: 0;
    transform: translateX(-80%) rotate(9deg);
  }
  25% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: translateX(80%) rotate(9deg);
  }
}

@keyframes confetti-burst {
  from {
    opacity: 1;
    transform: translate(0, 0) rotate(0);
  }
  to {
    opacity: 0;
    transform: translate(var(--confetti-x), var(--confetti-y)) rotate(330deg);
  }
}

@keyframes group-screen-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-2px);
  }
  50% {
    transform: translateX(2px);
  }
  75% {
    transform: translateX(-1px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .group-member-item,
  .member-card-tilt,
  .member-card-front::after,
  .group-confetti span,
  .is-celebrating-groups {
    animation: none !important;
    transition: none !important;
  }
}

.empty-groups-msg {
  margin: 0;
  padding: 1.5rem;
  text-align: center;
  color: var(--text-muted);
  border: 1px dashed var(--border);
  border-radius: 12px;
}

@media (max-width: 640px) {
  .student-result-card {
    height: auto;
    min-height: 180px;
    flex-direction: column;
    text-align: center;
  }

  .repeat-toggle {
    margin-left: 0;
  }
}

.open-spotlight-btn {
  margin-left: auto;
}

/* Winner Modal (Tema Portofolio Siswa) */
.winner-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 140;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  overflow: hidden auto; /* ornamen kartu tidak boleh bikin geser ke samping */
  background: rgba(0, 0, 0, 0.84);
  backdrop-filter: blur(12px);
  animation: backdrop-fade 0.25s ease-out;
}

@keyframes backdrop-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.mystery-boxes-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.15rem;
  padding: 0.75rem 0;
}

.mystery-pick-box {
  --w-surface: #111827;
  --w-bg: #070b12;
  --w-accent: #38bdf8;
  --w-ghost: rgba(56, 189, 248, 0.25);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  padding: 1.5rem 0.75rem;
  border-radius: 18px;
  border: 1px solid rgba(56, 189, 248, 0.28);
  background: rgba(15, 23, 42, 0.55);
  cursor: pointer;
  transition:
    transform 0.22s ease,
    border-color 0.22s ease,
    opacity 0.25s ease,
    box-shadow 0.22s ease;
}

.mystery-pick-box:hover:not(:disabled) {
  transform: translateY(-6px);
  border-color: #38bdf8;
  box-shadow: 0 18px 36px rgba(2, 132, 199, 0.25);
}

.mystery-pick-box.is-picked {
  transform: scale(1.06);
  border-color: #38bdf8;
}

.mystery-pick-box.is-picked .mystery-box-cube {
  animation: mystery-box-shake 0.18s ease-in-out infinite;
}

.mystery-pick-box.is-dimmed {
  opacity: 0.28;
  transform: scale(0.95);
}

.mystery-box-cube-sm {
  width: 96px;
  height: 96px;
  animation: none;
}

.mystery-box-title {
  font-family: var(--font-mono);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: #e2e8f0;
}

@media (max-width: 600px) {
  .mystery-boxes-grid {
    grid-template-columns: 1fr;
  }
}

.winner-rolling-card {
  --w-bg: #070b12;
  --w-text: #f8fafc;
  --w-border: rgba(56, 189, 248, 0.45);
  --w-ghost: rgba(56, 189, 248, 0.18);
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.rolling-head {
  text-align: center;
}

.rolling-pill {
  display: inline-block;
  padding: 0.32rem 0.85rem;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.4);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  color: #7dd3fc;
  letter-spacing: 0.08em;
}

.rolling-head h3 {
  margin: 0.65rem 0 0;
  font-size: clamp(1.2rem, 2.6vw, 1.7rem);
  color: #ffffff;
}

.rolling-sub {
  margin: 0;
  text-align: center;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  color: #94a3b8;
  letter-spacing: 0.06em;
}

.winner-modal-card {
  position: relative;
  width: min(820px, 100%);
  padding: clamp(1.5rem, 3.5vw, 2.5rem);
  border-radius: 24px;
  background: var(--w-bg);
  color: var(--w-text);
  border: 2px solid var(--w-border);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65);
  overflow: hidden;
  animation: modal-pop-default 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes modal-pop-default {
  from {
    opacity: 0;
    transform: scale(0.86) translateY(20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.winner-decor-cosmic {
  animation: modal-pop-cosmic 0.55s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes modal-pop-cosmic {
  from {
    opacity: 0;
    transform: translate3d(0, 0, 0) scale(0.84) rotate(-1.5deg);
  }
  to {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1) rotate(0);
  }
}

.winner-decor-neobrutal {
  border-radius: 12px;
  border-width: 3px;
  box-shadow:
    10px 10px 0 var(--w-accent),
    0 24px 60px rgba(0, 0, 0, 0.6);
  animation: modal-pop-neo 0.38s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes modal-pop-neo {
  from {
    opacity: 0;
    transform: translate(-12px, -12px) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translate(0, 0) scale(1);
  }
}

.winner-decor-retro {
  border-radius: 10px;
  padding-top: 3.2rem;
}

.winner-decor-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.w-orb {
  position: absolute;
  border-radius: 50%;
  opacity: 0.34;
  background: radial-gradient(circle, var(--w-accent) 0%, transparent 70%);
  pointer-events: none;
}

.w-orb-1 {
  width: 220px;
  height: 220px;
  top: -60px;
  right: -40px;
}

.w-orb-2 {
  width: 180px;
  height: 180px;
  bottom: -60px;
  left: -40px;
}

.w-grid-lines {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(var(--w-ghost) 1px, transparent 1px),
    linear-gradient(90deg, var(--w-ghost) 1px, transparent 1px);
  background-size: 28px 28px;
  opacity: 0.55;
}

.w-corner {
  position: absolute;
  width: 28px;
  height: 28px;
  border-color: var(--w-accent);
  border-style: solid;
}

.w-corner-tl {
  top: 14px;
  left: 14px;
  border-width: 3px 0 0 3px;
}

.w-corner-br {
  bottom: 14px;
  right: 14px;
  border-width: 0 3px 3px 0;
}

.w-retro-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-between;
  padding: 0.45rem 1rem;
  background: var(--w-accent);
  color: var(--w-accent-text);
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 700;
}

.w-term-bracket {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  font-family: var(--font-mono);
  font-size: 11rem;
  font-weight: 700;
  color: var(--w-accent);
  opacity: 0.1;
}

.w-term-left {
  left: 0.5rem;
}

.w-term-right {
  right: 0.5rem;
}

.w-editorial-ring {
  position: absolute;
  width: 340px;
  height: 340px;
  right: -90px;
  top: -90px;
  border-radius: 50%;
  border: 1px dashed var(--w-accent);
  opacity: 0.3;
}

.w-neo-block {
  position: absolute;
  width: 140px;
  height: 140px;
  right: -30px;
  bottom: -30px;
  background: var(--w-accent);
  opacity: 0.14;
  transform: rotate(15deg);
}

.winner-confetti {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.confetti-dot {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: var(--w-accent);
  opacity: 0;
  animation: confetti-burst 1s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.c-1 {
  --dx: -240px;
  --dy: -150px;
}
.c-2 {
  --dx: 220px;
  --dy: -160px;
}
.c-3 {
  --dx: -180px;
  --dy: 140px;
}
.c-4 {
  --dx: 210px;
  --dy: 150px;
}
.c-5 {
  --dx: -290px;
  --dy: 20px;
}
.c-6 {
  --dx: 290px;
  --dy: -10px;
}
.c-7 {
  --dx: -90px;
  --dy: -190px;
}
.c-8 {
  --dx: 110px;
  --dy: -180px;
}
.c-9 {
  --dx: -110px;
  --dy: 170px;
}
.c-10 {
  --dx: 130px;
  --dy: 170px;
}
.c-11 {
  --dx: -260px;
  --dy: -80px;
}
.c-12 {
  --dx: 260px;
  --dy: 80px;
}

@keyframes confetti-burst {
  0% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(0.5) rotate(0deg);
  }
  70% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.2) rotate(240deg);
  }
}

.winner-close-btn {
  position: absolute;
  top: 1rem;
  right: 1rem;
  z-index: 3;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1px solid var(--w-border);
  background: var(--w-surface);
  color: var(--w-text);
  font-size: 1.35rem;
  cursor: pointer;
}

.winner-decor-retro .winner-close-btn {
  top: 2.6rem;
}

.winner-modal-content {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(180px, 240px) minmax(0, 1fr);
  gap: clamp(1.25rem, 3vw, 2.25rem);
  align-items: center;
}

.winner-portrait-box {
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: 18px;
  overflow: hidden;
  border: 2px solid var(--w-accent);
  background: var(--w-surface);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
}

.winner-portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}

.winner-details {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.6rem;
}

.winner-pills-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.winner-congrats-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 0.85rem;
  border-radius: 999px;
  background: var(--w-accent);
  color: var(--w-accent-text);
  font-family: var(--font-mono);
  font-size: 0.76rem;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.winner-special-pill {
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 0.8rem;
  border-radius: 999px;
  border: 1px solid var(--w-accent);
  background: var(--w-ghost);
  color: var(--w-accent);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.1em;
}

/* Animasi spesial khusus siswa yang memiliki website portofolio */
.winner-modal-card.has-portfolio-special {
  animation: modal-pop-special 0.65s cubic-bezier(0.16, 1, 0.3, 1);
}

.winner-modal-card.has-portfolio-special::before {
  content: '';
  position: absolute;
  inset: -40%;
  background: linear-gradient(
    115deg,
    transparent 35%,
    var(--w-ghost) 48%,
    rgba(255, 255, 255, 0.2) 50%,
    var(--w-ghost) 52%,
    transparent 65%
  );
  transform: translateX(-100%);
  animation: special-shimmer-sweep 2.4s ease-in-out 0.2s infinite;
  pointer-events: none;
  z-index: 1;
}

.winner-modal-card.has-portfolio-special .winner-portrait-box {
  animation: special-portrait-float 3s ease-in-out infinite;
}

@keyframes modal-pop-special {
  0% {
    opacity: 0;
    transform: translate3d(0, 24px, 0) scale(0.82);
  }
  65% {
    opacity: 1;
    transform: translate3d(0, -4px, 0) scale(1.03);
  }
  100% {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
}

@keyframes special-border-pulse {
  0%,
  100% {
    box-shadow:
      0 28px 80px rgba(0, 0, 0, 0.65),
      0 0 36px var(--w-ghost);
  }
  50% {
    box-shadow:
      0 28px 90px rgba(0, 0, 0, 0.7),
      0 0 72px var(--w-accent);
  }
}

@keyframes special-shimmer-sweep {
  0% {
    transform: translateX(-100%);
  }
  55%,
  100% {
    transform: translateX(100%);
  }
}

@keyframes special-portrait-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}

/* Layout Khusus Raihaan (#32): Di Tengah-Tengah Waifu */
.winner-modal-card.has-raihaan-card {
  width: min(960px, 100%);
  padding: clamp(1.35rem, 3vw, 2.15rem);
}

.raihaan-center-layout {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.15rem;
  text-align: center;
}

.raihaan-waifu-stage {
  position: relative;
  width: 100%;
  height: clamp(235px, 34vw, 315px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
}

.raihaan-hero-portrait {
  position: relative;
  z-index: 6;
  flex: 0 0 auto;
  width: clamp(165px, 23vw, 225px);
  height: clamp(220px, 31vw, 295px);
  border: none;
  background: transparent;
  box-shadow: none;
  overflow: hidden;
  margin: 0 -26px;
  animation: raihaanHeroPop 0.65s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.raihaan-hero-portrait .winner-portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
}

.waifu-slot {
  position: relative;
  flex: 0 0 auto;
  width: clamp(150px, 21vw, 215px);
  height: clamp(210px, 30vw, 285px);
  margin: 0 -36px;
  overflow: hidden;
  pointer-events: none;
}

.waifu-slot.tier-outer {
  height: clamp(185px, 26vw, 248px);
}

.waifu-slot.tier-mid {
  height: clamp(205px, 29vw, 272px);
}

.waifu-slot.tier-center {
  height: clamp(220px, 31vw, 295px);
}

.waifu-slot-1 {
  z-index: 1;
  animation-delay: 0.05s;
}

.waifu-slot-2 {
  z-index: 3;
  animation-delay: 0.16s;
}

.waifu-slot-3 {
  z-index: 4;
  margin-right: -46px;
  animation-delay: 0.27s;
}

.waifu-slot-4 {
  z-index: 3;
  margin-left: -46px;
  animation-delay: 0.38s;
}

.waifu-slot-5 {
  z-index: 1;
  animation-delay: 0.49s;
}

.waifu-slot.from-top {
  animation-name: raihaanEnterTop;
  animation-duration: 0.62s;
  animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  animation-fill-mode: both;
}

.waifu-slot.from-bottom {
  animation-name: raihaanEnterBottom;
  animation-duration: 0.62s;
  animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
  animation-fill-mode: both;
}

.waifu-char {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom center;
  display: block;
}

@keyframes raihaanEnterTop {
  from {
    opacity: 0;
    transform: translateY(-100%);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes raihaanEnterBottom {
  from {
    opacity: 0;
    transform: translateY(100%);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes raihaanHeroPop {
  from {
    opacity: 0;
    transform: scale(0.86) translateY(14px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.raihaan-details {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
}

.raihaan-details .winner-pills-row,
.raihaan-details .winner-tags,
.raihaan-details .winner-modal-actions {
  justify-content: center;
}

@media (max-width: 640px) {
  .raihaan-waifu-stage {
    height: 205px;
  }

  .raihaan-hero-portrait {
    width: 138px;
    height: 192px;
    margin: 0 -24px;
  }

  .waifu-slot {
    width: 108px;
    height: 176px;
    margin: 0 -30px;
  }

  .waifu-slot-3 {
    margin-right: -38px;
  }

  .waifu-slot-4 {
    margin-left: -38px;
  }
}

/* Ornamen Balapan Khusus Ahmad (#02) */
.winner-modal-card.has-ahmad-racing {
  border-color: rgba(225, 29, 46, 0.6);
  box-shadow:
    0 0 0 1px rgba(225, 29, 46, 0.25),
    0 28px 80px rgba(0, 0, 0, 0.72);
}

.ahmad-racing-ornaments {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
  overflow: hidden;
  border-radius: inherit;
}

.ar-checkered-top,
.ar-checkered-bottom {
  position: absolute;
  left: 0;
  right: 0;
  height: 8px;
  opacity: 0.72;
  background-image:
    linear-gradient(45deg, #ffffff 25%, transparent 25%),
    linear-gradient(-45deg, #ffffff 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #ffffff 75%),
    linear-gradient(-45deg, transparent 75%, #ffffff 75%);
  background-size: 12px 12px;
  background-position:
    0 0,
    0 6px,
    6px -6px,
    -6px 0;
}

.ar-checkered-top {
  top: 0;
}

.ar-checkered-bottom {
  bottom: 0;
}

.ar-stripe {
  position: absolute;
  top: 14px;
  bottom: 14px;
  width: 4px;
  background: linear-gradient(180deg, transparent, #e11d2e 25%, #e11d2e 75%, transparent);
  opacity: 0.85;
}

.ar-stripe-left {
  left: 0;
}

.ar-stripe-right {
  right: 0;
}

.ar-race-badge {
  position: absolute;
  top: 16px;
  right: 18px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(225, 29, 46, 0.2);
  border: 1px solid rgba(225, 29, 46, 0.55);
  color: #fecdd3;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.1em;
}

/* Efek Glitch Pinggiran Kartu Khusus Fadhil (#14) */
.winner-modal-card.has-fadhil-glitch {
  box-shadow:
    5px 0 0 rgba(34, 211, 238, 0.75),
    -5px 0 0 rgba(244, 63, 94, 0.75),
    0 28px 80px rgba(0, 0, 0, 0.65);
}

.fadhil-edge-glitches {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
}

.fg-bar {
  position: absolute;
  background: #22d3ee;
  opacity: 0.75;
  animation: edge-glitch-flicker 1.1s steps(2, end) infinite;
}

.fg-top-left {
  top: 0;
  left: 14%;
  width: 68px;
  height: 4px;
  background: #f43f5e;
}

.fg-top-right {
  top: 8px;
  right: 12%;
  width: 44px;
  height: 3px;
  animation-delay: 0.25s;
}

.fg-left {
  top: 36%;
  left: 0;
  width: 5px;
  height: 52px;
  background: #f43f5e;
  animation-delay: 0.45s;
}

.fg-right {
  bottom: 24%;
  right: 0;
  width: 5px;
  height: 60px;
  animation-delay: 0.15s;
}

.fg-bottom {
  bottom: 0;
  left: 38%;
  width: 92px;
  height: 4px;
  background: #f43f5e;
  animation-delay: 0.6s;
}

@keyframes edge-glitch-flicker {
  0%,
  100% {
    opacity: 0.85;
    transform: translate(0, 0);
  }
  25% {
    opacity: 0.2;
    transform: translate(4px, -2px);
  }
  50% {
    opacity: 0.95;
    transform: translate(-4px, 1px);
  }
  75% {
    opacity: 0.35;
    transform: translate(2px, 0);
  }
}

/* Ornamen & Tangan Anime Bentuk L Khusus Nikko (#15) */
.winner-modal-card.has-nikko-card {
  overflow: visible;
  padding: clamp(2rem, 4vw, 2.8rem);
}

/* Kartu ini overflow: visible, jadi kilau digeser lewat background (bukan transform)
   supaya tidak keluar kartu dan memunculkan scrollbar horizontal */
.winner-modal-card.has-nikko-card.has-portfolio-special::before {
  inset: 0;
  border-radius: inherit;
  transform: none;
  background-size: 250% 100%;
  background-repeat: no-repeat;
  animation-name: nikko-shimmer-sweep;
}

@keyframes nikko-shimmer-sweep {
  0% {
    background-position: 180% 0;
  }
  55%,
  100% {
    background-position: -80% 0;
  }
}

.nikko-ornaments-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
}

.anime-hand-l {
  position: absolute;
  height: auto;
}

.anime-hand-tl {
  top: -34px;
  left: -56px;
  width: clamp(104px, 15vw, 170px);
  /* pangkal lengan memudar supaya potongannya tidak kaku */
  mask-image: linear-gradient(90deg, transparent, #000 28%);
  animation: hand-frame-tl 2.6s ease-in-out infinite;
}

.anime-hand-br {
  right: -44px;
  bottom: -40px;
  width: clamp(96px, 13vw, 150px);
  mask-image: linear-gradient(135deg, #000 72%, transparent 96%);
  animation: hand-frame-br 2.6s ease-in-out infinite;
}

@media (max-width: 640px) {
  .anime-hand-tl {
    top: -30px;
    left: -22px;
    width: 100px;
  }

  .anime-hand-br {
    right: -14px;
    bottom: -44px;
    width: 92px;
  }
}

@keyframes hand-frame-tl {
  0%,
  100% {
    transform: translate(0, 0);
  }
  50% {
    transform: translate(4px, 4px);
  }
}

@keyframes hand-frame-br {
  0%,
  100% {
    transform: translate(0, 0);
  }
  50% {
    transform: translate(-4px, -4px);
  }
}

.nikko-orn {
  position: absolute;
  object-fit: contain;
  filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.22));
}

.nikko-orn-deco {
  top: -22px;
  right: 54px;
  width: 96px;
  opacity: 0.92;
}

.nikko-orn-floating {
  top: -36px;
  right: -26px;
  width: 92px;
  animation: special-portrait-float 2.8s ease-in-out infinite;
}

.nikko-orn-wink {
  bottom: -24px;
  left: -20px;
  width: 82px;
}

.nikko-orn-curious {
  top: 44%;
  right: -34px;
  width: 74px;
}

.nikko-orn-fists {
  bottom: -22px;
  left: 72px;
  width: 68px;
}

@media (max-width: 640px) {
  .nikko-orn-curious,
  .nikko-orn-deco {
    display: none;
  }

  .nikko-orn-floating {
    width: 68px;
    top: -24px;
    right: -10px;
  }

  .nikko-orn-wink {
    width: 64px;
    bottom: -16px;
    left: -8px;
  }

  .nikko-orn-fists {
    width: 54px;
    bottom: -16px;
    left: 56px;
  }
}

.winner-modal-backdrop.is-fullpage-intro {
  padding: 0;
  overflow: hidden;
}

/* Welcome Page Intro Full Page */
.special-welcome-card {
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  max-width: none;
  border-radius: 0 !important;
  border: 0 !important;
  padding: 0 !important;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
}

.habib-blackhole-mode {
  padding: 0 !important;
  background: #030306 !important;
}

.grendy-error-mode {
  background: #0c0407 !important;
  border-color: #ef4444 !important;
  animation: grendy-shake 0.16s infinite;
}

@keyframes grendy-shake {
  0%,
  100% {
    transform: translate(0, 0);
  }
  25% {
    transform: translate(-3px, 2px);
  }
  50% {
    transform: translate(3px, -2px);
  }
  75% {
    transform: translate(-2px, -1px);
  }
}

.grendy-error-screen {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  font-family: var(--font-mono);
}

.error-code {
  padding: 0.25rem 0.75rem;
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid #ef4444;
  color: #fca5a5;
  font-size: 0.76rem;
  font-weight: 700;
}

.error-glitch-title {
  margin: 0;
  font-size: clamp(1.35rem, 3vw, 2rem);
  color: #f87171;
  text-shadow:
    2px 0 #38bdf8,
    -2px 0 #ef4444;
}

.error-log {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.65;
  color: #fecaca;
  text-align: left;
}

.grendy-windows-mode {
  background: #008080 !important;
  border-color: #ffffff !important;
  animation: modal-pop-default 0.25s ease-out;
}

.grendy-windows-boot {
  width: min(480px, 90vw);
}

.win95-taskbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  height: 36px;
  padding: 0 0.6rem;
  background: #c0c0c0;
  border-top: 2px solid #ffffff;
  display: flex;
  align-items: center;
  gap: 0.6rem;
}

.win95-start {
  padding: 0.18rem 0.65rem;
  background: #c0c0c0;
  border-top: 2px solid #ffffff;
  border-left: 2px solid #ffffff;
  border-right: 2px solid #404040;
  border-bottom: 2px solid #404040;
  color: #000000;
  font-family: var(--font-mono);
  font-size: 0.76rem;
  font-weight: 800;
}

.win95-task-item {
  padding: 0.18rem 0.65rem;
  background: #dcdcdc;
  border-top: 2px solid #404040;
  border-left: 2px solid #404040;
  border-right: 2px solid #ffffff;
  border-bottom: 2px solid #ffffff;
  color: #111111;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
}

.win95-window {
  background: #c0c0c0;
  color: #111111;
  border-top: 2px solid #ffffff;
  border-left: 2px solid #ffffff;
  border-right: 2px solid #404040;
  border-bottom: 2px solid #404040;
  box-shadow: 6px 6px 0 rgba(0, 0, 0, 0.35);
  text-align: left;
}

.win95-titlebar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.38rem 0.65rem;
  background: #000080;
  color: #ffffff;
  font-family: var(--font-mono);
  font-size: 0.76rem;
  font-weight: 700;
}

.win95-body {
  padding: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.win95-status {
  margin: 0;
  font-weight: 700;
  font-size: 1rem;
  color: #000080;
}

.win95-sub {
  margin: 0;
  font-size: 0.84rem;
  color: #222222;
}

.win95-progress {
  width: 100%;
  height: 16px;
  margin-top: 0.4rem;
  background: #ffffff;
  border-top: 2px solid #808080;
  border-left: 2px solid #808080;
  border-right: 2px solid #ffffff;
  border-bottom: 2px solid #ffffff;
  overflow: hidden;
}

.win95-progress-fill {
  display: block;
  height: 100%;
  width: 0;
  background: #000080;
  animation: win95-load 1.35s steps(12, end) forwards;
}

@keyframes win95-load {
  to {
    width: 100%;
  }
}

.mystery-box-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
  padding: 1rem 2rem;
  border: 0;
  background: transparent;
  color: var(--w-text);
  cursor: pointer;
}

.mystery-box-aura {
  position: absolute;
  top: 0;
  width: 190px;
  height: 190px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--w-ghost), transparent 68%);
  animation: mystery-box-pulse 0.65s ease-in-out infinite alternate;
}

.mystery-box-cube {
  position: relative;
  z-index: 1;
  width: 120px;
  height: 120px;
  border-radius: 22px;
  background: linear-gradient(145deg, var(--w-surface), var(--w-bg));
  border: 2px solid var(--w-accent);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: mystery-box-shake 0.42s ease-in-out infinite;
}

.mystery-box-lid {
  position: absolute;
  top: -10px;
  left: -6px;
  right: -6px;
  height: 22px;
  border-radius: 10px;
  background: var(--w-accent);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
}

.mystery-box-q {
  font-family: var(--font-mono);
  font-size: 3.1rem;
  font-weight: 800;
  color: var(--w-accent);
  margin-top: 8px;
}

.mystery-box-label {
  position: relative;
  z-index: 1;
  font-family: var(--font-mono);
  font-size: 0.85rem;
  font-weight: 800;
  letter-spacing: 0.16em;
  color: var(--w-accent);
}

.mystery-box-hint {
  position: relative;
  z-index: 1;
  font-size: 0.86rem;
  color: var(--w-muted);
}

@keyframes mystery-box-shake {
  0%,
  100% {
    transform: rotate(0deg) scale(1);
  }
  25% {
    transform: rotate(-5deg) scale(1.04);
  }
  75% {
    transform: rotate(5deg) scale(1.04);
  }
}

@keyframes mystery-box-pulse {
  from {
    transform: scale(0.9);
    opacity: 0.6;
  }
  to {
    transform: scale(1.12);
    opacity: 1;
  }
}

.winner-absen-tag {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--w-accent);
  letter-spacing: 0.1em;
}

.winner-fullname {
  margin: 0;
  font-size: clamp(1.5rem, 3vw, 2.25rem);
  line-height: 1.15;
  color: var(--w-text);
}

.winner-role-line {
  margin: 0;
  font-size: 1rem;
  color: var(--w-muted);
}

.winner-signature {
  margin: 0.25rem 0;
  font-style: italic;
  font-size: 0.92rem;
  color: var(--w-text);
  opacity: 0.85;
}

.winner-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.2rem;
}

.winner-tag-chip {
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  border: 1px solid var(--w-border);
  background: var(--w-surface);
  color: var(--w-text);
  font-family: var(--font-mono);
  font-size: 0.72rem;
}

.winner-modal-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 0.6rem;
}

.winner-btn-primary {
  padding: 0.72rem 1.25rem;
  border-radius: 999px;
  border: 0;
  background: var(--w-accent);
  color: var(--w-accent-text);
  font: inherit;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}

.winner-btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.winner-btn-secondary {
  padding: 0.7rem 1.1rem;
  border-radius: 999px;
  border: 1px solid var(--w-border);
  background: var(--w-surface);
  color: var(--w-text);
  font: inherit;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 680px) {
  .winner-modal-content {
    grid-template-columns: 1fr;
    text-align: center;
  }

  .winner-portrait-box {
    max-width: 180px;
    margin: 0 auto;
  }

  .winner-details {
    align-items: center;
  }

  .winner-modal-actions {
    justify-content: center;
  }
}

/* Desain Kartu Khusus Anandita (#05): Bulan, Mawar Hitam-Abu & Gagak */
.has-anandita-moon {
  background:
    radial-gradient(circle at 82% 18%, rgba(148, 163, 184, 0.22), transparent 46%),
    linear-gradient(155deg, #070a11 0%, #101624 52%, #05070c 100%) !important;
  border: 1.5px solid rgba(226, 232, 240, 0.42) !important;
  box-shadow:
    0 24px 64px rgba(0, 0, 0, 0.8),
    0 0 38px rgba(203, 213, 225, 0.16) !important;
}

.anandita-moon-ornaments {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 1;
}

.am-moon-svg {
  position: absolute;
  top: -18px;
  right: -12px;
  width: 165px;
  height: 165px;
  opacity: 0.72;
  filter: drop-shadow(0 0 18px rgba(226, 232, 240, 0.35));
}

.am-rose-svg {
  position: absolute;
  bottom: -16px;
  left: -14px;
  width: 118px;
  height: 118px;
  opacity: 0.78;
  filter: drop-shadow(0 0 14px rgba(248, 250, 252, 0.22));
}

.am-crow-svg {
  position: absolute;
  top: 16px;
  left: 18px;
  width: 96px;
  height: 62px;
  opacity: 0.75;
  transform: rotate(-8deg);
  filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.65));
}

.am-star {
  position: absolute;
  color: #f8fafc;
  opacity: 0.65;
  font-size: 0.85rem;
  animation: amStarPulse 2.4s ease-in-out infinite alternate;
}

.am-star-1 {
  top: 22%;
  right: 26%;
}

.am-star-2 {
  bottom: 24%;
  right: 12%;
  font-size: 0.68rem;
  animation-delay: 0.7s;
}

.am-star-3 {
  top: 42%;
  left: 8%;
  font-size: 0.62rem;
  animation-delay: 1.3s;
}

@keyframes amStarPulse {
  from {
    opacity: 0.28;
    transform: scale(0.85);
  }
  to {
    opacity: 0.85;
    transform: scale(1.15);
  }
}

/* Tema & Layout Khusus Habib (#18): Lupin Red Night Sky + Centered Two-Image Reveal */
.winner-modal-card.has-habib-card {
  --w-bg: #040712;
  --w-surface: #0b132b;
  --w-text: #f1f5f9;
  --w-muted: #94a3b8;
  --w-accent: #dc2626;
  --w-accent-text: #ffffff;
  --w-border: rgba(239, 68, 68, 0.52);
  --w-ghost: rgba(220, 38, 38, 0.16);
  width: min(620px, 100%);
  padding: clamp(1.35rem, 3vw, 2rem);
  background: linear-gradient(180deg, #040712 0%, #0b132b 60%, #162244 100%) !important;
  border: 2px solid #991b1b !important;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.72),
    inset 0 0 0 1px rgba(239, 35, 35, 0.35);
}

.winner-modal-card.has-habib-card .winner-close-btn {
  border-color: rgba(239, 68, 68, 0.5);
  background: rgba(11, 19, 43, 0.85);
  color: #f1f5f9;
}

.winner-modal-card.has-habib-card .winner-close-btn:hover {
  background: #dc2626;
  color: #ffffff;
}

.habib-card-ornaments {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  border-radius: inherit;
}

.hc-sky-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.habib-center-layout {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.1rem;
}

.habib-card-portrait-frame {
  position: relative;
  width: clamp(190px, 42vw, 245px);
  aspect-ratio: 3 / 4;
  border-radius: 14px;
  overflow: hidden;
  border: 2px solid rgba(239, 68, 68, 0.65);
  background: #040712;
  box-shadow:
    0 14px 32px rgba(0, 0, 0, 0.55),
    0 0 0 4px rgba(153, 27, 27, 0.22);
  cursor: crosshair;
  touch-action: none;
}

.habib-card-portrait-frame .winner-portrait-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top center;
  display: block;
}

.habib-card-liquid-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 3;
}

.habib-card-details {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
}

.habib-center-layout .winner-pills-row,
.habib-center-layout .winner-tags,
.habib-center-layout .winner-modal-actions {
  justify-content: center;
}

.winner-modal-card.has-habib-card .winner-congrats-pill {
  background: #dc2626;
  color: #ffffff;
}

.winner-modal-card.has-habib-card .winner-special-pill {
  border-color: rgba(251, 191, 36, 0.55);
  background: rgba(251, 191, 36, 0.12);
  color: #fde047;
}

.winner-modal-card.has-habib-card .winner-absen-tag {
  color: #f87171;
}

.winner-modal-card.has-habib-card .winner-tag-chip {
  border-color: rgba(239, 68, 68, 0.4);
  background: rgba(11, 19, 43, 0.72);
  color: #e2e8f0;
}

.winner-modal-card.has-habib-card .winner-btn-primary {
  background: #dc2626;
  color: #ffffff;
}

.winner-modal-card.has-habib-card .winner-btn-primary:hover:not(:disabled) {
  background: #b91c1c;
}

.winner-modal-card.has-habib-card .winner-btn-secondary {
  border-color: rgba(239, 68, 68, 0.45);
  background: rgba(11, 19, 43, 0.75);
  color: #f1f5f9;
}

.winner-modal-card.has-habib-card .winner-btn-secondary:hover {
  background: rgba(220, 38, 38, 0.22);
}

/* Desain Kartu Khusus Grendy (#17): Windows 3.1 CRT Window */
.winner-modal-card.has-grendy-win31 {
  width: min(840px, 100%);
  padding: 0;
  border-radius: 0;
  border: 2px solid #000000;
  background: #c0c0c0;
  color: #e2f1ff;
  box-shadow:
    inset 2px 2px 0 #ffffff,
    inset -2px -2px 0 #808080,
    12px 12px 0 rgba(0, 0, 0, 0.55),
    0 28px 80px rgba(0, 0, 0, 0.72);
  animation: none;
}

@media (prefers-reduced-motion: no-preference) {
  .winner-modal-card.has-grendy-win31 {
    animation: modal-pop-default 0.3s cubic-bezier(0.22, 1, 0.36, 1);
  }
}

.winner-modal-card.has-grendy-win31::before {
  display: none;
}

.winner-modal-card.has-grendy-win31 .winner-portrait-box {
  animation: none;
}

.winner-modal-card.has-grendy-win31 .winner-confetti {
  z-index: 5;
}

.winner-modal-card.has-grendy-win31 .confetti-dot {
  border-radius: 0;
  background: #e2f1ff;
  box-shadow: 0 0 8px rgba(147, 197, 253, 0.85);
}

.grendy-win31-chrome {
  position: relative;
  z-index: 3;
  margin: 5px 5px 0;
  border: 1px solid #000000;
  border-bottom: 0;
}

.grendy-win31-titlebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 30px;
  background: #000080;
  color: #ffffff;
  border-bottom: 1px solid #000000;
  font-family: 'MS Sans Serif', var(--font-mono), sans-serif;
  font-size: 0.8rem;
  font-weight: 700;
}

.gw31-ctrl-box {
  width: 30px;
  height: 100%;
  flex-shrink: 0;
  background: #c0c0c0;
  border-right: 1px solid #000000;
  position: relative;
}

.gw31-ctrl-box::after {
  content: '';
  position: absolute;
  left: 7px;
  right: 7px;
  top: 50%;
  height: 4px;
  transform: translateY(-50%);
  background: #ffffff;
  border: 1px solid #000000;
}

.gw31-title {
  padding: 0 0.75rem;
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gw31-sys-btns {
  display: flex;
  height: 100%;
  flex-shrink: 0;
}

.gw31-sys-btn {
  width: 30px;
  height: 100%;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-left: 1px solid #000000;
  background: #c0c0c0;
  color: #000000;
  box-shadow:
    inset 1.5px 1.5px 0 #ffffff,
    inset -1.5px -1.5px 0 #808080;
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-weight: 800;
  line-height: 1;
}

.gw31-close-btn {
  cursor: pointer;
  font-size: 1.05rem;
}

.gw31-close-btn:active {
  box-shadow:
    inset 1.5px 1.5px 0 #808080,
    inset -1.5px -1.5px 0 #ffffff;
}

.gw31-close-btn:focus-visible {
  outline: 1px dotted #000000;
  outline-offset: -4px;
}

.grendy-win31-menubar {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.25rem 0.65rem;
  background: #c0c0c0;
  color: #000000;
  border-bottom: 1px solid #000000;
  font-family: 'MS Sans Serif', var(--font-mono), sans-serif;
  font-size: 0.75rem;
  font-weight: 600;
}

.winner-modal-card.has-grendy-win31 .winner-modal-content {
  margin: 0 5px 5px;
  padding: clamp(1.25rem, 3vw, 2rem);
  border: 2px solid #000000;
  background:
    repeating-linear-gradient(0deg, rgba(226, 241, 255, 0.03) 0 1px, transparent 1px 3px),
    radial-gradient(circle at 22% 45%, rgba(56, 189, 248, 0.12), transparent 56%),
    #05080d;
  box-shadow:
    inset 2px 2px 0 #808080,
    inset -2px -2px 0 #ffffff;
}

.winner-modal-card.has-grendy-win31 .winner-portrait-box {
  position: relative;
  border-radius: 0;
  border: 2px solid #000000;
  background: #0b111b;
  box-shadow:
    inset 2px 2px 0 #808080,
    inset -2px -2px 0 #ffffff,
    0 0 24px rgba(147, 197, 253, 0.16);
}

.gw31-crt-hud {
  position: absolute;
  right: 6px;
  bottom: 6px;
  padding: 2px 6px;
  background: rgba(5, 8, 13, 0.85);
  border: 1px solid rgba(226, 241, 255, 0.45);
  color: #e2f1ff;
  font-family: var(--font-mono);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.winner-modal-card.has-grendy-win31 .winner-congrats-pill {
  border-radius: 0;
  background: #000080;
  color: #ffffff;
  border: 1px solid #c0c0c0;
  box-shadow:
    inset 1px 1px 0 #3b82f6,
    inset -1px -1px 0 #000040;
}

.winner-modal-card.has-grendy-win31 .winner-special-pill {
  border-radius: 0;
  background: #0b1220;
  border: 1px solid rgba(147, 197, 253, 0.65);
  color: #93c5fd;
}

.winner-modal-card.has-grendy-win31 .winner-absen-tag {
  color: #93c5fd;
  text-shadow: 0 0 8px rgba(147, 197, 253, 0.35);
}

.winner-modal-card.has-grendy-win31 .winner-fullname {
  color: #e2f1ff;
  font-family: var(--font-mono);
  text-shadow: 0 0 12px rgba(226, 241, 255, 0.28);
}

.winner-modal-card.has-grendy-win31 .winner-role-line {
  color: #cbd5e1;
}

.winner-modal-card.has-grendy-win31 .winner-signature {
  color: #bfdbfe;
  font-family: var(--font-mono);
  font-style: normal;
  opacity: 0.92;
}

.winner-modal-card.has-grendy-win31 .winner-tag-chip {
  border-radius: 0;
  background: #0b1628;
  border: 1px solid rgba(147, 197, 253, 0.45);
  color: #e2f1ff;
}

.winner-modal-card.has-grendy-win31 .winner-btn-primary,
.winner-modal-card.has-grendy-win31 .winner-btn-secondary {
  border-radius: 0;
  border: 1px solid #000000;
  background: #c0c0c0;
  color: #000000;
  font-family: 'MS Sans Serif', var(--font-mono), sans-serif;
  font-weight: 700;
  box-shadow:
    inset 2px 2px 0 #ffffff,
    inset -2px -2px 0 #808080;
}

.winner-modal-card.has-grendy-win31 .winner-btn-primary {
  outline: 1px solid #000000;
  box-shadow:
    inset 0 0 0 1px #000000,
    inset 2px 2px 0 #ffffff,
    inset -2px -2px 0 #808080;
}

.winner-modal-card.has-grendy-win31 .winner-btn-primary:hover:not(:disabled),
.winner-modal-card.has-grendy-win31 .winner-btn-secondary:hover {
  background: #d4d4d4;
}

.winner-modal-card.has-grendy-win31 .winner-btn-primary:active:not(:disabled),
.winner-modal-card.has-grendy-win31 .winner-btn-secondary:active {
  box-shadow:
    inset 2px 2px 0 #808080,
    inset -2px -2px 0 #ffffff;
}

.winner-modal-card.has-grendy-win31 .winner-btn-primary:focus-visible,
.winner-modal-card.has-grendy-win31 .winner-btn-secondary:focus-visible {
  outline: 1px dotted #000000;
  outline-offset: -4px;
}

/* Desain Kartu Khusus Melda (#26): Rose Ridge Vertical Ascent */
.winner-modal-card.has-melda-rose-ridge {
  background:
    radial-gradient(circle at 82% 16%, rgba(255, 77, 141, 0.2), transparent 48%),
    radial-gradient(circle at 18% 88%, rgba(249, 180, 203, 0.16), transparent 52%),
    linear-gradient(155deg, #1d0c1b 0%, #2e1329 52%, #4a1e3e 100%);
  border: 1.5px solid rgba(249, 180, 203, 0.52);
  color: #fff0f5;
  box-shadow:
    0 24px 68px rgba(15, 5, 14, 0.82),
    0 0 36px rgba(255, 77, 141, 0.18);
}

.melda-ridge-ornaments {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 1;
}

.mr-topo-svg {
  position: absolute;
  top: -12px;
  right: -12px;
  width: 220px;
  height: 220px;
  opacity: 0.9;
}

.mr-ridge-svg {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 82px;
}

.mr-elev-badge {
  position: absolute;
  top: 16px;
  right: 64px;
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  background: rgba(255, 77, 141, 0.16);
  border: 1px solid rgba(249, 180, 203, 0.42);
  color: #ffd8e4;
  font-family: var(--font-mono);
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.winner-modal-card.has-melda-rose-ridge .winner-portrait-box {
  border-color: rgba(249, 180, 203, 0.72);
  background: #2e1329;
  box-shadow:
    0 18px 42px rgba(15, 5, 14, 0.65),
    0 0 24px rgba(255, 77, 141, 0.22);
}

.winner-modal-card.has-melda-rose-ridge .winner-congrats-pill {
  background: linear-gradient(135deg, #ff4d8d, #ec8fb0);
  color: #1d0c1b;
}

.winner-modal-card.has-melda-rose-ridge .winner-absen-tag {
  color: #f9b4cb;
}

.winner-modal-card.has-melda-rose-ridge .winner-fullname {
  color: #fff9fb;
}

.winner-modal-card.has-melda-rose-ridge .winner-role-line {
  color: #ffd8e4;
}

.winner-modal-card.has-melda-rose-ridge .winner-signature {
  color: #f9b4cb;
}

.winner-modal-card.has-melda-rose-ridge .winner-tag-chip {
  background: rgba(29, 12, 27, 0.72);
  border-color: rgba(249, 180, 203, 0.4);
  color: #fff0f5;
}

.winner-modal-card.has-melda-rose-ridge .winner-btn-primary {
  background: linear-gradient(135deg, #ff4d8d, #c96a90);
  color: #fff9fb;
}

.winner-modal-card.has-melda-rose-ridge .winner-btn-secondary {
  background: rgba(29, 12, 27, 0.75);
  border-color: rgba(249, 180, 203, 0.42);
  color: #fff0f5;
}

@media (max-width: 680px) {
  .mr-elev-badge {
    display: none;
  }
}
</style>
