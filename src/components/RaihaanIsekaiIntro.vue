<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import waifuNino from '@/assets/spesialCard/raihaan/nino.png'
import waifuYotsuba from '@/assets/spesialCard/raihaan/yotsuba.png'
import waifuMiko from '@/assets/spesialCard/raihaan/miko.png'
import waifuIchika from '@/assets/spesialCard/raihaan/ichika.png'
import waifuItsuki from '@/assets/spesialCard/raihaan/itsuki.png'

const emit = defineEmits<{
  complete: []
}>()

const phase = ref<'portal' | 'expand' | 'summon' | 'flash'>('portal')
const revealedCount = ref(0)
const timers: number[] = []

// Urutan persis seperti referensi: Nino - Yotsuba - Miku - Ichika - Itsuki
// Animasi buka: atas - bawah - atas - bawah - atas
const waifus = [
  { name: 'Nino', src: waifuNino, dir: 'top', tier: 'tier-outer' },
  { name: 'Yotsuba', src: waifuYotsuba, dir: 'bottom', tier: 'tier-mid' },
  { name: 'Miko', src: waifuMiko, dir: 'top', tier: 'tier-center' },
  { name: 'Ichika', src: waifuIchika, dir: 'bottom', tier: 'tier-mid' },
  { name: 'Itsuki', src: waifuItsuki, dir: 'top', tier: 'tier-outer' },
] as const

onMounted(() => {
  // 1. Portal muncul lalu membesar memenuhi layar
  timers.push(
    window.setTimeout(() => {
      phase.value = 'expand'
    }, 550),
  )

  // 2. Portal terbuka penuh, muncul 5 waifu: atas - bawah - atas - bawah - atas
  timers.push(
    window.setTimeout(() => {
      phase.value = 'summon'
    }, 1100),
  )

  waifus.forEach((_, idx) => {
    timers.push(
      window.setTimeout(() => {
        revealedCount.value = idx + 1
      }, 1150 + idx * 220),
    )
  })

  // 3. Kilau transisi masuk ke kartu Raihaan
  timers.push(
    window.setTimeout(() => {
      phase.value = 'flash'
    }, 2850),
  )

  timers.push(
    window.setTimeout(() => {
      emit('complete')
    }, 3300),
  )
})

onUnmounted(() => {
  timers.forEach((t) => clearTimeout(t))
})
</script>

<template>
  <div class="isekai-intro-wrap" :class="`phase-${phase}`">
    <div class="isekai-sky-bg" aria-hidden="true"></div>

    <!-- Portal Isekai Membesar -->
    <div class="isekai-portal-stage" aria-hidden="true">
      <div class="portal-vortex"></div>
      <svg class="magic-circle magic-circle-outer" viewBox="0 0 300 300">
        <circle cx="150" cy="150" r="138" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="10 6" />
        <circle cx="150" cy="150" r="122" fill="none" stroke="currentColor" stroke-width="1.5" />
        <polygon points="150,18 264,216 36,216" fill="none" stroke="currentColor" stroke-width="1.5" />
        <polygon points="150,282 264,84 36,84" fill="none" stroke="currentColor" stroke-width="1.5" />
        <circle cx="150" cy="150" r="68" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="6 5" />
      </svg>
      <svg class="magic-circle magic-circle-inner" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="88" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="4 8" />
        <rect x="38" y="38" width="124" height="124" fill="none" stroke="currentColor" stroke-width="1.4" />
        <rect
          x="38"
          y="38"
          width="124"
          height="124"
          fill="none"
          stroke="currentColor"
          stroke-width="1.4"
          transform="rotate(45 100 100)"
        />
      </svg>
    </div>

    <!-- Layar Portal yang Membesar & Menampilkan 5 Waifu (Atas - Bawah - Atas - Bawah - Atas) -->
    <div class="isekai-portal-reveal">
      <div class="ref-floral-backdrop" aria-hidden="true"></div>

      <div class="isekai-waifu-lineup">
        <div
          v-for="(w, idx) in waifus"
          :key="w.name"
          class="isekai-waifu-slot"
          :class="[
            `from-${w.dir}`,
            w.tier,
            { 'is-visible': idx < revealedCount },
          ]"
        >
          <img :src="w.src" :alt="w.name" class="isekai-waifu-img" />
        </div>
      </div>

      <div class="isekai-hud">
        <span class="isekai-badge">ISEKAI PORTAL · WELCOME</span>
      </div>
    </div>

    <div class="isekai-flash-curtain" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.isekai-intro-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #140f1f;
  color: #fff5ea;
}

.isekai-sky-bg {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 50%, rgba(173, 120, 255, 0.25), rgba(14, 10, 24, 0.98) 72%);
  pointer-events: none;
}

.isekai-portal-stage {
  position: absolute;
  top: 50%;
  left: 50%;
  width: min(460px, 84vw);
  aspect-ratio: 1;
  transform: translate(-50%, -50%) scale(0.2);
  opacity: 0.95;
  transition: transform 0.85s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.55s ease;
  pointer-events: none;
  z-index: 2;
}

.isekai-intro-wrap.phase-portal .isekai-portal-stage {
  transform: translate(-50%, -50%) scale(0.95);
}

.isekai-intro-wrap.phase-expand .isekai-portal-stage,
.isekai-intro-wrap.phase-summon .isekai-portal-stage {
  transform: translate(-50%, -50%) scale(2.8);
  opacity: 0.2;
}

.isekai-intro-wrap.phase-flash .isekai-portal-stage {
  transform: translate(-50%, -50%) scale(3.4);
  opacity: 0;
}

.portal-vortex {
  position: absolute;
  inset: 12%;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(255, 244, 224, 0.95) 0%,
    rgba(249, 168, 125, 0.65) 34%,
    rgba(167, 114, 245, 0.38) 65%,
    transparent 78%
  );
}

.magic-circle {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  color: #ffd6a5;
}

.magic-circle-outer {
  animation: spinCW 12s linear infinite;
}

.magic-circle-inner {
  inset: 18%;
  width: 64%;
  height: 64%;
  color: #ff9f87;
  animation: spinCCW 8s linear infinite;
}

/* Portal membesar menggunakan clip-path circle */
.isekai-portal-reveal {
  position: relative;
  z-index: 3;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  clip-path: circle(0% at 50% 50%);
  transition: clip-path 0.85s cubic-bezier(0.22, 1, 0.36, 1);
}

.isekai-intro-wrap.phase-expand .isekai-portal-reveal,
.isekai-intro-wrap.phase-summon .isekai-portal-reveal,
.isekai-intro-wrap.phase-flash .isekai-portal-reveal {
  clip-path: circle(125% at 50% 50%);
}

.ref-floral-backdrop {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 14% 25%, rgba(255, 118, 148, 0.62), transparent 36%),
    radial-gradient(circle at 36% 20%, rgba(255, 214, 102, 0.56), transparent 34%),
    radial-gradient(circle at 52% 24%, rgba(120, 178, 255, 0.55), transparent 36%),
    radial-gradient(circle at 74% 22%, rgba(255, 176, 198, 0.58), transparent 34%),
    radial-gradient(circle at 90% 28%, rgba(255, 128, 114, 0.6), transparent 36%),
    linear-gradient(135deg, #ffe5ec 0%, #fff4d9 35%, #e4f0ff 68%, #ffe1df 100%);
  pointer-events: none;
}

.isekai-waifu-lineup {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: min(980px, 96vw);
  height: clamp(290px, 56vh, 460px);
  padding: 0 0.75rem;
  overflow: hidden;
}

.isekai-waifu-slot {
  position: relative;
  flex: 1 1 0;
  max-width: 255px;
  height: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  margin: 0 -36px;
  opacity: 0;
  transition: transform 0.52s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.38s ease;
}

.isekai-waifu-slot.tier-outer {
  height: 86%;
  z-index: 1;
}

.isekai-waifu-slot.tier-mid {
  height: 93%;
  z-index: 2;
}

.isekai-waifu-slot.tier-center {
  height: 100%;
  z-index: 4;
}

.isekai-waifu-slot.from-top {
  transform: translateY(-115%);
}

.isekai-waifu-slot.from-bottom {
  transform: translateY(115%);
}

.isekai-waifu-slot.is-visible {
  transform: translateY(0);
  opacity: 1;
}

.isekai-waifu-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom center;
}

.isekai-hud {
  position: relative;
  z-index: 4;
  margin-top: 1.25rem;
}

.isekai-badge {
  padding: 0.36rem 1rem;
  border-radius: 999px;
  background: rgba(24, 18, 32, 0.72);
  color: #fff6ec;
  font-family: var(--font-mono, monospace);
  font-size: 0.74rem;
  letter-spacing: 0.16em;
}

.isekai-flash-curtain {
  position: absolute;
  inset: 0;
  z-index: 10;
  background: #fff6ec;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.42s ease;
}

.isekai-intro-wrap.phase-flash .isekai-flash-curtain {
  opacity: 1;
}

@keyframes spinCW {
  to {
    transform: rotate(360deg);
  }
}

@keyframes spinCCW {
  to {
    transform: rotate(-360deg);
  }
}

@media (max-width: 640px) {
  .isekai-waifu-lineup {
    height: 270px;
  }

  .isekai-waifu-slot {
    margin: 0 -22px;
  }
}
</style>
