<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { Student } from '@/data/classData'
import gwenImg from '@/assets/spesialCard/fadhil/gwen.png'
import milesImg from '@/assets/spesialCard/fadhil/R.png'
import noirImg from '@/assets/spesialCard/fadhil/spider_man_noir_by_totallynotincina_dhf961f-fullview.png'

const props = defineProps<{
  student: Student
}>()

const emit = defineEmits<{
  complete: []
}>()

interface SpiderSprite {
  id: string
  name: string
  src: string
  side: 'right' | 'left'
}

const heroes: SpiderSprite[] = [
  { id: 'gwen', name: 'Spider-Gwen', src: gwenImg, side: 'right' },
  { id: 'miles', name: 'Miles Morales', src: milesImg, side: 'left' },
  { id: 'noir', name: 'Spider-Man Noir', src: noirImg, side: 'right' },
]

const activeHeroIndex = ref<number | null>(null)
const phase = ref<'portal' | 'heroes' | 'bio-blur' | 'bio-glitch' | 'bio-clear'>('portal')
const timers: number[] = []

const activeHero = computed(() =>
  activeHeroIndex.value !== null ? (heroes[activeHeroIndex.value] ?? null) : null,
)

onMounted(() => {
  // 1. Buka portal segi enam bertumpuk
  timers.push(
    window.setTimeout(() => {
      phase.value = 'heroes'
      activeHeroIndex.value = 0
    }, 680),
  )

  // 2. Karakter dari folder fadhil muncul dari portal ke kanan & kiri lalu menghilang
  heroes.forEach((_, idx) => {
    if (idx > 0) {
      timers.push(
        window.setTimeout(
          () => {
            activeHeroIndex.value = idx
          },
          680 + idx * 720,
        ),
      )
    }
  })

  // 3. Semua karakter menghilang, kartu bio keluar dari portal masih blur -> glitch -> jelas
  const heroesDoneAt = 680 + heroes.length * 720
  timers.push(
    window.setTimeout(() => {
      activeHeroIndex.value = null
      phase.value = 'bio-blur'
    }, heroesDoneAt),
    window.setTimeout(() => {
      phase.value = 'bio-glitch'
    }, heroesDoneAt + 750),
    window.setTimeout(() => {
      phase.value = 'bio-clear'
    }, heroesDoneAt + 1450),
    window.setTimeout(() => {
      emit('complete')
    }, heroesDoneAt + 1900),
  )
})

onUnmounted(() => {
  timers.forEach((t) => clearTimeout(t))
})
</script>

<template>
  <div class="spiderverse-wrap" :class="`phase-${phase}`">
    <div class="comic-halftone" aria-hidden="true"></div>
    <div class="glitch-scanlines" aria-hidden="true"></div>

    <!-- Portal Spider-Verse: Segi Enam Bertumpuk + Highlight Tengah (mirip referensi) -->
    <div class="hex-portal-rig" aria-hidden="true">
      <div class="portal-ambient-spill"></div>
      <svg class="sv-portal-svg" viewBox="0 0 600 600" fill="none">
        <defs>
          <linearGradient id="hexOuterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fde047" />
            <stop offset="45%" stop-color="#ec4899" />
            <stop offset="100%" stop-color="#84cc16" />
          </linearGradient>
          <linearGradient id="hexMidGrad" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#4ade80" />
            <stop offset="50%" stop-color="#22d3ee" />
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
        </defs>

        <!-- Pecahan komik / duri glitch di sekeliling portal -->
        <g class="sv-shard-burst">
          <polygon
            points="215,120 185,22 252,65 268,18 292,110"
            fill="url(#comicStripes)"
            opacity="0.92"
          />
          <polygon
            points="315,108 332,20 388,52 365,126"
            fill="url(#comicStripes)"
            opacity="0.88"
          />
          <polygon points="158,182 72,118 135,196 58,238 148,258" fill="#ec4899" opacity="0.88" />
          <polygon points="442,175 530,115 478,205 548,240 452,262" fill="#ec4899" opacity="0.82" />
          <polygon points="140,340 52,380 128,415 88,472 182,425" fill="#ec4899" opacity="0.85" />
          <polygon points="456,338 546,378 468,418 510,476 418,425" fill="#22d3ee" opacity="0.8" />
          <polygon points="235,478 195,565 275,512 315,575 348,482" fill="#a3e635" opacity="0.78" />
        </g>

        <!-- Segi enam bertumpuk (kedalaman 3D) -->
        <polygon
          class="sv-hex-ring r1"
          points="300,82 488,191 488,409 300,518 112,409 112,191"
          fill="#11091f"
          stroke="url(#hexOuterGrad)"
          stroke-width="20"
        />
        <polygon
          class="sv-hex-ring r2"
          points="300,108 465,204 465,396 300,492 135,396 135,204"
          fill="#1a1030"
          stroke="#84cc16"
          stroke-width="14"
        />
        <polygon
          class="sv-hex-ring r3"
          points="300,136 441,218 441,382 300,464 159,382 159,218"
          fill="#1e1b4b"
          stroke="url(#hexMidGrad)"
          stroke-width="14"
        />
        <polygon
          class="sv-hex-ring r4"
          points="300,164 417,232 417,368 300,436 183,368 183,232"
          fill="#312e81"
          stroke="#a3e635"
          stroke-width="12"
        />
        <polygon
          class="sv-hex-ring r5"
          points="300,194 391,247 391,353 300,406 209,353 209,247"
          fill="#fef08a"
          stroke="#ffffff"
          stroke-width="10"
        />

        <!-- Highlight terang di tengah -->
        <polygon
          class="sv-hex-core"
          points="300,224 366,262 366,338 300,376 234,338 234,262"
          fill="#e5e7eb"
        />
      </svg>
      <div class="portal-glitch-slices"></div>
    </div>

    <!-- Karakter Spider-Man dari folder fadhil: muncul dari portal ke kanan / kiri lalu hilang -->
    <img
      v-if="phase === 'heroes' && activeHero"
      :key="activeHero.id"
      :src="activeHero.src"
      :alt="activeHero.name"
      class="hero-sprite-emerge"
      :class="`emerge-${activeHero.side}`"
    />

    <!-- Kartu Bio keluar dari portal: blur dulu -> glitch -> jelas -->
    <div
      v-if="phase === 'bio-blur' || phase === 'bio-glitch' || phase === 'bio-clear'"
      class="emerging-bio-card"
      :class="`bio-${phase}`"
    >
      <img :src="props.student.photo" :alt="props.student.name" class="emerging-photo" />
      <div class="emerging-meta">
        <span class="emerging-tag">EARTH-14 · ABSEN 14</span>
        <h3>{{ props.student.name }}</h3>
        <p>{{ props.student.nickname }} · {{ props.student.role }}</p>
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
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    circle at 50% 50%,
    rgba(236, 72, 153, 0.22) 0%,
    rgba(18, 12, 34, 0.96) 52%,
    #05040a 100%
  );
}

.comic-halftone {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(99, 102, 241, 0.22) 1.5px, transparent 1.5px);
  background-size: 16px 16px;
  pointer-events: none;
}

.glitch-scanlines {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.03) 0 2px, transparent 2px 5px);
  pointer-events: none;
  z-index: 6;
}

/* Portal Segi Enam Bertumpuk & Highlight Tengah */
.hex-portal-rig {
  position: absolute;
  width: clamp(320px, 54vw, 540px);
  height: clamp(320px, 54vw, 540px);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: portal-open 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.portal-ambient-spill {
  position: absolute;
  inset: -18%;
  background: none;
  pointer-events: none;
}

.sv-portal-svg {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: visible;
  filter: none;
  animation: portal-glitch-jitter 0.28s steps(2, end) infinite;
}

.portal-glitch-slices {
  position: absolute;
  inset: -4%;
  pointer-events: none;
  background: repeating-linear-gradient(
    0deg,
    transparent 0 18px,
    rgba(34, 211, 238, 0.24) 18px 22px,
    transparent 22px 46px,
    rgba(236, 72, 153, 0.26) 46px 50px,
    transparent 50px 76px
  );
  mix-blend-mode: screen;
  animation: portal-slice-tear 0.22s steps(2, end) infinite;
}

@keyframes portal-glitch-jitter {
  0% {
    transform: translate(0, 0) skewX(0deg);
  }
  25% {
    transform: translate(-5px, 2px) skewX(2.5deg);
  }
  50% {
    transform: translate(4px, -2px) skewX(-2deg);
  }
  75% {
    transform: translate(-2px, 1px) skewX(1deg);
  }
  100% {
    transform: translate(0, 0) skewX(0deg);
  }
}

@keyframes portal-slice-tear {
  0% {
    opacity: 0.25;
    transform: translateX(-8px);
    clip-path: inset(12% 0 68% 0);
  }
  33% {
    opacity: 0.78;
    transform: translateX(10px);
    clip-path: inset(44% 0 36% 0);
  }
  66% {
    opacity: 0.55;
    transform: translateX(-6px);
    clip-path: inset(72% 0 10% 0);
  }
  100% {
    opacity: 0.2;
    transform: translateX(0);
    clip-path: inset(25% 0 55% 0);
  }
}

.sv-shard-burst {
  transform-origin: 300px 300px;
  animation: hex-spin-slow 18s linear infinite;
}

.sv-hex-ring {
  transform-origin: 300px 300px;
}

.sv-hex-ring.r1 {
  animation: hex-tilt-a 2.6s ease-in-out infinite;
}

.sv-hex-ring.r2 {
  animation: hex-tilt-b 2.2s ease-in-out infinite;
}

.sv-hex-ring.r3 {
  animation: hex-tilt-a 1.9s ease-in-out infinite reverse;
}

.sv-hex-ring.r4 {
  animation: hex-tilt-b 1.7s ease-in-out infinite reverse;
}

.sv-hex-core {
  transform-origin: 300px 300px;
  animation: core-throb 1.1s ease-in-out infinite alternate;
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

@keyframes hex-spin-slow {
  to {
    transform: rotate(360deg);
  }
}

@keyframes hex-tilt-a {
  0%,
  100% {
    transform: rotate(0deg) scale(1);
  }
  50% {
    transform: rotate(4deg) scale(1.03);
  }
}

@keyframes hex-tilt-b {
  0%,
  100% {
    transform: rotate(-3deg) scale(1);
  }
  50% {
    transform: rotate(2deg) scale(0.98);
  }
}

@keyframes core-throb {
  from {
    transform: scale(0.95);
    opacity: 0.94;
  }
  to {
    transform: scale(1.08);
    opacity: 1;
  }
}

/* Karakter Spider-Man muncul dari tengah portal ke kanan / kiri lalu hilang */
.hero-sprite-emerge {
  position: absolute;
  z-index: 4;
  height: clamp(240px, 52vh, 430px);
  width: auto;
  max-width: 72vw;
  object-fit: contain;
  pointer-events: none;
  filter: none;
}

.hero-sprite-emerge.emerge-right {
  animation: emerge-to-right 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.hero-sprite-emerge.emerge-left {
  animation: emerge-to-left 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes emerge-to-right {
  0% {
    opacity: 0;
    transform: translate(0, 0) scale(0.2);
  }
  28% {
    opacity: 1;
    transform: translate(18vw, -10px) scale(0.95);
  }
  72% {
    opacity: 1;
    transform: translate(26vw, -4px) scale(1.04);
  }
  100% {
    opacity: 0;
    transform: translate(34vw, 8px) scale(0.88);
  }
}

@keyframes emerge-to-left {
  0% {
    opacity: 0;
    transform: translate(0, 0) scale(0.2);
  }
  28% {
    opacity: 1;
    transform: translate(-18vw, -10px) scale(0.95);
  }
  72% {
    opacity: 1;
    transform: translate(-26vw, -4px) scale(1.04);
  }
  100% {
    opacity: 0;
    transform: translate(-34vw, 8px) scale(0.88);
  }
}

/* Emerging Bio Card (blur dulu -> glitch -> jelas) */
.emerging-bio-card {
  position: relative;
  z-index: 5;
  width: min(460px, 88vw);
  padding: 1.25rem;
  border-radius: 18px;
  background: #0a0a0f;
  border: 2px solid #6366f1;
  display: flex;
  align-items: center;
  gap: 1.15rem;
  color: #ffffff;
  transition:
    filter 0.35s ease,
    transform 0.35s ease;
}

.emerging-bio-card.bio-bio-blur {
  filter: blur(14px);
  animation: bio-emerge 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

.emerging-bio-card.bio-bio-glitch {
  filter: blur(5px);
  box-shadow: none;
  animation: sv-card-glitch 0.14s steps(2, end) infinite;
}

.emerging-bio-card.bio-bio-clear {
  filter: blur(0);
  box-shadow: none;
}

@keyframes bio-emerge {
  from {
    opacity: 0;
    transform: scale(0.35);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes sv-card-glitch {
  0% {
    transform: translate(-4px, 2px) skewX(2deg);
  }
  50% {
    transform: translate(5px, -2px) skewX(-3deg);
  }
  100% {
    transform: translate(-2px, 1px) skewX(0deg);
  }
}

.emerging-photo {
  width: 96px;
  height: 118px;
  border-radius: 12px;
  object-fit: cover;
  object-position: center top;
  flex: 0 0 auto;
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
  bottom: 24px;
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
</style>
