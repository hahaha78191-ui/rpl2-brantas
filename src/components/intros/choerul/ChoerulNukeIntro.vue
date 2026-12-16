<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  complete: []
}>()

const phase = ref<'warning' | 'drop' | 'detonate' | 'fade'>('warning')
const countdown = ref(3)
const timers: number[] = []

onMounted(() => {
  timers.push(
    window.setTimeout(() => {
      countdown.value = 2
    }, 600),
    window.setTimeout(() => {
      countdown.value = 1
    }, 1200),
    window.setTimeout(() => {
      phase.value = 'drop'
    }, 1850),
    window.setTimeout(() => {
      phase.value = 'detonate'
    }, 2550),
    window.setTimeout(() => {
      phase.value = 'fade'
    }, 4050),
    window.setTimeout(() => {
      emit('complete')
    }, 4450),
  )
})

onUnmounted(() => {
  timers.forEach((t) => clearTimeout(t))
})
</script>

<template>
  <div class="nuke-intro-wrap" :class="`phase-${phase}`">
    <div class="nuke-sky-bg" aria-hidden="true"></div>
    <div class="hazard-strobe" aria-hidden="true"></div>

    <!-- Peringatan Warning & Sirine -->
    <div v-if="phase === 'warning' || phase === 'drop'" class="nuke-warning-panel">
      <div class="hazard-stripes"></div>
      <div class="warning-body">
        <span class="rad-symbol" aria-hidden="true">☢</span>
        <span class="warn-chip">EMERGENCY ALERT · NUCLEAR STRIKE</span>
        <h2 class="warn-title">WARNING: TACTICAL NUKE INBOUND</h2>
        <p class="warn-sub">
          IMPACT IN <strong>00:0{{ countdown }}</strong> · SEEK SHELTER IMMEDIATELY
        </p>
      </div>
      <div class="hazard-stripes"></div>
    </div>

    <!-- Bom Jatuh -->
    <div v-if="phase === 'drop'" class="nuke-warhead" aria-hidden="true">
      <div class="warhead-trail"></div>
      <div class="warhead-body"></div>
    </div>

    <!-- Ledakan Jamur Nuklir -->
    <div
      v-if="phase === 'detonate' || phase === 'fade'"
      class="nuke-blast-stage"
      aria-hidden="true"
    >
      <div class="blast-flash"></div>
      <div class="shockwave-ring"></div>
      <div class="shockwave-ring ring-2"></div>

      <div class="mushroom-cloud">
        <div class="cloud-cap"></div>
        <div class="cloud-collar"></div>
        <div class="cloud-stem"></div>
        <div class="ground-fireball"></div>
      </div>
    </div>

    <div class="nuke-whiteout" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.nuke-intro-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #0a0505;
  color: #fff7ed;
}

.nuke-intro-wrap.phase-warning,
.nuke-intro-wrap.phase-drop {
  animation: nukeRumble 0.16s steps(2, end) infinite;
}

.nuke-intro-wrap.phase-detonate {
  animation: nukeViolentShake 0.42s linear 3;
}

.nuke-sky-bg {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 50% 75%, rgba(239, 68, 68, 0.24), transparent 55%),
    linear-gradient(180deg, #09060a 0%, #1c0b0b 65%, #2b1008 100%);
  pointer-events: none;
}

.hazard-strobe {
  position: absolute;
  inset: 0;
  background: rgba(220, 38, 38, 0.16);
  opacity: 0;
  pointer-events: none;
}

.nuke-intro-wrap.phase-warning .hazard-strobe,
.nuke-intro-wrap.phase-drop .hazard-strobe {
  animation: sirenStrobe 0.48s ease-in-out infinite alternate;
}

.nuke-warning-panel {
  position: relative;
  z-index: 4;
  width: min(560px, 90vw);
  border-radius: 16px;
  overflow: hidden;
  background: rgba(15, 6, 8, 0.92);
  border: 2px solid #ef4444;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.35);
}

.hazard-stripes {
  height: 14px;
  background: repeating-linear-gradient(-45deg, #facc15 0 14px, #111827 14px 28px);
}

.warning-body {
  padding: 1.5rem 1.4rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.5rem;
}

.rad-symbol {
  font-size: 3rem;
  line-height: 1;
  color: #facc15;
  animation: radPulse 0.6s ease-in-out infinite alternate;
}

.warn-chip {
  padding: 0.26rem 0.8rem;
  border-radius: 999px;
  background: rgba(239, 68, 68, 0.22);
  border: 1px solid #ef4444;
  color: #fca5a5;
  font-family: var(--font-mono, monospace);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.14em;
}

.warn-title {
  margin: 0.2rem 0 0;
  font-family: var(--font-mono, monospace);
  font-size: clamp(1.15rem, 3.2vw, 1.65rem);
  font-weight: 900;
  color: #fef08a;
  letter-spacing: 0.04em;
}

.warn-sub {
  margin: 0;
  font-family: var(--font-mono, monospace);
  font-size: 0.88rem;
  color: #fecaca;
}

.warn-sub strong {
  color: #facc15;
  font-size: 1.05rem;
}

/* Bom jatuh */
.nuke-warhead {
  position: absolute;
  top: -120px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  animation: warheadDrop 0.7s cubic-bezier(0.55, 0, 1, 0.65) forwards;
}

.warhead-trail {
  width: 6px;
  height: 110px;
  background: linear-gradient(180deg, transparent, #f97316, #fef08a);
}

.warhead-body {
  width: 24px;
  height: 46px;
  border-radius: 50% 50% 45% 45% / 25% 25% 75% 75%;
  background: linear-gradient(90deg, #334155, #94a3b8, #1e293b);
  border: 2px solid #facc15;
}

/* Ledakan Nuklir + Mushroom Cloud */
.nuke-blast-stage {
  position: relative;
  z-index: 5;
  width: 100%;
  height: 100vh;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.blast-flash {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle at 50% 72%,
    #ffffff 0%,
    #fef08a 34%,
    #f97316 64%,
    transparent 82%
  );
  animation: blastFlash 0.85s ease-out forwards;
}

.shockwave-ring {
  position: absolute;
  bottom: 14%;
  left: 50%;
  width: 80px;
  height: 28px;
  border-radius: 50%;
  border: 6px solid rgba(254, 240, 138, 0.9);
  transform: translate(-50%, 50%) scale(0.4);
  animation: shockwaveExpand 1.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

.shockwave-ring.ring-2 {
  border-color: rgba(249, 115, 22, 0.8);
  animation-delay: 0.14s;
}

.mushroom-cloud {
  position: relative;
  width: clamp(260px, 46vw, 420px);
  height: clamp(320px, 68vh, 520px);
  margin-bottom: 6vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  animation: mushroomRise 1.35s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.cloud-cap {
  width: 100%;
  height: 44%;
  border-radius: 52% 52% 38% 38% / 64% 64% 36% 36%;
  background: radial-gradient(
    circle at 50% 35%,
    #fef08a 0%,
    #fb923c 38%,
    #dc2626 70%,
    #450a0a 100%
  );
  box-shadow: none;
}

.cloud-collar {
  width: 52%;
  height: 10%;
  margin-top: -12px;
  border-radius: 999px;
  background: radial-gradient(circle, #fed7aa, #ea580c 70%, #7c2d12);
}

.cloud-stem {
  width: 24%;
  height: 46%;
  margin-top: -6px;
  background: linear-gradient(180deg, #fb923c 0%, #ea580c 45%, #7c2d12 100%);
  border-radius: 18px 18px 8px 8px;
}

.ground-fireball {
  width: 78%;
  height: 16%;
  margin-top: -18px;
  border-radius: 50%;
  background: radial-gradient(circle, #fef08a 0%, #f97316 55%, #7c2d12 100%);
}

.nuke-whiteout {
  position: absolute;
  inset: 0;
  z-index: 10;
  background: #fff7ed;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.38s ease;
}

.nuke-intro-wrap.phase-fade .nuke-whiteout {
  opacity: 1;
}

@keyframes sirenStrobe {
  from {
    opacity: 0.08;
  }
  to {
    opacity: 0.65;
  }
}

@keyframes radPulse {
  from {
    transform: scale(0.92) rotate(-8deg);
  }
  to {
    transform: scale(1.1) rotate(8deg);
  }
}

@keyframes warheadDrop {
  from {
    transform: translate(-50%, 0);
  }
  to {
    transform: translate(-50%, 82vh);
  }
}

@keyframes blastFlash {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0.25;
  }
}

@keyframes shockwaveExpand {
  0% {
    opacity: 1;
    transform: translate(-50%, 50%) scale(0.4);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, 50%) scale(16);
  }
}

@keyframes mushroomRise {
  0% {
    opacity: 0.3;
    transform: translateY(140px) scale(0.25);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes nukeRumble {
  0% {
    transform: translate(0, 0);
  }
  25% {
    transform: translate(-3px, 2px);
  }
  50% {
    transform: translate(3px, -2px);
  }
  75% {
    transform: translate(-2px, -3px);
  }
  100% {
    transform: translate(2px, 2px);
  }
}

@keyframes nukeViolentShake {
  0% {
    transform: translate(0, 0) rotate(0deg) scale(1);
  }
  12% {
    transform: translate(-26px, 18px) rotate(-2.4deg) scale(1.04);
  }
  24% {
    transform: translate(28px, -22px) rotate(2.6deg) scale(1.05);
  }
  36% {
    transform: translate(-24px, -16px) rotate(-2deg) scale(1.03);
  }
  48% {
    transform: translate(22px, 20px) rotate(2.2deg) scale(1.04);
  }
  60% {
    transform: translate(-18px, 14px) rotate(-1.6deg) scale(1.02);
  }
  75% {
    transform: translate(14px, -12px) rotate(1.2deg) scale(1.02);
  }
  88% {
    transform: translate(-8px, 6px) rotate(-0.6deg) scale(1.01);
  }
  100% {
    transform: translate(0, 0) rotate(0deg) scale(1);
  }
}
</style>
