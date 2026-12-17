<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { galleryItems } from '@/data/classData'
import { animateOnScroll, useGsapContext } from '@/composables/useGsapAnimations'

const galleryRef = ref<HTMLElement | null>(null)
const viewportRef = ref<HTMLElement | null>(null)
const trackRef = ref<HTMLElement | null>(null)

const scrollProgress = ref(0)
const lightboxIndex = ref<number | null>(null)

const { gsap, ScrollTrigger, initGsap } = useGsapContext(() => galleryRef.value)
let mm: gsap.MatchMedia | null = null
let resizeObserver: ResizeObserver | null = null
let refreshRaf = 0

const totalPhotos = computed(() => galleryItems.length)
const activePhotoNumber = computed(() => {
  if (totalPhotos.value === 0) return '00'
  const idx = Math.min(
    totalPhotos.value - 1,
    Math.max(0, Math.round(scrollProgress.value * (totalPhotos.value - 1))),
  )
  return String(idx + 1).padStart(2, '0')
})
const formattedTotal = computed(() => String(totalPhotos.value).padStart(2, '0'))
const activeLightboxItem = computed(() =>
  lightboxIndex.value !== null ? (galleryItems[lightboxIndex.value] ?? null) : null,
)

const openLightbox = (index: number) => {
  lightboxIndex.value = index
}

const closeLightbox = () => {
  lightboxIndex.value = null
}

const stepLightbox = (dir: -1 | 1) => {
  if (lightboxIndex.value === null || totalPhotos.value === 0) return
  lightboxIndex.value = (lightboxIndex.value + dir + totalPhotos.value) % totalPhotos.value
}

const handleKeyDown = (e: KeyboardEvent) => {
  if (lightboxIndex.value === null) return
  if (e.key === 'Escape') closeLightbox()
  else if (e.key === 'ArrowRight') stepLightbox(1)
  else if (e.key === 'ArrowLeft') stepLightbox(-1)
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)

  initGsap(() => {
    animateOnScroll('.gallery-header', '.gallery-header', { y: 24, duration: 0.55 })
  })

  mm = gsap.matchMedia()

  mm.add('(min-width: 901px)', () => {
    const track = trackRef.value
    const viewport = viewportRef.value
    const section = galleryRef.value
    if (!track || !viewport || !section) return

    const getScrollDistance = () => Math.max(0, track.scrollWidth - viewport.clientWidth + 48)

    gsap.to(track, {
      x: () => -getScrollDistance(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${Math.max(900, getScrollDistance() * 1.15)}`,
        pin: true,
        anticipatePin: 1,
        scrub: 0.65,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          scrollProgress.value = self.progress
        },
      },
    })
  })

  mm.add('(max-width: 900px)', () => {
    animateOnScroll('.gallery-frame', '.gallery-track', { stagger: 0.05, y: 24 })
  })

  const scheduleRefresh = () => {
    if (refreshRaf) cancelAnimationFrame(refreshRaf)
    refreshRaf = requestAnimationFrame(() => {
      refreshRaf = 0
      ScrollTrigger.sort()
      ScrollTrigger.refresh()
    })
  }

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleRefresh)
    if (trackRef.value) resizeObserver.observe(trackRef.value)
    if (viewportRef.value) resizeObserver.observe(viewportRef.value)
  }

  scheduleRefresh()
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
  if (refreshRaf) cancelAnimationFrame(refreshRaf)
  resizeObserver?.disconnect()
  resizeObserver = null
  mm?.revert()
  mm = null
})
</script>

<template>
  <section id="gallery" ref="galleryRef" class="section gallery-section">
    <div class="gallery-ambient" aria-hidden="true"></div>

    <div class="container gallery-shell">
      <header class="gallery-header">
        <div>
          <span class="section-tag">Gallery</span>
          <h2>Galeri Foto XI RPL 2</h2>
        </div>

        <div class="gallery-meta">
          <div class="gallery-counter">
            <span class="counter-current">{{ activePhotoNumber }}</span>
            <span class="counter-sep">/</span>
            <span class="counter-total">{{ formattedTotal }}</span>
          </div>
          <div class="gallery-progress-track" aria-hidden="true">
            <span
              class="gallery-progress-fill"
              :style="{ width: `${scrollProgress * 100}%` }"
            ></span>
          </div>
        </div>
      </header>

      <div ref="viewportRef" class="gallery-viewport">
        <div ref="trackRef" class="gallery-track">
          <button
            v-for="(item, index) in galleryItems"
            :key="item.src"
            type="button"
            class="gallery-frame"
            :aria-label="`Buka foto galeri ${index + 1}`"
            @click="openLightbox(index)"
          >
            <img
              :src="item.src"
              :alt="`Foto galeri XI RPL 2 #${index + 1}`"
              loading="eager"
              decoding="async"
              class="gallery-photo"
            />
            <span class="frame-index">{{ String(index + 1).padStart(2, '0') }}</span>
          </button>
        </div>
      </div>

      <footer class="gallery-footer-hint" aria-hidden="true">
        <span>SCROLL UNTUK MENJELAJAHI GALERI</span>
      </footer>
    </div>

    <Teleport to="body">
      <div
        v-if="activeLightboxItem"
        class="gallery-lightbox"
        role="dialog"
        aria-modal="true"
        aria-label="Pratinjau foto galeri"
        @click.self="closeLightbox"
      >
        <button type="button" class="lightbox-close" aria-label="Tutup" @click="closeLightbox">
          ×
        </button>
        <button
          type="button"
          class="lightbox-nav lightbox-prev"
          aria-label="Foto sebelumnya"
          @click="stepLightbox(-1)"
        >
          Prev
        </button>
        <div class="lightbox-media-wrap">
          <img
            :src="activeLightboxItem.src"
            :alt="`Foto galeri XI RPL 2 #${(lightboxIndex ?? 0) + 1}`"
            decoding="async"
            class="lightbox-img"
          />
          <span class="lightbox-counter">
            {{ String((lightboxIndex ?? 0) + 1).padStart(2, '0') }} / {{ formattedTotal }}
          </span>
        </div>
        <button
          type="button"
          class="lightbox-nav lightbox-next"
          aria-label="Foto berikutnya"
          @click="stepLightbox(1)"
        >
          Next
        </button>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.gallery-section {
  position: relative;
  isolation: isolate;
  height: 100vh;
  min-height: 620px;
  padding: clamp(4.5rem, 8vh, 5.5rem) 0 1.75rem;
  overflow: hidden;
  background: transparent;
}

.gallery-ambient {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(circle at 18% 25%, rgba(56, 189, 248, 0.1), transparent 42%),
    radial-gradient(circle at 82% 75%, rgba(2, 132, 199, 0.09), transparent 46%);
}

.gallery-shell {
  position: relative;
  z-index: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1.25rem;
}

.gallery-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1.5rem;
}

.gallery-header h2 {
  margin: 0.25rem 0 0;
  font-size: clamp(1.6rem, 3.2vw, 2.5rem);
  color: #ffffff;
}

.gallery-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.5rem;
  min-width: 150px;
}

.gallery-counter {
  font-family: var(--font-mono);
  font-size: 0.9rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.counter-current {
  color: #ffffff;
  font-size: 1.15rem;
}

.counter-sep {
  margin: 0 0.3rem;
}

.gallery-progress-track {
  width: 160px;
  height: 3px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
}

.gallery-progress-fill {
  display: block;
  height: 100%;
  width: 0;
  border-radius: 999px;
  background: linear-gradient(90deg, #0284c7, #38bdf8);
  transition: width 0.08s linear;
}

.gallery-viewport {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  overflow: visible;
}

.gallery-track {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  width: max-content;
  gap: clamp(1rem, 2vw, 1.75rem);
  padding: 0.5rem 0;
  will-change: transform;
}

.gallery-frame {
  position: relative;
  flex: 0 0 auto;
  height: clamp(320px, 56vh, 460px);
  aspect-ratio: 9 / 16;
  padding: 0;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 18px;
  overflow: hidden;
  background: #090b10;
  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.52);
  cursor: zoom-in;
  transition:
    border-color 0.28s ease,
    transform 0.35s ease,
    box-shadow 0.35s ease;
}

.gallery-frame:hover {
  border-color: rgba(56, 189, 248, 0.6);
  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.52);
}

.gallery-photo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}

.gallery-frame:hover .gallery-photo {
  transform: scale(1.06);
}

.frame-index {
  position: absolute;
  left: 0.85rem;
  bottom: 0.85rem;
  padding: 0.28rem 0.62rem;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #e2e8f0;
  pointer-events: none;
}

.gallery-footer-hint {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  letter-spacing: 0.14em;
  color: var(--text-muted);
}

.hint-arrow {
  color: #38bdf8;
  font-size: 0.95rem;
}

.gallery-lightbox {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 1.5rem;
  background: rgba(0, 0, 0, 0.9);
  backdrop-filter: blur(10px);
}

.lightbox-media-wrap {
  position: relative;
  max-width: min(88vw, 1080px);
  max-height: 86vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

.lightbox-img {
  max-width: 100%;
  max-height: 78vh;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  object-fit: contain;
  display: block;
}

.lightbox-counter {
  font-family: var(--font-mono);
  font-size: 0.82rem;
  letter-spacing: 0.12em;
  color: #cbd5e1;
}

.lightbox-close,
.lightbox-nav {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(15, 23, 42, 0.8);
  color: #ffffff;
  font-size: 1.25rem;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.lightbox-close {
  position: fixed;
  top: 1.25rem;
  right: 1.25rem;
  font-size: 1.5rem;
}

.lightbox-close:hover,
.lightbox-nav:hover {
  background: #0284c7;
  border-color: #38bdf8;
}

@media (max-width: 900px) {
  .gallery-section {
    height: auto;
    min-height: 0;
    padding: 3.5rem 0;
  }

  .gallery-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 0.75rem;
  }

  .gallery-meta,
  .gallery-footer-hint {
    display: none;
  }

  .gallery-viewport {
    overflow: visible;
  }

  .gallery-track {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
    width: 100%;
    padding: 0;
  }

  .gallery-frame {
    width: 100%;
    height: auto;
    aspect-ratio: 9 / 16;
    border-radius: 12px;
  }

  .lightbox-nav {
    position: fixed;
    bottom: 1.25rem;
  }

  .lightbox-prev {
    left: 1.25rem;
  }

  .lightbox-next {
    right: 1.25rem;
  }
}
</style>
