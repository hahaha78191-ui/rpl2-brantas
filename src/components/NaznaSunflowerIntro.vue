<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  complete: []
}>()

const phase = ref<'sprout' | 'bloom' | 'fade'>('sprout')
const timers: number[] = []

const outerPetals = Array.from({ length: 16 }, (_, i) => i * 22.5)
const innerPetals = Array.from({ length: 16 }, (_, i) => i * 22.5 + 11.25)

onMounted(() => {
  timers.push(
    window.setTimeout(() => {
      phase.value = 'bloom'
    }, 1150),
  )
  timers.push(
    window.setTimeout(() => {
      phase.value = 'fade'
    }, 2750),
  )
  timers.push(
    window.setTimeout(() => {
      emit('complete')
    }, 3200),
  )
})

onUnmounted(() => {
  timers.forEach((t) => clearTimeout(t))
})
</script>

<template>
  <div class="sunflower-intro-wrap" :class="`phase-${phase}`">
    <div class="sun-glow-sky" aria-hidden="true"></div>

    <div class="sunflower-stage" aria-hidden="true">
      <svg class="sunflower-svg" viewBox="0 0 320 420" fill="none">
        <!-- Tanah -->
        <ellipse cx="160" cy="396" rx="76" ry="14" fill="#78350F" opacity="0.25" />
        <path d="M98 396 Q160 374 222 396 Z" fill="#92400E" />

        <!-- Batang tumbuh ke atas -->
        <g class="stem-group">
          <path
            d="M160 392 Q154 300 160 170"
            stroke="#15803D"
            stroke-width="11"
            stroke-linecap="round"
          />
          <path
            d="M160 392 Q154 300 160 170"
            stroke="#22C55E"
            stroke-width="4"
            stroke-linecap="round"
            opacity="0.65"
          />
        </g>

        <!-- Daun kiri & kanan -->
        <path
          class="leaf leaf-left"
          d="M158 308 C118 296 96 266 106 248 C126 248 148 274 158 308 Z"
          fill="#16A34A"
        />
        <path
          class="leaf leaf-right"
          d="M159 264 C200 250 222 222 212 204 C192 206 168 230 159 264 Z"
          fill="#22C55E"
        />

        <!-- Kepala Bunga Matahari -->
        <g class="flower-head" transform="translate(160 164)">
          <!-- Kuncup hijau awal -->
          <circle class="bud-core" cx="0" cy="0" r="24" fill="#16A34A" />

          <!-- Kelopak luar & dalam mekar -->
          <g class="petals-outer">
            <ellipse
              v-for="deg in outerPetals"
              :key="`o-${deg}`"
              cx="0"
              cy="-64"
              rx="14"
              ry="38"
              fill="#F59E0B"
              :transform="`rotate(${deg})`"
            />
          </g>
          <g class="petals-inner">
            <ellipse
              v-for="deg in innerPetals"
              :key="`i-${deg}`"
              cx="0"
              cy="-56"
              rx="11"
              ry="32"
              fill="#FACC15"
              :transform="`rotate(${deg})`"
            />
          </g>

          <!-- Inti bunga matahari -->
          <circle class="seed-ring" cx="0" cy="0" r="36" fill="#78350F" />
          <circle class="seed-core" cx="0" cy="0" r="28" fill="#451A03" />
          <circle cx="-9" cy="-8" r="3" fill="#FDE68A" opacity="0.55" />
          <circle cx="8" cy="-10" r="2.5" fill="#FDE68A" opacity="0.5" />
          <circle cx="11" cy="7" r="3" fill="#FDE68A" opacity="0.5" />
          <circle cx="-7" cy="10" r="2.5" fill="#FDE68A" opacity="0.55" />
        </g>
      </svg>
    </div>

    <div class="sunflower-hud">
      <span class="sunflower-badge">GOLDEN IVORY · ABSEN 28</span>
      <p class="sunflower-status">
        {{ phase === 'sprout' ? 'Menumbuhkan Kelopak Matahari...' : 'Bunga Matahari Mekar!' }}
      </p>
    </div>

    <div class="sunflower-fade-curtain" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.sunflower-intro-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: linear-gradient(180deg, #fffbeb 0%, #fef3c7 55%, #fde68a 100%);
  color: #3d2f14;
}

.sun-glow-sky {
  position: absolute;
  inset: 0;
  background: none;
  pointer-events: none;
}

.sunflower-stage {
  position: relative;
  z-index: 2;
  width: min(320px, 78vw);
  height: min(410px, 64vh);
}

.sunflower-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.stem-group {
  transform-origin: 160px 392px;
  animation: stemGrow 1.1s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.leaf {
  opacity: 0;
}

.leaf-left {
  transform-origin: 158px 308px;
  animation: leafUnfurl 0.55s ease-out 0.45s forwards;
}

.leaf-right {
  transform-origin: 159px 264px;
  animation: leafUnfurl 0.55s ease-out 0.72s forwards;
}

.flower-head {
  animation: headRise 1.1s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.bud-core {
  transition: opacity 0.35s ease;
}

.petals-outer,
.petals-inner,
.seed-ring,
.seed-core {
  transform: scale(0.08);
  opacity: 0;
  transition:
    transform 0.85s cubic-bezier(0.22, 1, 0.36, 1),
    opacity 0.45s ease;
}

.sunflower-intro-wrap.phase-bloom .bud-core,
.sunflower-intro-wrap.phase-fade .bud-core {
  opacity: 0;
}

.sunflower-intro-wrap.phase-bloom .petals-outer,
.sunflower-intro-wrap.phase-fade .petals-outer {
  transform: scale(1) rotate(12deg);
  opacity: 1;
}

.sunflower-intro-wrap.phase-bloom .petals-inner,
.sunflower-intro-wrap.phase-fade .petals-inner {
  transform: scale(1) rotate(-8deg);
  opacity: 1;
  transition-delay: 0.1s;
}

.sunflower-intro-wrap.phase-bloom .seed-ring,
.sunflower-intro-wrap.phase-bloom .seed-core,
.sunflower-intro-wrap.phase-fade .seed-ring,
.sunflower-intro-wrap.phase-fade .seed-core {
  transform: scale(1);
  opacity: 1;
}

.sunflower-hud {
  position: relative;
  z-index: 3;
  margin-top: 0.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;
}

.sunflower-badge {
  padding: 0.32rem 0.9rem;
  border-radius: 999px;
  background: rgba(61, 47, 20, 0.1);
  border: 1px solid rgba(227, 176, 75, 0.55);
  font-family: var(--font-mono, monospace);
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  color: #78350f;
}

.sunflower-status {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 600;
  color: #5c4319;
}

.sunflower-fade-curtain {
  position: absolute;
  inset: 0;
  z-index: 6;
  background: #fffcf2;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.4s ease;
}

.sunflower-intro-wrap.phase-fade .sunflower-fade-curtain {
  opacity: 1;
}

@keyframes stemGrow {
  from {
    transform: scaleY(0.05);
  }
  to {
    transform: scaleY(1);
  }
}

@keyframes leafUnfurl {
  from {
    opacity: 0;
    transform: scale(0.2);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes headRise {
  from {
    transform: translate(160px, 380px) scale(0.45);
  }
  to {
    transform: translate(160px, 164px) scale(1);
  }
}
</style>
