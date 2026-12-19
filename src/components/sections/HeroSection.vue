<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import bgImage from '@/assets/background/bg.jpg'
import fgImage from '@/assets/background/foreground.png'
import erp2eelLogo from '@/assets/erp2eel-logo.png'
import erp2eelOutlineLogo from '@/assets/erp2eel-logo-outline.png'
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
      <h1 class="sr-only">XI RPL 2 ERP2EEL</h1>
      <img :src="bgImage" alt="Background XI RPL 2" fetchpriority="high" decoding="async" class="hero-media hero-bg" />
      <div class="hero-halftone" aria-hidden="true"></div>
      <div class="hero-vignette" aria-hidden="true"></div>
      <div class="hero-text-layer hero-text-back" aria-hidden="true">
        <img :src="erp2eelLogo" alt="" fetchpriority="high" decoding="async" class="hero-parallax-text hero-logo hero-logo-solid" />
      </div>
      <img :src="fgImage" alt="Siswa XI RPL 2" fetchpriority="high" decoding="async" class="hero-media hero-fg" />
      <div class="hero-text-layer hero-text-front" aria-hidden="true">
        <img :src="erp2eelOutlineLogo" alt="" fetchpriority="high" decoding="async" class="hero-parallax-text hero-logo hero-logo-outline" />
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
          <img :src="erp2eelLogo" alt="" class="hero-parallax-text hero-logo hero-logo-solid" />
        </div>
        <img :src="fgImage" alt="" class="hero-media hero-fg" />
        <div class="hero-text-layer hero-text-front">
          <img :src="erp2eelOutlineLogo" alt="" class="hero-parallax-text hero-logo hero-logo-outline" />
        </div>
        <div class="hero-bottom-fade"></div>
      </div>

      <div class="hero-split-half hero-split-right" aria-hidden="true">
        <img :src="bgImage" alt="" class="hero-media hero-bg" />
        <div class="hero-halftone"></div>
        <div class="hero-vignette"></div>
        <div class="hero-text-layer hero-text-back">
          <img :src="erp2eelLogo" alt="" class="hero-parallax-text hero-logo hero-logo-solid" />
        </div>
        <img :src="fgImage" alt="" class="hero-media hero-fg" />
        <div class="hero-text-layer hero-text-front">
          <img :src="erp2eelOutlineLogo" alt="" class="hero-parallax-text hero-logo hero-logo-outline" />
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

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.hero-text-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: clamp(6.5rem, 19vh, 12rem);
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

.hero-logo {
  display: block;
  width: clamp(270px, 64vw, 860px);
  height: auto;
  aspect-ratio: 486 / 246;
  object-fit: contain;
  user-select: none;
  pointer-events: none;
  will-change: transform;
}

.hero-logo-solid {
  filter: brightness(0) invert(1) drop-shadow(0 12px 32px rgba(0, 0, 0, 0.28));
}

.hero-logo-outline {
  opacity: 0.96;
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
  min-height: 44px;
  padding: 0 1.5rem;
  border-radius: 2px;
  border: 1px solid rgba(147, 197, 253, 0.35);
  background: rgba(7, 11, 18, 0.84);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  transition: background-color 0.25s ease, border-color 0.25s ease, color 0.25s ease, transform 0.18s ease;
}

.hero-member-btn:hover {
  background: var(--surface-hover);
  border-color: var(--accent-secondary);
  color: #ffffff;
  transform: translateX(-50%) translateY(-2px);
}

.hero-member-btn:focus-visible {
  outline: 2px solid var(--accent-secondary);
  outline-offset: 2px;
}

@media (max-width: 640px) {
  .hero-logo {
    width: min(86vw, 420px);
  }
}
</style>
