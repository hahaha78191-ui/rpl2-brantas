<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, watch } from 'vue'
import { students, type MemberTheme, type Student } from '@/data/classData'
import { animateOnScroll, useGsapContext } from '@/composables/useGsapAnimations'
import { exportGroups, type ExportFormat } from '@/utils/groupExport'
import { playExplosionSfx, playSpecialBacksound, stopSpecialBacksound } from '@/utils/specialAudio'
import nahidaDeco from '@/assets/spesialCard/nahida_comment_deco_transparent.png'
import nahidaCurious from '@/assets/spesialCard/nahida_curious.png'
import nahidaFists from '@/assets/spesialCard/nahida_fists.png'
import nahidaFloating from '@/assets/spesialCard/nahida_floating_transparent.png'
import nahidaWink from '@/assets/spesialCard/nahida_wink.png'
import waifuIchika from '@/assets/spesialCard/raihaan/ichika.png'
import waifuNino from '@/assets/spesialCard/raihaan/nino.png'
import waifuMiko from '@/assets/spesialCard/raihaan/miko.png'
import waifuYotsuba from '@/assets/spesialCard/raihaan/yotsuba.png'
import waifuItsuki from '@/assets/spesialCard/raihaan/itsuki.png'

const HabibBlackholeIntro = defineAsyncComponent(() => import('./HabibBlackholeIntro.vue'))
const ArlanNavalIntro = defineAsyncComponent(() => import('./ArlanNavalIntro.vue'))
const MubarokMasterballIntro = defineAsyncComponent(() => import('./MubarokMasterballIntro.vue'))
const AnanditaMathIntro = defineAsyncComponent(() => import('./AnanditaMathIntro.vue'))
const NikkoNahidaIntro = defineAsyncComponent(() => import('./NikkoNahidaIntro.vue'))
const AfaMailboxIntro = defineAsyncComponent(() => import('./AfaMailboxIntro.vue'))
const FadhilSpiderverseIntro = defineAsyncComponent(() => import('./FadhilSpiderverseIntro.vue'))
const RaihaanIsekaiIntro = defineAsyncComponent(() => import('./RaihaanIsekaiIntro.vue'))
const LukluulRoseIntro = defineAsyncComponent(() => import('./LukluulRoseIntro.vue'))
const NaznaSunflowerIntro = defineAsyncComponent(() => import('./NaznaSunflowerIntro.vue'))
const ChoerulNukeIntro = defineAsyncComponent(() => import('./ChoerulNukeIntro.vue'))
const WibianLightningIntro = defineAsyncComponent(() => import('./WibianLightningIntro.vue'))
const AhmadLineFollowerIntro = defineAsyncComponent(() => import('./AhmadLineFollowerIntro.vue'))
const ArkanaBinocularIntro = defineAsyncComponent(() => import('./ArkanaBinocularIntro.vue'))
const IndiShutdownIntro = defineAsyncComponent(() => import('./IndiShutdownIntro.vue'))
const GrendyRetroOsIntro = defineAsyncComponent(() => import('./GrendyRetroOsIntro.vue'))

type RandomMode = 'student' | 'group'
type GroupSplitMethod = 'by-groups' | 'by-size'

const sectionRef = ref<HTMLElement | null>(null)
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

const openMysteryBox = (boxIndex: number) => {
  const winner = pendingWinner.value
  if (!winner || selectedBoxIndex.value !== null) return

  selectedBoxIndex.value = boxIndex
  isRolling.value = false
  pendingWinner.value = null
  openingWinner.value = winner

  // Khusus Afa (#01), Ahmad (#02), Anandita (#05), Arkana (#07), Arlan (#08), Choerul (#11), Fadhil (#14), Nikko (#15), Grendy (#17), Habib (#18), Indi (#20), Lukluul (#24), Mubarok (#27), Nazna (#28), Raihaan (#32), Wibian (#36): Full-page intro
  if (
    winner.absen === 1 ||
    winner.absen === 2 ||
    winner.absen === 5 ||
    winner.absen === 7 ||
    winner.absen === 8 ||
    winner.absen === 11 ||
    winner.absen === 14 ||
    winner.absen === 15 ||
    winner.absen === 17 ||
    winner.absen === 18 ||
    winner.absen === 20 ||
    winner.absen === 24 ||
    winner.absen === 27 ||
    winner.absen === 28 ||
    winner.absen === 32 ||
    winner.absen === 36
  ) {
    rollTimer = window.setTimeout(() => {
      selectedBoxIndex.value = null
      isSpecialIntro.value = true
      playSpecialBacksound(winner.absen)
    }, 450)
    return
  }

  // Siswa lainnya: kotak bergetar singkat lalu langsung muncul kartu Selamat
  rollTimer = window.setTimeout(() => {
    selectedBoxIndex.value = null
    commitWinner(winner)
  }, 550)
}

const pickRandomStudent = () => {
  const pool = remainingStudents.value
  if (pool.length === 0) return

  const winner = pool[Math.floor(Math.random() * pool.length)] ?? students[0]
  if (!winner) return

  clearSpinTimers()
  stopSpecialBacksound()
  isRolling.value = true
  isSpecialIntro.value = false
  selectedBoxIndex.value = null
  pendingWinner.value = winner
  openingWinner.value = null
  showWinnerBurst.value = false
  showWinnerModal.value = true
}

// Temporary helper to preview Grendy (#17) intro + card without randomizing
const previewGrendyIntro = () => {
  const grendy = students.find((s) => s.absen === 17)
  if (!grendy) return

  clearSpinTimers()
  stopSpecialBacksound()
  isRolling.value = false
  selectedBoxIndex.value = null
  pendingWinner.value = null
  openingWinner.value = grendy
  showWinnerBurst.value = false
  isSpecialIntro.value = true
  showWinnerModal.value = true
  playSpecialBacksound(grendy.absen)
}

const closeWinnerModal = () => {
  if (isSpecialIntro.value || selectedBoxIndex.value !== null) return
  stopSpecialBacksound()
  isRolling.value = false
  pendingWinner.value = null
  openingWinner.value = null
  showWinnerModal.value = false
}

const resetStudentHistory = () => {
  clearSpinTimers()
  stopSpecialBacksound()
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

// Mode 2: Acak Kelompok + Menu Pilih + Export PNG/JPG/PDF
const groupTitle = ref('Pembagian Kelompok XI RPL 2')
const splitMethod = ref<GroupSplitMethod>('by-groups')
const splitValue = ref(6)
const selectedAbsens = ref<number[]>(students.map((s) => s.absen))
const showStudentMenu = ref(false)
const generatedGroups = ref<Student[][]>([])
const copied = ref(false)
const isExporting = ref<ExportFormat | null>(null)

const selectedStudents = computed(() => {
  const set = new Set(selectedAbsens.value)
  return students.filter((s) => set.has(s.absen))
})

const maxSplitValue = computed(() => Math.max(2, selectedStudents.value.length))

const toggleStudent = (absen: number) => {
  if (selectedAbsens.value.includes(absen)) {
    selectedAbsens.value = selectedAbsens.value.filter((a) => a !== absen)
  } else {
    selectedAbsens.value = [...selectedAbsens.value, absen]
  }
}

const selectAllStudents = () => {
  selectedAbsens.value = students.map((s) => s.absen)
}

const clearAllStudents = () => {
  selectedAbsens.value = []
}

const shuffleStudents = (list: Student[]) => {
  const arr = [...list]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = temp
  }
  return arr
}

const generateGroups = () => {
  const pool = selectedStudents.value
  if (pool.length < 2) {
    generatedGroups.value = pool.length === 1 ? [[pool[0]!]] : []
    return
  }

  const clampedVal = Math.min(Math.max(2, splitValue.value || 2), pool.length)
  splitValue.value = clampedVal

  const totalGroups =
    splitMethod.value === 'by-groups' ? clampedVal : Math.max(1, Math.ceil(pool.length / clampedVal))

  const shuffled = shuffleStudents(pool)
  const buckets: Student[][] = Array.from({ length: totalGroups }, () => [])

  shuffled.forEach((student, idx) => {
    buckets[idx % totalGroups]?.push(student)
  })

  generatedGroups.value = buckets.filter((g) => g.length > 0)
  copied.value = false
}

const copyGroups = async () => {
  if (generatedGroups.value.length === 0) return
  const header = groupTitle.value.trim() || 'Pembagian Kelompok XI RPL 2'
  const text =
    `${header}\n\n` +
    generatedGroups.value
      .map(
        (group, idx) =>
          `Kelompok ${idx + 1} (${group.length} orang):\n` +
          group.map((s, i) => `${i + 1}. ${s.name} (Absen ${s.displayAbsen})`).join('\n'),
      )
      .join('\n\n')

  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 2000)
  } catch {
    copied.value = false
  }
}

const handleExport = async (format: ExportFormat) => {
  if (generatedGroups.value.length === 0 || isExporting.value) return
  isExporting.value = format
  try {
    await exportGroups(format, {
      title: groupTitle.value,
      groups: generatedGroups.value,
    })
  } finally {
    isExporting.value = null
  }
}

const { initGsap } = useGsapContext(() => sectionRef.value)

onMounted(() => {
  initGsap(() => {
    animateOnScroll('.randomizer-header', '.randomizer-header', { y: 24, duration: 0.55 })
    animateOnScroll('.randomizer-panel', '.randomizer-panel', { y: 28, duration: 0.6 })
  })
})

watch(showWinnerModal, (open) => {
  if (typeof document !== 'undefined') {
    document.body.style.overflow = open ? 'hidden' : ''
  }
})

onUnmounted(() => {
  clearSpinTimers()
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<template>
  <section id="randomizer" ref="sectionRef" class="section randomizer-section">
    <div class="container">
      <div class="section-header randomizer-header">
        <div class="randomizer-heading-row">
          <div>
            <span class="section-tag">Class Tools</span>
            <h2>Acak Siswa &amp; Kelompok</h2>
            <p>Pilih siswa secara acak atau bagi kelompok otomatis dari {{ students.length }} siswa XI RPL 2.</p>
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
          <div
            class="student-result-card"
            :class="{ empty: !currentPick, burst: showWinnerBurst }"
          >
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
              {{
                remainingStudents.length === 0 ? 'Semua Siswa Terpilih' : 'Buka Mystery Box'
              }}
            </button>

            <button
              v-if="pickedHistory.length > 0"
              type="button"
              class="btn-secondary-action"
              @click="resetStudentHistory"
            >
              Reset ({{ pickedHistory.length }})
            </button>

            <!-- Temporary button to preview Grendy (#17) intro & card -->
            <button
              type="button"
              class="btn-secondary-action"
              @click="previewGrendyIntro"
            >
              Preview Grendy (Temp)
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
              <span>#{{ s.displayAbsen }} {{ s.nickname }}</span>
            </span>
          </div>
        </div>
      </div>

      <!-- Panel Acak Kelompok -->
      <div v-else class="card randomizer-panel group-panel">
        <div class="group-menu-grid">
          <div class="menu-field menu-field-title">
            <label for="group-title-input">Judul Kelompok</label>
            <input
              id="group-title-input"
              v-model="groupTitle"
              type="text"
              class="menu-input"
              placeholder="Contoh: Kelompok Proyek Web XI RPL 2"
            />
          </div>

          <div class="menu-field">
            <label for="split-method-select">Menu Pilih Pembagian</label>
            <select id="split-method-select" v-model="splitMethod" class="menu-select">
              <option value="by-groups">Bagi berdasarkan Jumlah Kelompok</option>
              <option value="by-size">Bagi berdasarkan Anggota per Kelompok</option>
            </select>
          </div>

          <div class="menu-field">
            <label for="group-count-input">
              {{ splitMethod === 'by-groups' ? 'Jumlah Kelompok' : 'Anggota / Kelompok' }}
            </label>
            <div class="stepper">
              <button
                type="button"
                class="stepper-btn"
                aria-label="Kurangi"
                @click="splitValue = Math.max(2, splitValue - 1)"
              >
                −
              </button>
              <input
                id="group-count-input"
                v-model.number="splitValue"
                type="number"
                min="2"
                :max="maxSplitValue"
                class="stepper-input"
              />
              <button
                type="button"
                class="stepper-btn"
                aria-label="Tambah"
                @click="splitValue = Math.min(maxSplitValue, splitValue + 1)"
              >
                +
              </button>
            </div>
          </div>

          <div class="menu-field">
            <label>Peserta Terpilih</label>
            <button
              type="button"
              class="btn-secondary-action student-picker-toggle"
              @click="showStudentMenu = !showStudentMenu"
            >
              <span>Pilih Siswa ({{ selectedStudents.length }}/{{ students.length }})</span>
              <span>{{ showStudentMenu ? 'Tutup' : 'Buka' }}</span>
            </button>
          </div>
        </div>

        <!-- Menu Pilih Siswa -->
        <div v-if="showStudentMenu" class="student-picker-drawer">
          <div class="drawer-head">
            <span>Centang / klik siswa yang akan diikutsertakan dalam pengacakan:</span>
            <div class="drawer-actions">
              <button type="button" class="drawer-link" @click="selectAllStudents">Pilih Semua</button>
              <button type="button" class="drawer-link" @click="clearAllStudents">Kosongkan</button>
            </div>
          </div>
          <div class="student-chip-grid">
            <button
              v-for="s in students"
              :key="s.absen"
              type="button"
              class="student-select-chip"
              :class="{ selected: selectedAbsens.includes(s.absen) }"
              @click="toggleStudent(s.absen)"
            >
              <span class="chip-num">{{ String(s.displayAbsen).padStart(2, '0') }}</span>
              <span class="chip-name">{{ s.nickname }}</span>
            </button>
          </div>
        </div>

        <div class="group-toolbar">
          <button
            type="button"
            class="btn-primary-action"
            :disabled="selectedStudents.length < 1"
            @click="generateGroups"
          >
            Acak Kelompok
          </button>

          <div class="group-export-actions">
            <button
              type="button"
              class="btn-secondary-action"
              :disabled="generatedGroups.length === 0"
              @click="copyGroups"
            >
              {{ copied ? 'Tersalin' : 'Salin Teks' }}
            </button>
            <button
              type="button"
              class="btn-export"
              :disabled="generatedGroups.length === 0 || isExporting !== null"
              @click="handleExport('png')"
            >
              {{ isExporting === 'png' ? '...' : 'PNG' }}
            </button>
            <button
              type="button"
              class="btn-export"
              :disabled="generatedGroups.length === 0 || isExporting !== null"
              @click="handleExport('jpg')"
            >
              {{ isExporting === 'jpg' ? '...' : 'JPG' }}
            </button>
            <button
              type="button"
              class="btn-export btn-export-pdf"
              :disabled="generatedGroups.length === 0 || isExporting !== null"
              @click="handleExport('pdf')"
            >
              {{ isExporting === 'pdf' ? '...' : 'PDF' }}
            </button>
          </div>
        </div>

        <div v-if="generatedGroups.length > 0" class="groups-grid">
          <article v-for="(group, idx) in generatedGroups" :key="idx" class="group-card">
            <header class="group-card-head">
              <h4>Kelompok {{ idx + 1 }}</h4>
              <span class="group-count-pill">{{ group.length }} siswa</span>
            </header>
            <ul class="group-member-list">
              <li v-for="member in group" :key="member.absen" class="group-member-item">
                <span class="member-absen">{{ String(member.displayAbsen).padStart(2, '0') }}</span>
                <span class="member-name">{{ member.name }}</span>
              </li>
            </ul>
          </article>
        </div>
        <p v-else class="empty-groups-msg">
          <template v-if="selectedStudents.length < 1">
            Pilih minimal 1 siswa pada menu <strong>Pilih Siswa</strong> untuk membuat kelompok.
          </template>
          <template v-else>
            Atur menu pembagian di atas, lalu klik <strong>Acak Kelompok</strong> untuk menampilkan hasil pembagian.
          </template>
        </p>
      </div>
    </div>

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
        <div v-if="isRolling || selectedBoxIndex !== null" class="winner-modal-card winner-rolling-card">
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

        <!-- FASE 2A: FULL-PAGE SPECIAL INTROS -->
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
            <HabibBlackholeIntro @complete="finishSpecialIntro" />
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

          <template v-else-if="openingWinner.absen === 32">
            <RaihaanIsekaiIntro @complete="finishSpecialIntro" />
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

          <template v-else-if="openingWinner.absen === 17">
            <GrendyRetroOsIntro @complete="finishSpecialIntro" />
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
              'has-grendy-win31': currentPick.absen === 17,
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
                <path d="M80 112 C56 104, 24 88, 12 66 C36 68, 60 80, 80 104 Z" fill="#27272a" stroke="#e4e4e7" stroke-width="1.4" />
                <path d="M80 112 C104 104, 136 88, 148 66 C124 68, 100 80, 80 104 Z" fill="#27272a" stroke="#e4e4e7" stroke-width="1.4" />
                <path d="M80 108 C50 92, 30 66, 28 38 C52 52, 68 74, 80 102 Z" fill="#3f3f46" stroke="#e4e4e7" stroke-width="1.4" />
                <path d="M80 108 C110 92, 130 66, 132 38 C108 52, 92 74, 80 102 Z" fill="#3f3f46" stroke="#e4e4e7" stroke-width="1.4" />
                <path d="M80 106 C56 84, 48 56, 54 28 C70 46, 76 72, 80 102 Z" fill="#52525b" stroke="#f4f4f5" stroke-width="1.3" />
                <path d="M80 106 C104 84, 112 56, 106 28 C90 46, 84 72, 80 102 Z" fill="#52525b" stroke="#f4f4f5" stroke-width="1.3" />
                <path d="M80 106 C66 80, 66 48, 80 20 C94 48, 94 80, 80 106 Z" fill="#09090b" stroke="#f8fafc" stroke-width="1.5" />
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
              <svg class="anime-hand-l anime-hand-tl" viewBox="0 0 220 150" fill="none">
                <g transform="translate(0, 150) scale(1, -1)">
                  <path
                    d="M8 78 L66 72 C76 66, 84 52, 98 44 C112 36, 122 24, 126 12 C131 6, 139 8, 138 18 C137 32, 128 45, 114 55 L196 55 C208 55, 209 69, 197 71 L142 74 C147 80, 145 89, 137 91 C141 97, 138 105, 131 107 C134 113, 130 120, 122 122 C116 127, 94 128, 72 126 L8 134 Z"
                    fill="#fde6d8"
                    stroke="#3b2618"
                    stroke-width="2.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <ellipse cx="195" cy="61" rx="7" ry="3.4" fill="#fff5f0" stroke="#3b2618" stroke-width="1.6" />
                  <ellipse cx="131" cy="14" rx="3.2" ry="6.2" transform="rotate(18 131 14)" fill="#fff5f0" stroke="#3b2618" stroke-width="1.6" />
                  <path d="M164 58 V68 M168 58 V68 M122 36 L128 40 M131 74 C131 80, 131 86, 129 91 M127 91 C127 97, 126 102, 124 107 M74 84 V116" stroke="#8c5a3c" stroke-width="1.5" stroke-linecap="round" />
                </g>
              </svg>

              <!-- Tangan kanan-bawah bentuk L (jempol & telunjuk membingkai) -->
              <svg class="anime-hand-l anime-hand-br" viewBox="0 0 220 150" fill="none">
                <g transform="translate(220, 0) scale(-1, 1)">
                  <path
                    d="M8 78 L66 72 C76 66, 84 52, 98 44 C112 36, 122 24, 126 12 C131 6, 139 8, 138 18 C137 32, 128 45, 114 55 L196 55 C208 55, 209 69, 197 71 L142 74 C147 80, 145 89, 137 91 C141 97, 138 105, 131 107 C134 113, 130 120, 122 122 C116 127, 94 128, 72 126 L8 134 Z"
                    fill="#fde6d8"
                    stroke="#3b2618"
                    stroke-width="2.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <ellipse cx="195" cy="61" rx="7" ry="3.4" fill="#fff5f0" stroke="#3b2618" stroke-width="1.6" />
                  <ellipse cx="131" cy="14" rx="3.2" ry="6.2" transform="rotate(18 131 14)" fill="#fff5f0" stroke="#3b2618" stroke-width="1.6" />
                  <path d="M164 58 V68 M168 58 V68 M122 36 L128 40 M131 74 C131 80, 131 86, 129 91 M127 91 C127 97, 126 102, 124 107 M74 84 V116" stroke="#8c5a3c" stroke-width="1.5" stroke-linecap="round" />
                </g>
              </svg>

              <!-- Berbagai ornamen dari src/assets/spesialCard -->
              <img :src="nahidaDeco" alt="" class="nikko-orn nikko-orn-deco" />
              <img :src="nahidaFloating" alt="" class="nikko-orn nikko-orn-floating" />
              <img :src="nahidaWink" alt="" class="nikko-orn nikko-orn-wink" />
              <img :src="nahidaCurious" alt="" class="nikko-orn nikko-orn-curious" />
              <img :src="nahidaFists" alt="" class="nikko-orn nikko-orn-fists" />
            </div>
          </template>
          <!-- Efek Dekorasi Tema Portofolio Siswa -->
          <div class="winner-decor-layer" aria-hidden="true">
            <template v-if="winnerDecor === 'cosmic'">
              <span class="w-orb w-orb-1"></span>
              <span class="w-orb w-orb-2"></span>
            </template>
            <template v-else-if="winnerDecor === 'grid'">
              <span class="w-grid-lines"></span>
              <span class="w-corner w-corner-tl"></span>
              <span class="w-corner w-corner-br"></span>
            </template>
            <template v-else-if="winnerDecor === 'retro' && currentPick.absen !== 17">
              <div class="w-retro-bar">
                <span>PORTRAIT.TXT - [{{ currentPick.nickname.toUpperCase() }}]</span>
                <span>▼ ▲</span>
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
                  @click="showWinnerModal = false"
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
            @click="showWinnerModal = false"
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
                <span class="winner-congrats-pill">SELAMAT! KAMU TERPILIH</span>
                <span v-if="isSpecialPortfolioWinner" class="winner-special-pill">
                  SPECIAL PORTFOLIO
                </span>
              </div>
              <span class="winner-absen-tag">
                ABSEN {{ String(currentPick.displayAbsen).padStart(2, '0') }} · {{ currentPick.nickname }}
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
                  :disabled="remainingStudents.length === 0"
                  @click="pickRandomStudent()"
                >
                  Acak Lagi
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
                <button
                  type="button"
                  class="winner-btn-secondary"
                  @click="showWinnerModal = false"
                >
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
                <span class="winner-congrats-pill">SELAMAT! KAMU TERPILIH</span>
                <span v-if="isSpecialPortfolioWinner" class="winner-special-pill">
                  SPECIAL PORTFOLIO
                </span>
              </div>
              <span class="winner-absen-tag">
                ABSEN {{ String(currentPick.displayAbsen).padStart(2, '0') }} · {{ currentPick.nickname }}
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
                  :disabled="remainingStudents.length === 0"
                  @click="pickRandomStudent()"
                >
                  Acak Lagi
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
                <button
                  type="button"
                  class="winner-btn-secondary"
                  @click="showWinnerModal = false"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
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
  transition: background-color 0.2s ease, color 0.2s ease;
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
  transition: border-color 0.2s ease, box-shadow 0.3s ease;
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
  transition: transform 0.18s ease, opacity 0.2s ease;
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
  transition: border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease;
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

.btn-export {
  padding: 0.68rem 0.95rem;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.38);
  background: rgba(15, 23, 42, 0.75);
  color: #7dd3fc;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.btn-export:hover:not(:disabled) {
  background: #0284c7;
  border-color: #38bdf8;
  color: #ffffff;
}

.btn-export:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-export-pdf {
  border-color: rgba(244, 63, 94, 0.42);
  color: #fda4af;
}

.btn-export-pdf:hover:not(:disabled) {
  background: #e11d48;
  border-color: #fb7185;
  color: #ffffff;
}

.groups-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 1rem;
}

.group-card {
  padding: 1rem 1.1rem;
  border-radius: 14px;
  background: #080b10;
  border: 1px solid var(--border);
}

.group-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding-bottom: 0.65rem;
  margin-bottom: 0.65rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.group-card-head h4 {
  margin: 0;
  font-size: 0.98rem;
  color: #ffffff;
}

.group-count-pill {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: #38bdf8;
}

.group-member-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
}

.group-member-item {
  display: flex;
  align-items: baseline;
  gap: 0.55rem;
  font-size: 0.85rem;
  color: #e2e8f0;
}

.member-absen {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--text-muted);
  flex: 0 0 auto;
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
  overflow-y: auto;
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
  transition: transform 0.22s ease, border-color 0.22s ease, opacity 0.25s ease, box-shadow 0.22s ease;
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
  box-shadow: 10px 10px 0 var(--w-accent), 0 24px 60px rgba(0, 0, 0, 0.6);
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

.c-1 { --dx: -240px; --dy: -150px; }
.c-2 { --dx: 220px; --dy: -160px; }
.c-3 { --dx: -180px; --dy: 140px; }
.c-4 { --dx: 210px; --dy: 150px; }
.c-5 { --dx: -290px; --dy: 20px; }
.c-6 { --dx: 290px; --dy: -10px; }
.c-7 { --dx: -90px; --dy: -190px; }
.c-8 { --dx: 110px; --dy: -180px; }
.c-9 { --dx: -110px; --dy: 170px; }
.c-10 { --dx: 130px; --dy: 170px; }
.c-11 { --dx: -260px; --dy: -80px; }
.c-12 { --dx: 260px; --dy: 80px; }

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
    box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65), 0 0 36px var(--w-ghost);
  }
  50% {
    box-shadow: 0 28px 90px rgba(0, 0, 0, 0.7), 0 0 72px var(--w-accent);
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

.nikko-ornaments-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
}

.anime-hand-l {
  position: absolute;
  width: clamp(86px, 12vw, 122px);
  height: auto;
  filter: drop-shadow(0 8px 16px rgba(34, 63, 45, 0.3));
}

.anime-hand-tl {
  top: -28px;
  left: -26px;
  animation: hand-frame-tl 2.6s ease-in-out infinite;
}

.anime-hand-br {
  bottom: -28px;
  right: -26px;
  animation: hand-frame-br 2.6s ease-in-out infinite;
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
  background: radial-gradient(circle at 82% 18%, rgba(148, 163, 184, 0.22), transparent 46%),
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
</style>
