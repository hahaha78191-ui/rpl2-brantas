<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type CSSProperties } from 'vue'
import { ScrollSmoother } from 'gsap/ScrollSmoother'
import { students, type Student } from '@/data/classData'
import { isLowEndDevice } from '@/utils/deviceCapabilities'

type AnimationPhase =
  | 'idle'
  | 'gathering'
  | 'shuffling'
  | 'dealing'
  | 'ready'
  | 'revealing'
  | 'celebrating'

interface StudentGroup {
  id: number
  students: Student[]
  accent: string
}

interface StackOffset {
  x: number
  y: number
  rotation: number
  riffle: number
}

const groupAccents = [
  '#6f879c',
  '#aa7677',
  '#9c875b',
  '#827895',
  '#688675',
  '#9d795f',
  '#718493',
  '#9c7485',
  '#8a865f',
  '#728a82',
  '#917b9e',
  '#9b806b',
]
const confettiPieces = Array.from({ length: 42 }, (_, index) => index)
const groupCount = ref(Math.min(6, Math.max(students.length, 1)))
const taskName = ref('')
const revealDelayAmount = ref(1)
const revealDelayUnit = ref<'seconds' | 'minutes'>('seconds')
const teams = ref<StudentGroup[]>([])
const revealedStudents = ref(new Set<number>())
const visibleStudents = ref(new Set<number>())
const phase = ref<AnimationPhase>('idle')
const stageRef = ref<HTMLElement | null>(null)
const stackOffsets = ref<Record<number, StackOffset>>({})
const dealOrder = ref<Record<number, number>>({})
const flipDelays = ref<Record<number, number>>({})
const showResultsPage = ref(false)
const welcomeAnimationActive = ref(false)
const lowEndDevice = ref(false)
const mobileLayout = ref(false)
const exporting = ref(false)
const exportError = ref('')
const resultsPageRef = ref<HTMLElement | null>(null)
const welcomeCards = Array.from({ length: 7 }, (_, index) => index)
const activeWaits = new Set<() => void>()
let runId = 0
let audioContext: AudioContext | null = null
let cardObserver: IntersectionObserver | null = null
let mobileMediaQuery: MediaQueryList | null = null

const isAnimating = computed(
  () => phase.value === 'gathering' || phase.value === 'shuffling' || phase.value === 'dealing',
)
const canReveal = computed(() => phase.value === 'ready' || phase.value === 'revealing')
const simpleMode = computed(() => lowEndDevice.value || mobileLayout.value)
const taskTitle = computed(() => taskName.value.trim())
const maxGroupCount = computed(() => Math.max(students.length, 1))
const allStudentsRevealed = computed(
  () => students.length > 0 && revealedStudents.value.size === students.length,
)

function cancelPendingWork(): void {
  runId += 1
  activeWaits.forEach((cancel) => cancel())
}

function wait(milliseconds: number, token: number): Promise<boolean> {
  return new Promise((resolve) => {
    let timer = 0
    const finish = () => {
      window.clearTimeout(timer)
      activeWaits.delete(cancel)
      resolve(token === runId)
    }
    const cancel = () => finish()
    timer = window.setTimeout(finish, milliseconds)
    activeWaits.add(cancel)
  })
}

function shuffledStudents(): Student[] {
  const shuffled = [...students]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const currentStudent = shuffled[index]
    const swapStudent = shuffled[swapIndex]
    if (currentStudent && swapStudent) {
      shuffled[index] = swapStudent
      shuffled[swapIndex] = currentStudent
    }
  }
  return shuffled
}

function createGroups(): StudentGroup[] {
  const requestedCount = Number.isFinite(groupCount.value) ? Math.floor(groupCount.value) : 1
  const count = Math.min(Math.max(1, requestedCount), maxGroupCount.value)
  const nextGroups = Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    students: [] as Student[],
    accent: groupAccents[index % groupAccents.length] ?? '#38bdf8',
  }))

  shuffledStudents().forEach((student, index) => {
    const group = nextGroups[index % count]
    if (group) group.students.push(student)
  })

  return nextGroups
}

function cardStyle(student: Student, group: StudentGroup): CSSProperties {
  const offset = stackOffsets.value[student.id]
  const theme = student.theme

  return {
    '--group-accent': group.accent,
    '--student-accent': theme?.accent ?? group.accent,
    '--student-accent-text': theme?.accentText ?? '#ffffff',
    '--student-bg': theme?.bg ?? '#f8fafc',
    '--student-surface': theme?.surface ?? '#ffffff',
    '--student-text': theme?.text ?? '#0f172a',
    '--student-muted': theme?.muted ?? '#64748b',
    '--student-border': theme?.border ?? 'rgba(15, 23, 42, 0.16)',
    '--stack-x': `${offset?.x ?? 0}px`,
    '--stack-y': `${offset?.y ?? 0}px`,
    '--stack-rotation': `${offset?.rotation ?? 0}deg`,
    '--riffle-x': `${offset?.riffle ?? 20}px`,
    '--riffle-half': `${(offset?.riffle ?? 20) / 2}px`,
    '--deal-delay': `${(dealOrder.value[student.id] ?? 0) * 70}ms`,
    '--flip-delay': `${flipDelays.value[student.id] ?? 0}ms`,
  } as CSSProperties
}

function shouldLoadPhoto(studentId: number): boolean {
  if (mobileLayout.value || !revealedStudents.value.has(studentId)) return false
  if (visibleStudents.value.has(studentId)) return true
  return !cardObserver
}

function observeResultCards(): void {
  if (!stageRef.value) return
  if (!('IntersectionObserver' in window)) return

  cardObserver?.disconnect()
  cardObserver = new IntersectionObserver(
    (entries) => {
      const nextVisible = new Set(visibleStudents.value)
      entries.forEach((entry) => {
        if (!(entry.target instanceof HTMLElement) || !entry.isIntersecting) return
        const studentId = Number(entry.target.dataset.studentId)
        if (Number.isFinite(studentId)) nextVisible.add(studentId)
        cardObserver?.unobserve(entry.target)
      })
      visibleStudents.value = nextVisible
    },
    { rootMargin: '100px' },
  )
  stageRef.value.querySelectorAll<HTMLElement>('[data-student-id]').forEach((card) => {
    cardObserver?.observe(card)
  })
}

function moveCameraTo(target: HTMLElement, behavior: ScrollBehavior): void {
  const page = resultsPageRef.value
  if (!page) return

  const pageRect = page.getBoundingClientRect()
  const targetRect = target.getBoundingClientRect()
  const targetCenter =
    page.scrollTop + targetRect.top - pageRect.top + targetRect.height / 2
  page.scrollTo({
    top: Math.max(0, targetCenter - page.clientHeight / 2),
    behavior,
  })
}

function getRevealDelayMilliseconds(): number {
  const amount = Number.isFinite(revealDelayAmount.value)
    ? Math.min(59, Math.max(1, Math.floor(revealDelayAmount.value)))
    : 1
  const unitInMilliseconds = revealDelayUnit.value === 'minutes' ? 60_000 : 1_000
  return amount * unitInMilliseconds
}

function setStackOffsets(): void {
  const stage = stageRef.value
  if (!stage) return

  const stageRect = stage.getBoundingClientRect()
  const centerX = stageRect.left + stageRect.width / 2
  const centerY = stageRect.top + stageRect.height / 2
  const offsets: Record<number, StackOffset> = {}

  stage.querySelectorAll<HTMLElement>('[data-student-id]').forEach((card) => {
    const studentId = Number(card.dataset.studentId)
    const rect = card.getBoundingClientRect()
    offsets[studentId] = {
      x: centerX - (rect.left + rect.width / 2),
      y: centerY - (rect.top + rect.height / 2),
      rotation: Math.random() * 14 - 7,
      riffle: studentId % 2 === 0 ? 24 : -24,
    }
  })
  stackOffsets.value = offsets
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !window.AudioContext) return null
  if (!audioContext || audioContext.state === 'closed') audioContext = new AudioContext()
  if (audioContext.state === 'suspended') void audioContext.resume()
  return audioContext
}

function playTone(
  frequency: number,
  endFrequency: number,
  duration: number,
  type: OscillatorType = 'sine',
): void {
  if (simpleMode.value) return
  const context = getAudioContext()
  if (!context) return

  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const start = context.currentTime
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, start)
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(0.045, start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
}

async function playGroupFlipCues(token: number): Promise<void> {
  for (const [index] of teams.value.entries()) {
    if (token !== runId) return
    playTone(480 + index * 65, 760 + index * 70, 0.15)
    if (index < teams.value.length - 1 && !(await wait(400, token))) return
  }
}

function finishCelebration(token: number): void {
  if (token !== runId || !allStudentsRevealed.value) return
  phase.value = simpleMode.value ? 'ready' : 'celebrating'
  playTone(523.25, 523.25, 0.4)
  playTone(659.25, 659.25, 0.45)
  playTone(783.99, 1046.5, 0.55)
}

async function playGroupWelcome(): Promise<void> {
  welcomeAnimationActive.value = !simpleMode.value
  if (!welcomeAnimationActive.value) return
  const token = runId
  if (await wait(1050, token)) welcomeAnimationActive.value = false
}

async function followDealingCamera(token: number): Promise<void> {
  for (const team of teams.value) {
    if (token !== runId) return
    const target = stageRef.value?.querySelector<HTMLElement>(
      `[data-group-id="${team.id}"]`,
    )
    if (target) moveCameraTo(target, 'smooth')
    if (!(await wait(team.students.length * 70, token))) return
  }
}

async function randomizeGroups(): Promise<void> {
  if (students.length === 0 || isAnimating.value) return
  cancelPendingWork()
  cardObserver?.disconnect()
  welcomeAnimationActive.value = false
  exportError.value = ''
  showResultsPage.value = true
  const token = runId
  teams.value = createGroups()
  revealedStudents.value = new Set()
  visibleStudents.value = new Set()
  stackOffsets.value = {}
  flipDelays.value = {}
  phase.value = simpleMode.value ? 'idle' : 'gathering'

  const nextDealOrder: Record<number, number> = {}
  let order = 0
  teams.value.forEach((team) => {
    team.students.forEach((student) => {
      nextDealOrder[student.id] = order
      order += 1
    })
  })
  dealOrder.value = nextDealOrder
  await nextTick()
  if (token !== runId) return
  observeResultCards()
  if (simpleMode.value) {
    phase.value = 'ready'
    return
  }

  phase.value = 'gathering'
  if (stageRef.value) moveCameraTo(stageRef.value, 'auto')
  setStackOffsets()
  await nextTick()
  playTone(240, 110, 0.42, 'sawtooth')
  if (!(await wait(600, token))) return

  phase.value = 'shuffling'
  playTone(180, 90, 1.1, 'sawtooth')
  if (!(await wait(1400, token))) return

  phase.value = 'dealing'
  void followDealingCamera(token)
  teams.value.forEach((team, index) => {
    if (index % 2 === 0) playTone(380 + index * 30, 620 + index * 35, 0.18, 'triangle')
  })
  const dealDuration = 750 + Math.max(0, students.length - 1) * 70 + 100
  if (!(await wait(dealDuration, token))) return
  phase.value = 'ready'
}

function revealStudent(student: Student, groupIndex: number): void {
  if (!canReveal.value || revealedStudents.value.has(student.id)) return
  const nextRevealed = new Set(revealedStudents.value)
  nextRevealed.add(student.id)
  revealedStudents.value = nextRevealed
  playTone(500 + groupIndex * 65, 820 + groupIndex * 75, 0.16)

  if (nextRevealed.size === students.length) finishCelebration(runId)
}

async function revealAll(): Promise<void> {
  if (!canReveal.value || allStudentsRevealed.value) return
  cancelPendingWork()
  const token = runId
  const revealed = new Set(
    teams.value.flatMap((team) => team.students.map((student) => student.id)),
  )
  revealedStudents.value = revealed
  if (simpleMode.value) {
    phase.value = 'ready'
    return
  }
  const nextFlipDelays: Record<number, number> = {}
  teams.value.forEach((team, groupIndex) => {
    team.students.forEach((student, memberIndex) => {
      nextFlipDelays[student.id] = groupIndex * 400 + memberIndex * 65
    })
  })
  flipDelays.value = nextFlipDelays
  phase.value = 'revealing'
  const longestFlipDelay = Math.max(
    0,
    ...teams.value.map((team, index) => index * 400 + Math.max(0, team.students.length - 1) * 65),
  )
  void playGroupFlipCues(token)
  if (await wait(longestFlipDelay + 850, token)) finishCelebration(token)
}

async function revealInOrder(): Promise<void> {
  if (!canReveal.value || allStudentsRevealed.value) return
  cancelPendingWork()
  const token = runId
  flipDelays.value = {}
  phase.value = 'revealing'

  const revealSequence = teams.value.flatMap((team, groupIndex) =>
    team.students.map((student) => ({ student, groupIndex })),
  )
  const delayMilliseconds = getRevealDelayMilliseconds()
  for (const [index, item] of revealSequence.entries()) {
    if (token !== runId) return
    const nextRevealed = new Set(revealedStudents.value)
    nextRevealed.add(item.student.id)
    revealedStudents.value = nextRevealed
    playTone(500 + item.groupIndex * 65, 820 + item.groupIndex * 75, 0.16)
    if (index < revealSequence.length - 1 && !(await wait(delayMilliseconds, token))) return
  }
  finishCelebration(token)
}

function toggleCardTilt(event: PointerEvent, reset = false): void {
  const card = event.currentTarget
  if (!(card instanceof HTMLElement)) return
  if (reset) {
    card.style.removeProperty('--tilt-x')
    card.style.removeProperty('--tilt-y')
    return
  }
  const bounds = card.getBoundingClientRect()
  const x = (event.clientX - bounds.left) / bounds.width - 0.5
  const y = (event.clientY - bounds.top) / bounds.height - 0.5
  card.style.setProperty('--tilt-x', `${-y * 9}deg`)
  card.style.setProperty('--tilt-y', `${x * 9}deg`)
}

function confettiStyle(index: number): CSSProperties {
  const fromLeft = index % 2 === 0
  const left = fromLeft ? 0 : 100
  const delay = (index % 9) * 0.045
  const duration = 1.5 + (index % 7) * 0.12
  const drift = fromLeft ? 60 + ((index * 29) % 160) : -60 - ((index * 29) % 160)
  return {
    left: `${left}%`,
    animationDelay: `${delay}s`,
    animationDuration: `${duration}s`,
    '--confetti-drift': `${drift}px`,
    '--confetti-hue': `${(index * 41) % 360}deg`,
  } as CSSProperties
}

function returnToWelcome(): void {
  cancelPendingWork()
  cardObserver?.disconnect()
  showResultsPage.value = false
  phase.value = 'idle'
  welcomeAnimationActive.value = false
  void playGroupWelcome()
}

function drawRoundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const corner = Math.min(radius, width / 2, height / 2)
  context.beginPath()
  context.moveTo(x + corner, y)
  context.arcTo(x + width, y, x + width, y + height, corner)
  context.arcTo(x + width, y + height, x, y + height, corner)
  context.arcTo(x, y + height, x, y, corner)
  context.arcTo(x, y, x + width, y, corner)
  context.closePath()
}

function updateMobileLayout(event?: MediaQueryListEvent): void {
  mobileLayout.value = event?.matches ?? mobileMediaQuery?.matches ?? false
}

function renderExportCanvas(): HTMLCanvasElement {
  if (teams.value.length === 0) throw new Error('Belum ada hasil kelompok untuk diunduh.')

  const canvas = document.createElement('canvas')
  const width = 1400
  const columns = Math.min(3, teams.value.length)
  const rows = Math.ceil(teams.value.length / columns)
  const cardHeight = Math.max(
    230,
    Math.min(330, 100 + Math.max(...teams.value.map((team) => team.students.length)) * 38),
  )
  const gap = 24
  const margin = 52
  const cardWidth = (width - margin * 2 - gap * (columns - 1)) / columns
  canvas.width = width
  canvas.height = margin + 170 + rows * cardHeight + gap * Math.max(0, rows - 1) + margin
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Browser tidak dapat menyiapkan gambar hasil.')

  context.fillStyle = '#f3f1ec'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#20242a'
  context.font = '700 24px system-ui, sans-serif'
  context.fillText('XI RPL 2  ·  PEMBAGIAN KELOMPOK', margin, 72)
  context.font = '800 48px system-ui, sans-serif'
  context.fillText('Hasil Acak Kelompok', margin, 132)

  teams.value.forEach((team, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const x = margin + column * (cardWidth + gap)
    const y = margin + 170 + row * (cardHeight + gap)
    context.fillStyle = '#ffffff'
    context.strokeStyle = '#dedbd4'
    context.lineWidth = 2
    drawRoundedRect(context, x, y, cardWidth, cardHeight, 18)
    context.fill()
    context.stroke()

    context.fillStyle = team.accent
    drawRoundedRect(context, x, y, cardWidth, 58, 18)
    context.fill()
    context.fillRect(x, y + 34, cardWidth, 24)
    context.fillStyle = '#ffffff'
    context.font = '800 22px system-ui, sans-serif'
    context.fillText(`KELOMPOK ${team.id}`, x + 20, y + 37)

    context.fillStyle = '#262a30'
    context.font = '600 19px system-ui, sans-serif'
    team.students.forEach((student, studentIndex) => {
      const nameY = y + 94 + studentIndex * 35
      context.fillStyle = team.accent
      context.beginPath()
      context.arc(x + 24, nameY - 6, 4, 0, Math.PI * 2)
      context.fill()
      context.fillStyle = '#262a30'
      context.fillText(student.name, x + 40, nameY, cardWidth - 58)
    })
  })

  return canvas
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Browser gagal membuat file unduhan.'))
      },
      type,
      quality,
    )
  })
}

function createPdfFromJpeg(jpegBytes: Uint8Array, width: number, height: number): Blob {
  const encoder = new TextEncoder()
  const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer => {
    const copy = new ArrayBuffer(bytes.byteLength)
    new Uint8Array(copy).set(bytes)
    return copy
  }
  const pageWidth = 595
  const pageHeight = (height / width) * pageWidth
  const content = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im0 Do Q`
  const contentBytes = encoder.encode(content)
  const objects: Uint8Array[] = [
    encoder.encode('<< /Type /Catalog /Pages 2 0 R >>'),
    encoder.encode('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    encoder.encode(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`,
    ),
    new Uint8Array(),
    encoder.encode(`<< /Length ${contentBytes.length} >>\nstream\n${content}\nendstream`),
  ]
  const imageHeader = encoder.encode(
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`,
  )
  const imageSuffix = encoder.encode('\nendstream')
  const imageObject = new Uint8Array(imageHeader.length + jpegBytes.length + imageSuffix.length)
  imageObject.set(imageHeader)
  imageObject.set(jpegBytes, imageHeader.length)
  imageObject.set(imageSuffix, imageHeader.length + jpegBytes.length)
  objects[3] = imageObject

  const header = encoder.encode('%PDF-1.4\n')
  const parts: BlobPart[] = [toArrayBuffer(header)]
  const offsets = [0]
  let length = header.length
  objects.forEach((object, index) => {
    const wrapped = new Uint8Array(object.length + 24)
    const prefix = encoder.encode(`${index + 1} 0 obj\n`)
    const suffix = encoder.encode('\nendobj\n')
    wrapped.set(prefix)
    wrapped.set(object, prefix.length)
    wrapped.set(suffix, prefix.length + object.length)
    const exact = wrapped.slice(0, prefix.length + object.length + suffix.length)
    offsets.push(length)
    parts.push(toArrayBuffer(exact))
    length += exact.length
  })
  const xrefOffset = length
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.slice(1).forEach((offset) => {
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`
  parts.push(toArrayBuffer(encoder.encode(xref)))
  return new Blob(parts, { type: 'application/pdf' })
}

async function downloadResult(format: 'png' | 'pdf'): Promise<void> {
  if (exporting.value) return
  exporting.value = true
  exportError.value = ''
  try {
    const canvas = renderExportCanvas()
    if (format === 'png') {
      const png = await canvasToBlob(canvas, 'image/png')
      downloadBlob(png, 'hasil-kelompok-xi-rpl-2.png')
    } else {
      const jpeg = await canvasToBlob(canvas, 'image/jpeg', 0.88)
      const bytes = new Uint8Array(await jpeg.arrayBuffer())
      downloadBlob(
        createPdfFromJpeg(bytes, canvas.width, canvas.height),
        'hasil-kelompok-xi-rpl-2.pdf',
      )
    }
  } catch (error) {
    exportError.value =
      error instanceof Error ? error.message : 'Terjadi kesalahan saat membuat file unduhan.'
  } finally {
    exporting.value = false
  }
}

watch(showResultsPage, (open) => {
  ScrollSmoother.get()?.paused(open)
  if (typeof document !== 'undefined') {
    document.body.style.overflow = open ? 'hidden' : ''
  }
})

onMounted(() => {
  lowEndDevice.value = isLowEndDevice()
  mobileMediaQuery = window.matchMedia('(max-width: 700px)')
  updateMobileLayout()
  mobileMediaQuery.addEventListener('change', updateMobileLayout)
  void playGroupWelcome()
})

onBeforeUnmount(() => {
  cancelPendingWork()
  cardObserver?.disconnect()
  mobileMediaQuery?.removeEventListener('change', updateMobileLayout)
  if (audioContext && audioContext.state !== 'closed') void audioContext.close()
  ScrollSmoother.get()?.paused(false)
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
  }
})
</script>

<template>
  <section v-if="!showResultsPage" class="group-randomizer" :class="{ 'simple-mode': simpleMode }">
    <div class="welcome-content" :class="{ 'welcome-enter': welcomeAnimationActive }">
      <header class="welcome-heading">
        <span class="group-eyebrow">XI RPL 2 · PEMBAGIAN KELOMPOK</span>
        <h2>Siapakah teman satu timmu?</h2>
        <p>Atur jumlah kelompok. Kartu akan dikocok dan dibagikan secara acak.</p>
      </header>

      <div class="welcome-controls">
        <label class="group-count-control">
          <span>Jumlah kelompok</span>
          <input
            v-model.number="groupCount"
            type="number"
            min="1"
            :max="maxGroupCount"
            :disabled="isAnimating"
          />
        </label>
        <label class="group-task-control">
          <span>Nama tugas</span>
          <input
            v-model="taskName"
            type="text"
            maxlength="80"
            placeholder="Contoh: Presentasi aplikasi"
          />
        </label>
        <button
          type="button"
          class="group-action primary"
          :class="{ 'welcome-cue': welcomeAnimationActive }"
          :disabled="students.length === 0 || isAnimating"
          @click="randomizeGroups"
        >
          {{ teams.length ? 'Acak Ulang Kelompok' : 'Acak Kelompok' }}
        </button>
      </div>

      <div class="welcome-deck-area" :class="{ 'deck-enter': welcomeAnimationActive }">
        <div class="welcome-deck" aria-hidden="true">
          <span
            v-for="card in welcomeCards"
            :key="card"
            class="welcome-deck-card"
            :style="{ '--deck-index': card }"
          >
            <span>?</span>
            <small>XI RPL 2</small>
          </span>
        </div>
        <p class="welcome-caption">
          {{
            teams.length
              ? 'Dek siap dikocok kembali.'
              : 'Dek siap — klik Acak Kelompok untuk mengocok dan membagi kartu.'
          }}
        </p>
      </div>
    </div>
  </section>

  <Teleport to="body">
    <section
      v-if="showResultsPage"
      ref="resultsPageRef"
      class="group-results-page"
      :class="{ 'simple-mode': simpleMode }"
      aria-labelledby="group-results-title"
    >
      <div class="results-shell">
        <header class="results-header">
          <div>
            <span class="group-eyebrow">XI RPL 2 · HASIL PEMBAGIAN</span>
            <h1 id="group-results-title">Hasil Acak Kelompok</h1>
            <p v-if="taskTitle" class="task-name-banner">{{ taskTitle }}</p>
            <p aria-live="polite">
              <template v-if="phase === 'gathering'">Kartu berkumpul...</template>
              <template v-else-if="phase === 'shuffling'">Mengocok kartu...</template>
              <template v-else-if="phase === 'dealing'">Membagikan kartu...</template>
              <template v-else-if="phase === 'ready' || phase === 'celebrating'">
                Klik kartu untuk membuka nama dan foto siswa.
              </template>
              <template v-else-if="phase === 'revealing'">Membuka kartu...</template>
              <template v-else>Kelompok terbagi secara seimbang dan acak.</template>
            </p>
          </div>
          <nav class="results-actions" aria-label="Aksi hasil kelompok">
            <button type="button" class="group-action secondary" @click="returnToWelcome">
              Kembali
            </button>
            <button
              type="button"
              class="group-action secondary"
              :disabled="exporting || !teams.length"
              @click="downloadResult('png')"
            >
              {{ exporting ? 'Menyiapkan...' : 'Unduh PNG' }}
            </button>
            <button
              type="button"
              class="group-action secondary"
              :disabled="exporting || !teams.length"
              @click="downloadResult('pdf')"
            >
              {{ exporting ? 'Menyiapkan...' : 'Unduh PDF' }}
            </button>
            <button
              type="button"
              class="group-action primary"
              :disabled="students.length === 0 || isAnimating"
              @click="randomizeGroups"
            >
              Acak Ulang
            </button>
          </nav>
        </header>
        <p v-if="exportError" class="export-error" role="alert">{{ exportError }}</p>

        <div
          v-if="teams.length"
          ref="stageRef"
          class="group-stage"
          :class="{ 'is-celebrating': phase === 'celebrating' }"
        >
          <div
            class="groups-grid"
            :class="{
              'is-destination-hidden': phase === 'gathering' || phase === 'shuffling',
              'is-destination-entering': phase === 'dealing',
            }"
          >
            <article
              v-for="(group, groupIndex) in teams"
              :key="group.id"
              :data-group-id="group.id"
              class="student-group"
              :class="{ 'is-lit': phase === 'celebrating' }"
              :style="{
                '--group-accent': group.accent,
                '--slot-index': groupIndex,
              }"
            >
              <header class="student-group-heading">
                <span class="group-number">KELOMPOK {{ group.id }}</span>
                <span class="group-member-count">{{ group.students.length }} siswa</span>
              </header>

              <ol v-if="mobileLayout" class="mobile-member-list">
                <li v-for="student in group.students" :key="student.id">
                  <button
                    type="button"
                    class="mobile-member-button"
                    :disabled="!canReveal || revealedStudents.has(student.id)"
                    @click="revealStudent(student, group.id - 1)"
                  >
                    <span class="mobile-member-number">{{
                      String(student.displayAbsen).padStart(2, '0')
                    }}</span>
                    <span>
                      {{
                        revealedStudents.has(student.id)
                          ? student.name
                          : canReveal
                            ? 'Ketuk untuk buka'
                            : 'Menunggu dibagikan'
                      }}
                    </span>
                  </button>
                </li>
              </ol>
              <div v-else class="student-card-grid">
                <button
                  v-for="student in group.students"
                  :key="student.id"
                  type="button"
                  class="group-player-card"
                  :class="{
                    'is-gathering': phase === 'gathering',
                    'is-shuffling': phase === 'shuffling',
                    'is-dealing': phase === 'dealing',
                    'is-revealable': canReveal,
                    'is-open': revealedStudents.has(student.id),
                  }"
                  :style="cardStyle(student, group)"
                  :data-student-id="student.id"
                  :aria-label="
                    revealedStudents.has(student.id)
                      ? `${student.name}, Kelompok ${group.id}`
                      : `Kartu tertutup, Kelompok ${group.id}`
                  "
                  @click="revealStudent(student, group.id - 1)"
                  @pointermove="revealedStudents.has(student.id) && toggleCardTilt($event)"
                  @pointerleave="toggleCardTilt($event, true)"
                >
                  <span class="group-player-card-inner">
                    <span class="group-card-face group-card-back" aria-hidden="true">
                      <span class="card-back-mark">?</span>
                      <span class="card-back-caption">XI RPL 2</span>
                    </span>
                    <span class="group-card-face group-card-front">
                      <span class="student-group-badge">KELOMPOK {{ group.id }}</span>
                      <img
                        v-if="shouldLoadPhoto(student.id)"
                        :src="student.photo"
                        :alt="student.name"
                        loading="eager"
                        decoding="async"
                      />
                      <span class="student-card-name">{{ student.name }}</span>
                      <span class="student-card-absen">
                        ABSEN {{ String(student.displayAbsen).padStart(2, '0') }}
                      </span>
                    </span>
                  </span>
                </button>
              </div>
            </article>
          </div>

          <div
            v-if="phase === 'celebrating' && !simpleMode"
            class="group-confetti"
            aria-hidden="true"
          >
            <span v-for="piece in confettiPieces" :key="piece" :style="confettiStyle(piece)"></span>
          </div>
        </div>

        <footer v-if="canReveal" class="reveal-actions">
          <button type="button" class="group-action secondary" @click="revealAll">
            Buka Semua
          </button>
          <label class="reveal-delay-control">
            <span>Jeda tiap kartu</span>
            <span class="reveal-delay-fields">
              <input
                v-model.number="revealDelayAmount"
                type="number"
                min="1"
                max="59"
                step="1"
                aria-label="Jumlah jeda"
                :disabled="phase === 'revealing'"
              />
              <select
                v-model="revealDelayUnit"
                aria-label="Satuan jeda"
                :disabled="phase === 'revealing'"
              >
                <option value="seconds">detik</option>
                <option value="minutes">menit</option>
              </select>
            </span>
          </label>
          <button
            type="button"
            class="group-action secondary"
            :disabled="phase === 'revealing'"
            @click="revealInOrder"
          >
            Buka Bertahap
          </button>
        </footer>
      </div>
    </section>
  </Teleport>
</template>

<style scoped>
.group-randomizer {
  --group-surface: #111318;
  --group-line: rgba(148, 163, 184, 0.18);
  position: relative;
  overflow: hidden;
  padding: clamp(1rem, 3vw, 1.8rem);
  color: #e7eefb;
  border-color: rgba(56, 189, 248, 0.2);
  background: var(--group-surface);
}

.group-toolbar,
.group-action-row,
.reveal-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.group-toolbar {
  justify-content: space-between;
  margin-bottom: 1.15rem;
}

.group-eyebrow {
  color: #b7c0cc;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.group-toolbar h3 {
  margin: 0.25rem 0;
  color: #f8fafc;
  font-size: clamp(1.2rem, 2.5vw, 1.7rem);
  font-weight: 800;
  line-height: 1.2;
}

.group-toolbar p,
.phase-status {
  margin: 0;
  color: #9eacc1;
  font-size: 0.88rem;
}

.group-count-control {
  display: grid;
  gap: 0.35rem;
  flex: 0 0 150px;
  color: #b7c5d9;
  font-size: 0.78rem;
  font-weight: 700;
}

.group-count-control input {
  width: 100%;
  min-height: 42px;
  padding: 0.5rem 0.75rem;
  color: #f8fafc;
  border: 1px solid var(--group-line);
  border-radius: 10px;
  outline: none;
  background: #101b2c;
  font: inherit;
}

.group-count-control input:focus-visible {
  border-color: #94a3b8;
  outline: 2px solid rgba(148, 163, 184, 0.45);
  outline-offset: 2px;
}

.group-action-row {
  flex-wrap: wrap;
  min-height: 46px;
  margin-bottom: 1.25rem;
}

.group-action {
  min-height: 40px;
  padding: 0.6rem 1rem;
  color: #eaf5ff;
  border: 1px solid rgba(148, 163, 184, 0.24);
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.9);
  font: inherit;
  font-size: 0.83rem;
  font-weight: 750;
  cursor: pointer;
  transition:
    transform 160ms ease,
    border-color 160ms ease,
    background 160ms ease;
}

.group-action:hover:not(:disabled) {
  transform: translateY(-2px);
  border-color: rgba(203, 213, 225, 0.5);
}

.group-action:focus-visible {
  outline: 2px solid #cbd5e1;
  outline-offset: 3px;
}

.group-action:disabled {
  cursor: wait;
  opacity: 0.58;
}

.group-action.primary {
  position: relative;
  overflow: hidden;
  border-color: transparent;
  background: #39414d;
}

.group-action.secondary {
  min-height: 36px;
  padding: 0.45rem 0.8rem;
}

.phase-status {
  flex: 1 1 180px;
}

.reveal-actions {
  flex-wrap: wrap;
  margin-left: auto;
}

.group-stage {
  position: relative;
  isolation: isolate;
}

.groups-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr));
  gap: 0.9rem;
}

.student-group {
  min-width: 0;
  padding: 0.85rem;
  border: 1px solid color-mix(in srgb, var(--group-accent) 32%, transparent);
  border-radius: 14px;
  background:
    linear-gradient(
      145deg,
      color-mix(in srgb, var(--group-accent) 8%, transparent),
      transparent 65%
    ),
    rgba(5, 11, 20, 0.76);
  transition: border-color 280ms ease;
}

.student-group.is-lit {
  border-color: var(--group-accent);
}

.student-group-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.7rem;
  padding-bottom: 0.55rem;
  border-bottom: 1px solid color-mix(in srgb, var(--group-accent) 24%, transparent);
}

.group-number {
  color: var(--group-accent);
  font-size: 0.75rem;
  font-weight: 850;
  letter-spacing: 0.08em;
}

.group-member-count {
  color: #8998ad;
  font-size: 0.7rem;
  font-weight: 650;
}

.student-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
  gap: 0.55rem;
  perspective: 900px;
}

.group-player-card {
  --tilt-x: 0deg;
  --tilt-y: 0deg;
  position: relative;
  width: 100%;
  min-width: 0;
  aspect-ratio: 9 / 16;
  padding: 0;
  border: 0;
  border-radius: 10px;
  outline: none;
  background: transparent;
  cursor: pointer;
  perspective: 850px;
  transform: rotateX(var(--tilt-x)) rotateY(var(--tilt-y));
  transition: transform 180ms ease;
  -webkit-tap-highlight-color: transparent;
}

.group-player-card:focus-visible {
  outline: 2px solid var(--student-accent);
  outline-offset: 3px;
}

.group-player-card:not(.is-open):not(.is-revealable) {
  cursor: default;
}

.group-player-card:not(.is-open).is-revealable {
  cursor: pointer;
}

.group-player-card-inner {
  position: absolute;
  inset: 0;
  display: block;
  border: 1px solid var(--student-border);
  border-radius: inherit;
  transform-style: preserve-3d;
  transition: transform 720ms cubic-bezier(0.2, 0.85, 0.25, 1.18);
  transition-delay: var(--flip-delay, 0ms);
}

.group-player-card.is-open .group-player-card-inner {
  transform: rotateY(180deg);
}

.group-player-card.is-open:hover {
  z-index: 3;
}

.group-player-card.is-revealable:not(.is-open):hover {
  z-index: 3;
  transform: translateY(-3px);
}

.group-card-face {
  position: absolute;
  inset: 0;
  display: flex;
  overflow: hidden;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: inherit;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}

.group-card-back {
  gap: 0.2rem;
  color: var(--student-text);
  background:
    repeating-linear-gradient(45deg, transparent 0 9px, rgba(127, 127, 127, 0.06) 9px 10px),
    var(--student-bg);
}

.group-card-back::before {
  position: absolute;
  inset: 7px;
  border: 1px solid var(--student-border);
  border-radius: 6px;
  content: '';
  pointer-events: none;
}

.card-back-mark {
  color: var(--student-accent);
  font-size: clamp(2.2rem, 4vw, 3.2rem);
  font-weight: 900;
  line-height: 1;
}

.card-back-caption {
  color: #a4b2c8;
  font-size: 0.58rem;
  font-weight: 800;
  letter-spacing: 0.12em;
}

.group-card-front {
  justify-content: flex-start;
  padding: 0.32rem;
  background: var(--student-bg);
  color: var(--student-text);
  transform: rotateY(180deg);
}

.student-group-badge {
  position: relative;
  z-index: 1;
  align-self: stretch;
  overflow: hidden;
  padding: 0.24rem 0.15rem;
  color: var(--student-accent-text);
  border-radius: 4px;
  background: var(--student-accent);
  font-size: clamp(0.44rem, 0.7vw, 0.58rem);
  font-weight: 900;
  line-height: 1.2;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.group-card-front img {
  width: 100%;
  min-height: 0;
  flex: 1;
  margin: 0.25rem 0;
  border-radius: 5px;
  background: var(--student-surface);
  object-fit: contain;
  object-position: center bottom;
}

.student-card-name {
  display: -webkit-box;
  width: 100%;
  overflow: hidden;
  color: var(--student-text);
  font-size: clamp(0.57rem, 0.9vw, 0.72rem);
  font-weight: 850;
  line-height: 1.18;
  text-align: center;
  text-overflow: ellipsis;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.student-card-absen {
  margin-top: 0.16rem;
  color: var(--student-muted);
  font-size: 0.48rem;
  font-weight: 800;
  letter-spacing: 0.06em;
}

.group-player-card.is-gathering {
  z-index: 5;
  transform: translate(var(--stack-x), var(--stack-y)) rotate(var(--stack-rotation)) scale(0.82);
  transition: transform 600ms cubic-bezier(0.3, 0.7, 0.2, 1);
}

.group-player-card.is-shuffling {
  z-index: 5;
  animation: card-riffle 1400ms ease-in-out both;
}

.group-player-card.is-dealing {
  z-index: 2;
  transform: translate(0, 0) rotate(0) scale(1);
  transition: transform 750ms cubic-bezier(0.2, 0.75, 0.3, 1);
  transition-delay: var(--deal-delay, 0ms);
}

.group-stage.is-celebrating {
  animation: group-screen-shake 380ms ease-in-out;
}

.group-confetti {
  position: absolute;
  z-index: 10;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.group-confetti span {
  position: absolute;
  top: -12px;
  width: 8px;
  height: 13px;
  border-radius: 2px;
  background: hsl(var(--confetti-hue) 48% 68%);
  animation-name: confetti-fall;
  animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1);
  animation-fill-mode: both;
}

.group-empty-state {
  display: grid;
  min-height: 190px;
  place-content: center;
  justify-items: center;
  gap: 0.6rem;
  padding: 1.5rem;
  border: 1px dashed rgba(148, 163, 184, 0.3);
  border-radius: 14px;
  background: rgba(5, 11, 20, 0.48);
  text-align: center;
}

.group-empty-state p {
  margin: 0;
  color: #aab8ca;
  font-size: 0.88rem;
}

.group-empty-state strong {
  color: #e0f2fe;
}

.empty-card-mark {
  display: grid;
  width: 54px;
  aspect-ratio: 9 / 16;
  place-items: center;
  color: #cbd5e1;
  border: 1px solid rgba(203, 213, 225, 0.45);
  border-radius: 9px;
  background: linear-gradient(145deg, #142238, #070d18);
  font-size: 2rem;
  font-weight: 900;
}

@keyframes card-riffle {
  0% {
    transform: translate(var(--stack-x), var(--stack-y)) rotate(var(--stack-rotation)) scale(0.82);
  }
  22% {
    transform: translate(calc(var(--stack-x) + var(--riffle-x)), calc(var(--stack-y) - 18px))
      rotate(calc(var(--stack-rotation) - 12deg)) scale(0.86);
  }
  48% {
    transform: translate(calc(var(--stack-x) - var(--riffle-x)), calc(var(--stack-y) + 16px))
      rotate(calc(var(--stack-rotation) + 12deg)) scale(0.9);
  }
  72% {
    transform: translate(calc(var(--stack-x) - var(--riffle-half)), var(--stack-y))
      rotate(calc(var(--stack-rotation) - 5deg)) scale(0.84);
  }
  100% {
    transform: translate(var(--stack-x), var(--stack-y)) rotate(var(--stack-rotation)) scale(0.82);
  }
}

@keyframes confetti-fall {
  0% {
    opacity: 0;
    transform: translate3d(0, -10px, 0) rotate(0);
  }
  10% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate3d(var(--confetti-drift), 500px, 0) rotate(680deg);
  }
}

@keyframes group-screen-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-3px);
  }
  75% {
    transform: translateX(3px);
  }
}

@media (max-width: 700px) {
  .group-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .group-count-control {
    width: 100%;
    max-width: 170px;
  }

  .group-action-row {
    align-items: flex-start;
  }

  .reveal-actions {
    align-items: stretch;
    flex-direction: column;
    width: 100%;
    margin-left: 0;
  }

  .reveal-delay-control {
    justify-content: space-between;
    width: 100%;
  }

  .student-card-grid {
    grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .group-player-card,
  .group-player-card-inner,
  .student-group,
  .group-stage {
    animation-duration: 1ms !important;
    transition-duration: 1ms !important;
  }

  .group-confetti {
    display: none;
  }
}

.group-randomizer {
  min-height: 430px;
  padding: clamp(1.25rem, 4vw, 3.5rem);
  overflow: hidden;
  color: var(--text-primary, #f8fafc);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.16));
  border-radius: 22px;
  background: var(--surface, #0b0b0b);
}

.welcome-content {
  width: min(100%, 980px);
  margin: 0 auto;
  opacity: 1;
  transform: translateY(0);
}

.welcome-content.welcome-enter {
  animation: welcome-panel-in 300ms ease-out both;
}

.welcome-heading {
  text-align: center;
}

.group-eyebrow {
  color: var(--accent-secondary, #38bdf8);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.13em;
}

.welcome-heading h2 {
  margin: 0.65rem 0 0.5rem;
  color: var(--text-primary, #f8fafc);
  font-size: clamp(1.7rem, 4vw, 2.7rem);
  font-weight: 850;
  letter-spacing: -0.035em;
  line-height: 1.1;
}

.welcome-heading p,
.welcome-caption {
  margin: 0;
  color: var(--text-muted, #a1a1aa);
  font-size: 0.98rem;
  line-height: 1.55;
}

.welcome-controls {
  display: flex;
  align-items: end;
  justify-content: center;
  gap: 0.8rem;
  margin: 1.7rem auto 0;
}

.group-count-control {
  flex-basis: 210px;
  color: var(--text-muted, #a1a1aa);
  font-size: 0.83rem;
}

.group-task-control {
  display: grid;
  flex: 1 1 270px;
  max-width: 370px;
  gap: 0.35rem;
  color: var(--text-muted, #a1a1aa);
  font-size: 0.83rem;
  font-weight: 700;
}

.group-count-control input,
.group-task-control input {
  min-height: 48px;
  padding: 0.5rem 0.75rem;
  color: var(--text-primary, #f8fafc);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.16));
  border-radius: 10px;
  background: var(--surface-hover, #171717);
  font: inherit;
}

.group-count-control input:focus-visible,
.group-task-control input:focus-visible {
  border-color: var(--accent, #0284c7);
  outline: 2px solid rgba(2, 132, 199, 0.35);
  outline-offset: 2px;
}

.group-task-control input::placeholder {
  color: #71717a;
}

.group-action {
  min-height: 44px;
  color: var(--text-primary, #f8fafc);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.16));
  border-radius: 10px;
  background: var(--surface-hover, #171717);
  font-size: 0.9rem;
  transition:
    transform 160ms ease,
    background 160ms ease,
    border-color 160ms ease;
}

.group-action:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: var(--accent, #0284c7);
  background: #202020;
}

.group-action.primary {
  min-height: 48px;
  padding-right: 1.25rem;
  padding-left: 1.25rem;
  color: #fff;
  background: var(--accent, #0284c7);
}

.group-action.primary.welcome-cue::after {
  position: absolute;
  inset: -50% auto -50% -45%;
  width: 35%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.3), transparent);
  content: '';
  transform: skewX(-20deg);
  animation: welcome-button-sheen 360ms ease-out 750ms both;
  pointer-events: none;
}

.group-action.primary:hover:not(:disabled) {
  border-color: var(--accent-secondary, #38bdf8);
  background: #0369a1;
}

.welcome-deck-area {
  display: grid;
  justify-items: center;
  gap: 0.85rem;
  margin: 2rem auto 0;
  perspective: 900px;
}

.welcome-deck {
  position: relative;
  display: flex;
  justify-content: center;
  width: min(100%, 640px);
  height: 190px;
}

.welcome-deck-card {
  position: absolute;
  top: 8px;
  display: grid;
  width: 112px;
  height: 164px;
  align-content: center;
  justify-items: center;
  gap: 0.35rem;
  color: #42474d;
  border: 1px solid #d6d3cd;
  border-radius: 12px;
  background:
    repeating-linear-gradient(45deg, transparent 0 10px, rgba(80, 80, 80, 0.035) 10px 11px), #fff;
  box-shadow: 0 4px 12px rgba(28, 31, 35, 0.08);
  transform: translateX(calc((var(--deck-index) - 3) * 29px))
    rotate(calc((var(--deck-index) - 3) * 5deg));
  transition: transform 220ms ease;
}

.welcome-deck-card span {
  font-size: 3.15rem;
  font-weight: 900;
  line-height: 1;
}

.welcome-deck-card small {
  color: #7a7f85;
  font-size: 0.62rem;
  font-weight: 850;
  letter-spacing: 0.1em;
}

.deck-enter .welcome-deck-card {
  animation: deck-card-in 420ms ease-out both;
  animation-delay: calc(250ms + var(--deck-index) * 45ms);
}

.welcome-caption {
  max-width: 550px;
  text-align: center;
}

.group-results-page {
  position: fixed;
  z-index: 3000;
  inset: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: clamp(1rem, 3vw, 2.5rem);
  color: var(--text-primary, #f8fafc);
  background: var(--bg, #000000);
  overscroll-behavior: contain;
}

.results-shell {
  width: min(100%, 1440px);
  min-height: calc(100vh - 2 * clamp(1rem, 3vw, 2.5rem));
  margin: 0 auto;
}

.results-header {
  position: sticky;
  z-index: 20;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  margin-bottom: 1.6rem;
  padding-top: 0.75rem;
  padding-bottom: 1.2rem;
  border-bottom: 1px solid var(--border, rgba(255, 255, 255, 0.16));
  background: var(--bg, #000000);
}

.results-header h1 {
  margin: 0.4rem 0;
  color: var(--text-primary, #f8fafc);
  font-size: clamp(1.65rem, 3vw, 2.4rem);
  font-weight: 850;
  letter-spacing: -0.035em;
}

.results-header p {
  margin: 0;
  color: var(--text-muted, #a1a1aa);
}

.results-header .task-name-banner {
  margin: 0 0 0.45rem;
  color: var(--accent-secondary, #38bdf8);
  font-size: 1.05rem;
  font-weight: 750;
}

.results-actions,
.reveal-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 0.55rem;
}

.results-actions .group-action {
  white-space: nowrap;
}

.results-actions .group-action.primary {
  min-height: 44px;
}

.export-error {
  margin: 0 0 1rem;
  padding: 0.8rem 1rem;
  color: #fecaca;
  border: 1px solid #7f1d1d;
  border-radius: 10px;
  background: #2b1111;
}

.group-stage {
  min-height: 120px;
}

.groups-grid {
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 440px), 1fr));
  gap: 1.15rem;
}

.student-group {
  padding: 1.05rem;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.16));
  border-radius: 16px;
  background: var(--surface, #0b0b0b);
  transition:
    border-color 200ms ease,
    background-color 200ms ease;
}

.groups-grid.is-destination-hidden .student-group {
  border-color: transparent;
  background: transparent;
}

.groups-grid.is-destination-hidden .student-group-heading {
  visibility: hidden;
  opacity: 0;
}

.groups-grid.is-destination-entering .student-group {
  animation: group-slot-in 300ms ease-out both;
  animation-delay: calc(var(--slot-index) * 70ms);
}

.student-group.is-lit {
  border-color: var(--group-accent);
}

.student-group-heading {
  margin-bottom: 0.95rem;
  padding-bottom: 0.7rem;
  border-bottom-color: rgba(255, 255, 255, 0.12);
}

.group-number {
  color: var(--accent-secondary, #38bdf8);
  font-size: 0.86rem;
}

.group-member-count {
  color: var(--text-muted, #a1a1aa);
  font-size: 0.78rem;
}

.student-card-grid {
  grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
  gap: 0.8rem;
}

.group-player-card {
  max-width: 180px;
  border-radius: 12px;
}

.group-player-card-inner {
  border-color: var(--student-border);
  border-radius: inherit;
}

.group-card-back {
  color: #33383e;
  border: 1px solid #dcd9d2;
  background:
    repeating-linear-gradient(45deg, transparent 0 11px, rgba(55, 55, 55, 0.035) 11px 12px), #fff;
}

.group-card-back::before {
  border-color: #e2dfd9;
}

.card-back-mark {
  color: #49515a;
  font-size: clamp(3rem, 5vw, 4.2rem);
}

.card-back-caption {
  color: #626970;
  font-size: 0.68rem;
}

.group-card-front {
  padding: 0.45rem;
  border: 1px solid var(--student-border);
  background: var(--student-bg);
}

.student-group-badge {
  padding: 0.32rem 0.2rem;
  font-size: 0.64rem;
}

.student-card-name {
  font-size: clamp(0.7rem, 0.9vw, 0.88rem);
}

.student-card-absen {
  font-size: 0.56rem;
}

.reveal-actions {
  justify-content: flex-start;
  margin-top: 1.2rem;
}

.reveal-delay-control {
  display: flex;
  align-items: center;
  gap: 0.55rem;
  color: var(--text-muted, #a1a1aa);
  font-size: 0.82rem;
  font-weight: 700;
}

.reveal-delay-fields {
  display: flex;
  gap: 0.4rem;
}

.reveal-delay-fields input,
.reveal-delay-fields select {
  min-height: 38px;
  padding: 0.35rem 0.55rem;
  color: var(--text-primary, #f8fafc);
  border: 1px solid var(--border, rgba(255, 255, 255, 0.16));
  border-radius: 8px;
  background: var(--surface-hover, #171717);
  font: inherit;
}

.reveal-delay-fields input {
  width: 76px;
}

.reveal-delay-fields select {
  min-width: 90px;
}

.reveal-delay-fields input:focus-visible,
.reveal-delay-fields select:focus-visible {
  border-color: var(--accent, #0284c7);
  outline: 2px solid rgba(2, 132, 199, 0.35);
  outline-offset: 2px;
}

.mobile-member-list {
  display: grid;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mobile-member-list li {
  display: flex;
  align-items: baseline;
  gap: 0.7rem;
  padding: 0.7rem 0.15rem;
  color: var(--text-primary, #f8fafc);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 1rem;
  font-weight: 650;
  line-height: 1.35;
}

.mobile-member-list li:last-child {
  border-bottom: 0;
}

.mobile-member-button {
  display: flex;
  width: 100%;
  align-items: baseline;
  gap: 0.7rem;
  padding: 0;
  color: inherit;
  border: 0;
  background: transparent;
  font: inherit;
  line-height: inherit;
  text-align: left;
  cursor: pointer;
}

.mobile-member-button:disabled {
  cursor: default;
  opacity: 1;
}

.mobile-member-button:focus-visible {
  border-radius: 4px;
  outline: 2px solid var(--accent-secondary, #38bdf8);
  outline-offset: 3px;
}

.mobile-member-number {
  min-width: 1.6rem;
  color: var(--group-accent);
  font-size: 0.76rem;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
}

.simple-mode *,
.simple-mode *::before,
.simple-mode *::after {
  animation-duration: 1ms !important;
  animation-iteration-count: 1 !important;
  transition-duration: 1ms !important;
  scroll-behavior: auto !important;
}

@keyframes welcome-panel-in {
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes group-slot-in {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes deck-card-in {
  from {
    opacity: 0;
    transform: translateY(35px) rotate(0) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translateX(calc((var(--deck-index) - 3) * 29px))
      rotate(calc((var(--deck-index) - 3) * 5deg));
  }
}

@keyframes welcome-button-sheen {
  from {
    left: -45%;
  }
  to {
    left: 120%;
  }
}

@media (min-width: 1100px) {
  .groups-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .student-card-grid {
    grid-template-columns: repeat(auto-fill, minmax(142px, 1fr));
  }
}

@media (max-width: 900px) {
  .results-header {
    align-items: flex-start;
    flex-direction: column;
  }

  .results-actions {
    justify-content: flex-start;
  }
}

@media (max-width: 700px) {
  .group-randomizer {
    min-height: 370px;
    padding: 1.2rem 1rem;
    border-radius: 16px;
  }

  .welcome-heading h2 {
    font-size: 1.7rem;
  }

  .welcome-heading p,
  .welcome-caption {
    font-size: 0.88rem;
  }

  .welcome-controls {
    align-items: stretch;
    flex-direction: column;
    margin-top: 1.3rem;
  }

  .group-count-control {
    width: 100%;
    max-width: none;
    flex-basis: auto;
  }

  .group-task-control {
    width: 100%;
    max-width: none;
    flex-basis: auto;
  }

  .welcome-controls .group-action {
    width: 100%;
  }

  .welcome-deck-area {
    margin-top: 1.5rem;
  }

  .welcome-deck {
    height: 155px;
  }

  .welcome-deck-card {
    top: 6px;
    width: 88px;
    height: 130px;
    transform: translateX(calc((var(--deck-index) - 3) * 21px))
      rotate(calc((var(--deck-index) - 3) * 4deg));
  }

  .deck-enter .welcome-deck-card {
    animation-name: deck-card-in-mobile;
  }

  .group-results-page {
    padding: 1rem;
  }

  .results-shell {
    min-height: calc(100vh - 2rem);
  }

  .results-actions {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .results-actions .group-action {
    width: 100%;
    padding-right: 0.5rem;
    padding-left: 0.5rem;
    font-size: 0.82rem;
  }

  .groups-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .student-group {
    padding: 0.9rem;
  }

  .mobile-member-list li {
    font-size: 0.95rem;
  }
}

@keyframes deck-card-in-mobile {
  from {
    opacity: 0;
    transform: translateY(35px) rotate(0) scale(0.92);
  }
  to {
    opacity: 1;
    transform: translateX(calc((var(--deck-index) - 3) * 21px))
      rotate(calc((var(--deck-index) - 3) * 4deg));
  }
}

@media (prefers-reduced-motion: reduce) {
  .welcome-content,
  .welcome-deck-card,
  .group-player-card,
  .group-player-card-inner,
  .student-group,
  .group-stage {
    animation-duration: 1ms !important;
    transition-duration: 1ms !important;
  }
}
</style>
