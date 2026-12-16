<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import bgImage from '@/assets/background/bg.jpg'
import fgImage from '@/assets/background/foreground.png'
import { useGsapContext } from '@/composables/useGsapAnimations'

const emit = defineEmits<{
  splitStart: []
  openMembers: []
  closeDone: []
}>()

const heroRef = ref<HTMLElement | null>(null)
const isSplitting = ref(false)
const { gsap, initGsap } = useGsapContext(() => heroRef.value)

const handleOpenMembers = async () => {
  if (isSplitting.value) return

  // Di mobile langsung pindah tanpa animasi
  if (window.innerWidth <= 900) {
    emit('openMembers')
    return
  }

  isSplitting.value = true
  emit('splitStart')
  await nextTick()

  const tl = gsap.timeline({
    onComplete: () => {
      isSplitting.value = false
      emit('openMembers')
    },
  })

  tl.to('.hero-member-btn', { opacity: 0, scale: 0.9, duration: 0.2, ease: 'power2.in' }, 0)
    .fromTo('.hero-split-left', { xPercent: 0 }, { xPercent: -102, duration: 0.85, ease: 'power3.inOut' }, 0.08)
    .fromTo('.hero-split-right', { xPercent: 0 }, { xPercent: 102, duration: 0.85, ease: 'power3.inOut' }, 0.08)
}

// Animasi balik ke Home (dua belahan Home Page menutup kembali)
const triggerClose = async () => {
  if (isSplitting.value) return
  if (window.innerWidth <= 900) {
    emit('closeDone')
    return
  }

  isSplitting.value = true
  await nextTick()

  const tl = gsap.timeline({
    onComplete: () => {
      isSplitting.value = false
      emit('closeDone')
    },
  })

  tl.fromTo('.hero-split-left', { xPercent: -102 }, { xPercent: 0, duration: 0.8, ease: 'power3.inOut' }, 0)
    .fromTo('.hero-split-right', { xPercent: 102 }, { xPercent: 0, duration: 0.8, ease: 'power3.inOut' }, 0)
    .fromTo('.hero-member-btn', { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, '-=0.2')
}

defineExpose({
  triggerSplit: handleOpenMembers,
  triggerClose,
})

onMounted(() => {
  initGsap(() => {
    gsap.from('.hero-parallax-text', {
      y: -40,
      opacity: 0,
      duration: 0.8,
      ease: 'power3.out',
      clearProps: 'opacity',
    })

    // Parallax normal saat scroll tanpa pin
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: heroRef.value,
        start: 'top top',
        end: 'bottom top',
        scrub: 0.35,
        fastScrollEnd: true,
      },
    })

    tl.fromTo('.hero-parallax-text', { y: 0 }, { y: 320, ease: 'none' }, 0).fromTo(
      '.hero-media',
      { scale: 1.05 },
      { scale: 1, ease: 'none' },
      0,
    )
  })
})
</script>

<template>
  <section id="hero" ref="heroRef" class="hero-stage" :class="{ splitting: isSplitting }">
    <!-- Tampilan Home Normal (disembunyikan saat proses terbelah dimulai) -->
    <div v-show="!isSplitting" class="hero-normal-layer">
      <img :src="bgImage" alt="Background XI RPL 2" fetchpriority="high" decoding="async" class="hero-media hero-bg" />
      <div class="hero-halftone" aria-hidden="true"></div>
      <div class="hero-vignette" aria-hidden="true"></div>
      <div class="hero-text-layer hero-text-back" aria-hidden="true">
        <h1 class="hero-parallax-text hero-title-solid">XI RPL 2</h1>
      </div>
      <img :src="fgImage" alt="Siswa XI RPL 2" fetchpriority="high" decoding="async" class="hero-media hero-fg" />
      <div class="hero-text-layer hero-text-front">
        <h1 class="hero-parallax-text hero-title-outline">XI RPL 2</h1>
      </div>
      <div class="hero-bottom-fade" aria-hidden="true"></div>
    </div>

    <!-- Dua Belahan Home Page (aktif saat tombol Lihat Member diklik) -->
    <template v-if="isSplitting">
      <div class="hero-split-half hero-split-left" aria-hidden="true">
        <img :src="bgImage" alt="" class="hero-media hero-bg" />
        <div class="hero-halftone"></div>
        <div class="hero-vignette"></div>
        <div class="hero-text-layer hero-text-back">
          <h1 class="hero-parallax-text hero-title-solid">XI RPL 2</h1>
        </div>
        <img :src="fgImage" alt="" class="hero-media hero-fg" />
        <div class="hero-text-layer hero-text-front">
          <h1 class="hero-parallax-text hero-title-outline">XI RPL 2</h1>
        </div>
        <div class="hero-bottom-fade"></div>
      </div>

      <div class="hero-split-half hero-split-right" aria-hidden="true">
        <img :src="bgImage" alt="" class="hero-media hero-bg" />
        <div class="hero-halftone"></div>
        <div class="hero-vignette"></div>
        <div class="hero-text-layer hero-text-back">
          <h1 class="hero-parallax-text hero-title-solid">XI RPL 2</h1>
        </div>
        <img :src="fgImage" alt="" class="hero-media hero-fg" />
        <div class="hero-text-layer hero-text-front">
          <h1 class="hero-parallax-text hero-title-outline">XI RPL 2</h1>
        </div>
        <div class="hero-bottom-fade"></div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.hero-stage {
  position: relative;
  width: 100%;
  height: 100vh;
  min-height: 640px;
  max-height: 1050px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #000000;
}

.hero-stage.splitting {
  background-color: transparent;
}

.hero-normal-layer {
  position: absolute;
  inset: 0;
}

.hero-split-half {
  position: absolute;
  inset: 0;
  z-index: 8;
  pointer-events: none;
  will-change: transform;
}

.hero-split-left {
  clip-path: inset(0 50% 0 0);
}

.hero-split-right {
  clip-path: inset(0 0 0 50%);
}

/* Kedua gambar memakai ukuran & object-position yang identik agar presisi 100% */
.hero-media {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 56%;
  user-select: none;
  pointer-events: none;
}

.hero-bg {
  z-index: 1;
  filter: brightness(1.03) saturate(1.05);
}

.hero-halftone {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background-image: radial-gradient(rgba(255, 255, 255, 0.38) 2px, transparent 2.5px);
  background-size: 14px 14px;
  mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.7) 0%, rgba(0, 0, 0, 0.15) 45%, transparent 65%);
  -webkit-mask-image: linear-gradient(
    to bottom,
    rgba(0, 0, 0, 0.7) 0%,
    rgba(0, 0, 0, 0.15) 45%,
    transparent 65%
  );
}

.hero-vignette {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(0, 0, 0, 0.22) 0%,
    rgba(0, 0, 0, 0.05) 50%,
    rgba(0, 0, 0, 0.96) 100%
  );
}

.hero-text-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: clamp(9rem, 28vh, 18rem);
  pointer-events: none;
}

.hero-text-back {
  z-index: 3;
}

.hero-fg {
  z-index: 4;
}

.hero-text-front {
  z-index: 5;
}

.hero-parallax-text {
  margin: 0;
  font-family: 'Orbitron', var(--font-sans);
  font-weight: 900;
  font-size: clamp(3.4rem, 12.5vw, 10.5rem);
  line-height: 0.95;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  text-align: center;
  white-space: nowrap;
  will-change: transform;
}

.hero-title-solid {
  color: #ffffff;
  text-shadow: 0 12px 32px rgba(0, 0, 0, 0.25);
}

.hero-title-outline {
  color: transparent;
  -webkit-text-stroke: 2px rgba(255, 255, 255, 0.95);
  paint-order: stroke fill;
}

.hero-bottom-fade {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 180px;
  z-index: 6;
  pointer-events: none;
  background: linear-gradient(
    to bottom,
    rgba(0, 0, 0, 0) 0%,
    rgba(0, 0, 0, 0.55) 45%,
    rgba(0, 0, 0, 0.92) 80%,
    var(--bg) 100%
  );
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.9);
}

.hero-member-btn {
  position: absolute;
  bottom: 2.25rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9;
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.78rem 1.75rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(14px);
  color: #ffffff;
  font-family: 'Orbitron', var(--font-sans);
  font-size: 0.86rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, transform 0.18s ease;
}

.hero-member-btn:hover {
  background: rgba(0, 0, 0, 0.86);
  border-color: rgba(255, 255, 255, 0.55);
  color: #ffffff;
  transform: translateX(-50%) translateY(-2px);
}

@media (max-width: 640px) {
  .hero-title-outline {
    -webkit-text-stroke: 1.5px rgba(255, 255, 255, 0.95);
  }
}
</style>
