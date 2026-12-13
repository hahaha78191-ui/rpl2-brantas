<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { Student } from '@/data/classData'
import milesImg from '@/assets/spesialCard/fadhil/R.png'
import gwenImg from '@/assets/spesialCard/fadhil/gwen.png'
import noirImg from '@/assets/spesialCard/fadhil/spider_man_noir_by_totallynotincina_dhf961f-fullview.png'
import scarletImg from '@/assets/spesialCard/fadhil/gambar_scarlet.png'
import prowlerMilesImg from '@/assets/spesialCard/fadhil/gambar_prowler.png'

const props = defineProps<{ student: Student }>()
const emit = defineEmits<{ complete: [] }>()

interface SpiderSprite {
  id: string
  name: string
  src: string
  side: 'right' | 'left'
}

const heroes: SpiderSprite[] = [
  { id: 'miles', name: 'Miles Morales', src: milesImg, side: 'right' },
  { id: 'gwen', name: 'Spider-Gwen', src: gwenImg, side: 'left' },
  { id: 'noir', name: 'Spider-Man Noir', src: noirImg, side: 'right' },
  { id: 'scarlet', name: 'Scarlet Spider', src: scarletImg, side: 'left' },
  { id: 'prowler-miles', name: 'Miles G. Morales', src: prowlerMilesImg, side: 'right' },
]

// Data ringkas untuk jendela neon skyline (x, y, w, h, warna)
const cityWindows: [number, number, number, number, string][] = [
  [52, 372, 14, 20, '#fde047'],
  [80, 372, 14, 20, '#22d3ee'],
  [104, 408, 14, 20, '#ec4899'],
  [52, 412, 14, 20, '#22d3ee'],
  [170, 308, 14, 22, '#22d3ee'],
  [200, 308, 14, 22, '#ec4899'],
  [170, 348, 14, 22, '#fde047'],
  [218, 348, 14, 22, '#a3e635'],
  [404, 275, 12, 20, '#a3e635'],
  [428, 312, 12, 20, '#fde047'],
  [1156, 295, 14, 22, '#22d3ee'],
  [1184, 335, 14, 22, '#ec4899'],
  [1374, 255, 15, 24, '#fde047'],
  [1404, 255, 15, 24, '#22d3ee'],
  [1374, 298, 15, 24, '#ec4899'],
  [1484, 340, 15, 22, '#22d3ee'],
  [1514, 340, 15, 22, '#ec4899'],
  [1542, 380, 15, 22, '#fde047'],
]

// 16 kotak glitch acak saat kartu bio muncul
const glitchBlocks = [
  {
    pos: 'left:24%;top:31%;width:56px;height:14px',
    fill: '#22d3ee',
    shadow: '-6px 0 #f43f5e',
    v: 'a',
    dur: '1.05s',
    delay: '0s',
  },
  {
    pos: 'right:22%;top:34%;width:34px;height:34px',
    fill: 'rgba(236,72,153,.38)',
    border: '#ec4899',
    v: 'b',
    dur: '.92s',
    delay: '.18s',
  },
  {
    pos: 'left:30%;bottom:30%;width:78px;height:11px',
    fill: '#f43f5e',
    shadow: '5px 0 #22d3ee',
    v: 'c',
    dur: '1.18s',
    delay: '.36s',
  },
  {
    pos: 'right:27%;bottom:33%;width:44px;height:22px',
    fill: '#fde047',
    v: 'a',
    dur: '.98s',
    delay: '.1s',
  },
  {
    pos: 'left:18%;top:47%;width:24px;height:48px',
    fill: 'rgba(34,211,238,.28)',
    border: '#22d3ee',
    v: 'b',
    dur: '1.32s',
    delay: '.48s',
  },
  {
    pos: 'right:18%;top:50%;width:66px;height:13px',
    fill: '#a3e635',
    shadow: '-4px 0 #ec4899',
    v: 'c',
    dur: '1.12s',
    delay: '.28s',
  },
  {
    pos: 'left:42%;top:25%;width:42px;height:18px',
    fill: 'repeating-linear-gradient(90deg,#ec4899 0 4px,transparent 4px 8px)',
    v: 'c',
    dur: '.86s',
    delay: '.42s',
  },
  {
    pos: 'right:40%;bottom:25%;width:52px;height:16px',
    fill: 'rgba(253,224,71,.24)',
    border: '#fde047',
    v: 'b',
    dur: '1.26s',
    delay: '.24s',
  },
  {
    pos: 'left:14%;top:23%;width:46px;height:26px',
    fill: 'rgba(244,63,94,.6)',
    shadow: '4px 0 #22d3ee',
    v: 'a',
    dur: '1.42s',
    delay: '.58s',
  },
  {
    pos: 'right:14%;top:23%;width:30px;height:30px',
    fill: '#22d3ee',
    v: 'b',
    dur: '1.35s',
    delay: '.14s',
  },
  {
    pos: 'left:16%;bottom:21%;width:64px;height:12px',
    fill: '#ec4899',
    v: 'c',
    dur: '1.15s',
    delay: '.72s',
  },
  {
    pos: 'right:15%;bottom:22%;width:36px;height:34px',
    fill: 'rgba(163,230,53,.28)',
    border: '#a3e635',
    v: 'b',
    dur: '1.28s',
    delay: '.32s',
  },
  {
    pos: 'left:46%;top:35%;width:86px;height:9px',
    fill: '#22d3ee',
    shadow: '-6px 0 #ec4899',
    v: 'a',
    dur: '.88s',
    delay: '.06s',
  },
  {
    pos: 'left:35%;top:58%;width:28px;height:28px',
    fill: '#f43f5e',
    v: 'b',
    dur: '1.08s',
    delay: '.52s',
  },
  {
    pos: 'right:34%;top:43%;width:48px;height:12px',
    fill: 'rgba(236,72,153,.42)',
    border: '#22d3ee',
    v: 'c',
    dur: '.96s',
    delay: '.2s',
  },
  {
    pos: 'left:52%;bottom:35%;width:32px;height:20px',
    fill: '#ec4899',
    shadow: '4px 0 #fde047',
    v: 'a',
    dur: '1.12s',
    delay: '.44s',
  },
]

const PORTAL_OPEN_MS = 680
const HERO_STEP_MS = 1080 // 0.70s gerak + ~0.35s jeda sebelum menghilang

const activeHeroIndex = ref<number | null>(null)
const phase = ref<'portal' | 'heroes' | 'bio-blur' | 'bio-glitch' | 'bio-clear'>('portal')

let audioContext: AudioContext | null = null
let audioMaster: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let unlockHandlerAttached = false

const unlockAudio = () => {
  if (!audioContext) return
  if (audioContext.state === 'suspended') {
    void audioContext.resume()
  }
  if (unlockHandlerAttached) {
    window.removeEventListener('pointerdown', unlockAudio)
    window.removeEventListener('keydown', unlockAudio)
    unlockHandlerAttached = false
  }
}

const initAudio = () => {
  const AudioContextCtor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioContextCtor) return

  audioContext = new AudioContextCtor()
  audioMaster = audioContext.createGain()
  audioMaster.gain.value = 0.18
  audioMaster.connect(audioContext.destination)

  const length = audioContext.sampleRate
  noiseBuffer = audioContext.createBuffer(1, length, audioContext.sampleRate)
  const noise = noiseBuffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    noise[i] = (Math.random() * 2 - 1) * (1 - i / length)
  }

  window.addEventListener('pointerdown', unlockAudio, { passive: true })
  window.addEventListener('keydown', unlockAudio)
  unlockHandlerAttached = true
  void audioContext.resume()
}

const playTone = (
  startFrequency: number,
  endFrequency: number,
  duration: number,
  volume: number,
  delay = 0,
) => {
  if (!audioContext || !audioMaster) return

  const start = audioContext.currentTime + delay
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  oscillator.type = 'sawtooth'
  oscillator.frequency.setValueAtTime(startFrequency, start)
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), start + duration)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.04)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  oscillator.connect(gain)
  gain.connect(audioMaster)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.05)
}

const playNoise = (duration: number, volume: number) => {
  if (!audioContext || !audioMaster || !noiseBuffer) return

  const start = audioContext.currentTime
  const source = audioContext.createBufferSource()
  const filter = audioContext.createBiquadFilter()
  const gain = audioContext.createGain()
  source.buffer = noiseBuffer
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(900, start)
  filter.frequency.exponentialRampToValueAtTime(3200, start + duration)
  filter.Q.value = 1.2
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  source.connect(filter)
  filter.connect(gain)
  gain.connect(audioMaster)
  source.start(start)
  source.stop(start + duration)
}

const playPortalSound = () => {
  playTone(90, 520, 0.72, 0.12)
  playTone(180, 720, 0.58, 0.06, 0.12)
  playNoise(0.7, 0.14)
}

const playHeroSound = () => {
  playTone(220, 55, 0.28, 0.09)
  playTone(660, 440, 0.16, 0.035, 0.06)
  playNoise(0.16, 0.08)
}

const playGlitchSound = () => {
  playTone(520, 70, 0.18, 0.08)
  playNoise(0.34, 0.11)
  playTone(90, 260, 0.25, 0.05, 0.22)
}

interface ScheduledTimer {
  id: number
  fn: () => void
  remaining: number
  startedAt: number
}
const timers: ScheduledTimer[] = []

const scheduleTimer = (fn: () => void, delay: number) => {
  const timer: ScheduledTimer = {
    id: 0,
    fn,
    remaining: delay,
    startedAt: performance.now(),
  }
  timer.id = window.setTimeout(() => {
    fn()
    const index = timers.indexOf(timer)
    if (index >= 0) timers.splice(index, 1)
  }, delay)
  timers.push(timer)
}

const activeHero = computed(() =>
  activeHeroIndex.value !== null ? (heroes[activeHeroIndex.value] ?? null) : null,
)
const showBio = computed(
  () => phase.value === 'bio-blur' || phase.value === 'bio-glitch' || phase.value === 'bio-clear',
)

onMounted(() => {
  initAudio()
  playPortalSound()

  // Preload foto karakter selama portal terbuka agar transisi mulus di HP & desktop
  heroes.forEach((h) => {
    const img = new Image()
    img.src = h.src
  })

  scheduleTimer(() => {
    phase.value = 'heroes'
    activeHeroIndex.value = 0
    playHeroSound()
  }, PORTAL_OPEN_MS)

  heroes.forEach((_, idx) => {
    if (idx > 0) {
      scheduleTimer(
        () => {
          activeHeroIndex.value = idx
          playHeroSound()
        },
        PORTAL_OPEN_MS + idx * HERO_STEP_MS,
      )
    }
  })

  const heroesDoneAt = PORTAL_OPEN_MS + heroes.length * HERO_STEP_MS
  scheduleTimer(() => {
    activeHeroIndex.value = null
    phase.value = 'bio-blur'
  }, heroesDoneAt)
  scheduleTimer(() => {
    phase.value = 'bio-glitch'
    playGlitchSound()
  }, heroesDoneAt + 750)
  scheduleTimer(() => {
    phase.value = 'bio-clear'
  }, heroesDoneAt + 1450)
  scheduleTimer(() => {
    emit('complete')
  }, heroesDoneAt + 2450)
})

onUnmounted(() => {
  timers.forEach((timer) => clearTimeout(timer.id))
  if (unlockHandlerAttached) {
    window.removeEventListener('pointerdown', unlockAudio)
    window.removeEventListener('keydown', unlockAudio)
  }
  if (audioContext) void audioContext.close()
})
</script>

<template>
  <div
    class="spiderverse-wrap"
    :class="`phase-${phase}`"
    :data-hero-side="activeHero?.side ?? 'center'"
  >
    <div class="sv-camera-rig" :class="`cam-${phase}`">
      <!-- Background Brooklyn Rooftop at Night -->
      <div class="brooklyn-backdrop" aria-hidden="true">
        <div class="watercolor-sky"></div>
        <svg
          class="brooklyn-skyline-svg"
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            <linearGradient id="skyBackGlow" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stop-color="#13092b" />
              <stop offset="42%" stop-color="#311054" stop-opacity=".88" />
              <stop offset="70%" stop-color="#ec4899" stop-opacity=".44" />
              <stop offset="100%" stop-color="#06040e" />
            </linearGradient>
            <linearGradient id="grafL" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#ec4899" />
              <stop offset="50%" stop-color="#fb923c" />
              <stop offset="100%" stop-color="#a3e635" />
            </linearGradient>
            <linearGradient id="grafR" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#22d3ee" />
              <stop offset="50%" stop-color="#fde047" />
              <stop offset="100%" stop-color="#ec4899" />
            </linearGradient>
            <pattern id="bgHalftone" width="14" height="14" patternUnits="userSpaceOnUse">
              <circle cx="4" cy="4" r="2" fill="#f472b6" fill-opacity=".26" />
              <circle cx="11" cy="11" r="1.5" fill="#22d3ee" fill-opacity=".22" />
            </pattern>
            <pattern
              id="newsCollage"
              width="48"
              height="32"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(-12)"
            >
              <rect width="48" height="32" fill="#fde047" fill-opacity=".09" />
              <line
                x1="4"
                y1="8"
                x2="42"
                y2="8"
                stroke="#f472b6"
                stroke-opacity=".35"
                stroke-width="2"
              />
              <line
                x1="4"
                y1="16"
                x2="34"
                y2="16"
                stroke="#22d3ee"
                stroke-opacity=".3"
                stroke-width="1.5"
              />
              <line
                x1="4"
                y1="24"
                x2="44"
                y2="24"
                stroke="#fff"
                stroke-opacity=".2"
                stroke-width="1.5"
              />
            </pattern>
          </defs>

          <rect width="1600" height="900" fill="url(#skyBackGlow)" />
          <rect width="1600" height="620" fill="url(#bgHalftone)" opacity=".82" />

          <!-- Kolase Kertas Koran Punk-Rock -->
          <polygon
            points="0,0 320,0 245,105 95,148 0,185"
            fill="url(#newsCollage)"
            stroke="#ec4899"
            stroke-opacity=".45"
            stroke-width="2"
          />
          <polygon
            points="1600,0 1280,0 1355,112 1505,152 1600,192"
            fill="url(#newsCollage)"
            stroke="#22d3ee"
            stroke-opacity=".45"
            stroke-width="2"
          />

          <!-- Skyline NYC Backlit -->
          <g
            fill="#26134a"
            fill-opacity=".86"
            stroke="#f472b6"
            stroke-opacity=".45"
            stroke-width="1.6"
          >
            <rect x="20" y="290" width="75" height="440" />
            <rect x="108" y="210" width="68" height="520" />
            <polygon points="124,210 142,140 160,210" fill="#3b1d70" />
            <rect x="188" y="260" width="90" height="470" />
            <rect
              x="386"
              y="245"
              width="78"
              height="495"
              fill="#170d33"
              stroke="#fde047"
              stroke-opacity=".72"
            />
            <polygon points="386,245 425,175 464,245" fill="#1b1138" stroke="#fde047" />
            <rect
              x="1136"
              y="265"
              width="86"
              height="475"
              fill="#170d33"
              stroke="#22d3ee"
              stroke-opacity=".72"
            />
            <rect
              x="1238"
              y="335"
              width="102"
              height="405"
              fill="#170d33"
              stroke="#ec4899"
              stroke-opacity=".65"
            />
            <rect
              x="1354"
              y="220"
              width="92"
              height="520"
              fill="#170d33"
              stroke="#22d3ee"
              stroke-opacity=".78"
            />
            <polygon points="1354,220 1400,145 1446,220" fill="#1b1138" stroke="#22d3ee" />
            <rect
              x="1462"
              y="310"
              width="114"
              height="430"
              fill="#170d33"
              stroke="#f43f5e"
              stroke-opacity=".72"
            />
          </g>

          <rect
            v-for="([wx, wy, ww, wh, wc], i) in cityWindows"
            :key="i"
            :x="wx"
            :y="wy"
            :width="ww"
            :height="wh"
            :fill="wc"
            opacity=".9"
          />

          <!-- Brooklyn Bridge -->
          <g stroke-linecap="round">
            <path
              d="M0 540 Q320 385 690 485 M910 485 Q1280 385 1600 540"
              stroke="#ec4899"
              stroke-width="4.5"
            />
            <path
              d="M0 562 Q320 415 690 505 M910 505 Q1280 415 1600 562"
              stroke="#22d3ee"
              stroke-width="2.5"
            />
            <path
              d="M0 618 L660 605 M940 605 L1600 618"
              stroke="#fde047"
              stroke-opacity=".55"
              stroke-width="3.5"
              stroke-dasharray="10 14"
            />
            <path
              d="M262 740 L278 362 L354 362 L370 740 Z"
              fill="#140b29"
              stroke="#ec4899"
              stroke-width="3"
            />
            <path
              d="M288 502 Q316 442 344 502 L344 588 L288 588 Z"
              fill="#f472b6"
              fill-opacity=".28"
              stroke="#fde047"
              stroke-width="1.5"
            />
            <path
              d="M1230 740 L1246 362 L1322 362 L1338 740 Z"
              fill="#140b29"
              stroke="#22d3ee"
              stroke-width="3"
            />
            <path
              d="M1256 502 Q1284 442 1312 502 L1312 588 L1256 588 Z"
              fill="#22d3ee"
              fill-opacity=".28"
              stroke="#22d3ee"
              stroke-width="1.5"
            />
            <g stroke="#22d3ee" stroke-opacity=".46" stroke-width="1.5">
              <line x1="278" y1="368" x2="85" y2="572" />
              <line x1="278" y1="368" x2="195" y2="554" />
              <line x1="354" y1="368" x2="465" y2="544" />
              <line x1="1246" y1="368" x2="1135" y2="544" />
              <line x1="1322" y1="368" x2="1405" y2="554" />
              <line x1="1322" y1="368" x2="1515" y2="572" />
            </g>
          </g>

          <!-- Dinding Graffiti Rooftop & Water Tower -->
          <polygon
            points="0,440 245,515 245,900 0,900"
            fill="#120926"
            stroke="#ec4899"
            stroke-width="3.5"
          />
          <path
            d="M18 575 C65 510, 155 548, 205 612 C142 668, 56 662, 18 575 Z"
            fill="url(#grafL)"
            opacity=".88"
            stroke="#05040a"
            stroke-width="3.5"
          />
          <polygon
            points="44,685 198,642 172,748 68,772"
            fill="#22d3ee"
            fill-opacity=".68"
            stroke="#fde047"
            stroke-width="2.5"
          />

          <polygon
            points="1600,440 1355,515 1355,900 1600,900"
            fill="#120926"
            stroke="#22d3ee"
            stroke-width="3.5"
          />
          <path
            d="M1582 570 C1532 512, 1445 552, 1395 615 C1458 668, 1545 658, 1582 570 Z"
            fill="url(#grafR)"
            opacity=".88"
            stroke="#05040a"
            stroke-width="3.5"
          />
          <polygon
            points="1556,690 1405,648 1430,752 1532,774"
            fill="#ec4899"
            fill-opacity=".68"
            stroke="#a3e635"
            stroke-width="2.5"
          />

          <g stroke="#22d3ee" stroke-width="2.2" fill="#110924">
            <rect x="64" y="348" width="84" height="96" rx="4" stroke="#f472b6" />
            <polygon points="56,348 106,304 156,348" fill="#1c1138" />
            <line x1="78" y1="444" x2="66" y2="510" />
            <line x1="134" y1="444" x2="146" y2="510" />
          </g>
          <path
            d="M0 778 L360 792 L415 838 L1185 838 L1240 792 L1600 778 L1600 900 L0 900 Z"
            fill="#06040e"
            stroke="#ec4899"
            stroke-opacity=".7"
            stroke-width="2.5"
          />
        </svg>
      </div>

      <div class="comic-halftone" aria-hidden="true"></div>

      <!-- Efek Glitch Dinamis Nueva York -->
      <div class="sv-glitch-rig" :class="`glitch-${phase}`" aria-hidden="true">
        <div class="glitch-holo-grid"></div>
        <svg
          class="glitch-laser-webs"
          viewBox="0 0 1600 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <g stroke="#22d3ee" stroke-opacity=".38" stroke-width="1.5">
            <polygon points="0,190 155,80 185,420 0,460" fill="#120c22" fill-opacity=".22" />
            <polygon
              points="1600,175 1435,70 1405,430 1600,465"
              fill="#120c22"
              fill-opacity=".22"
            />
            <line x1="45" y1="170" x2="145" y2="110" stroke="#f43f5e" stroke-opacity=".6" />
            <line x1="1555" y1="165" x2="1450" y2="105" stroke="#22d3ee" stroke-opacity=".6" />
          </g>
          <g class="web-left" stroke-width="2.2">
            <path
              d="M0 70 L460 290 M0 210 L420 365 M0 420 L405 450 M0 670 L445 550"
              stroke="#f43f5e"
              stroke-opacity=".75"
            />
            <path d="M120 0 L485 260 M280 0 L525 230" stroke="#22d3ee" stroke-opacity=".62" />
            <path
              d="M90 112 Q185 180 160 285 Q245 340 210 465"
              stroke="#ec4899"
              stroke-opacity=".7"
            />
            <path
              d="M180 65 Q285 145 265 270 Q340 340 300 480"
              stroke="#22d3ee"
              stroke-opacity=".55"
            />
          </g>
          <g class="web-right" stroke-width="2.2">
            <path
              d="M1600 70 L1140 290 M1600 210 L1180 365 M1600 420 L1195 450 M1600 670 L1155 550"
              stroke="#22d3ee"
              stroke-opacity=".75"
            />
            <path d="M1480 0 L1115 260 M1320 0 L1075 230" stroke="#f43f5e" stroke-opacity=".62" />
            <path
              d="M1510 112 Q1415 180 1440 285 Q1355 340 1390 465"
              stroke="#ec4899"
              stroke-opacity=".7"
            />
            <path
              d="M1420 65 Q1315 145 1335 270 Q1260 340 1300 480"
              stroke="#22d3ee"
              stroke-opacity=".55"
            />
          </g>
          <g>
            <polygon points="210,130 295,112 260,152" fill="#f43f5e" fill-opacity=".6" />
            <polygon points="1310,118 1395,140 1345,168" fill="#22d3ee" fill-opacity=".6" />
            <polygon points="150,740 245,710 215,762" fill="#a3e635" fill-opacity=".5" />
            <polygon points="1355,735 1465,712 1418,766" fill="#ec4899" fill-opacity=".55" />
          </g>
        </svg>
        <div :key="`${phase}-${activeHeroIndex ?? 'idle'}`" class="glitch-tear-burst">
          <span class="tear-band tb1"></span>
          <span class="tear-band tb2"></span>
          <span class="tear-band tb3"></span>
        </div>
      </div>

      <div class="glitch-scanlines" aria-hidden="true"></div>

      <!-- Portal Spider-Verse (dikelompokkan ke 3 grup putar agar sangat ringan & mulus) -->
      <div class="hex-portal-rig" aria-hidden="true">
        <div class="portal-ambient-spill"></div>
        <svg class="sv-portal-svg" viewBox="0 0 600 600" fill="none">
          <defs>
            <radialGradient id="svCoreGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#fff" />
              <stop offset="48%" stop-color="#fef9c3" />
              <stop offset="78%" stop-color="#fb923c" stop-opacity=".75" />
              <stop offset="100%" stop-color="#ec4899" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="hexOuterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#fde047" />
              <stop offset="42%" stop-color="#fb923c" />
              <stop offset="76%" stop-color="#ec4899" />
              <stop offset="100%" stop-color="#84cc16" />
            </linearGradient>
            <linearGradient id="hexMidGrad" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#4ade80" />
              <stop offset="48%" stop-color="#22d3ee" />
              <stop offset="100%" stop-color="#f43f5e" />
            </linearGradient>
            <pattern
              id="comicStripes"
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(35)"
            >
              <rect width="6" height="12" fill="#f472b6" />
              <rect x="6" width="6" height="12" fill="#3b0764" />
            </pattern>
            <pattern id="benDayPortal" width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="3" cy="3" r="1.8" fill="#ec4899" fill-opacity=".5" />
              <circle cx="8" cy="8" r="1.4" fill="#22d3ee" fill-opacity=".45" />
            </pattern>
          </defs>

          <!-- Grup Putar Luar (Searah Jarum Jam) -->
          <g class="portal-group-cw">
            <polygon
              points="210,110 175,10 248,58 268,6 296,100"
              fill="url(#comicStripes)"
              opacity=".92"
            />
            <polygon points="315,98 336,8 396,46 372,118" fill="url(#comicStripes)" opacity=".88" />
            <polygon points="148,176 58,104 126,188 42,236 138,256" fill="#ec4899" opacity=".88" />
            <polygon
              points="450,168 542,102 486,198 564,238 458,262"
              fill="#fb923c"
              opacity=".84"
            />
            <polygon points="130,342 38,386 120,422 76,486 176,432" fill="#f43f5e" opacity=".86" />
            <polygon
              points="464,340 560,382 476,424 522,488 422,430"
              fill="#22d3ee"
              opacity=".84"
            />
            <polygon
              points="230,486 186,578 272,520 318,588 354,488"
              fill="#a3e635"
              opacity=".82"
            />
            <polygon
              points="304,54 514,176 514,424 304,546 94,424 94,176"
              stroke="#22d3ee"
              stroke-opacity=".7"
              stroke-width="5"
              stroke-dasharray="42 14"
            />
            <polygon
              points="300,66 502,183 502,417 300,534 98,417 98,183"
              fill="#0f071d"
              stroke="url(#hexOuterGrad)"
              stroke-width="18"
            />
            <polygon
              points="300,66 502,183 502,417 300,534 98,417 98,183"
              fill="url(#benDayPortal)"
              opacity=".75"
            />
            <g stroke="#22d3ee" stroke-opacity=".45" stroke-width="2">
              <line x1="300" y1="66" x2="300" y2="214" />
              <line x1="502" y1="183" x2="374" y2="257" />
              <line x1="502" y1="417" x2="374" y2="343" />
              <line x1="300" y1="534" x2="300" y2="386" />
              <line x1="98" y1="417" x2="226" y2="343" />
              <line x1="98" y1="183" x2="226" y2="257" />
            </g>
          </g>

          <!-- Grup Putar Tengah (Berlawanan Jarum Jam) -->
          <g class="portal-group-ccw">
            <polygon
              points="296,58 506,180 506,420 296,542 86,420 86,180"
              stroke="#f43f5e"
              stroke-opacity=".75"
              stroke-width="5"
              stroke-dasharray="28 12"
            />
            <polygon
              points="300,96 476,198 476,402 300,504 124,402 124,198"
              fill="#170d2b"
              stroke="#fb923c"
              stroke-width="13"
            />
            <polygon
              points="300,126 450,213 450,387 300,474 150,387 150,213"
              fill="#1d143d"
              stroke="#84cc16"
              stroke-width="12"
            />
            <polygon
              points="300,154 426,227 426,373 300,446 174,373 174,227"
              fill="#22194f"
              stroke="url(#hexMidGrad)"
              stroke-width="11"
            />
          </g>

          <!-- Grup Putar Dalam (Cepat) -->
          <g class="portal-group-inner">
            <polygon
              points="300,182 402,241 402,359 300,418 198,359 198,241"
              fill="#312e81"
              stroke="#a3e635"
              stroke-width="9"
            />
            <polygon
              points="300,208 380,254 380,346 300,392 220,346 220,254"
              fill="#fef08a"
              stroke="#fff"
              stroke-width="7"
            />
          </g>

          <polygon
            class="sv-hex-core"
            points="300,226 364,263 364,337 300,374 236,337 236,263"
            fill="url(#svCoreGlow)"
          />
        </svg>
        <div class="portal-glitch-slices">
          <span class="p-slice ps1"></span>
          <span class="p-slice ps2"></span>
        </div>
      </div>

      <!-- Karakter Spider-Man baru -->
      <img
        v-if="phase === 'heroes' && activeHero"
        :key="activeHero.id"
        :src="activeHero.src"
        :alt="activeHero.name"
        decoding="async"
        class="hero-sprite-emerge"
        :class="`emerge-${activeHero.side}`"
      />

      <!-- Kotak glitch acak -->
      <div v-if="showBio" class="bio-random-blocks" :class="`blocks-${phase}`" aria-hidden="true">
        <span
          v-for="(b, idx) in glitchBlocks"
          :key="idx"
          class="g-block"
          :class="`gb-${b.v}`"
          :style="`${b.pos};background:${b.fill};${b.border ? `border:2px solid ${b.border};` : ''}${b.shadow ? `box-shadow:${b.shadow};` : ''}animation-duration:${b.dur};animation-delay:${b.delay}`"
        ></span>
      </div>

      <!-- Kartu Bio: zoom-in bertahap + efek glitch -->
      <div v-if="showBio" class="bio-zoom-stage" :class="`zoom-${phase}`">
        <div class="emerging-bio-card" :class="`bio-${phase}`">
          <div class="bio-card-slices" aria-hidden="true"></div>
          <div class="bio-photo-frame">
            <img :src="props.student.photo" :alt="props.student.name" class="emerging-photo" />
            <span class="bio-photo-glitch-bar" aria-hidden="true"></span>
          </div>
          <div class="emerging-meta">
            <span class="emerging-tag"
              >EARTH-{{ String(props.student.displayAbsen).padStart(2, '0') }} · ABSEN
              {{ String(props.student.displayAbsen).padStart(2, '0') }}</span
            >
            <h3>{{ props.student.name }}</h3>
            <p>{{ props.student.nickname }} · {{ props.student.role ?? 'Anggota XI RPL 2' }}</p>
          </div>
        </div>
      </div>
    </div>

    <div class="sv-hud-tag">
      <template v-if="phase === 'portal'">OPENING SPIDER-VERSE PORTAL...</template>
      <template v-else-if="phase === 'heroes'">MULTIVERSE BREACH DETECTED</template>
      <template v-else-if="phase === 'bio-blur'">EXTRACTING BIO DATA...</template>
      <template v-else-if="phase === 'bio-glitch'">GLITCH SYNCING...</template>
      <template v-else>IDENTITY LOCKED</template>
    </div>
  </div>
</template>

<style scoped>
.spiderverse-wrap {
  --glitch-intensity: 0.65;
  --glitch-speed: 0.24s;
  --hero-x-mid: 18vw;
  --hero-x-hold: 26vw;
  --hero-x-end: 34vw;
  --bio-zoom-end: 1.14;
  position: relative;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    circle at 50% 50%,
    rgba(236, 72, 153, 0.24) 0%,
    rgba(18, 12, 34, 0.96) 52%,
    #05040a 100%
  );
}

.spiderverse-wrap.phase-portal {
  --glitch-intensity: 0.78;
  --glitch-speed: 0.24s;
}
.spiderverse-wrap.phase-heroes {
  --glitch-intensity: 0.88;
  --glitch-speed: 0.2s;
}
.spiderverse-wrap.phase-bio-blur {
  --glitch-intensity: 0.55;
  --glitch-speed: 0.3s;
}
.spiderverse-wrap.phase-bio-glitch {
  --glitch-intensity: 1;
  --glitch-speed: 0.12s;
}
.spiderverse-wrap.phase-bio-clear {
  --glitch-intensity: 0.45;
  --glitch-speed: 0.38s;
}

/* Camera Shake Rig (halus & GPU-composited) */
.sv-camera-rig {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  will-change: transform;
}
.sv-camera-rig.cam-portal {
  animation: cam-shake-portal 0.55s ease-out forwards;
}
.sv-camera-rig.cam-heroes {
  animation: cam-shake-heroes 0.34s steps(2, end) infinite;
}
.sv-camera-rig.cam-bio-blur {
  animation: cam-shake-blur 0.2s steps(2, end) infinite;
}
.sv-camera-rig.cam-bio-glitch {
  animation: cam-shake-heavy 0.1s steps(2, end) infinite;
}
.sv-camera-rig.cam-bio-clear {
  animation: cam-shake-impact 0.44s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes cam-shake-portal {
  0% {
    transform: translate3d(0, 0, 0) scale(1.04);
  }
  20% {
    transform: translate3d(-7px, 5px, 0) rotate(-0.6deg) scale(1.03);
  }
  45% {
    transform: translate3d(6px, -4px, 0) rotate(0.5deg) scale(1.02);
  }
  70% {
    transform: translate3d(-4px, 2px, 0) rotate(-0.3deg) scale(1.01);
  }
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
}
@keyframes cam-shake-heroes {
  0% {
    transform: translate3d(-2px, 1px, 0) rotate(-0.2deg) scale(1.015);
  }
  33% {
    transform: translate3d(3px, -2px, 0) rotate(0.25deg) scale(1.015);
  }
  66% {
    transform: translate3d(-2px, -1px, 0) rotate(0.1deg) scale(1.015);
  }
  100% {
    transform: translate3d(2px, 2px, 0) rotate(-0.2deg) scale(1.015);
  }
}
@keyframes cam-shake-blur {
  0% {
    transform: translate3d(-3px, 2px, 0) rotate(-0.3deg) scale(1.02);
  }
  50% {
    transform: translate3d(4px, -3px, 0) rotate(0.35deg) scale(1.025);
  }
  100% {
    transform: translate3d(-2px, -1px, 0) rotate(-0.15deg) scale(1.02);
  }
}
@keyframes cam-shake-heavy {
  0% {
    transform: translate3d(-8px, 5px, 0) rotate(-0.85deg) scale(1.04);
  }
  25% {
    transform: translate3d(8px, -6px, 0) rotate(0.8deg) scale(1.045);
  }
  50% {
    transform: translate3d(-6px, -4px, 0) rotate(-0.55deg) scale(1.035);
  }
  75% {
    transform: translate3d(7px, 4px, 0) rotate(0.7deg) scale(1.045);
  }
  100% {
    transform: translate3d(-4px, 2px, 0) rotate(-0.4deg) scale(1.04);
  }
}
@keyframes cam-shake-impact {
  0% {
    transform: translate3d(7px, -6px, 0) rotate(0.7deg) scale(1.05);
  }
  28% {
    transform: translate3d(-6px, 4px, 0) rotate(-0.5deg) scale(1.03);
  }
  56% {
    transform: translate3d(3px, -2px, 0) rotate(0.25deg) scale(1.015);
  }
  80% {
    transform: translate3d(-2px, 1px, 0) rotate(-0.1deg) scale(1.005);
  }
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
}

/* Background Brooklyn Rooftop */
.brooklyn-backdrop {
  position: absolute;
  inset: -3%;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}
.watercolor-sky {
  position: absolute;
  inset: -6%;
  background:
    radial-gradient(circle at 18% 24%, rgba(236, 72, 153, 0.52) 0%, transparent 48%),
    radial-gradient(circle at 82% 24%, rgba(34, 211, 238, 0.44) 0%, transparent 46%),
    radial-gradient(circle at 22% 72%, rgba(163, 230, 53, 0.2) 0%, transparent 44%),
    radial-gradient(circle at 78% 74%, rgba(236, 72, 153, 0.34) 0%, transparent 46%);
}
.brooklyn-skyline-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.comic-halftone {
  position: absolute;
  inset: 0;
  z-index: 1;
  background-image: radial-gradient(rgba(99, 102, 241, 0.2) 1.5px, transparent 1.5px);
  background-size: 16px 16px;
  pointer-events: none;
}

/* Efek Glitch Dinamis (transform-only, bebas repaint) */
.sv-glitch-rig {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  opacity: var(--glitch-intensity);
  transition: opacity 0.28s ease;
}
.glitch-holo-grid {
  position: absolute;
  inset: -6%;
  background-image:
    linear-gradient(to right, rgba(34, 211, 238, 0.18) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(244, 63, 94, 0.16) 1px, transparent 1px);
  background-size: 46px 46px;
  transform: perspective(680px) rotateX(14deg);
  -webkit-mask-image: radial-gradient(circle at 50% 50%, transparent 22%, #000 76%);
  mask-image: radial-gradient(circle at 50% 50%, transparent 22%, #000 76%);
}
.glitch-laser-webs {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0.88;
  will-change: opacity, transform;
  animation: web-flicker var(--glitch-speed) steps(2, end) infinite;
}
.spiderverse-wrap[data-hero-side='right'] .web-right,
.spiderverse-wrap[data-hero-side='left'] .web-left {
  opacity: 1;
}
.glitch-tear-burst {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.tear-band {
  position: absolute;
  left: -4%;
  right: -4%;
  background: repeating-linear-gradient(
    0deg,
    transparent 0 10px,
    rgba(34, 211, 238, 0.28) 10px 14px,
    transparent 14px 26px,
    rgba(244, 63, 94, 0.3) 26px 30px
  );
  will-change: transform, opacity;
  animation: tear-surge 0.46s steps(2, end) forwards;
}
.tear-band.tb1 {
  top: 14%;
  height: 18%;
}
.tear-band.tb2 {
  top: 44%;
  height: 16%;
  animation-delay: 0.06s;
}
.tear-band.tb3 {
  top: 72%;
  height: 15%;
  animation-delay: 0.12s;
}
.sv-glitch-rig.glitch-bio-glitch .tear-band {
  animation: tear-loop 0.14s steps(2, end) infinite;
}
.glitch-scanlines {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    rgba(255, 255, 255, 0.035) 0 2px,
    transparent 2px 5px
  );
  pointer-events: none;
  z-index: 6;
}

@keyframes web-flicker {
  0% {
    opacity: 0.78;
    transform: translate3d(0, 0, 0);
  }
  33% {
    opacity: 0.96;
    transform: translate3d(-4px, 1px, 0);
  }
  66% {
    opacity: 0.7;
    transform: translate3d(4px, -1px, 0);
  }
  100% {
    opacity: 0.85;
    transform: translate3d(0, 0, 0);
  }
}
@keyframes tear-surge {
  0% {
    opacity: 0.95;
    transform: translate3d(-16px, 0, 0) skewX(3deg);
  }
  45% {
    opacity: 0.82;
    transform: translate3d(14px, 0, 0) skewX(-2deg);
  }
  100% {
    opacity: 0.12;
    transform: translate3d(0, 0, 0);
  }
}
@keyframes tear-loop {
  0% {
    opacity: 0.9;
    transform: translate3d(-14px, 0, 0);
  }
  50% {
    opacity: 0.95;
    transform: translate3d(16px, 0, 0);
  }
  100% {
    opacity: 0.7;
    transform: translate3d(-8px, 0, 0);
  }
}

/* Portal Segi Enam 3D */
.hex-portal-rig {
  position: absolute;
  z-index: 3;
  width: clamp(390px, min(70vw, 76vh), 680px);
  height: clamp(390px, min(70vw, 76vh), 680px);
  display: flex;
  align-items: center;
  justify-content: center;
  will-change: transform, opacity;
  animation: portal-open 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.portal-ambient-spill {
  position: absolute;
  inset: -16%;
  background:
    radial-gradient(circle at 50% 50%, rgba(254, 240, 138, 0.28) 0%, transparent 42%),
    radial-gradient(circle at 34% 46%, rgba(236, 72, 153, 0.34), transparent 56%),
    radial-gradient(circle at 66% 54%, rgba(34, 211, 238, 0.3), transparent 56%);
  pointer-events: none;
}
.sv-portal-svg {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: visible;
  will-change: transform;
  animation: portal-glitch-jitter var(--glitch-speed) steps(2, end) infinite;
}
.portal-group-cw,
.portal-group-ccw,
.portal-group-inner,
.sv-hex-core {
  transform-box: view-box;
  transform-origin: 300px 300px;
  will-change: transform;
}
.portal-group-cw {
  animation: spin-cw 13s linear infinite;
}
.portal-group-ccw {
  animation: spin-ccw 9.5s linear infinite;
}
.portal-group-inner {
  animation: spin-cw 5.5s linear infinite;
}
.sv-hex-core {
  animation: core-throb 1.1s ease-in-out infinite alternate;
}

.portal-glitch-slices {
  position: absolute;
  inset: -4%;
  pointer-events: none;
}
.p-slice {
  position: absolute;
  left: 0;
  right: 0;
  background: repeating-linear-gradient(
    0deg,
    transparent 0 14px,
    rgba(34, 211, 238, 0.28) 14px 18px,
    transparent 18px 34px,
    rgba(236, 72, 153, 0.3) 34px 38px
  );
  will-change: transform, opacity;
  animation: portal-slice-glide var(--glitch-speed) steps(2, end) infinite;
}
.p-slice.ps1 {
  top: 20%;
  height: 22%;
}
.p-slice.ps2 {
  top: 58%;
  height: 20%;
  animation-direction: reverse;
}

@keyframes portal-open {
  from {
    transform: scale(0.08) rotate(-24deg);
    opacity: 0;
  }
  to {
    transform: scale(1) rotate(0deg);
    opacity: 1;
  }
}
@keyframes spin-cw {
  to {
    transform: rotate(360deg);
  }
}
@keyframes spin-ccw {
  to {
    transform: rotate(-360deg);
  }
}
@keyframes core-throb {
  from {
    transform: scale(0.95);
    opacity: 0.94;
  }
  to {
    transform: scale(1.07);
    opacity: 1;
  }
}
@keyframes portal-slice-glide {
  0% {
    opacity: 0.25;
    transform: translate3d(-10px, 0, 0);
  }
  50% {
    opacity: 0.82;
    transform: translate3d(12px, 0, 0);
  }
  100% {
    opacity: 0.22;
    transform: translate3d(-5px, 0, 0);
  }
}
@keyframes portal-glitch-jitter {
  0% {
    transform: translate3d(0, 0, 0) skewX(0deg);
  }
  25% {
    transform: translate3d(-5px, 2px, 0) skewX(2.5deg);
  }
  50% {
    transform: translate3d(4px, -2px, 0) skewX(-2deg);
  }
  75% {
    transform: translate3d(-2px, 1px, 0) skewX(1deg);
  }
  100% {
    transform: translate3d(0, 0, 0) skewX(0deg);
  }
}

/* Karakter Spider-Man (jeda ~0.35s sebelum menghilang) */
.hero-sprite-emerge {
  position: absolute;
  z-index: 4;
  height: clamp(320px, 68vh, 580px);
  width: auto;
  max-width: 84vw;
  object-fit: contain;
  pointer-events: none;
  will-change: transform, opacity;
  filter: drop-shadow(5px 0 0 rgba(34, 211, 238, 0.72))
    drop-shadow(-5px 0 0 rgba(236, 72, 153, 0.72));
}
.hero-sprite-emerge.emerge-right {
  --dir: 1;
  animation: hero-emerge 1.05s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.hero-sprite-emerge.emerge-left {
  --dir: -1;
  animation: hero-emerge 1.05s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes hero-emerge {
  0% {
    opacity: 0;
    transform: translate3d(0, 0, 0) scale(0.2);
  }
  19% {
    opacity: 1;
    transform: translate3d(calc(var(--dir) * var(--hero-x-mid)), -10px, 0) scale(0.95);
  }
  48%,
  81% {
    opacity: 1;
    transform: translate3d(calc(var(--dir) * var(--hero-x-hold)), -4px, 0) scale(1.04);
  }
  100% {
    opacity: 0;
    transform: translate3d(calc(var(--dir) * var(--hero-x-end)), 8px, 0) scale(0.88);
  }
}

/* Kotak Glitch Acak */
.bio-random-blocks {
  position: absolute;
  inset: 0;
  z-index: 8;
  pointer-events: none;
  overflow: hidden;
}
.g-block {
  position: absolute;
  display: block;
  opacity: 0;
  will-change: transform, opacity;
}
.g-block.gb-a {
  animation: pop-a 1.1s steps(1, end) infinite;
}
.g-block.gb-b {
  animation: pop-b 1.2s steps(1, end) infinite;
}
.g-block.gb-c {
  animation: pop-c 1.05s steps(1, end) infinite;
}
.bio-random-blocks.blocks-bio-glitch .g-block {
  animation-duration: 0.58s !important;
}

@keyframes pop-a {
  0%,
  10% {
    opacity: 0;
    transform: translate3d(0, 0, 0) scale(0.85);
  }
  12%,
  30% {
    opacity: 0.95;
    transform: translate3d(-10px, 2px, 0) scaleX(1.2);
  }
  32%,
  46% {
    opacity: 0;
    transform: translate3d(0, 0, 0);
  }
  48%,
  64% {
    opacity: 0.88;
    transform: translate3d(12px, -4px, 0);
  }
  66%,
  100% {
    opacity: 0;
    transform: translate3d(0, 0, 0);
  }
}
@keyframes pop-b {
  0%,
  18% {
    opacity: 0;
    transform: scale(0.75);
  }
  20%,
  38% {
    opacity: 0.92;
    transform: translate3d(8px, -5px, 0) skewX(7deg);
  }
  40%,
  60% {
    opacity: 0;
  }
  62%,
  80% {
    opacity: 0.84;
    transform: translate3d(-8px, 4px, 0) scale(1.1);
  }
  82%,
  100% {
    opacity: 0;
  }
}
@keyframes pop-c {
  0%,
  6% {
    opacity: 0;
  }
  8%,
  26% {
    opacity: 0.94;
    transform: translate3d(12px, 0, 0) scaleX(1.25);
  }
  28%,
  52% {
    opacity: 0;
  }
  54%,
  72% {
    opacity: 0.88;
    transform: translate3d(-10px, 3px, 0);
  }
  74%,
  100% {
    opacity: 0;
  }
}

/* Zoom-in & Efek Glitch Kartu Bio */
.bio-zoom-stage {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  justify-content: center;
  will-change: transform, opacity;
}
.bio-zoom-stage.zoom-bio-blur {
  animation: bio-zoom-blur 0.75s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.bio-zoom-stage.zoom-bio-glitch {
  animation: bio-zoom-glitch 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.bio-zoom-stage.zoom-bio-clear {
  animation: bio-zoom-clear 0.45s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes bio-zoom-blur {
  from {
    opacity: 0;
    transform: scale(0.28);
  }
  to {
    opacity: 1;
    transform: scale(0.84);
  }
}
@keyframes bio-zoom-glitch {
  from {
    transform: scale(0.84);
  }
  to {
    transform: scale(1.02);
  }
}
@keyframes bio-zoom-clear {
  from {
    transform: scale(1.02);
  }
  to {
    transform: scale(var(--bio-zoom-end));
  }
}

.emerging-bio-card {
  position: relative;
  width: min(360px, 76vw);
  padding: 1rem;
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(10, 10, 18, 0.96), rgba(22, 12, 42, 0.96));
  border: 2px solid #6366f1;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  color: #ffffff;
  overflow: hidden;
  transition:
    filter 0.35s ease,
    border-color 0.25s ease;
}
.bio-card-slices {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 3;
  background: repeating-linear-gradient(
    0deg,
    transparent 0 14px,
    rgba(34, 211, 238, 0.16) 14px 16px,
    transparent 16px 34px,
    rgba(244, 63, 94, 0.18) 34px 37px,
    transparent 37px 56px
  );
  opacity: 0.32;
}
.bio-photo-frame {
  position: relative;
  width: 80px;
  height: 100px;
  border-radius: 12px;
  overflow: hidden;
  flex: 0 0 auto;
  border: 1.5px solid rgba(34, 211, 238, 0.65);
  box-shadow:
    3px 0 0 rgba(34, 211, 238, 0.65),
    -3px 0 0 rgba(236, 72, 153, 0.65);
}
.bio-photo-glitch-bar {
  position: absolute;
  left: 0;
  right: 0;
  top: 28%;
  height: 13px;
  background: rgba(34, 211, 238, 0.38);
  opacity: 0;
  pointer-events: none;
}
.emerging-photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}

.emerging-bio-card.bio-bio-blur {
  filter: blur(11px);
  box-shadow:
    5px 0 0 rgba(34, 211, 238, 0.55),
    -5px 0 0 rgba(244, 63, 94, 0.55);
}
.emerging-bio-card.bio-bio-blur .bio-card-slices {
  opacity: 0.68;
  animation: bio-slice-shift 0.22s steps(2, end) infinite;
}
.emerging-bio-card.bio-bio-blur .bio-photo-glitch-bar {
  animation: photo-bar-jump 0.24s steps(2, end) infinite;
}

.emerging-bio-card.bio-bio-glitch {
  filter: blur(3px);
  border-color: #ec4899;
  box-shadow:
    7px 0 0 #22d3ee,
    -7px 0 0 #f43f5e,
    0 0 24px rgba(236, 72, 153, 0.42);
  animation: sv-card-glitch 0.14s steps(2, end) infinite;
}
.emerging-bio-card.bio-bio-glitch .bio-card-slices {
  opacity: 0.9;
  animation: bio-slice-shift 0.16s steps(2, end) infinite;
}
.emerging-bio-card.bio-bio-glitch .bio-photo-glitch-bar {
  animation: photo-bar-jump 0.18s steps(2, end) infinite;
}
.emerging-bio-card.bio-bio-glitch .emerging-meta h3 {
  text-shadow:
    3px 0 #22d3ee,
    -3px 0 #f43f5e;
}

.emerging-bio-card.bio-bio-clear {
  filter: blur(0);
  border-color: #22d3ee;
  box-shadow:
    5px 0 0 #22d3ee,
    -5px 0 0 #f43f5e,
    0 0 20px rgba(99, 102, 241, 0.36);
  animation: sv-card-clear-pulse 2.2s steps(2, end) infinite;
}
.emerging-bio-card.bio-bio-clear .bio-card-slices {
  animation: bio-slice-pulse 2.2s steps(2, end) infinite;
}
.emerging-bio-card.bio-bio-clear .bio-photo-glitch-bar {
  animation: photo-bar-pulse 2.2s steps(2, end) infinite;
}
.emerging-bio-card.bio-bio-clear .emerging-meta h3 {
  text-shadow:
    2px 0 rgba(34, 211, 238, 0.85),
    -2px 0 rgba(244, 63, 94, 0.85);
}

@keyframes sv-card-glitch {
  0% {
    transform: translate3d(-4px, 2px, 0) skewX(2.5deg);
  }
  50% {
    transform: translate3d(5px, -2px, 0) skewX(-3deg);
  }
  100% {
    transform: translate3d(-2px, 1px, 0);
  }
}
@keyframes sv-card-clear-pulse {
  0%,
  84%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  87% {
    transform: translate3d(-3px, 1px, 0) skewX(2deg);
  }
  91% {
    transform: translate3d(3px, -1px, 0) skewX(-1.5deg);
  }
}
@keyframes bio-slice-shift {
  0% {
    transform: translate3d(-7px, -4px, 0);
  }
  50% {
    transform: translate3d(8px, 6px, 0);
  }
  100% {
    transform: translate3d(-3px, 0, 0);
  }
}
@keyframes bio-slice-pulse {
  0%,
  84%,
  100% {
    opacity: 0.16;
    transform: translate3d(0, 0, 0);
  }
  88% {
    opacity: 0.78;
    transform: translate3d(-7px, 4px, 0);
  }
  92% {
    opacity: 0.72;
    transform: translate3d(7px, -4px, 0);
  }
}
@keyframes photo-bar-jump {
  0% {
    opacity: 0.85;
    transform: translate3d(-5px, -10px, 0);
  }
  50% {
    opacity: 0.9;
    transform: translate3d(5px, 34px, 0);
  }
  100% {
    opacity: 0.6;
    transform: translate3d(0, 12px, 0);
  }
}
@keyframes photo-bar-pulse {
  0%,
  84%,
  100% {
    opacity: 0;
  }
  88% {
    opacity: 0.85;
    transform: translate3d(-4px, -6px, 0);
  }
  92% {
    opacity: 0.8;
    transform: translate3d(4px, 36px, 0);
  }
}

.emerging-tag {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  color: #818cf8;
  letter-spacing: 0.1em;
}
.emerging-meta h3 {
  margin: 0.25rem 0;
  font-size: 1.2rem;
}
.emerging-meta p {
  margin: 0;
  font-size: 0.86rem;
  color: #a5b4fc;
}

.sv-hud-tag {
  position: absolute;
  left: 50%;
  bottom: max(18px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 6;
  padding: 0.4rem 1.05rem;
  border-radius: 999px;
  background: rgba(9, 6, 18, 0.88);
  border: 1px solid #f43f5e;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: #fda4af;
  white-space: nowrap;
}

/* Versi HP / Mobile (layout portrait & performa ringan 60fps) */
@media (max-width: 640px) {
  .spiderverse-wrap {
    --hero-x-mid: 13vw;
    --hero-x-hold: 18vw;
    --hero-x-end: 24vw;
    --bio-zoom-end: 1.05;
  }
  .hex-portal-rig {
    width: clamp(270px, 84vw, 390px);
    height: clamp(270px, 84vw, 390px);
  }
  .hero-sprite-emerge {
    height: clamp(230px, 46dvh, 370px);
    max-width: 78vw;
    filter: none;
  }
  .glitch-holo-grid {
    display: none;
  }
  .g-block {
    scale: 0.75;
  }
  .emerging-bio-card {
    width: min(310px, 82vw);
    padding: 0.8rem;
    gap: 0.7rem;
  }
  .bio-photo-frame {
    width: 64px;
    height: 80px;
  }
  .emerging-meta h3 {
    font-size: 1.02rem;
  }
  .emerging-meta p {
    font-size: 0.78rem;
  }
  .sv-hud-tag {
    font-size: 0.68rem;
    letter-spacing: 0.1em;
    padding: 0.35rem 0.85rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sv-camera-rig,
  .sv-portal-svg,
  .portal-group-cw,
  .portal-group-ccw,
  .portal-group-inner,
  .glitch-laser-webs,
  .p-slice,
  .tear-band,
  .g-block {
    animation: none !important;
  }
}
</style>
