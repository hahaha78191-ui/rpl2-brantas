<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  complete: []
}>()

const revealedSides = ref(0)
const centerPhase = ref<'hidden' | 'bud' | 'bloom' | 'fade'>('hidden')
const timers: number[] = []

const sideRoses = [
  { id: 'tl', cls: 'pos-top-left', delay: 120 },
  { id: 'tr', cls: 'pos-top-right', delay: 320 },
  { id: 'bl', cls: 'pos-bottom-left', delay: 520 },
  { id: 'br', cls: 'pos-bottom-right', delay: 720 },
  { id: 'ml', cls: 'pos-mid-left', delay: 920 },
  { id: 'mr', cls: 'pos-mid-right', delay: 1120 },
] as const

onMounted(() => {
  sideRoses.forEach((r, idx) => {
    timers.push(
      window.setTimeout(() => {
        revealedSides.value = idx + 1
      }, r.delay),
    )
  })

  // Terakhir muncul di tengah
  timers.push(
    window.setTimeout(() => {
      centerPhase.value = 'bud'
    }, 1450),
  )

  // Mekar di tengah
  timers.push(
    window.setTimeout(() => {
      centerPhase.value = 'bloom'
    }, 1820),
  )

  // Langsung munculkan kartu Lukluul
  timers.push(
    window.setTimeout(() => {
      centerPhase.value = 'fade'
    }, 2800),
  )

  timers.push(
    window.setTimeout(() => {
      emit('complete')
    }, 3150),
  )
})

onUnmounted(() => {
  timers.forEach((t) => clearTimeout(t))
})
</script>

<template>
  <div class="rose-intro-wrap" :class="`center-${centerPhase}`">
    <div class="rose-pastel-bg" aria-hidden="true"></div>

    <!-- Mawar muncul dari berbagai sisi -->
    <div
      v-for="(rose, idx) in sideRoses"
      :key="rose.id"
      class="side-rose"
      :class="[rose.cls, { 'is-shown': idx < revealedSides }]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 120" fill="none">
        <path d="M25 82 C10 68 18 52 38 56 C35 72 32 78 25 82 Z" fill="#22C55E" />
        <path d="M95 82 C110 68 102 52 82 56 C85 72 88 78 95 82 Z" fill="#16A34A" />
        <circle cx="60" cy="58" r="32" fill="#F43F5E" />
        <circle cx="48" cy="52" r="20" fill="#FB7185" />
        <circle cx="72" cy="54" r="20" fill="#FB7185" />
        <circle cx="60" cy="46" r="18" fill="#FDA4AF" />
        <path
          d="M60 36 C70 36 74 48 64 54 C54 58 46 50 52 42 C56 36 66 40 62 48"
          stroke="#BE123C"
          stroke-width="3"
          stroke-linecap="round"
        />
      </svg>
    </div>

    <!-- Mawar Utama di Tengah lalu Mekar -->
    <div class="center-rose-stage" aria-hidden="true">
      <svg class="center-rose-svg" viewBox="0 0 240 240" fill="none">
        <path class="c-leaf c-leaf-l" d="M56 164 C16 140 26 98 76 112 C72 140 66 154 56 164 Z" fill="#16A34A" />
        <path class="c-leaf c-leaf-r" d="M184 164 C224 140 214 98 164 112 C168 140 174 154 184 164 Z" fill="#22C55E" />

        <g class="petal-layer-outer">
          <circle cx="120" cy="76" r="38" fill="#E11D48" />
          <circle cx="162" cy="108" r="38" fill="#E11D48" />
          <circle cx="146" cy="154" r="38" fill="#BE123C" />
          <circle cx="94" cy="154" r="38" fill="#BE123C" />
          <circle cx="78" cy="108" r="38" fill="#E11D48" />
        </g>

        <g class="petal-layer-mid">
          <circle cx="120" cy="92" r="30" fill="#F43F5E" />
          <circle cx="148" cy="118" r="28" fill="#FB7185" />
          <circle cx="132" cy="142" r="28" fill="#F43F5E" />
          <circle cx="102" cy="140" r="28" fill="#F43F5E" />
          <circle cx="92" cy="114" r="28" fill="#FB7185" />
        </g>

        <g class="petal-layer-core">
          <circle cx="120" cy="116" r="26" fill="#FDA4AF" />
          <path
            d="M120 96 C138 96 144 118 126 128 C108 136 96 120 106 106 C114 96 132 104 124 118"
            stroke="#9F1239"
            stroke-width="4"
            stroke-linecap="round"
          />
        </g>
      </svg>
    </div>

    <div class="rose-hud">
      <span class="rose-badge">PASTEL CREAM · ABSEN 24</span>
      <p class="rose-status">
        {{ centerPhase === 'bloom' || centerPhase === 'fade' ? 'Mawar Mekar Sempurna!' : 'Menyambut Bunga Mawar...' }}
      </p>
    </div>

    <div class="rose-fade-curtain" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.rose-intro-wrap {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: linear-gradient(155deg, #fff8ee 0%, #fdf1f6 55%, #ffe4ec 100%);
  color: #1e1b18;
}

.rose-pastel-bg {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 48%, rgba(245, 108, 154, 0.28), transparent 60%);
  pointer-events: none;
}

.side-rose {
  position: absolute;
  width: clamp(86px, 14vw, 138px);
  height: clamp(86px, 14vw, 138px);
  opacity: 0;
  transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease;
  pointer-events: none;
}

.pos-top-left {
  top: 8%;
  left: 6%;
  transform: translate(-90px, -90px) scale(0.4) rotate(-25deg);
}
.pos-top-right {
  top: 8%;
  right: 6%;
  transform: translate(90px, -90px) scale(0.4) rotate(25deg);
}
.pos-bottom-left {
  bottom: 12%;
  left: 7%;
  transform: translate(-90px, 90px) scale(0.4) rotate(-20deg);
}
.pos-bottom-right {
  bottom: 12%;
  right: 7%;
  transform: translate(90px, 90px) scale(0.4) rotate(20deg);
}
.pos-mid-left {
  top: 44%;
  left: 4%;
  transform: translate(-110px, 0) scale(0.4);
}
.pos-mid-right {
  top: 44%;
  right: 4%;
  transform: translate(110px, 0) scale(0.4);
}

.side-rose.is-shown {
  opacity: 0.94;
  transform: translate(0, 0) scale(1) rotate(0deg);
}

.center-rose-stage {
  position: relative;
  z-index: 3;
  width: clamp(190px, 34vw, 270px);
  height: clamp(190px, 34vw, 270px);
  opacity: 0;
  transform: scale(0.2);
  transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.4s ease;
}

.rose-intro-wrap.center-bud .center-rose-stage {
  opacity: 1;
  transform: scale(0.68);
}

.rose-intro-wrap.center-bloom .center-rose-stage,
.rose-intro-wrap.center-fade .center-rose-stage {
  opacity: 1;
  transform: scale(1.1);
}

.center-rose-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.petal-layer-outer,
.petal-layer-mid {
  transform-origin: 120px 116px;
  transform: scale(0.35) rotate(-30deg);
  transition: transform 0.85s cubic-bezier(0.22, 1, 0.36, 1);
}

.rose-intro-wrap.center-bloom .petal-layer-outer,
.rose-intro-wrap.center-fade .petal-layer-outer {
  transform: scale(1.06) rotate(12deg);
}

.rose-intro-wrap.center-bloom .petal-layer-mid,
.rose-intro-wrap.center-fade .petal-layer-mid {
  transform: scale(1.02) rotate(-10deg);
}

.rose-hud {
  position: relative;
  z-index: 4;
  margin-top: 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;
}

.rose-badge {
  padding: 0.32rem 0.9rem;
  border-radius: 999px;
  background: rgba(245, 108, 154, 0.14);
  border: 1px solid rgba(245, 108, 154, 0.45);
  font-family: var(--font-mono, monospace);
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  color: #be123c;
}

.rose-status {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 600;
  color: #881337;
}

.rose-fade-curtain {
  position: absolute;
  inset: 0;
  z-index: 6;
  background: #fff8ee;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.35s ease;
}

.rose-intro-wrap.center-fade .rose-fade-curtain {
  opacity: 1;
}
</style>
