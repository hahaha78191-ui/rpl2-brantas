<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import homeroomPhotoX from '@/assets/walikelas/wk10.jpg'
import homeroomPhotoXI from '@/assets/walikelas/wk11.jpeg'
import { homeroomHistory, type HomeroomPeriod } from '@/data/classData'
import { animateOnScroll, useGsapContext } from '@/composables/useGsapAnimations'

const emit = defineEmits<{
  backHome: []
  openMembers: []
}>()

const homeroomRef = ref<HTMLElement | null>(null)
const totalPeriods = homeroomHistory.length
const activeIndex = ref(Math.max(0, homeroomHistory.findIndex((period) => period.isCurrent)))
const activePeriod = computed(() => homeroomHistory[activeIndex.value] ?? homeroomHistory[0])
const getHomeroomPhoto = (grade: HomeroomPeriod['grade']) => {
  if (grade === 'X') return homeroomPhotoX
  if (grade === 'XI') return homeroomPhotoXI
  return null
}
const activePhoto = computed(() => getHomeroomPhoto(activePeriod.value.grade))
const { gsap, ScrollTrigger, initGsap } = useGsapContext(() => homeroomRef.value)
let pinTrigger: ScrollTrigger | null = null

const setActivePeriod = async (index: number) => {
  if (index === activeIndex.value) return
  activeIndex.value = index
  await nextTick()

  gsap.fromTo(
    '.homeroom-portrait-wrap',
    { opacity: 0.45, scale: 0.96, x: -18 },
    { opacity: 1, scale: 1, x: 0, duration: 0.45, ease: 'power3.out', overwrite: 'auto' },
  )
  gsap.fromTo(
    '.homeroom-active-copy',
    { opacity: 0, y: 22 },
    { opacity: 1, y: 0, duration: 0.42, ease: 'power3.out', overwrite: 'auto' },
  )
}

const goToPeriod = (index: number) => {
  if (!pinTrigger) return
  const progress = index / (totalPeriods - 1)
  const targetY = pinTrigger.start + progress * (pinTrigger.end - pinTrigger.start)
  window.scrollTo({ top: targetY, behavior: 'smooth' })
}

onMounted(() => {
  initGsap(() => {
    animateOnScroll('.homeroom-header', '.homeroom-header', { y: 24, duration: 0.55 })

    const mm = gsap.matchMedia()

    mm.add('(min-width: 901px)', () => {
      pinTrigger = ScrollTrigger.create({
        trigger: homeroomRef.value,
        start: 'top top',
        end: () => `+=${window.innerHeight * (totalPeriods - 1)}`,
        pin: true,
        scrub: 0.7,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const index = Math.round(self.progress * (totalPeriods - 1))
          if (index !== activeIndex.value) {
            void setActivePeriod(index)
          }
        },
      })

      return () => {
        pinTrigger = null
      }
    })

    mm.add('(max-width: 900px)', () => {
      animateOnScroll('.mobile-period-card', '.mobile-period-list', { stagger: 0.1 })
    })
  })
})
</script>

<template>
  <section id="wali-kelas" ref="homeroomRef" class="section homeroom-section">
    <div class="container homeroom-container">
      <div class="section-header homeroom-header">
        <div class="homeroom-heading-row">
          <div>
            <span class="section-tag">Perjalanan Kelas</span>
            <h2>Wali Kelas X—XII</h2>
            <p>Guru yang mendampingi perjalanan kami dari kelas X hingga kelas XII.</p>
          </div>
          <div class="homeroom-header-actions">
            <button type="button" class="homeroom-back-btn" @click="emit('backHome')">
              Home
            </button>
            <button type="button" class="homeroom-back-btn homeroom-next-btn" @click="emit('openMembers')">
              Daftar Murid
            </button>
          </div>
        </div>
      </div>

      <div class="homeroom-stage">
        <nav class="period-selector" aria-label="Pilih periode wali kelas">
          <button
            v-for="(period, index) in homeroomHistory"
            :key="period.grade"
            type="button"
            class="period-button"
            :class="{ 'is-active': index === activeIndex, 'is-current': period.isCurrent }"
            :aria-current="index === activeIndex ? 'step' : undefined"
            @click="goToPeriod(index)"
          >
            <span class="period-button-number">0{{ index + 1 }}</span>
            <span>Kelas {{ period.grade }}</span>
          </button>
        </nav>

        <div class="homeroom-portrait-wrap">
          <img
            v-if="activePhoto"
            :src="activePhoto"
            :alt="`Foto wali kelas ${activePeriod.grade}, ${activePeriod.teacher}`"
            class="homeroom-photo"
          />
          <div v-else class="homeroom-photo-placeholder" aria-label="Foto wali kelas belum tersedia">
            <span class="placeholder-label">ARSIP WALI KELAS</span>
            <strong>{{ activePeriod.grade }}</strong>
            <span>Foto belum tersedia</span>
          </div>
          <div class="portrait-shade" aria-hidden="true"></div>
          <span class="portrait-caption">XI RPL 2 · {{ activePeriod.grade }}</span>
        </div>

        <div class="homeroom-active-copy">
          <div class="active-period-meta">
            <span class="active-grade">KELAS {{ activePeriod.grade }}</span>
            <span v-if="activePeriod.isCurrent" class="current-label">SAAT INI</span>
          </div>
          <h3>{{ activePeriod.grade }}</h3>
          <p class="active-teacher-name">
            {{ activePeriod.teacher ?? 'Belum ditentukan' }}
          </p>
          <p class="active-period-description">
            {{
              activePeriod.isCurrent
                ? 'Wali kelas yang mendampingi kami saat ini.'
                : activePeriod.teacher
                  ? 'Bagian dari perjalanan kami di XI RPL 2.'
                  : 'Wali kelas untuk periode ini belum ditentukan.'
            }}
          </p>
          <div class="period-progress" aria-hidden="true">
            <span :style="{ width: `${(activeIndex / (totalPeriods - 1)) * 100}%` }"></span>
          </div>
        </div>
      </div>

      <div class="scroll-hint" aria-hidden="true">
        <span>SCROLL UNTUK MELANJUTKAN</span>
      </div>

      <div class="mobile-period-list">
        <article
          v-for="(period, index) in homeroomHistory"
          :key="period.grade"
          class="card mobile-period-card"
          :class="{ 'is-current': period.isCurrent, 'is-pending': !period.teacher }"
        >
          <div class="mobile-photo-wrap">
            <img
              v-if="getHomeroomPhoto(period.grade)"
              :src="getHomeroomPhoto(period.grade)!"
              :alt="`Foto wali kelas ${period.grade}, ${period.teacher}`"
              class="mobile-homeroom-photo"
            />
            <div v-else class="mobile-photo-placeholder" aria-hidden="true">
              {{ period.grade }}
            </div>
          </div>
          <div class="mobile-period-copy">
            <div class="mobile-period-top">
              <span class="homeroom-index">0{{ index + 1 }} / KELAS {{ period.grade }}</span>
              <span v-if="period.isCurrent" class="current-label">SAAT INI</span>
            </div>
            <h3>{{ period.teacher ?? 'Belum ditentukan' }}</h3>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.homeroom-section {
  height: 100vh;
  min-height: 640px;
  padding: clamp(4.5rem, 9vh, 6.5rem) 0 1.25rem;
  overflow: hidden;
}

.homeroom-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.homeroom-header {
  margin-bottom: 0.5rem;
}

.homeroom-heading-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.homeroom-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.homeroom-back-btn {
  flex: 0 0 auto;
  margin-top: 0.25rem;
  padding: 0.7rem 1rem;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text-primary);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.homeroom-back-btn:hover {
  border-color: rgba(255, 255, 255, 0.36);
  background: var(--surface-hover);
}

.homeroom-next-btn {
  border-color: rgba(56, 189, 248, 0.4);
}

.homeroom-stage {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(150px, 0.55fr) minmax(240px, 0.9fr) minmax(280px, 1fr);
  gap: clamp(1.5rem, 4vw, 4rem);
  align-items: center;
}

.period-selector {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.period-button {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.8rem 0.9rem;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text-muted);
  font: inherit;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.25s ease,
    background-color 0.25s ease,
    color 0.25s ease,
    transform 0.25s ease;
}

.period-button:hover {
  border-color: rgba(255, 255, 255, 0.3);
  color: var(--text-primary);
  transform: translateX(4px);
}

.period-button.is-active {
  border-color: rgba(255, 255, 255, 0.36);
  background: rgba(255, 255, 255, 0.07);
  color: var(--text-primary);
}

.period-button-number {
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 0.75rem;
}

.homeroom-portrait-wrap {
  position: relative;
  height: min(58vh, 510px);
  min-height: 300px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 18px;
  background: #101010;
}

.homeroom-photo,
.homeroom-photo-placeholder {
  width: 100%;
  height: 100%;
}

.homeroom-photo {
  display: block;
  object-fit: cover;
  object-position: center 38%;
}

.homeroom-photo-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  background: linear-gradient(145deg, #171717, #080808);
  color: var(--text-muted);
}

.homeroom-photo-placeholder strong {
  color: rgba(255, 255, 255, 0.82);
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(6rem, 15vw, 10rem);
  line-height: 1;
}

.placeholder-label,
.portrait-caption {
  font-family: var(--font-mono);
  font-size: 0.67rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.portrait-shade {
  position: absolute;
  inset: 45% 0 0;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.72));
  pointer-events: none;
}

.portrait-caption {
  position: absolute;
  right: 1rem;
  bottom: 1rem;
  left: 1rem;
  color: #ffffff;
}

.homeroom-active-copy {
  min-width: 0;
}

.active-period-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.7rem;
  margin-bottom: 0.9rem;
}

.active-grade,
.homeroom-index {
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.homeroom-active-copy h3 {
  margin: 0;
  color: var(--text-primary);
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(5rem, 11vw, 9rem);
  font-weight: 900;
  line-height: 0.95;
}

.active-teacher-name {
  margin: 1rem 0 0;
  color: var(--text-primary);
  font-size: clamp(1.05rem, 1.8vw, 1.4rem);
  font-weight: 700;
  line-height: 1.4;
}

.active-period-description {
  max-width: 28rem;
  margin: 0.7rem 0 1.4rem;
  color: var(--text-muted);
}

.current-label {
  padding: 0.3rem 0.65rem;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.period-progress {
  width: min(100%, 320px);
  height: 3px;
  overflow: hidden;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.16);
}

.period-progress span {
  display: block;
  height: 100%;
  background: rgba(255, 255, 255, 0.76);
  transition: width 0.35s ease;
}

.scroll-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.7rem;
  padding-top: 0.75rem;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.scroll-hint-arrow {
  color: var(--text-primary);
  font-size: 1rem;
}

.mobile-period-list {
  display: none;
}

.mobile-period-card {
  display: grid;
  grid-template-columns: 100px minmax(0, 1fr);
  gap: 1rem;
  align-items: center;
}

.mobile-period-card.is-current {
  border-color: rgba(255, 255, 255, 0.36);
  background: rgba(255, 255, 255, 0.04);
}

.mobile-photo-wrap {
  width: 100%;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border-radius: 8px;
  background: #111820;
}

.mobile-homeroom-photo,
.mobile-photo-placeholder {
  width: 100%;
  height: 100%;
}

.mobile-homeroom-photo {
  display: block;
  object-fit: cover;
  object-position: center 38%;
}

.mobile-photo-placeholder {
  display: grid;
  place-items: center;
  background: linear-gradient(145deg, #171717, #080808);
  color: rgba(255, 255, 255, 0.8);
  font-family: 'Orbitron', var(--font-sans);
  font-size: 2rem;
  font-weight: 900;
}

.mobile-period-copy {
  min-width: 0;
}

.mobile-period-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.mobile-period-copy h3 {
  margin: 0;
  padding-top: 0.5rem;
  color: var(--text-primary);
  font-size: 0.95rem;
  font-weight: 600;
  line-height: 1.35;
}

@media (max-width: 900px) {
  .homeroom-section {
    height: auto;
    min-height: 0;
    padding: 4.5rem 0 3rem;
    overflow: visible;
  }

  .homeroom-container {
    height: auto;
    gap: 1rem;
  }

  .homeroom-stage,
  .scroll-hint {
    display: none;
  }

  .mobile-period-list {
    display: grid;
    gap: 0.85rem;
  }
}
</style>
