<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import hudaLogoUrl from '@/assets/huda-esport-logo.png'
import heroAfa from '@/assets/mlfoto/afa.png'
import heroHuda from '@/assets/mlfoto/huda.png'
import heroZaki from '@/assets/mlfoto/zaki.png'
import heroHabib from '@/assets/mlfoto/habib.png'
import heroNikko from '@/assets/mlfoto/nikko.png'
import heroWibian from '@/assets/mlfoto/wibian.png'
import heroMdmk from '@/assets/mlfoto/mdmk.png'
import heroArkana from '@/assets/mlfoto/arkana.png'
import heroDhilz from '@/assets/mlfoto/dhilz.png'
import playerAfa from '@/assets/human-danger/Afa Human.png'
import playerHuda from '@/assets/human-danger/Huda human.png'
import playerZaki from '@/assets/human-danger/Zaki Human.png'
import playerHabib from '@/assets/human-danger/Habib Human.png'
import playerNikko from '@/assets/human-danger/Nikko Human.png'
import playerWibian from '@/assets/human-danger/Wibian Human.png'
import playerMubarok from '@/assets/human-danger/Mubarok Human.png'
import playerArkana from '@/assets/human-danger/Arkana Human.png'
import playerFadhil from '@/assets/human-danger/Fadhil Human.png'
import { classInfo, students } from '@/data/classData'
import { isLowEndDevice, useGsapContext } from '@/composables/useGsapAnimations'

const emit = defineEmits<{
  backHome: []
  openHome: [target?: string]
  openMembers: []
  openHomeroom: []
  openSection: [target: string]
}>()

type GlyphSetKey = 'arrows' | 'binary' | 'math'
type ThemeMode = 'light' | 'deep'
type RosterDivisionId = 'ml' | 'ff' | 'wtws'
type RosterFilterId = RosterDivisionId | 'all'

interface RosterEntry {
  absen: number
  label: string
  altName?: string
  role: string
  favHero?: string
  heroSkin?: string
  heroImage?: string
  playerImage?: string
  heroLeft?: string
  heroWidth?: string
  heroHeight?: string
}

interface RosterDivision {
  id: RosterDivisionId
  code: string
  watermark: string
  name: string
  tagline: string
  rosterTitle: string
  entries: RosterEntry[]
}

interface BgWave {
  cx: number
  cy: number
  radius: number
  maxRadius: number
  speed: number
  flipped: Uint8Array
}

interface CrestInstance {
  cols: number
  rows: number
  mask: Uint8Array
  hoverCell: { c: number; r: number } | null
  pulse: number
}

const GLYPH_SETS: Record<GlyphSetKey, readonly [string, string]> = {
  arrows: ['<', '>'],
  binary: ['0', '1'],
  math: ['+', '-'],
}

const divisions: RosterDivision[] = [
  {
    id: 'ml',
    code: 'ML',
    watermark: 'ML',
    name: 'Mobile Legends',
    tagline: 'Team kebelet immortal',
    rosterTitle: 'ROSTER ML',
    entries: [
      { absen: 1, label: 'POCILOK', altName: 'AFA', role: 'ROAM', favHero: 'CHIP', heroSkin: 'ELITE', heroImage: heroAfa, playerImage: playerAfa, heroLeft: '-20%', heroWidth: '132%', heroHeight: '86%' },
      { absen: 11, label: 'CRYXX', altName: 'HUDA', role: 'JUNGLER · GOLD · ROAM', favHero: 'YI SUN-SHIN', heroSkin: 'COLLECTOR', heroImage: heroHuda, playerImage: playerHuda, heroLeft: '-46%', heroWidth: '138%', heroHeight: '79%' },
      { absen: 2, label: 'XLINK', altName: 'AHMAD', role: 'ALL ROLE', favHero: 'FANNY', heroSkin: 'ANNIVERSARY', heroImage: heroZaki, playerImage: playerZaki, heroLeft: '-34%', heroWidth: '136%', heroHeight: '86%' },
      { absen: 18, label: 'XYREN', altName: 'HABIB', role: 'JUNGLER · ROAM · EXP · GOLD', favHero: 'X-BORG', heroSkin: '11.11', heroImage: heroHabib, playerImage: playerHabib, heroLeft: '-32%', heroWidth: '136%', heroHeight: '86%' },
      { absen: 15, label: 'NAHIKO', altName: 'NIKO', role: 'GOLD · JUNGLER · ROAM', favHero: 'MOSKOV', heroSkin: 'ALLSTARS', heroImage: heroNikko, playerImage: playerNikko, heroLeft: '-32%', heroWidth: '136%', heroHeight: '86%' },
      { absen: 36, label: 'AZORA WILLY', altName: 'WIBIAN', role: 'MID LANE · JUNGLER · GOLD LANE', favHero: 'KAGURA', heroSkin: 'LUCKYBOX', heroImage: heroWibian, playerImage: playerWibian, heroLeft: '-24%', heroWidth: '112%', heroHeight: '88%' },
      { absen: 27, label: 'MDMK', altName: 'MUBAROK', role: 'ROAM · MID', favHero: 'URANUS', heroSkin: 'EPIC', heroImage: heroMdmk, playerImage: playerMubarok, heroLeft: '-26%', heroWidth: '124%', heroHeight: '86%' },
      { absen: 7, label: 'ARKAN', altName: 'ARKANA', role: 'ALL ROLE', favHero: 'KAJA', heroSkin: 'LUCKYBOX', heroImage: heroArkana, playerImage: playerArkana, heroLeft: '-32%', heroWidth: '136%', heroHeight: '86%' },
      { absen: 14, label: 'DHILZZ', altName: 'FADHIL', role: 'EXP · JUNGLER', favHero: 'BARATS', heroSkin: 'EPIC', heroImage: heroDhilz, playerImage: playerFadhil, heroLeft: '-28%', heroWidth: '134%', heroHeight: '86%' },
    ],
  },
  {
    id: 'ff',
    code: 'FF',
    watermark: 'FF',
    name: 'Free Fire',
    tagline: 'Team mata sehat',
    rosterTitle: 'ROSTER FF',
    entries: [
      { absen: 36, label: 'WIBI', role: 'SNIPER', playerImage: playerWibian },
      { absen: 7, label: 'ARKAN', role: 'RUSHER', playerImage: playerArkana },
      { absen: 17, label: 'GRENDOT', role: 'SUPPORT' },
      { absen: 8, label: 'AUL NIZHUMI', role: 'RUSHER' },
      { absen: 32, label: 'KINK AAN', role: 'BOOMBER' },
    ],
  },
  {
    id: 'wtws',
    code: 'SUPPORT',
    watermark: 'SUP',
    name: 'Support',
    tagline: 'Ini tim apaan?',
    rosterTitle: 'ROSTER SUPPORT',
    entries: [
      { absen: 5, label: 'ANANDITA', role: 'STRATEGIST · ABSEN 05' },
      { absen: 20, label: 'INDI', role: 'ANALYST · ABSEN 20' },
      { absen: 31, label: 'OLIVIA', role: 'GUARDIAN · ABSEN 31' },
    ],
  },
]

const menuItems = [
  { num: '01', label: 'Home', href: '#hero' },
  { num: '02', label: 'About Us', href: '#about' },
  { num: '03', label: 'Info Kelas', href: '#info-kelas' },
  { num: '04', label: 'Gallery', href: '#gallery' },
  { num: '05', label: 'Acak Siswa / Kelompok', href: '#randomizer' },
  { num: '06', label: 'Wali Kelas', href: '#wali-kelas' },
  { num: '07', label: 'Human Danger', href: '#huda-esport' },
  { num: '08', label: 'View Members', href: '#members' },
]

const glyphOptions: Array<{ key: GlyphSetKey; label: string; title: string }> = [
  { key: 'arrows', label: '< >', title: 'Glyph Set: < / >' },
  { key: 'binary', label: '0 1', title: 'Glyph Set: 0 / 1' },
  { key: 'math', label: '+ -', title: 'Glyph Set: + / -' },
]

const themeMode = ref<ThemeMode>('light')
const glyphSetKey = ref<GlyphSetKey>('arrows')
const activeView = ref<'divisions' | 'roster'>('divisions')
const selectedFilter = ref<RosterFilterId>('ml')
const isMenuOpen = ref(false)
const showPreloader = ref(false)
const preloaderOpacity = ref(1)
const preloaderCount = ref('000')
const preloaderGlyphs = ref('> > < < > <')
const displayHeroTitle = ref('HUMAN DANGER')
const displayRosterTitle = ref('ROSTER ML')
const displayCtaLabels = ref<Record<string, string>>({
  ml: 'BUKA ROSTER',
  ff: 'BUKA ROSTER',
  wtws: 'BUKA ROSTER',
})
const displayMenuLabels = ref<Record<string, string>>(
  Object.fromEntries(menuItems.map((item) => [item.num, item.label])),
)

const hudaRootRef = ref<HTMLElement | null>(null)
const { gsap, initGsap } = useGsapContext(() => hudaRootRef.value)

const bgCanvasRef = ref<HTMLCanvasElement | null>(null)
const waveCanvasRef = ref<HTMLCanvasElement | null>(null)
const navLogoCanvasRef = ref<HTMLCanvasElement | null>(null)
const heroLogoCanvasRef = ref<HTMLCanvasElement | null>(null)
const menuLogoCanvasRef = ref<HTMLCanvasElement | null>(null)
const menuBtnRef = ref<HTMLButtonElement | null>(null)

const divisionPreviews = computed(() =>
  divisions.map((division) => ({
    ...division,
    previewNames: division.entries.slice(0, 4).map((entry) => entry.label),
    extraCount: Math.max(0, division.entries.length - 4),
  })),
)

const totalRosterCount = computed(
  () => new Set(divisions.flatMap((division) => division.entries.map((entry) => entry.absen))).size,
)

const activeDivision = computed(
  () => divisions.find((division) => division.id === selectedFilter.value) ?? null,
)

const rosterSubtitle = computed(() => {
  if (selectedFilter.value === 'all') {
    return `Seluruh Divisi • ${totalRosterCount.value} Anggota Unik`
  }
  const div = activeDivision.value
  return div ? `${div.name} • ${div.tagline}` : ''
})

const rosterCards = computed(() => {
  const sourceDivisions =
    selectedFilter.value === 'all'
      ? divisions
      : divisions.filter((division) => division.id === selectedFilter.value)

  const cards = sourceDivisions.flatMap((division) =>
    division.entries
      .map((entry) => {
        const student = students.find((s) => s.absen === entry.absen)
        if (!student) return null
        return {
          key: `${division.id}-${entry.absen}`,
          absen: entry.absen,
          divisionId: division.id,
          divisionCode: division.code,
          absenCode: String(entry.absen).padStart(2, '0'),
          label: entry.label,
          altName: entry.altName,
          roles: entry.role.split(' · ').map((part) => part.trim()),
          favHero: entry.favHero,
          heroSkin: entry.heroSkin,
          heroImage: entry.heroImage,
          playerImage: entry.playerImage ?? student.photo,
          student,
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null),
  )

  if (selectedFilter.value !== 'all') return cards

  const seen = new Map<number, (typeof cards)[number]>()
  for (const card of cards) {
    const existing = seen.get(card.absen)
    if (!existing) {
      seen.set(card.absen, { ...card, roles: [...card.roles] })
      continue
    }
    const existingDivs = existing.divisionCode.split(' · ')
    if (!existingDivs.includes(card.divisionCode)) {
      existing.divisionCode = `${existing.divisionCode} · ${card.divisionCode}`
    }
    for (const role of card.roles) {
      if (!existing.roles.includes(role)) existing.roles.push(role)
    }
  }
  return Array.from(seen.values())
})

const mlInfoCards = computed(() => {
  const mlDiv = divisions.find((division) => division.id === 'ml')
  if (!mlDiv) return []
  return mlDiv.entries
    .map((entry) => {
      const student = students.find((s) => s.absen === entry.absen)
      if (!student || !entry.heroImage) return null
      return {
        key: `${mlDiv.id}-${entry.absen}`,
        divisionCode: mlDiv.code,
        absenCode: String(entry.absen).padStart(2, '0'),
        label: entry.label,
        altName: entry.altName,
        roles: entry.role.split(' · ').map((part) => part.trim()),
        favHero: entry.favHero ?? '',
        heroSkin: entry.heroSkin ?? '',
        heroImage: entry.heroImage,
        playerImage: entry.playerImage ?? student.photo,
        heroLeft: entry.heroLeft ?? '-30%',
        heroWidth: entry.heroWidth ?? '136%',
        heroHeight: entry.heroHeight ?? '86%',
        student,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
})

const activeInfoKey = ref<string | null>(null)
const infoCloseBtnRef = ref<HTMLButtonElement | null>(null)
let lastOpenedCardEl: HTMLElement | null = null

const activeInfoCard = computed(
  () => mlInfoCards.value.find((card) => card.key === activeInfoKey.value) ?? null,
)

const infoDisplayName = computed(() => activeInfoCard.value?.label ?? '')
const infoNameIsLong = computed(() => infoDisplayName.value.length >= 9)

const openPlayerInfo = (key: string, event?: Event) => {
  const exists = mlInfoCards.value.some((card) => card.key === key)
  if (!exists) return
  if (event?.currentTarget instanceof HTMLElement) {
    lastOpenedCardEl = event.currentTarget
  }
  activeInfoKey.value = key
  nextTick(() => infoCloseBtnRef.value?.focus())
}

const closePlayerInfo = () => {
  if (!activeInfoKey.value) return
  activeInfoKey.value = null
  const returnTarget = lastOpenedCardEl
  lastOpenedCardEl = null
  nextTick(() => returnTarget?.focus())
}

const stepPlayerInfo = (delta: number) => {
  const list = mlInfoCards.value
  if (list.length === 0 || !activeInfoKey.value) return
  const idx = list.findIndex((card) => card.key === activeInfoKey.value)
  if (idx === -1) return
  const next = list[(idx + delta + list.length) % list.length]
  if (next) activeInfoKey.value = next.key
}

const rosterTabs: Array<{ id: RosterFilterId; label: string }> = [
  ...divisions.map((d) => ({ id: d.id as RosterFilterId, label: d.code })),
  { id: 'all', label: 'ALL' },
]

// Runtime animation state
let prefersReduced = false
let staticOnly = false
let disposed = false
let mainRafId = 0
let preloaderRafId = 0
let waveRafId = 0
let preloaderTimer: number | null = null
let resizeTimer: number | null = null
let preloaderDone = false

// Background matrix grid
let bgCols = 0
let bgRows = 0
let bgCellSize = 30
let bgGrid = new Uint8Array(0)
let bgWaves: BgWave[] = []
let lastClusterShift = 0
let lastHoverCell = -1

// Crest masks sampled from real huda-esport-logo.png
let logoImg: HTMLImageElement | null = null
const navCrest: CrestInstance = {
  cols: 18,
  rows: 14,
  mask: new Uint8Array(18 * 14),
  hoverCell: null,
  pulse: 0,
}
const heroCrest: CrestInstance = {
  cols: 48,
  rows: 40,
  mask: new Uint8Array(48 * 40),
  hoverCell: null,
  pulse: 0,
}
const menuCrest: CrestInstance = {
  cols: 48,
  rows: 40,
  mask: new Uint8Array(48 * 40),
  hoverCell: null,
  pulse: 0,
}

const scrambleRafs = new Map<string, number>()

function getPalette() {
  if (themeMode.value === 'deep') {
    return {
      cell0Bg: '#000000',
      cell0Fg: '#52525b',
      cell1Bg: '#18181b',
      cell1Fg: '#FFFFFF',
    }
  }
  return {
    cell0Bg: '#FFFFFF',
    cell0Fg: '#000000',
    cell1Bg: '#000000',
    cell1Fg: '#FFFFFF',
  }
}

function scrambleString(
  key: string,
  targetText: string,
  setter: (val: string) => void,
  duration = 380,
) {
  if (staticOnly) {
    setter(targetText)
    return
  }

  const prev = scrambleRafs.get(key)
  if (prev) cancelAnimationFrame(prev)

  const active = GLYPH_SETS[glyphSetKey.value]
  const pool = [active[0], active[1], '<', '>', '+', '-', '0', '1']
  const start = performance.now()
  const len = targetText.length

  const step = (now: number) => {
    if (disposed) return
    const progress = Math.min(1, (now - start) / duration)
    const resolved = Math.floor(progress * len)
    let out = ''
    for (let i = 0; i < len; i++) {
      const ch = targetText[i] ?? ''
      if (ch === ' ' || ch === '/' || ch === '•') {
        out += ch
      } else if (i < resolved) {
        out += ch
      } else {
        out += pool[Math.floor(Math.random() * pool.length)] ?? ch
      }
    }
    setter(out)
    if (progress < 1) {
      scrambleRafs.set(key, requestAnimationFrame(step))
    } else {
      setter(targetText)
      scrambleRafs.delete(key)
    }
  }

  scrambleRafs.set(key, requestAnimationFrame(step))
}

function sampleLogoIntoMask(img: HTMLImageElement, cols: number, rows: number): Uint8Array {
  const mask = new Uint8Array(cols * rows)
  const scale = 6
  const off = document.createElement('canvas')
  off.width = cols * scale
  off.height = rows * scale
  const ctx = off.getContext('2d')
  if (!ctx) return mask

  const pad = 0.92
  const imgAspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 782 / 651
  const boxAspect = off.width / off.height
  let dw = off.width * pad
  let dh = dw / imgAspect
  if (dh > off.height * pad) {
    dh = off.height * pad
    dw = dh * imgAspect
  }
  const dx = (off.width - dw) / 2
  const dy = (off.height - dh) / 2
  if (boxAspect > 0) {
    ctx.drawImage(img, dx, dy, dw, dh)
  }

  const data = ctx.getImageData(0, 0, off.width, off.height).data
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = Math.floor((c + 0.5) * scale)
      const py = Math.floor((r + 0.5) * scale)
      const alpha = data[(py * off.width + px) * 4 + 3] ?? 0
      mask[r * cols + c] = alpha > 85 ? 1 : 0
    }
  }
  return mask
}

function rebuildCrestMasks() {
  if (!logoImg || !logoImg.complete) return
  navCrest.mask = sampleLogoIntoMask(logoImg, navCrest.cols, navCrest.rows)
  heroCrest.mask = sampleLogoIntoMask(logoImg, heroCrest.cols, heroCrest.rows)
  menuCrest.mask = sampleLogoIntoMask(logoImg, menuCrest.cols, menuCrest.rows)
}

function initBgMatrix() {
  const canvas = bgCanvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const dpr = Math.min(window.devicePixelRatio || 1, staticOnly ? 1.25 : 2)
  const w = window.innerWidth
  const h = window.innerHeight
  bgCellSize = w < 640 ? 24 : 30
  bgCols = Math.ceil(w / bgCellSize)
  bgRows = Math.ceil(h / bgCellSize)

  canvas.width = Math.floor(w * dpr)
  canvas.height = Math.floor(h * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  bgGrid = new Uint8Array(bgCols * bgRows)
  for (let r = 0; r < bgRows; r++) {
    for (let c = 0; c < bgCols; c++) {
      const wave = Math.sin(c * 0.28) * Math.cos(r * 0.25) + Math.sin((c + r) * 0.16) * 0.5
      bgGrid[r * bgCols + c] = wave > 0.22 ? 1 : 0
    }
  }

  renderBgMatrix()
}

function triggerBgWave(clientX: number, clientY: number) {
  if (staticOnly || bgCols <= 0 || bgRows <= 0) return
  const cx = clientX / bgCellSize
  const cy = clientY / bgCellSize
  bgWaves.push({
    cx,
    cy,
    radius: 0,
    maxRadius: Math.hypot(bgCols, bgRows) * 0.65,
    speed: 0.78,
    flipped: new Uint8Array(bgCols * bgRows),
  })
}

function updateBgMatrix(now: number) {
  if (staticOnly) return

  if (now - lastClusterShift > 320 && bgCols > 0 && bgRows > 0) {
    lastClusterShift = now
    const flips = Math.max(4, Math.floor(bgCols * bgRows * 0.004))
    for (let i = 0; i < flips; i++) {
      const c = Math.floor(Math.random() * bgCols)
      const r = Math.floor(Math.random() * bgRows)
      const idx = r * bgCols + c
      let neighbors = 0
      if (c > 0) neighbors += bgGrid[idx - 1] ?? 0
      if (c < bgCols - 1) neighbors += bgGrid[idx + 1] ?? 0
      if (r > 0) neighbors += bgGrid[idx - bgCols] ?? 0
      if (r < bgRows - 1) neighbors += bgGrid[idx + bgCols] ?? 0
      if (neighbors >= 3) bgGrid[idx] = 1
      else if (neighbors <= 1) bgGrid[idx] = 0
      else bgGrid[idx] = (bgGrid[idx] ?? 0) ^ 1
    }
  }

  for (let w = bgWaves.length - 1; w >= 0; w--) {
    const wave = bgWaves[w]
    if (!wave) continue
    const prevR = wave.radius
    wave.radius += wave.speed
    const rMin = Math.max(0, Math.floor(wave.cy - wave.radius - 1))
    const rMax = Math.min(bgRows - 1, Math.ceil(wave.cy + wave.radius + 1))
    const cMin = Math.max(0, Math.floor(wave.cx - wave.radius - 1))
    const cMax = Math.min(bgCols - 1, Math.ceil(wave.cx + wave.radius + 1))

    for (let r = rMin; r <= rMax; r++) {
      for (let c = cMin; c <= cMax; c++) {
        const idx = r * bgCols + c
        if ((wave.flipped[idx] ?? 0) === 1) continue
        const dist = Math.hypot(c - wave.cx, r - wave.cy)
        if (dist <= wave.radius && dist >= prevR - 1.5) {
          bgGrid[idx] = (bgGrid[idx] ?? 0) ^ 1
          wave.flipped[idx] = 1
        }
      }
    }

    if (wave.radius > wave.maxRadius) {
      bgWaves.splice(w, 1)
    }
  }
}

function renderBgMatrix() {
  const canvas = bgCanvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const pal = getPalette()
  const [g0, g1] = GLYPH_SETS[glyphSetKey.value]
  const size = bgCellSize

  ctx.font = `700 ${Math.floor(size * 0.48)}px "JetBrains Mono", ui-monospace, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let r = 0; r < bgRows; r++) {
    const y = r * size
    for (let c = 0; c < bgCols; c++) {
      const x = c * size
      const val = bgGrid[r * bgCols + c] ?? 0
      ctx.fillStyle = val ? pal.cell1Bg : pal.cell0Bg
      ctx.fillRect(x, y, size, size)

      ctx.fillStyle = val ? pal.cell1Fg : pal.cell0Fg
      ctx.fillText(val ? g1 : g0, x + size * 0.5, y + size * 0.53)
    }
  }
}

function renderCrest(canvas: HTMLCanvasElement | null, crest: CrestInstance, now: number) {
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return

  const dpr = Math.min(window.devicePixelRatio || 1, staticOnly ? 1.25 : 2)
  const tw = Math.floor(rect.width * dpr)
  const th = Math.floor(rect.height * dpr)
  if (canvas.width !== tw || canvas.height !== th) {
    canvas.width = tw
    canvas.height = th
  }

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const cw = rect.width / crest.cols
  const ch = rect.height / crest.rows
  const pal = getPalette()
  const [g0, g1] = GLYPH_SETS[glyphSetKey.value]
  const scanRow = staticOnly ? -999 : ((now * 0.015) % (crest.rows + 12)) - 6

  if (crest.pulse > 0) {
    crest.pulse = Math.max(0, crest.pulse - 0.035)
  }

  ctx.font = `700 ${Math.max(5, Math.floor(Math.min(cw, ch) * 0.78))}px "JetBrains Mono", ui-monospace, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  for (let r = 0; r < crest.rows; r++) {
    for (let c = 0; c < crest.cols; c++) {
      let val = crest.mask[r * crest.cols + c] ?? 0
      if (!staticOnly && val === 1 && Math.abs(r - scanRow) < 1.1) {
        if ((c + Math.floor(now * 0.02)) % 3 === 0) val = 0
      }
      if (crest.hoverCell) {
        const d = Math.hypot(c - crest.hoverCell.c, r - crest.hoverCell.r)
        if (d < 3.2) val ^= 1
      }
      if (crest.pulse > 0.25) {
        val ^= 1
      }

      const x = c * cw
      const y = r * ch
      ctx.fillStyle = val ? pal.cell1Bg : pal.cell0Bg
      ctx.fillRect(x, y, cw + 0.4, ch + 0.4)

      ctx.fillStyle = val ? pal.cell1Fg : pal.cell0Fg
      ctx.fillText(val ? g1 : g0, x + cw * 0.5, y + ch * 0.54)
    }
  }
}

function renderAllStatic() {
  renderBgMatrix()
  renderCrest(navLogoCanvasRef.value, navCrest, 0)
  if (activeView.value === 'divisions') renderCrest(heroLogoCanvasRef.value, heroCrest, 0)
  if (isMenuOpen.value) renderCrest(menuLogoCanvasRef.value, menuCrest, 0)
}

function mainLoop(now: number) {
  if (disposed) return
  updateBgMatrix(now)
  renderBgMatrix()
  renderCrest(navLogoCanvasRef.value, navCrest, now)
  if (activeView.value === 'divisions') renderCrest(heroLogoCanvasRef.value, heroCrest, now)
  if (isMenuOpen.value) renderCrest(menuLogoCanvasRef.value, menuCrest, now)
  mainRafId = requestAnimationFrame(mainLoop)
}

function runWaveDissolve() {
  const waveCanvas = waveCanvasRef.value
  if (!waveCanvas) {
    showPreloader.value = false
    preloaderDone = true
    return
  }
  const wCtx = waveCanvas.getContext('2d')
  if (!wCtx) {
    showPreloader.value = false
    preloaderDone = true
    return
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const W = window.innerWidth
  const H = window.innerHeight
  waveCanvas.width = Math.floor(W * dpr)
  waveCanvas.height = Math.floor(H * dpr)
  wCtx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const cell = W < 640 ? 28 : 36
  const cols = Math.ceil(W / cell)
  const rows = Math.ceil(H / cell)
  const waveStart = performance.now()
  const waveDur = 480
  preloaderOpacity.value = 0

  const stepWave = (now: number) => {
    if (disposed) return
    const p = Math.min(1, (now - waveStart) / waveDur)
    wCtx.clearRect(0, 0, W, H)
    wCtx.font = `700 ${Math.floor(cell * 0.5)}px "JetBrains Mono", ui-monospace, monospace`
    wCtx.textAlign = 'center'
    wCtx.textBaseline = 'middle'

    const sweepX = p * (cols + 10) - 4
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dist = Math.abs(c - sweepX + Math.sin(r * 0.4) * 1.4)
        if (dist < 3.6) {
          const isSolid = (c + r) % 2 === 0
          wCtx.fillStyle = isSolid ? '#000000' : '#FFFFFF'
          wCtx.fillRect(c * cell, r * cell, cell, cell)
          wCtx.fillStyle = isSolid ? '#FFFFFF' : '#000000'
          wCtx.fillText(isSolid ? '>' : '<', c * cell + cell * 0.5, r * cell + cell * 0.52)
        }
      }
    }

    if (p < 1) {
      waveRafId = requestAnimationFrame(stepWave)
    } else {
      showPreloader.value = false
      preloaderDone = true
      scrambleString('hero', 'HUMAN DANGER', (v) => {
        displayHeroTitle.value = v
      }, 460)
      triggerBgWave(W * 0.5, H * 0.5)
    }
  }
  waveRafId = requestAnimationFrame(stepWave)
}

function runPreloader() {
  showPreloader.value = true
  preloaderOpacity.value = 1
  const duration = 950
  const start = performance.now()

  const stepCounter = (now: number) => {
    if (disposed) return
    const p = Math.min(1, (now - start) / duration)
    const eased = 1 - Math.pow(1 - p, 2.4)
    preloaderCount.value = String(Math.floor(eased * 100)).padStart(3, '0')
    if (Math.random() < 0.35) {
      preloaderGlyphs.value = Array.from({ length: 6 }, () =>
        Math.random() > 0.5 ? '>' : '<',
      ).join(' ')
    }
    if (p < 1) {
      preloaderRafId = requestAnimationFrame(stepCounter)
    } else {
      preloaderCount.value = '100'
      preloaderTimer = window.setTimeout(runWaveDissolve, 110)
    }
  }
  preloaderRafId = requestAnimationFrame(stepCounter)
}

// Pointer handlers
const handleBgClick = (e: MouseEvent) => {
  triggerBgWave(e.clientX, e.clientY)
}

const handleWindowMouseMove = (e: MouseEvent) => {
  if (staticOnly || !preloaderDone || isMenuOpen.value) return
  const c = Math.floor(e.clientX / bgCellSize)
  const r = Math.floor(e.clientY / bgCellSize)
  if (c >= 0 && c < bgCols && r >= 0 && r < bgRows) {
    const idx = r * bgCols + c
    if (idx !== lastHoverCell) {
      lastHoverCell = idx
      bgGrid[idx] = (bgGrid[idx] ?? 0) ^ 1
    }
  }
}

const handleCrestMove = (e: MouseEvent, crest: CrestInstance) => {
  if (staticOnly) return
  const el = e.currentTarget as HTMLCanvasElement | null
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const c = Math.floor(((e.clientX - rect.left) / rect.width) * crest.cols)
  const r = Math.floor(((e.clientY - rect.top) / rect.height) * crest.rows)
  crest.hoverCell = { c, r }
}

const handleCrestLeave = (crest: CrestInstance) => {
  crest.hoverCell = null
}

const handleCrestClick = (e: MouseEvent, crest: CrestInstance) => {
  crest.pulse = 1.0
  const el = e.currentTarget as HTMLCanvasElement | null
  if (el) {
    const rect = el.getBoundingClientRect()
    triggerBgWave(rect.left + rect.width * 0.5, rect.top + rect.height * 0.48)
  }
}

// Navigation & UI handlers
const setGlyphSet = (key: GlyphSetKey, e: MouseEvent) => {
  glyphSetKey.value = key
  triggerBgWave(e.clientX, e.clientY)
  if (staticOnly) renderAllStatic()
}

const togglePolarity = (e: MouseEvent) => {
  themeMode.value = themeMode.value === 'light' ? 'deep' : 'light'
  triggerBgWave(e.clientX, e.clientY)
  if (staticOnly) renderAllStatic()
}

const openMenu = () => {
  isMenuOpen.value = true
  nextTick(() => {
    if (staticOnly) renderAllStatic()
  })
}

const closeMenu = (restoreFocus = false) => {
  isMenuOpen.value = false
  if (restoreFocus) {
    nextTick(() => menuBtnRef.value?.focus())
  }
}

const openDivisionSelector = (e?: MouseEvent) => {
  if (e) triggerBgWave(e.clientX, e.clientY)
  activeView.value = 'divisions'
  scrambleString('hero', 'HUMAN DANGER', (v) => {
    displayHeroTitle.value = v
  }, 380)
  window.scrollTo({ top: 0, behavior: staticOnly ? 'auto' : 'smooth' })
  if (staticOnly) nextTick(renderAllStatic)
}

const openRosterView = (filter: RosterFilterId, e?: MouseEvent) => {
  if (e) triggerBgWave(e.clientX, e.clientY)
  selectedFilter.value = filter
  activeView.value = 'roster'
  const targetTitle =
    filter === 'all'
      ? 'SEMUA ANGGOTA'
      : (divisions.find((d) => d.id === filter)?.rosterTitle ?? 'ROSTER')
  scrambleString('roster', targetTitle, (v) => {
    displayRosterTitle.value = v
  }, 380)
  window.scrollTo({ top: 0, behavior: staticOnly ? 'auto' : 'smooth' })
}

const handleTabKeydown = (event: KeyboardEvent, currentIndex: number) => {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  event.preventDefault()
  const delta = event.key === 'ArrowRight' ? 1 : -1
  const nextIdx = (currentIndex + delta + rosterTabs.length) % rosterTabs.length
  const nextTab = rosterTabs[nextIdx]
  if (!nextTab) return
  openRosterView(nextTab.id)
  nextTick(() => {
    const el = document.getElementById(`huda-tab-${nextTab.id}`)
    el?.focus()
  })
}

const onCardEnter = (id: RosterDivisionId) => {
  scrambleString(`cta-${id}`, 'BUKA ROSTER', (v) => {
    displayCtaLabels.value = { ...displayCtaLabels.value, [id]: v }
  }, 240)
}

const onMenuItemEnter = (num: string, label: string) => {
  scrambleString(`menu-${num}`, label, (v) => {
    displayMenuLabels.value = { ...displayMenuLabels.value, [num]: v }
  }, 240)
}

const handleMenuRoute = (href: string) => {
  closeMenu()
  if (href === '#huda-esport') {
    openDivisionSelector()
  } else if (href === '#members') {
    emit('openMembers')
  } else if (href === '#wali-kelas') {
    emit('openHomeroom')
  } else if (href === '#hero') {
    emit('openHome', '#hero')
  } else {
    emit('openSection', href)
  }
}

const handleKeyDown = (e: KeyboardEvent) => {
  if (activeInfoKey.value) {
    if (e.key === 'Escape') {
      closePlayerInfo()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      stepPlayerInfo(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      stepPlayerInfo(-1)
    }
    return
  }
  if (e.key === 'Escape' && isMenuOpen.value) {
    closeMenu(true)
  }
}

const handleResize = () => {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(() => {
    initBgMatrix()
    if (staticOnly) renderAllStatic()
  }, 120)
}

onMounted(() => {
  prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  staticOnly = prefersReduced || isLowEndDevice()

  const img = new Image()
  img.src = hudaLogoUrl
  img.onload = () => {
    logoImg = img
    rebuildCrestMasks()
    renderAllStatic()
  }

  initBgMatrix()
  window.addEventListener('mousemove', handleWindowMouseMove, { passive: true })
  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('resize', handleResize, { passive: true })

  if (staticOnly) {
    preloaderDone = true
    showPreloader.value = false
    renderAllStatic()
  } else {
    runPreloader()
    mainRafId = requestAnimationFrame(mainLoop)
  }

  initGsap(() => {
    const isLow = isLowEndDevice()
    gsap.from('.hero-block, .division-card', {
      y: isLow ? 12 : 24,
      opacity: 0,
      duration: isLow ? 0.28 : 0.55,
      stagger: isLow ? 0.03 : 0.08,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
    })
  })
})

onUnmounted(() => {
  disposed = true
  if (mainRafId) cancelAnimationFrame(mainRafId)
  if (preloaderRafId) cancelAnimationFrame(preloaderRafId)
  if (waveRafId) cancelAnimationFrame(waveRafId)
  scrambleRafs.forEach((id) => cancelAnimationFrame(id))
  scrambleRafs.clear()
  if (preloaderTimer) clearTimeout(preloaderTimer)
  if (resizeTimer) clearTimeout(resizeTimer)
  window.removeEventListener('mousemove', handleWindowMouseMove)
  window.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('resize', handleResize)
})
</script>

<template>
  <section
    ref="hudaRootRef"
    class="huda-root"
    :data-theme="themeMode"
    aria-label="Human Danger XI RPL 2"
  >
    <!-- Preloader (BooleanSequence style) -->
    <div
      v-if="showPreloader"
      class="huda-preloader"
      :style="{ opacity: preloaderOpacity }"
      aria-label="Loading Human Danger"
    >
      <div class="preloader-card">
        <div class="preloader-glyphs">{{ preloaderGlyphs }}</div>
        <div class="preloader-counter">{{ preloaderCount }}</div>
        <div class="preloader-label">E-SPORTS GAJE</div>
      </div>
    </div>
    <canvas v-if="showPreloader" ref="waveCanvasRef" class="preloader-wave-canvas" aria-hidden="true"></canvas>

    <!-- Full-Viewport Interactive Glyph Matrix Background -->
    <canvas
      ref="bgCanvasRef"
      class="bg-matrix-canvas"
      aria-hidden="true"
      @click="handleBgClick"
    ></canvas>

    <!-- Fixed Brutalist Top Navigation Bar -->
    <header class="huda-header">
      <div class="huda-header-inner">
        <button
          type="button"
          class="surface-box brand-btn"
          title="Kembali ke Pilih Divisi"
          @click="openDivisionSelector($event)"
        >
          <canvas ref="navLogoCanvasRef" width="54" height="42" class="nav-logo-canvas"></canvas>
          <span class="brand-text">
            <strong class="brand-title">HUMAN DANGER</strong>
            <span class="brand-sub">XI RPL 2</span>
          </span>
        </button>

        <div class="header-controls">
          <div class="surface-box glyph-switcher" role="group" aria-label="Pilih set glyph">
            <button
              v-for="opt in glyphOptions"
              :key="opt.key"
              type="button"
              class="ctrl-btn"
              :class="{ active: glyphSetKey === opt.key }"
              :title="opt.title"
              :aria-pressed="glyphSetKey === opt.key"
              @click="setGlyphSet(opt.key, $event)"
            >
              {{ opt.label }}
            </button>
          </div>

          <button
            type="button"
            class="surface-box polarity-btn"
            title="Toggle Polarity (Light / Dark)"
            :aria-pressed="themeMode === 'deep'"
            @click="togglePolarity($event)"
          >
            INV
          </button>

          <button
            ref="menuBtnRef"
            type="button"
            class="btn-solid menu-open-btn"
            :aria-expanded="isMenuOpen"
            aria-controls="huda-menu-overlay"
            @click="openMenu"
          >
            <span>MENU</span>
            <span class="menu-icon" aria-hidden="true">[≡]</span>
          </button>
        </div>
      </div>
    </header>

    <!-- Fullscreen 8-Item Menu Overlay -->
    <div
      id="huda-menu-overlay"
      class="menu-overlay"
      :class="{ open: isMenuOpen }"
      :aria-hidden="!isMenuOpen"
    >
      <div class="menu-overlay-inner">
        <div class="menu-top-bar">
          <div class="surface-box menu-index-tag">HUMAN DANGER</div>
          <button
            type="button"
            class="btn-solid menu-close-btn"
            :tabindex="isMenuOpen ? 0 : -1"
            @click="closeMenu(true)"
          >
            <span>CLOSE</span>
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <div class="menu-body">
          <div class="surface-box menu-left-panel">
            <div class="menu-crest-wrap">
              <canvas
                ref="menuLogoCanvasRef"
                class="menu-logo-canvas"
                @mousemove="handleCrestMove($event, menuCrest)"
                @mouseleave="handleCrestLeave(menuCrest)"
                @click="handleCrestClick($event, menuCrest)"
              ></canvas>
            </div>
            <div class="menu-school">{{ classInfo.school }} / {{ classInfo.academicYear }}</div>
            <div class="menu-tagline">{{ classInfo.tagline }}</div>
          </div>

          <nav class="surface-box menu-right-panel" aria-label="Navigasi utama">
            <ul class="menu-list">
              <li v-for="item in menuItems" :key="item.num">
                <button
                  type="button"
                  class="menu-item-row"
                  :class="{ 'active-route': item.num === '07' }"
                  :tabindex="isMenuOpen ? 0 : -1"
                  @mouseenter="onMenuItemEnter(item.num, item.label)"
                  @click="handleMenuRoute(item.href)"
                >
                  <span class="menu-idx">{{ item.num }}</span>
                  <span class="menu-label">{{ displayMenuLabels[item.num] ?? item.label }}</span>
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </div>

    <!-- Main Stage -->
    <div class="huda-stage">
      <!-- VIEW 1: Division Selector -->
      <div v-show="activeView === 'divisions'" class="huda-view">
        <div class="action-bar">
          <button type="button" class="btn-outline action-btn" @click="emit('backHome')">
            Kembali ke Home
          </button>
          <button type="button" class="btn-solid action-btn" @click="emit('openMembers')">
            Semua Anggota
          </button>
        </div>

        <div class="surface-box hero-block">
          <div class="hero-copy">
            <div class="kicker-badge">
              <span>HUMAN DANGER ESPORTS</span>
            </div>
            <h1 class="hero-title">{{ displayHeroTitle }}</h1>
            <p class="hero-desc">
              Team E-Sport Abal-abal otw Champion(Champion apaan?).
            </p>
          </div>

          <div class="hero-crest-side">
            <div class="crest-frame">
              <canvas
                ref="heroLogoCanvasRef"
                class="hero-logo-canvas"
                title="Klik emblem untuk boolean wave"
                @mousemove="handleCrestMove($event, heroCrest)"
                @mouseleave="handleCrestLeave(heroCrest)"
                @click="handleCrestClick($event, heroCrest)"
              ></canvas>
            </div>
          </div>
        </div>

        <div class="division-grid">
          <article
            v-for="division in divisionPreviews"
            :key="division.id"
            class="division-card"
            role="button"
            tabindex="0"
            @mouseenter="onCardEnter(division.id)"
            @click="openRosterView(division.id, $event)"
            @keydown.enter.prevent="openRosterView(division.id)"
            @keydown.space.prevent="openRosterView(division.id)"
          >
            <div class="card-watermark" aria-hidden="true">{{ division.watermark }}</div>
            <div class="card-body">
              <div class="card-meta">DIVISI • {{ division.entries.length }} PLAYER</div>
              <h2 class="card-code">{{ division.code }}</h2>
              <div class="card-name">{{ division.name }}</div>
              <div class="card-tagline">{{ division.tagline }}</div>
              <div class="chip-row" aria-hidden="true">
                <span v-for="playerName in division.previewNames" :key="playerName" class="chip">
                  {{ playerName }}
                </span>
                <span v-if="division.extraCount > 0" class="chip">+{{ division.extraCount }}</span>
              </div>
            </div>
            <div class="card-cta">
              <span>{{ displayCtaLabels[division.id] ?? 'BUKA ROSTER' }}</span>
              <span aria-hidden="true">&gt;&gt;</span>
            </div>
          </article>
        </div>
      </div>

      <!-- VIEW 2: Roster Grid -->
      <div v-show="activeView === 'roster'" class="huda-view">
        <div class="action-bar">
          <button type="button" class="btn-outline action-btn" @click="emit('backHome')">
            Kembali ke Home
          </button>
          <button type="button" class="btn-outline action-btn" @click="openDivisionSelector($event)">
            Pilih Divisi
          </button>
          <button type="button" class="btn-solid action-btn" @click="emit('openMembers')">
            Semua Anggota
          </button>
        </div>

        <div class="surface-box roster-header-block">
          <div class="kicker-badge">
            <span>HUMAN DANGER ESPORTS</span>
          </div>
          <h2 class="roster-title">{{ displayRosterTitle }}</h2>
          <p class="roster-subtitle">{{ rosterSubtitle }}</p>

          <div class="roster-tabs" role="tablist" aria-label="Filter divisi roster Human Danger">
            <button
              v-for="(tab, index) in rosterTabs"
              :id="`huda-tab-${tab.id}`"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="selectedFilter === tab.id"
              :tabindex="selectedFilter === tab.id ? 0 : -1"
              class="tab-btn"
              :class="selectedFilter === tab.id ? 'btn-solid' : 'btn-outline'"
              @click="openRosterView(tab.id, $event)"
              @keydown="handleTabKeydown($event, index)"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <div class="player-grid" role="tabpanel">
          <article
            v-for="item in rosterCards"
            :key="item.key"
            class="player-card"
            :class="{ 'is-clickable': Boolean(item.heroImage) }"
            :role="item.heroImage ? 'button' : undefined"
            :tabindex="item.heroImage ? 0 : undefined"
            :aria-label="item.heroImage ? `Lihat info card ${item.label}` : undefined"
            @click="item.heroImage ? openPlayerInfo(item.key, $event) : undefined"
            @keydown.enter.prevent="item.heroImage ? openPlayerInfo(item.key, $event) : undefined"
            @keydown.space.prevent="item.heroImage ? openPlayerInfo(item.key, $event) : undefined"
          >
            <div class="player-card-top">
              <span>/{{ item.absenCode }}</span>
              <span v-if="selectedFilter === 'all'" class="div-tag">{{ item.divisionCode }}</span>
            </div>

            <div class="player-photo-frame">
              <img
                :src="item.playerImage"
                :alt="`${item.label} (${item.student.name})`"
                width="400"
                height="420"
                loading="lazy"
                decoding="async"
                class="player-photo"
              />
            </div>

            <div class="player-nameplate">{{ item.label }}</div>

            <div class="player-roles">
              <span v-for="role in item.roles" :key="role" class="chip">{{ role }}</span>
            </div>
          </article>
        </div>
      </div>
    </div>

    <!-- ML Player Info Card Poster Modal (monochrome B&W esports poster layout) -->
    <div
      v-if="activeInfoCard"
      class="info-modal-backdrop"
      role="dialog"
      aria-modal="true"
      :aria-label="`Info card ${activeInfoCard.label}`"
      @click.self="closePlayerInfo"
    >
      <div class="info-poster-card">
        <div class="info-poster-bg" aria-hidden="true"></div>
        <div class="info-poster-grid-lines" aria-hidden="true"></div>

        <!-- Modal Controls -->
        <div class="info-poster-controls">
          <button
            type="button"
            class="btn-outline info-ctrl-btn"
            aria-label="Pemain sebelumnya"
            @click="stepPlayerInfo(-1)"
          >
            &lt;
          </button>
          <button
            type="button"
            class="btn-outline info-ctrl-btn"
            aria-label="Pemain berikutnya"
            @click="stepPlayerInfo(1)"
          >
            &gt;
          </button>
          <button
            ref="infoCloseBtnRef"
            type="button"
            class="btn-solid info-close-btn"
            aria-label="Tutup info card"
            @click="closePlayerInfo"
          >
            CLOSE ✕
          </button>
        </div>

        <!-- Top Centered Team Kicker -->
        <div class="info-kicker" aria-hidden="true">HUMAN DANGER</div>

        <!-- Favorite Hero Cutout (Left / Back) -->
        <img
          :src="activeInfoCard.heroImage"
          :alt="`${activeInfoCard.favHero} ${activeInfoCard.heroSkin}`"
          class="info-hero-art"
          :style="{
            '--hero-left': activeInfoCard.heroLeft,
            '--hero-width': activeInfoCard.heroWidth,
            '--hero-height': activeInfoCard.heroHeight,
          }"
        />

        <!-- Soft White Top Fade Over Hero -->
        <div class="info-hero-top-scrim" aria-hidden="true"></div>

        <!-- White Bottom Fade Behind Player (Figma layer: Gradasi putih bawah) -->
        <div class="info-hero-bottom-scrim" aria-hidden="true"></div>

        <!-- Giant Condensed Player IGN Across Hero Top & Behind Player -->
        <div
          class="info-bg-name"
          :class="{ 'is-long': infoNameIsLong }"
          aria-hidden="true"
        >
          {{ infoDisplayName }}
        </div>

        <!-- Student Photo Cutout (Right / Front) -->
        <img
          :src="activeInfoCard.playerImage"
          :alt="activeInfoCard.student.name"
          class="info-player-art"
        />

        <!-- Bottom Scrim Over Player Jersey (Figma layer: Gradasi putih bawah) -->
        <div class="info-bottom-scrim" aria-hidden="true"></div>

        <!-- Bottom-Left Esports Brand & Favorite Hero Lockup -->
        <div class="info-brand-lockup">
          <img
            :src="hudaLogoUrl"
            alt=""
            class="info-huda-logo"
            aria-hidden="true"
          />
          <div class="info-lockup-text">
            <div class="info-lockup-sub">
              HUMAN DANGER / {{ activeInfoCard.divisionCode }}
            </div>
            <div class="info-lockup-ign">
              {{ activeInfoCard.label }}
              <span v-if="activeInfoCard.altName" class="info-lockup-alt">
                / {{ activeInfoCard.altName }}
              </span>
            </div>
            <div class="info-hero-badge">
              <span>{{ activeInfoCard.favHero }}</span>
              <span class="info-skin-sep">·</span>
              <span>{{ activeInfoCard.heroSkin }}</span>
            </div>
            <div class="info-role-strip">
              <span v-for="role in activeInfoCard.roles" :key="role" class="info-role-chip">
                {{ role }}
              </span>
            </div>
          </div>
        </div>

        <!-- Bottom-Right Absen & Real Name Signature -->
        <div class="info-player-meta">
          <span class="info-absen">/{{ activeInfoCard.absenCode }}</span>
          <span class="info-real-name">{{ activeInfoCard.student.name }}</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* ==========================================================================
   Scoped Monochrome Black & Crisp White Design Tokens
   ========================================================================== */
.huda-root,
.huda-root[data-theme='light'] {
  --bg-page: #ffffff;
  --bg-surface: #ffffff;
  --bg-subtle: #f4f4f5;
  --accent-primary: #000000;
  --text-on-solid: #ffffff;
  --text-main: #000000;
  --border-strong: #000000;
  --border-soft: #d4d4d8;
  --dot-color: rgba(0, 0, 0, 0.22);
}

.huda-root[data-theme='deep'] {
  --bg-page: #000000;
  --bg-surface: #09090b;
  --bg-subtle: #18181b;
  --accent-primary: #ffffff;
  --text-on-solid: #000000;
  --text-main: #ffffff;
  --border-strong: #ffffff;
  --border-soft: #27272a;
  --dot-color: rgba(255, 255, 255, 0.22);
}

.huda-root {
  position: relative;
  min-height: 100vh;
  background-color: var(--bg-page);
  color: var(--text-main);
  font-family: 'Space Grotesk', var(--font-sans);
  overflow-x: clip;
  -webkit-font-smoothing: antialiased;
}

.bg-matrix-canvas {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 0;
  display: block;
  cursor: crosshair;
}

/* Preloader */
.huda-preloader {
  position: fixed;
  inset: 0;
  z-index: 120;
  background-color: #ffffff;
  background-image: radial-gradient(rgba(0, 0, 0, 0.24) 1px, transparent 1px);
  background-size: 16px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: opacity 0.35s ease;
}

.preloader-card {
  background: #ffffff;
  border: 2px solid #000000;
  padding: clamp(2rem, 5vw, 3rem) clamp(2rem, 6vw, 3.5rem);
  text-align: center;
  box-shadow: 8px 8px 0 #000000;
  max-width: 90vw;
}

.preloader-glyphs {
  font-family: var(--font-mono);
  font-size: 0.82rem;
  letter-spacing: 0.35em;
  color: #000000;
  font-weight: 700;
  margin-bottom: 1rem;
}

.preloader-counter {
  font-family: 'Space Grotesk', var(--font-sans);
  font-weight: 700;
  font-size: clamp(5rem, 16vw, 10.5rem);
  color: #000000;
  line-height: 0.92;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  user-select: none;
}

.preloader-label {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  letter-spacing: 0.2em;
  color: #000000;
  margin-top: 1.2rem;
  font-weight: 700;
}

.preloader-wave-canvas {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 121;
  pointer-events: none;
}

/* Surfaces & Buttons */
.surface-box {
  background-color: var(--bg-surface);
  border: 2px solid var(--border-strong);
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.btn-outline,
.btn-solid,
.ctrl-btn,
.polarity-btn,
.brand-btn {
  font-family: var(--font-mono);
  font-weight: 700;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease,
    border-color 0.14s ease;
}

.btn-outline {
  background-color: var(--bg-surface);
  color: var(--text-main);
  border: 2px solid var(--border-strong);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.btn-outline:hover {
  background-color: var(--accent-primary);
  color: var(--text-on-solid);
}

.btn-solid {
  background-color: var(--accent-primary);
  color: var(--text-on-solid);
  border: 2px solid var(--accent-primary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.btn-solid:hover {
  background-color: var(--bg-surface);
  color: var(--text-main);
}

.huda-root button:focus-visible,
.division-card:focus-visible {
  outline: 3px solid var(--accent-primary);
  outline-offset: 2px;
}

/* Header */
.huda-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  padding: 0.75rem 0.75rem 0;
  pointer-events: none;
}

.huda-header-inner {
  max-width: 1280px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  pointer-events: auto;
}

.brand-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  min-height: 44px;
  padding: 0.35rem 0.75rem;
  color: var(--text-main);
}

.brand-btn:hover {
  background-color: var(--bg-subtle);
}

.nav-logo-canvas {
  display: block;
  width: 36px;
  height: 30px;
  flex-shrink: 0;
}

.brand-text {
  display: flex;
  flex-direction: column;
  text-align: left;
}

.brand-title {
  font-family: 'Space Grotesk', var(--font-sans);
  font-size: 0.88rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1;
}

.brand-sub {
  font-family: var(--font-mono);
  font-size: 0.56rem;
  letter-spacing: 0.14em;
  opacity: 0.78;
  margin-top: 2px;
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.glyph-switcher {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.22rem;
}

.ctrl-btn {
  background-color: var(--bg-surface);
  color: var(--text-main);
  border: 1.5px solid var(--border-strong);
  font-size: 0.68rem;
  min-height: 34px;
  padding: 0 0.55rem;
}

.ctrl-btn.active,
.ctrl-btn:hover {
  background-color: var(--accent-primary);
  color: var(--text-on-solid);
}

.polarity-btn {
  min-height: 44px;
  padding: 0 0.7rem;
  color: var(--text-main);
  font-size: 0.7rem;
}

.polarity-btn:hover {
  background-color: var(--accent-primary);
  color: var(--text-on-solid);
}

.menu-open-btn,
.menu-close-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 1rem;
  font-size: 0.75rem;
}

.menu-icon {
  font-size: 0.68rem;
}

/* Fullscreen Menu Overlay */
.menu-overlay {
  position: fixed;
  inset: 0;
  z-index: 80;
  background-color: var(--bg-page);
  background-image: radial-gradient(var(--dot-color) 1px, transparent 1px);
  background-size: 18px 18px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.22s ease;
}

.menu-overlay.open {
  opacity: 1;
  pointer-events: auto;
}

.menu-overlay-inner {
  height: 100%;
  width: 100%;
  overflow-y: auto;
  padding: 1rem 1.25rem 2rem;
  display: flex;
  flex-direction: column;
}

.menu-top-bar {
  max-width: 1280px;
  width: 100%;
  margin: 0 auto 2rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.menu-index-tag {
  padding: 0.65rem 0.85rem;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.menu-body {
  max-width: 1280px;
  width: 100%;
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 1.5rem;
  align-items: center;
}

.menu-left-panel {
  padding: 1.75rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.65rem;
}

.menu-crest-wrap {
  width: 100%;
  max-width: 300px;
  margin-bottom: 0.65rem;
}

.menu-logo-canvas {
  display: block;
  width: 100%;
  aspect-ratio: 782 / 651;
  border: 1.5px solid var(--border-soft);
  cursor: pointer;
}

.menu-school {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.menu-tagline {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  opacity: 0.75;
}

.menu-right-panel {
  padding: 0.75rem;
}

.menu-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.menu-list li + li {
  border-top: 1.5px solid var(--border-soft);
}

.menu-item-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 1rem;
  min-height: 54px;
  padding: 0.8rem 1rem;
  background: transparent;
  border: 0;
  color: var(--text-main);
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    color 0.14s ease,
    padding-left 0.14s ease;
}

.menu-item-row:hover {
  background-color: var(--bg-subtle);
  padding-left: 1.5rem;
}

.menu-item-row.active-route {
  background-color: var(--accent-primary);
  color: var(--text-on-solid);
}

.menu-idx {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 700;
  opacity: 0.72;
}

.menu-label {
  font-family: 'Space Grotesk', var(--font-sans);
  font-size: clamp(1.15rem, 2.2vw, 1.55rem);
  font-weight: 700;
  letter-spacing: -0.02em;
}

/* Main Content Stage */
.huda-stage {
  position: relative;
  z-index: 10;
  max-width: 1280px;
  margin: 0 auto;
  padding: 6.25rem 1rem 4rem;
  pointer-events: none;
}

.huda-view {
  pointer-events: auto;
}

.action-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 1rem;
}

.action-btn {
  min-height: 44px;
  padding: 0 1rem;
  font-size: 0.74rem;
}

/* Hero Block */
.hero-block {
  padding: clamp(1.5rem, 3.5vw, 2.5rem);
  margin-bottom: 1.5rem;
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 2rem;
  align-items: center;
}

.kicker-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  padding: 0.35rem 0.65rem;
  border: 1.5px solid var(--border-strong);
  background-color: var(--bg-subtle);
  margin-bottom: 1rem;
}

.hero-title,
.roster-title {
  margin: 0 0 0.85rem;
  font-family: 'Space Grotesk', var(--font-sans);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: -0.04em;
  line-height: 0.92;
}

.hero-title {
  font-size: clamp(2.8rem, 6.4vw, 5.1rem);
}

.hero-desc,
.roster-subtitle {
  margin: 0;
  font-family: var(--font-mono);
  font-size: clamp(0.78rem, 1.3vw, 0.95rem);
  line-height: 1.6;
  opacity: 0.88;
  max-width: 36rem;
}

.hero-crest-side {
  display: flex;
  justify-content: flex-end;
}

.crest-frame {
  width: 100%;
  max-width: 330px;
  border: 2px solid var(--border-strong);
  background-color: var(--bg-surface);
  padding: 0.5rem;
}

.hero-logo-canvas {
  display: block;
  width: 100%;
  aspect-ratio: 782 / 651;
  cursor: pointer;
}

.crest-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 0.62rem;
  font-weight: 700;
  padding: 0.35rem 0.25rem 0.1rem;
  opacity: 0.78;
}

/* Division Cards */
.division-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.25rem;
}

.division-card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 270px;
  background-color: var(--bg-surface);
  border: 2px solid var(--border-strong);
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.division-card:hover {
  transform: translate(-3px, -3px);
  box-shadow: 6px 6px 0 var(--accent-primary);
}

.card-watermark {
  position: absolute;
  top: 0.75rem;
  right: 1rem;
  font-family: 'Space Grotesk', var(--font-sans);
  font-weight: 700;
  font-size: 3.5rem;
  letter-spacing: -0.04em;
  opacity: 0.08;
  pointer-events: none;
  user-select: none;
}

.card-body {
  padding: 1.5rem 1.5rem 1.25rem;
}

.card-meta {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  opacity: 0.76;
  margin-bottom: 0.75rem;
}

.card-code {
  margin: 0 0 0.2rem;
  font-family: 'Space Grotesk', var(--font-sans);
  font-size: clamp(2.25rem, 3.8vw, 3rem);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 0.96;
}

.card-name {
  font-size: 1.08rem;
  font-weight: 700;
  margin-bottom: 0.15rem;
}

.card-tagline {
  font-family: var(--font-mono);
  font-size: 0.74rem;
  opacity: 0.78;
  margin-bottom: 1.15rem;
}

.chip-row,
.player-roles {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.chip {
  font-family: var(--font-mono);
  font-size: 0.62rem;
  font-weight: 700;
  padding: 0.22rem 0.45rem;
  border: 1.5px solid var(--border-strong);
  background-color: var(--bg-subtle);
}

.card-cta {
  border-top: 2px solid var(--border-strong);
  padding: 0.85rem 1.5rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.division-card:hover .card-cta {
  background-color: var(--accent-primary);
  color: var(--text-on-solid);
}

/* Roster View */
.roster-header-block {
  padding: clamp(1.5rem, 3vw, 2rem);
  margin-bottom: 1.5rem;
}

.roster-title {
  font-size: clamp(2.4rem, 5.5vw, 4.4rem);
  margin-bottom: 0.45rem;
}

.roster-subtitle {
  margin-bottom: 1.35rem;
}

.roster-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.tab-btn {
  min-height: 44px;
  padding: 0 1.1rem;
  font-size: 0.76rem;
}

.player-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1.15rem;
}

.player-card {
  display: flex;
  flex-direction: column;
  padding: 0.85rem;
  background-color: var(--bg-surface);
  border: 2px solid var(--border-strong);
  transition:
    transform 0.16s ease,
    box-shadow 0.16s ease;
}

.player-card:hover {
  transform: translate(-2px, -2px);
  box-shadow: 5px 5px 0 var(--accent-primary);
}

.player-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  margin-bottom: 0.55rem;
}

.div-tag {
  padding: 0.12rem 0.4rem;
  background-color: var(--accent-primary);
  color: var(--text-on-solid);
  font-size: 0.6rem;
}

.unit-tag {
  opacity: 0.55;
}

.player-photo-frame {
  border: 1.5px solid var(--border-strong);
  background-color: var(--bg-subtle);
  aspect-ratio: 20 / 21;
  overflow: hidden;
  margin-bottom: 0.75rem;
}

.player-photo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
}

.player-nameplate {
  border-top: 2px solid var(--border-strong);
  border-bottom: 2px solid var(--border-strong);
  padding: 0.5rem 0.35rem;
  margin-bottom: 0.65rem;
  text-align: center;
  font-family: 'Space Grotesk', var(--font-sans);
  font-weight: 700;
  font-size: 1.18rem;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.player-roles {
  justify-content: center;
  margin-top: auto;
}

/* Responsive */
@media (max-width: 1024px) {
  .player-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .hero-block,
  .menu-body {
    grid-template-columns: 1fr;
  }

  .hero-crest-side {
    justify-content: center;
  }
}

@media (max-width: 820px) {
  .division-grid {
    grid-template-columns: 1fr;
  }

  .glyph-switcher {
    display: none;
  }

  .brand-sub {
    display: none;
  }
}

@media (max-width: 480px) {
  .player-grid {
    grid-template-columns: 1fr;
  }

  .menu-open-btn,
  .polarity-btn {
    padding: 0 0.7rem;
  }

  .menu-icon {
    display: none;
  }
}

/* Clickable ML Card Hint */
.player-card.is-clickable {
  cursor: pointer;
}

.player-card.is-clickable:focus-visible {
  outline: 3px solid var(--accent-primary);
  outline-offset: 2px;
}

.info-hint {
  font-family: var(--font-mono);
  font-size: 0.58rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  padding: 0.1rem 0.35rem;
  border: 1.5px solid var(--border-strong);
  background-color: var(--bg-subtle);
}

/* ML Player Info Poster Modal */
.info-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 140;
  background: rgba(0, 0, 0, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.info-poster-card {
  position: relative;
  width: min(94vw, 680px);
  aspect-ratio: 1 / 1;
  max-height: 90dvh;
  background-color: var(--bg-surface);
  border: 2px solid var(--border-strong);
  box-shadow: 10px 10px 0 var(--accent-primary);
  overflow: hidden;
  color: var(--text-main);
}

.info-poster-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  background-color: var(--bg-surface);
}

.info-poster-grid-lines {
  position: absolute;
  inset: 0;
  z-index: 1;
  background-image: radial-gradient(var(--dot-color) 1px, transparent 1px);
  background-size: 16px 16px;
  opacity: 0.45;
  pointer-events: none;
}

.info-poster-controls {
  position: absolute;
  top: 0.85rem;
  right: 0.85rem;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 0.35rem;
}

.info-ctrl-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  font-size: 0.85rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.info-close-btn {
  min-height: 44px;
  padding: 0 0.9rem;
  font-size: 0.72rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.info-kicker {
  position: absolute;
  top: 1.55rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 6;
  font-family: var(--font-mono);
  font-size: clamp(0.62rem, 1.4vw, 0.76rem);
  font-weight: 700;
  letter-spacing: 0.42em;
  white-space: nowrap;
  opacity: 0.78;
  pointer-events: none;
}

.info-bg-name {
  position: absolute;
  top: 9.5%;
  left: 0;
  right: 0;
  z-index: 3;
  padding: 0 0.75rem;
  text-align: center;
  font-family: 'Space Grotesk', var(--font-sans);
  font-weight: 700;
  font-size: clamp(4.2rem, 17vw, 9.6rem);
  line-height: 0.84;
  letter-spacing: -0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  background: linear-gradient(
    to bottom,
    color-mix(in srgb, var(--accent-primary) 34%, var(--bg-surface)) 0%,
    color-mix(in srgb, var(--accent-primary) 18%, var(--bg-surface)) 58%,
    var(--bg-surface) 98%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  user-select: none;
  pointer-events: none;
}

.info-bg-name.is-long {
  font-size: clamp(2.6rem, 10.5vw, 5.8rem);
  top: 12.5%;
}

.info-hero-art {
  position: absolute;
  left: var(--hero-left, -28%);
  bottom: 0;
  z-index: 2;
  width: var(--hero-width, 134%);
  max-width: none;
  height: var(--hero-height, 78%);
  max-height: 82%;
  object-fit: contain;
  object-position: center bottom;
  -webkit-mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.22) 10%,
    rgba(0, 0, 0, 0.78) 24%,
    #000000 34%,
    #000000 62%,
    rgba(0, 0, 0, 0.5) 82%,
    transparent 100%
  );
  mask-image: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.22) 10%,
    rgba(0, 0, 0, 0.78) 24%,
    #000000 34%,
    #000000 62%,
    rgba(0, 0, 0, 0.5) 82%,
    transparent 100%
  );
  pointer-events: none;
  user-select: none;
}

.info-hero-top-scrim {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 40%;
  z-index: 2;
  background: linear-gradient(
    to bottom,
    var(--bg-surface) 0%,
    var(--bg-surface) 38%,
    color-mix(in srgb, var(--bg-surface) 85%, transparent) 58%,
    color-mix(in srgb, var(--bg-surface) 40%, transparent) 80%,
    transparent 100%
  );
  pointer-events: none;
}

.info-hero-bottom-scrim {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 46%;
  z-index: 3;
  background: linear-gradient(
    to top,
    var(--bg-surface) 0%,
    var(--bg-surface) 18%,
    color-mix(in srgb, var(--bg-surface) 82%, transparent) 46%,
    color-mix(in srgb, var(--bg-surface) 32%, transparent) 74%,
    transparent 100%
  );
  pointer-events: none;
}

.info-player-art {
  position: absolute;
  right: 1%;
  bottom: 0;
  z-index: 4;
  width: 56%;
  height: 74%;
  object-fit: contain;
  object-position: right bottom;
  -webkit-mask-image: linear-gradient(to bottom, #000000 84%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000000 84%, transparent 100%);
  pointer-events: none;
  user-select: none;
}

.info-bottom-scrim {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 28%;
  z-index: 5;
  background: linear-gradient(
    to top,
    var(--bg-surface) 0%,
    color-mix(in srgb, var(--bg-surface) 90%, transparent) 30%,
    color-mix(in srgb, var(--bg-surface) 40%, transparent) 66%,
    transparent 100%
  );
  pointer-events: none;
}

.info-brand-lockup {
  position: absolute;
  left: clamp(0.9rem, 2.8vw, 1.5rem);
  bottom: clamp(0.9rem, 2.8vw, 1.45rem);
  z-index: 6;
  display: flex;
  align-items: flex-end;
  gap: 0.7rem;
  max-width: 66%;
}

.info-huda-logo {
  width: clamp(38px, 7vw, 56px);
  height: auto;
  aspect-ratio: 782 / 651;
  object-fit: contain;
  flex-shrink: 0;
  filter: brightness(0);
}

.huda-root[data-theme='deep'] .info-huda-logo {
  filter: brightness(0) invert(1);
}

.info-lockup-text {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.info-lockup-sub {
  font-family: var(--font-mono);
  font-size: clamp(0.58rem, 1.2vw, 0.68rem);
  font-weight: 700;
  letter-spacing: 0.14em;
  opacity: 0.85;
}

.info-lockup-ign {
  font-family: 'Space Grotesk', var(--font-sans);
  font-size: clamp(1.15rem, 2.8vw, 1.65rem);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.02em;
  text-transform: uppercase;
}

.info-lockup-alt {
  font-family: var(--font-mono);
  font-size: clamp(0.7rem, 1.5vw, 0.85rem);
  font-weight: 700;
  opacity: 0.72;
}

.info-hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  width: fit-content;
  margin-top: 0.15rem;
  padding: 0.2rem 0.5rem;
  background-color: var(--accent-primary);
  color: var(--text-on-solid);
  font-family: var(--font-mono);
  font-size: clamp(0.6rem, 1.2vw, 0.7rem);
  font-weight: 700;
  letter-spacing: 0.08em;
}

.info-skin-sep {
  opacity: 0.65;
}

.info-role-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-top: 0.1rem;
}

.info-role-chip {
  font-family: var(--font-mono);
  font-size: 0.56rem;
  font-weight: 700;
  padding: 0.12rem 0.35rem;
  border: 1.5px solid var(--border-strong);
  background-color: var(--bg-surface);
}

.info-player-meta {
  position: absolute;
  right: clamp(0.9rem, 2.8vw, 1.5rem);
  bottom: clamp(0.9rem, 2.8vw, 1.45rem);
  z-index: 6;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.12rem;
  max-width: 34%;
  text-align: right;
}

.info-absen {
  font-family: var(--font-mono);
  font-size: clamp(0.72rem, 1.6vw, 0.9rem);
  font-weight: 700;
  letter-spacing: 0.08em;
}

.info-real-name {
  font-family: var(--font-mono);
  font-size: clamp(0.54rem, 1.1vw, 0.64rem);
  font-weight: 700;
  letter-spacing: 0.04em;
  opacity: 0.78;
  text-transform: uppercase;
}

@media (max-width: 600px) {
  .info-poster-card {
    aspect-ratio: 4 / 5;
    box-shadow: 6px 6px 0 var(--accent-primary);
  }

  .info-kicker {
    top: 4.1rem;
    letter-spacing: 0.28em;
  }

  .info-bg-name {
    top: 16%;
    font-size: clamp(3rem, 16vw, 4.8rem);
  }

  .info-bg-name.is-long {
    top: 18%;
    font-size: clamp(2.1rem, 10vw, 3.2rem);
  }

  .info-hero-art {
    width: 158%;
    max-width: none;
    height: 70%;
    max-height: 70%;
    left: -44%;
    bottom: 4%;
  }

  .info-player-art {
    width: 72%;
    height: 68%;
    right: -4%;
  }

  .info-player-meta {
    display: none;
  }

  .info-brand-lockup {
    max-width: calc(100% - 1.8rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .huda-preloader,
  .menu-overlay,
  .division-card,
  .player-card,
  .card-cta,
  .menu-item-row {
    transition: none;
  }
}
</style>
