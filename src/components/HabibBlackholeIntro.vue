<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { Student } from '@/data/classData'
import NrgModel from './NrgModel.vue'

const props = defineProps<{
  student: Student
}>()

const emit = defineEmits<{
  complete: []
}>()

const phase = ref<'intro' | 'peak' | 'settled'>('intro')
const isShowcasePlaying = ref(true)
const isCardRevealed = ref(false)
const showFlash = ref(true)
const showConfetti = ref(false)
const showCongrats = ref(false)
const timers: number[] = []

const confettiPieces = Array.from({ length: 24 }, (_, idx) => ({
  id: idx,
  angle: `${(idx / 24) * 360}deg`,
  dist: `${110 + (idx % 5) * 42}px`,
  color: idx % 3 === 0 ? '#f59e0b' : idx % 3 === 1 ? '#fde047' : '#fb923c',
  delay: `${(idx % 6) * 35}ms`,
}))

const clearTimers = () => {
  timers.forEach((t) => window.clearTimeout(t))
  timers.length = 0
}

const startSequence = () => {
  clearTimers()

  // Fase 1 (0.0 - 1.2s): Intro motor + kilatan cahaya
  timers.push(
    window.setTimeout(() => {
      showFlash.value = false
    }, 520),
    // Fase 2 (1.2 - 2.5s): Puncak & pamer, motor berhenti 3/4 depan + confetti + CONGRATS!
    window.setTimeout(() => {
      if (!isShowcasePlaying.value) return
      phase.value = 'peak'
      showConfetti.value = true
      showCongrats.value = true
    }, 1200),
    // Fase 3 & 4 (2.5 - 3.6s): Trigger geser motor & munculnya Character Card
    window.setTimeout(() => {
      if (!isShowcasePlaying.value) return
      isShowcasePlaying.value = false
      phase.value = 'settled'
      isCardRevealed.value = true
    }, 2500),
  )
}

const skipAnimation = () => {
  if (!isShowcasePlaying.value) return
  clearTimers()
  showFlash.value = false
  showConfetti.value = true
  showCongrats.value = true
  isShowcasePlaying.value = false
  phase.value = 'settled'
  isCardRevealed.value = true
}

const handleClaim = () => {
  emit('complete')
}

onMounted(() => {
  startSequence()
})

onUnmounted(() => {
  clearTimers()
})
</script>

<template>
  <div
    class="nrg-showcase-root"
    :class="{ 'is-card-revealed': isCardRevealed, 'is-playing': isShowcasePlaying }"
    @click="skipAnimation"
  >
    <!-- Kilatan Cahaya Pembuka (Fase 1) -->
    <div v-if="showFlash" class="nrg-entry-flash" aria-hidden="true"></div>

    <!-- Banner Puncak (Fase 2+) -->
    <header class="nrg-congrats-banner" :class="{ 'is-visible': showCongrats }">
      <span class="nrg-unlock-kicker">NEW VEHICLE UNLOCKED</span>
      <h2 class="nrg-unlock-title">CONGRATS!</h2>
    </header>

    <!-- Ledakan Confetti / Percikan Api Oranye-Emas (Fase 2) -->
    <div v-if="showConfetti" class="nrg-confetti-burst" aria-hidden="true">
      <span
        v-for="c in confettiPieces"
        :key="c.id"
        class="nrg-spark"
        :style="{
          '--sp-angle': c.angle,
          '--sp-dist': c.dist,
          '--sp-color': c.color,
          '--sp-delay': c.delay,
        }"
      ></span>
    </div>

    <!-- Panggung Utama: Wadah 3D Motor + Garis Penghubung + Character Card -->
    <div class="nrg-stage-layout">
      <!-- Wadah 3D Motor NRG-500 -->
      <div class="nrg-motor-pane">
        <div class="nrg-floor-aura" aria-hidden="true"></div>
        <NrgModel :showcase-mode="true" :phase="phase" :external-auto-rotate="isCardRevealed" />
      </div>

      <!-- Garis Penghubung Aura Oranye-Emas -->
      <div v-if="isCardRevealed" class="nrg-aura-bridge" aria-hidden="true"></div>

      <!-- Character Card Habib (Muncul di Fase 4 dengan Spring + Shimmer + Klaim Hadiah) -->
      <article v-if="isCardRevealed" class="nrg-character-card" @click.stop>
        <div class="nrg-card-shimmer" aria-hidden="true"></div>

        <div class="nrg-card-top">
          <span class="nrg-card-badge"
            >ABSEN {{ String(props.student.displayAbsen).padStart(2, '0') }} · SPECIAL UNIT</span
          >
          <span class="nrg-card-vehicle-tag">NRG-500 SPEC</span>
        </div>

        <div class="nrg-card-body">
          <div class="nrg-avatar-frame">
            <img :src="props.student.photo" :alt="props.student.name" class="nrg-avatar-img" />
          </div>

          <div class="nrg-card-info">
            <h3 class="nrg-card-name">{{ props.student.name }}</h3>
            <p class="nrg-card-role">{{ props.student.role ?? 'Anggota XI RPL 2' }}</p>

            <div class="nrg-card-tags">
              <span
                v-for="tag in props.student.theme?.tags ?? ['NRG-500', '3D Modeling']"
                :key="tag"
                class="nrg-tag"
              >
                {{ tag }}
              </span>
            </div>

            <div class="nrg-card-actions">
              <button type="button" class="nrg-claim-btn" @click="handleClaim">Klaim Hadiah</button>
              <a
                v-if="props.student.portfolio"
                :href="props.student.portfolio"
                target="_blank"
                rel="noopener noreferrer"
                class="nrg-porto-link"
              >
                Lihat Portofolio ↗
              </a>
            </div>
          </div>
        </div>
      </article>
    </div>

    <p v-if="isShowcasePlaying" class="nrg-skip-hint">Ketuk di mana saja untuk lewati</p>
  </div>
</template>

<style scoped>
.nrg-showcase-root {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
  background: radial-gradient(
    circle at 50% 42%,
    rgba(245, 158, 11, 0.16) 0%,
    #090c14 55%,
    #040508 100%
  );
  color: #f8fafc;
}

.nrg-showcase-root.is-playing {
  cursor: pointer;
}

.nrg-entry-flash {
  position: absolute;
  inset: 0;
  z-index: 20;
  pointer-events: none;
  background: radial-gradient(
    circle at center,
    #ffffff 0%,
    rgba(251, 146, 60, 0.72) 45%,
    transparent 78%
  );
  animation: nrgFlashOut 0.52s ease-out forwards;
}

.nrg-congrats-banner {
  position: absolute;
  top: clamp(1rem, 3.5vh, 2rem);
  left: 50%;
  transform: translateX(-50%) translateY(-16px);
  z-index: 12;
  text-align: center;
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.4s ease,
    transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.nrg-congrats-banner.is-visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

.nrg-unlock-kicker {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  border: 1px solid rgba(251, 146, 60, 0.5);
  background: rgba(245, 158, 11, 0.14);
  color: #fde047;
  font-family: var(--font-mono, monospace);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.18em;
}

.nrg-unlock-title {
  margin: 0.35rem 0 0;
  font-family: 'Orbitron', var(--font-sans, sans-serif);
  font-size: clamp(1.65rem, 4vw, 2.7rem);
  font-weight: 900;
  letter-spacing: 0.08em;
  background: linear-gradient(135deg, #ffffff 0%, #fde047 50%, #f97316 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.nrg-confetti-burst {
  position: absolute;
  top: 46%;
  left: 50%;
  z-index: 10;
  pointer-events: none;
}

.nrg-spark {
  position: absolute;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: var(--sp-color);
  opacity: 0;
  animation: nrgSparkFly 1.15s cubic-bezier(0.16, 1, 0.3, 1) var(--sp-delay) forwards;
}

.nrg-stage-layout {
  position: relative;
  z-index: 6;
  width: min(1100px, 100%);
  height: min(620px, 82vh);
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 0;
  transition: gap 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}

.is-card-revealed .nrg-stage-layout {
  gap: 1.25rem;
}

.nrg-motor-pane {
  position: relative;
  width: 100%;
  height: 100%;
  flex: 1 1 100%;
  border-radius: 20px;
  overflow: hidden;
  transition:
    flex-basis 0.55s cubic-bezier(0.22, 1, 0.36, 1),
    width 0.55s cubic-bezier(0.22, 1, 0.36, 1),
    height 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

.is-card-revealed .nrg-motor-pane {
  flex: 0 0 47%;
  width: 47%;
  height: 86%;
  border: 1px solid rgba(245, 158, 11, 0.28);
  background: radial-gradient(
    circle at 50% 62%,
    rgba(245, 158, 11, 0.14),
    rgba(9, 12, 20, 0.7) 75%
  );
  box-shadow: none;
}

.nrg-floor-aura {
  position: absolute;
  left: 50%;
  bottom: 10%;
  width: 72%;
  height: 70px;
  transform: translateX(-50%);
  border-radius: 50%;
  background: none;
  pointer-events: none;
}

.nrg-aura-bridge {
  flex: 0 0 28px;
  height: 2px;
  background: linear-gradient(
    90deg,
    rgba(251, 146, 60, 0.85),
    rgba(253, 224, 71, 0.9),
    rgba(251, 146, 60, 0.85)
  );
  box-shadow: none;
  animation: bridgeFadeIn 0.45s ease-out 0.15s both;
}

.nrg-character-card {
  position: relative;
  flex: 1 1 50%;
  max-width: 520px;
  padding: 1.5rem;
  border-radius: 20px;
  overflow: hidden;
  background: linear-gradient(155deg, rgba(20, 22, 32, 0.96) 0%, rgba(10, 12, 18, 0.98) 100%);
  border: 1.5px solid rgba(251, 146, 60, 0.65);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.72);
  animation: cardSpringIn 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) 0.2s both;
}

.nrg-card-shimmer {
  position: absolute;
  inset: -40% -20%;
  pointer-events: none;
  background: linear-gradient(
    180deg,
    transparent 0%,
    rgba(253, 224, 71, 0.22) 48%,
    rgba(255, 255, 255, 0.32) 50%,
    rgba(251, 146, 60, 0.18) 52%,
    transparent 100%
  );
  transform: translateY(-100%);
  animation: cardShimmerSweep 0.95s ease-out 0.45s forwards;
}

.nrg-card-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 1.1rem;
}

.nrg-card-badge {
  font-family: var(--font-mono, monospace);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: #fde047;
}

.nrg-card-vehicle-tag {
  padding: 0.24rem 0.6rem;
  border-radius: 999px;
  background: rgba(249, 115, 22, 0.18);
  border: 1px solid rgba(251, 146, 60, 0.5);
  color: #fdba74;
  font-family: var(--font-mono, monospace);
  font-size: 0.7rem;
  font-weight: 700;
}

.nrg-card-body {
  display: grid;
  grid-template-columns: 145px 1fr;
  gap: 1.25rem;
  align-items: center;
}

.nrg-avatar-frame {
  aspect-ratio: 3 / 4;
  border-radius: 14px;
  overflow: hidden;
  border: 1.5px solid rgba(251, 146, 60, 0.5);
  background: radial-gradient(circle at 50% 30%, rgba(245, 158, 11, 0.22), #090b10 80%);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.nrg-avatar-img {
  width: 96%;
  height: 96%;
  object-fit: cover;
  object-position: top center;
}

.nrg-card-info {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.nrg-card-name {
  margin: 0;
  font-family: 'Orbitron', var(--font-sans, sans-serif);
  font-size: clamp(1.05rem, 2.2vw, 1.35rem);
  font-weight: 900;
  color: #ffffff;
}

.nrg-card-role {
  margin: 0;
  color: #cbd5e1;
  font-size: 0.86rem;
}

.nrg-card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.2rem;
}

.nrg-tag {
  padding: 0.22rem 0.6rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(251, 146, 60, 0.3);
  font-size: 0.72rem;
  color: #e2e8f0;
}

.nrg-card-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
  margin-top: 0.85rem;
}

.nrg-claim-btn {
  padding: 0.72rem 1.45rem;
  border: 0;
  border-radius: 999px;
  background: linear-gradient(135deg, #f97316, #f59e0b, #fde047);
  color: #09090b;
  font-family: 'Orbitron', var(--font-sans, sans-serif);
  font-size: 0.82rem;
  font-weight: 900;
  letter-spacing: 0.06em;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.24);
  transition:
    transform 0.18s ease,
    filter 0.18s ease;
}

.nrg-claim-btn:hover {
  transform: translateY(-2px);
  filter: brightness(1.06);
}

.nrg-porto-link {
  padding: 0.65rem 1rem;
  border-radius: 999px;
  border: 1px solid rgba(251, 146, 60, 0.4);
  color: #fde047;
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
}

.nrg-skip-hint {
  position: absolute;
  bottom: 1.25rem;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  font-family: var(--font-mono, monospace);
  font-size: 0.72rem;
  letter-spacing: 0.1em;
  color: rgba(226, 232, 240, 0.65);
  pointer-events: none;
}

/* Mobile-First Layout: di layar HP, motor geser ke atas & Character Card muncul di bawah */
@media (max-width: 768px) {
  .nrg-showcase-root {
    padding: 4.5rem 0.9rem 1.25rem;
    justify-content: flex-start;
  }

  .nrg-stage-layout {
    flex-direction: column;
    height: calc(100vh - 6rem);
    min-height: 0;
  }

  .is-card-revealed .nrg-stage-layout {
    gap: 0.75rem;
  }

  .is-card-revealed .nrg-motor-pane {
    flex: 0 0 38%;
    width: 100%;
    height: 38%;
  }

  .nrg-aura-bridge {
    flex: 0 0 14px;
    width: 2px;
    height: 14px;
    background: linear-gradient(180deg, rgba(251, 146, 60, 0.85), rgba(253, 224, 71, 0.9));
  }

  .nrg-character-card {
    flex: 1 1 auto;
    width: 100%;
    max-width: 100%;
    padding: 1.1rem;
    overflow-y: auto;
  }

  .nrg-card-body {
    grid-template-columns: 96px 1fr;
    gap: 0.9rem;
  }
}

@keyframes nrgFlashOut {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

@keyframes nrgSparkFly {
  0% {
    opacity: 1;
    transform: rotate(var(--sp-angle)) translateX(0) scale(1);
  }
  100% {
    opacity: 0;
    transform: rotate(var(--sp-angle)) translateX(var(--sp-dist)) scale(0.35);
  }
}

@keyframes bridgeFadeIn {
  from {
    opacity: 0;
    transform: scale(0.4);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes cardSpringIn {
  0% {
    opacity: 0;
    transform: translateY(28px) scale(0.84);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes cardShimmerSweep {
  from {
    transform: translateY(-100%);
  }
  to {
    transform: translateY(130%);
  }
}
</style>
