<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  complete: []
}>()

const stage = ref<'mailbox' | 'panels' | 'exit'>('mailbox')
const mailboxZoom = ref(false)
const doorOpen = ref(false)
const cardPhase = ref<'outside' | 'gather' | 'burst'>('outside')
const camX = ref(0)
const camY = ref(0)
const timers: number[] = []

const handlePointerMove = (e: PointerEvent) => {
  camX.value = e.clientX / window.innerWidth - 0.5
  camY.value = e.clientY / window.innerHeight - 0.5
}

onMounted(() => {
  timers.push(
    window.setTimeout(() => {
      mailboxZoom.value = true
      doorOpen.value = true
    }, 180),
    window.setTimeout(() => {
      cardPhase.value = 'gather'
    }, 520),
    window.setTimeout(() => {
      cardPhase.value = 'burst'
    }, 1450),
    window.setTimeout(() => {
      stage.value = 'panels'
    }, 2350),
    window.setTimeout(() => {
      stage.value = 'exit'
    }, 2950),
    window.setTimeout(() => {
      emit('complete')
    }, 3550),
  )
})

onUnmounted(() => {
  timers.forEach((t) => clearTimeout(t))
})
</script>

<template>
  <div class="afa-intro-wrap" :class="`stage-${stage}`" @pointermove="handlePointerMove">
    <!-- Langsung Kotak Surat 3D: Deketin layar -> Kumpulin kartu masuk -> Keluarin lagi -->
    <div v-if="stage === 'mailbox'" class="afa-beat-mailbox">
      <div
        class="mailbox-sky"
        aria-hidden="true"
        :style="{ transform: `translate3d(${-camX * 26}px, ${-camY * 18}px, 0)` }"
      >
        <div class="hill hill-back"></div>
        <div class="hill hill-front"></div>
      </div>

      <div
        class="mailbox-3d-rig"
        :class="{ zoomed: mailboxZoom }"
        :style="{
          transform: `translate3d(${camX * 20}px, ${camY * 16}px, 0) scale(${mailboxZoom ? 1.32 : 0.92}) rotateY(${camX * 24}deg) rotateX(${-camY * 16}deg)`,
        }"
      >
        <div class="mailbox-post"></div>
        <div class="mailbox-body">
          <div class="mailbox-side"></div>
          <div class="mailbox-inner"></div>
          <div class="mailbox-flag" :class="{ raised: cardPhase === 'burst' }"></div>

          <!-- Kartu dikumpulkan masuk ke kotak surat lalu dikeluarkan lagi -->
          <div class="flying-letters" :class="`phase-${cardPhase}`" aria-hidden="true">
            <div class="letter-card letter-1"></div>
            <div class="letter-card letter-2"></div>
            <div class="letter-card letter-3"></div>
          </div>

          <div class="mailbox-door" :class="{ open: doorOpen }"></div>
        </div>
      </div>
    </div>

    <!-- Transisi Panel Warna Vertikal + Transisi Keluar -->
    <div v-else class="afa-beat-panels" :class="{ exiting: stage === 'exit' }">
      <div class="panel-col p1"></div>
      <div class="panel-col p2"></div>
      <div class="panel-col p3"></div>
      <div class="panel-col p4"></div>
      <div class="panel-star" aria-hidden="true"></div>
    </div>
  </div>
</template>

<style scoped>
.afa-intro-wrap {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #faf6ee;
  color: #1e1b18;
}

.afa-beat-mailbox {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(180deg, #faf6ee 0%, #f3ece0 70%);
}

.mailbox-sky {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  transition: transform 0.16s ease-out;
}

.hill {
  position: absolute;
  bottom: -12vh;
  border-radius: 50%;
}

.hill-back {
  width: 90vw;
  height: 36vh;
  left: -10vw;
  background: #e9decb;
}

.hill-front {
  width: 95vw;
  height: 32vh;
  right: -12vw;
  background: #dfd0b8;
}

.mailbox-3d-rig {
  position: relative;
  z-index: 2;
  perspective: 900px;
  transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
}

.mailbox-post {
  position: absolute;
  left: 50%;
  top: 135px;
  width: 34px;
  height: 190px;
  transform: translateX(-50%);
  background: linear-gradient(90deg, #3a322c, #1e1b18);
  border-radius: 6px;
}

.mailbox-body {
  position: relative;
  width: 240px;
  height: 165px;
  transform-style: preserve-3d;
  transform: rotateY(-18deg) rotateX(6deg);
}

.mailbox-side {
  position: absolute;
  inset: 0;
  border-radius: 75px 75px 14px 14px;
  background: linear-gradient(145deg, #d14d3b, #a83829);
  border: 3px solid #1e1b18;
  box-shadow: 16px 14px 0 rgba(30, 27, 24, 0.22);
}

.mailbox-inner {
  position: absolute;
  right: -2px;
  top: 10px;
  width: 112px;
  height: 148px;
  border-radius: 60px 60px 10px 10px;
  background: #2b1815;
  border: 3px solid #1e1b18;
}

.mailbox-flag {
  position: absolute;
  left: 34px;
  top: 56px;
  width: 14px;
  height: 62px;
  background: #1e1b18;
  border-radius: 6px;
  transform-origin: bottom center;
  transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.mailbox-flag::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 34px;
  height: 20px;
  background: #f59e0b;
  border: 2px solid #1e1b18;
  border-radius: 4px;
}

.mailbox-flag.raised {
  transform: rotate(-78deg);
}

.mailbox-door {
  position: absolute;
  right: -2px;
  top: 10px;
  width: 112px;
  height: 148px;
  border-radius: 60px 60px 10px 10px;
  background: #e06352;
  border: 3px solid #1e1b18;
  transform-origin: bottom center;
  transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.mailbox-door.open {
  transform: rotateX(-115deg);
}

.flying-letters {
  position: absolute;
  right: 26px;
  top: 38px;
  z-index: 4;
  pointer-events: none;
}

.letter-card {
  position: absolute;
  width: 96px;
  height: 66px;
  border-radius: 8px;
  background: #ffffff;
  border: 2.5px solid #1e1b18;
  box-shadow: 4px 4px 0 #d14d3b;
  transition: transform 0.72s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s ease;
}

/* 1. Awal: kartu tersebar di sekitar kotak surat */
.flying-letters.phase-outside .letter-1 {
  opacity: 1;
  transform: translate(-220px, -120px) rotate(-18deg) scale(1);
}

.flying-letters.phase-outside .letter-2 {
  opacity: 1;
  transform: translate(190px, -95px) rotate(16deg) scale(1.05);
}

.flying-letters.phase-outside .letter-3 {
  opacity: 1;
  transform: translate(160px, 110px) rotate(-12deg) scale(0.95);
}

/* 2. Kumpulin kartu masuk ke dalam kotak surat */
.flying-letters.phase-gather .letter-1,
.flying-letters.phase-gather .letter-2,
.flying-letters.phase-gather .letter-3 {
  opacity: 0;
  transform: translate(0, 14px) rotate(0deg) scale(0.22);
}

/* 3. Keluarin lagi ke arah kamera */
.flying-letters.phase-burst .letter-1 {
  opacity: 1;
  transform: translate(130px, -135px) rotate(14deg) scale(1.35);
}

.flying-letters.phase-burst .letter-2 {
  opacity: 1;
  transform: translate(190px, -15px) rotate(-8deg) scale(1.65);
  transition-delay: 0.08s;
}

.flying-letters.phase-burst .letter-3 {
  opacity: 1;
  transform: translate(115px, 85px) rotate(22deg) scale(1.25);
  transition-delay: 0.16s;
}

/* Vertical Layered Panels */
.afa-beat-panels {
  position: relative;
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
}

.panel-col {
  height: 100%;
  transform: translateY(100%);
  animation: panel-rise 0.52s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

.p1 { background: #d14d3b; animation-delay: 0s; }
.p2 { background: #f3ece0; animation-delay: 0.07s; }
.p3 { background: #e07a5f; animation-delay: 0.14s; }
.p4 { background: #1e1b18; animation-delay: 0.21s; }

@keyframes panel-rise {
  to {
    transform: translateY(0);
  }
}

.panel-star {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 110px;
  height: 110px;
  transform: translate(-50%, -50%) scale(0) rotate(0deg);
  background: #faf6ee;
  border: 4px solid #1e1b18;
  border-radius: 26px;
  animation: star-spin-pop 0.6s cubic-bezier(0.22, 1, 0.36, 1) 0.15s forwards;
}

@keyframes star-spin-pop {
  to {
    transform: translate(-50%, -50%) scale(1.1) rotate(225deg);
  }
}

.afa-beat-panels.exiting .panel-col {
  animation: panel-exit 0.58s cubic-bezier(0.55, 0.05, 0.75, 0.2) forwards;
}

.afa-beat-panels.exiting .p1 { animation-delay: 0s; }
.afa-beat-panels.exiting .p2 { animation-delay: 0.05s; }
.afa-beat-panels.exiting .p3 { animation-delay: 0.1s; }
.afa-beat-panels.exiting .p4 { animation-delay: 0.15s; }

@keyframes panel-exit {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(-105%);
  }
}

.afa-beat-panels.exiting .panel-star {
  animation: star-exit-zoom 0.58s cubic-bezier(0.55, 0.05, 0.75, 0.2) forwards;
}

@keyframes star-exit-zoom {
  from {
    transform: translate(-50%, -50%) scale(1.1) rotate(225deg);
    opacity: 1;
  }
  to {
    transform: translate(-50%, -50%) scale(14) rotate(405deg);
    opacity: 0;
  }
}
</style>
