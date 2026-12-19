<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import homeroomPhotoXI from '@/assets/walikelas/wk11.jpeg'
import { announcements, classInfo, classOfficers, memories, students } from '@/data/classData'
import { animateOnScroll, isLowEndDevice, useGsapContext } from '@/composables/useGsapAnimations'

const boardRef = ref<HTMLElement | null>(null)
const stageRef = ref<HTMLElement | null>(null)
const portraitRef = ref<HTMLElement | null>(null)
const { gsap, initGsap } = useGsapContext(() => boardRef.value)
const lowEnd = isLowEndDevice()

// Petakan setiap pengurus ke foto asli (Wali Kelas + siswa dari classData)
const officerAbsenMap: Record<string, number[]> = {
  'Ketua Kelas': [26],
  'Wakil Ketua': [14],
  Sekretaris: [36, 34],
  Bendahara: [19],
}

const officerEntries = computed(() =>
  classOfficers.map((officer, index) => {
    const absens = officerAbsenMap[officer.role] ?? []
    const matchedStudents = absens
      .map((absen) => students.find((s) => s.absen === absen))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))

    const isHomeroom = officer.role === 'Wali Kelas'
    const photos = isHomeroom
      ? [{ src: homeroomPhotoXI, alt: officer.name, isPortrait: true }]
      : matchedStudents.map((s) => ({ src: s.photo, alt: s.name, isPortrait: false }))

    return {
      ...officer,
      code: String(index + 1).padStart(2, '0'),
      photos,
      tags: isHomeroom
        ? ['Pembimbing Kelas', classInfo.school]
        : matchedStudents.map((s) => `Absen ${String(s.displayAbsen).padStart(2, '0')} • ${s.nickname}`),
    }
  }),
)

const activeOfficerIdx = ref(0)
const activeOfficer = computed(() => officerEntries.value[activeOfficerIdx.value] ?? officerEntries.value[0])

const selectOfficer = async (index: number) => {
  if (index === activeOfficerIdx.value) {
    // Tetap beri feedback taktil saat diklik ulang
    if (portraitRef.value && !lowEnd) {
      gsap.fromTo(
        portraitRef.value,
        { scale: 0.96, rotation: -1.5 },
        { scale: 1, rotation: 0, duration: 0.55, ease: 'elastic.out(1.1, 0.45)', overwrite: 'auto' },
      )
    }
    return
  }

  activeOfficerIdx.value = index
  await nextTick()

  if (lowEnd) return
  if (stageRef.value) {
    gsap.fromTo(
      stageRef.value.querySelectorAll('.stage-anim'),
      { y: 18, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.42, stagger: 0.05, ease: 'power3.out', overwrite: 'auto' },
    )
  }
  if (portraitRef.value) {
    gsap.fromTo(
      portraitRef.value,
      { scale: 0.92, y: 16, opacity: 0 },
      { scale: 1, y: 0, opacity: 1, duration: 0.55, ease: 'back.out(1.4)', overwrite: 'auto' },
    )
  }
}

// Pointer-tracking 3D tilt untuk stage potret pengurus
let tiltX: gsap.QuickToFunc | null = null
let tiltY: gsap.QuickToFunc | null = null

const onStagePointerMove = (e: PointerEvent) => {
  if (lowEnd || !tiltX || !tiltY || !stageRef.value) return
  const rect = stageRef.value.getBoundingClientRect()
  const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5
  const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5
  tiltX(nx * 14)
  tiltY(-ny * 10)
}

const onStagePointerLeave = () => {
  if (!tiltX || !tiltY) return
  tiltX(0)
  tiltY(0)
}

// Mode tab untuk Papan Pengumuman & Catatan Kenangan
type BoardTab = 'announcements' | 'memories'
const activeTab = ref<BoardTab>('announcements')
const selectedCategory = ref('Semua')
const expandedItemKey = ref<string | null>(announcements[0]?.title ?? null)

const categories = computed(() => {
  const unique = Array.from(new Set(announcements.map((item) => item.category)))
  return ['Semua', ...unique]
})

const filteredAnnouncements = computed(() => {
  if (selectedCategory.value === 'Semua') return announcements
  return announcements.filter((item) => item.category === selectedCategory.value)
})

const toggleExpand = (key: string) => {
  expandedItemKey.value = expandedItemKey.value === key ? null : key
}

watch(activeTab, async (tab) => {
  expandedItemKey.value =
    tab === 'announcements'
      ? (filteredAnnouncements.value[0]?.title ?? null)
      : (memories[0]?.title ?? null)

  await nextTick()
  if (lowEnd) return
  gsap.fromTo(
    '.ledger-row',
    { y: 14, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.36, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,opacity' },
  )
})

watch(selectedCategory, async () => {
  if (activeTab.value !== 'announcements') return
  expandedItemKey.value = filteredAnnouncements.value[0]?.title ?? null
  await nextTick()
  if (lowEnd) return
  gsap.fromTo(
    '.ledger-row',
    { x: -10, opacity: 0 },
    { x: 0, opacity: 1, duration: 0.3, stagger: 0.04, ease: 'power2.out', clearProps: 'transform,opacity' },
  )
})

onMounted(() => {
  initGsap(() => {
    animateOnScroll('.roster-row', '.roster-list', { stagger: 0.06, y: 18 })

    if (lowEnd) return

    // 1. Header Line-Draw & Outline-to-Fill (Scrub)
    const headTl = gsap.timeline({
      scrollTrigger: {
        trigger: '.board-editorial-head',
        start: 'top 88%',
        end: 'top 35%',
        scrub: 0.45,
      },
    })

    headTl
      .fromTo(
        '.head-meta-line-rule',
        { scaleX: 0 },
        { scaleX: 1, transformOrigin: 'left center', ease: 'none' },
        0,
      )
      .fromTo(
        '.title-fill-layer',
        { clipPath: 'inset(0 100% 0 0)' },
        { clipPath: 'inset(0 0% 0 0)', ease: 'none' },
        0.1,
      )

    // 2. Parallax Depth pada Stage Potret & Angka Raksasa (Scrub)
    const stageParallaxTl = gsap.timeline({
      scrollTrigger: {
        trigger: '.structure-split',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.4,
      },
    })

    stageParallaxTl
      .fromTo('.stage-bg-code', { y: -32 }, { y: 32, ease: 'none' }, 0)
      .fromTo('.stage-portrait-parallax', { y: 18 }, { y: -18, ease: 'none' }, 0)

    // 4. Staggered Hairline & Row Cascade pada Ledger Buletin
    const ledgerTl = gsap.timeline({
      scrollTrigger: {
        trigger: '.ledger-section',
        start: 'top 82%',
        once: true,
      },
    })

    ledgerTl
      .fromTo(
        '.ledger-hairline',
        { scaleX: 0 },
        {
          scaleX: 1,
          transformOrigin: 'left center',
          duration: 0.55,
          stagger: 0.07,
          ease: 'power3.out',
        },
        0,
      )
      .fromTo(
        '.ledger-row .ledger-trigger',
        { y: 16, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          stagger: 0.07,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        },
        0.08,
      )

    if (portraitRef.value) {
      tiltX = gsap.quickTo(portraitRef.value, 'x', { duration: 0.45, ease: 'power3.out' })
      tiltY = gsap.quickTo(portraitRef.value, 'y', { duration: 0.45, ease: 'power3.out' })
    }
  })
})
</script>

<template>
  <section id="info-kelas" ref="boardRef" class="section class-board-section">
    <div class="container">
      <!-- Editorial Header -->
      <header class="board-editorial-head">
        <div class="head-meta-line">
          <span class="head-index">02 / STRUKTUR &amp; BULETIN</span>
          <span class="head-year">{{ classInfo.academicYear }}</span>
          <span class="head-meta-line-rule" aria-hidden="true"></span>
        </div>
        <h2 class="board-title">
          PENGURUS &amp;
          <span class="title-outline-wrap">
            <span class="title-outline">CATATAN KELAS</span>
            <span class="title-fill-layer" aria-hidden="true">CATATAN KELAS</span>
          </span>
        </h2>
        <p class="board-lead">
          Pilih salah satu pengurus untuk melihat profil singkat, atau telusuri agenda dan arsip
          momen {{ classInfo.name }}.
        </p>
      </header>

      <!-- Bagian 1: Struktur Pengurus Interaktif (Editorial Split) -->
      <div class="structure-split">
        <div class="roster-list" role="listbox" aria-label="Daftar Pengurus Kelas">
          <button
            v-for="(officer, idx) in officerEntries"
            :key="officer.role"
            type="button"
            role="option"
            :aria-selected="activeOfficerIdx === idx"
            class="roster-row"
            :class="{ 'is-active': activeOfficerIdx === idx }"
            @mouseenter="selectOfficer(idx)"
            @click="selectOfficer(idx)"
          >
            <span class="roster-code">{{ officer.code }}</span>
            <div class="roster-info">
              <span class="roster-role">{{ officer.role }}</span>
              <strong class="roster-name">{{ officer.name }}</strong>
            </div>
            <span class="roster-arrow" aria-hidden="true">→</span>
          </button>
        </div>

        <aside
          v-if="activeOfficer"
          ref="stageRef"
          class="officer-stage"
          @pointermove="onStagePointerMove"
          @pointerleave="onStagePointerLeave"
        >
          <div class="stage-bg-code stage-anim" aria-hidden="true">{{ activeOfficer.code }}</div>

          <div class="stage-top stage-anim">
            <span class="stage-role-label">{{ activeOfficer.role }}</span>
            <span class="stage-initials">{{ activeOfficer.initials }}</span>
          </div>

          <div class="stage-portrait-parallax">
            <div
              ref="portraitRef"
              class="stage-portrait-wrap"
              :class="{ 'is-duo': activeOfficer.photos.length > 1 }"
            >
              <div
                v-for="photo in activeOfficer.photos"
                :key="photo.alt"
                class="stage-photo-frame"
                :class="{ 'is-full-photo': photo.isPortrait }"
              >
                <img :src="photo.src" :alt="photo.alt" class="stage-photo" loading="lazy" />
              </div>
            </div>
          </div>

          <div class="stage-bottom stage-anim">
            <h3 class="stage-name">{{ activeOfficer.name }}</h3>
            <div class="stage-tags">
              <span v-for="tag in activeOfficer.tags" :key="tag" class="stage-tag">
                {{ tag }}
              </span>
            </div>
          </div>
        </aside>
      </div>

      <!-- Bagian 2: Buletin Pengumuman & Arsip Kenangan (Interactive Editorial Ledger) -->
      <div class="ledger-section">
        <div class="ledger-toolbar">
          <div class="ledger-tabs" role="tablist" aria-label="Pilih Buletin Kelas">
            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'announcements'"
              class="ledger-tab"
              :class="{ 'is-active': activeTab === 'announcements' }"
              @click="activeTab = 'announcements'"
            >
              <span class="tab-num">01</span>
              <span>Pengumuman</span>
              <span class="tab-count">({{ announcements.length }})</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'memories'"
              class="ledger-tab"
              :class="{ 'is-active': activeTab === 'memories' }"
              @click="activeTab = 'memories'"
            >
              <span class="tab-num">02</span>
              <span>Catatan Kenangan</span>
              <span class="tab-count">({{ memories.length }})</span>
            </button>
          </div>

          <div
            v-if="activeTab === 'announcements'"
            class="ledger-filters"
            role="group"
            aria-label="Filter kategori pengumuman"
          >
            <button
              v-for="cat in categories"
              :key="cat"
              type="button"
              class="ledger-filter-btn"
              :class="{ 'is-active': selectedCategory === cat }"
              @click="selectedCategory = cat"
            >
              {{ cat }}
            </button>
          </div>
        </div>

        <!-- Daftar Pengumuman -->
        <div v-if="activeTab === 'announcements'" class="ledger-list">
          <article
            v-for="(item, idx) in filteredAnnouncements"
            :key="item.title"
            class="ledger-row"
            :class="{ 'is-open': expandedItemKey === item.title }"
          >
            <span class="ledger-hairline" aria-hidden="true"></span>
            <button
              type="button"
              class="ledger-trigger"
              :aria-expanded="expandedItemKey === item.title"
              @click="toggleExpand(item.title)"
            >
              <span class="ledger-idx">{{ String(idx + 1).padStart(2, '0') }}</span>
              <span class="ledger-cat">{{ item.category }}</span>
              <strong class="ledger-heading">{{ item.title }}</strong>
              <span class="ledger-date">{{ item.date }}</span>
              <span class="ledger-plus" aria-hidden="true">
                {{ expandedItemKey === item.title ? '−' : '+' }}
              </span>
            </button>
            <div v-show="expandedItemKey === item.title" class="ledger-body">
              <p>{{ item.description }}</p>
            </div>
          </article>
        </div>

        <!-- Daftar Kenangan -->
        <div v-else class="ledger-list">
          <article
            v-for="(memory, idx) in memories"
            :key="memory.title"
            class="ledger-row"
            :class="{ 'is-open': expandedItemKey === memory.title }"
          >
            <span class="ledger-hairline" aria-hidden="true"></span>
            <button
              type="button"
              class="ledger-trigger"
              :aria-expanded="expandedItemKey === memory.title"
              @click="toggleExpand(memory.title)"
            >
              <span class="ledger-idx">{{ String(idx + 1).padStart(2, '0') }}</span>
              <span class="ledger-cat">MEMORI</span>
              <strong class="ledger-heading">{{ memory.title }}</strong>
              <span class="ledger-date">{{ memory.date }}</span>
              <span class="ledger-plus" aria-hidden="true">
                {{ expandedItemKey === memory.title ? '−' : '+' }}
              </span>
            </button>
            <div v-show="expandedItemKey === memory.title" class="ledger-body">
              <p>{{ memory.story }}</p>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.class-board-section {
  position: relative;
  padding: 5.5rem 0;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

/* Header Editorial */
.board-editorial-head {
  margin-bottom: 3rem;
}

.head-meta-line {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 0.75rem;
  margin-bottom: 1.25rem;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.head-meta-line-rule {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: rgba(255, 255, 255, 0.28);
  will-change: transform;
}

.board-title {
  margin: 0;
  font-size: clamp(2rem, 4.4vw, 3.35rem);
  font-weight: 900;
  line-height: 1.02;
  letter-spacing: -0.03em;
  color: #ffffff;
}

.title-outline-wrap {
  position: relative;
  display: inline-block;
}

.title-outline {
  color: transparent;
  -webkit-text-stroke: 1.25px rgba(255, 255, 255, 0.78);
}

.title-fill-layer {
  position: absolute;
  inset: 0;
  color: #ffffff;
  pointer-events: none;
  user-select: none;
  will-change: clip-path;
}

.board-lead {
  margin: 0.9rem 0 0;
  max-width: 58ch;
  color: var(--text-muted);
  font-size: 0.96rem;
}

/* Split Struktur Pengurus */
.structure-split {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 2rem;
  align-items: stretch;
}

.roster-list {
  display: flex;
  flex-direction: column;
  border-top: 1px solid rgba(255, 255, 255, 0.18);
}

.roster-row {
  position: relative;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 28px;
  align-items: center;
  gap: 1rem;
  width: 100%;
  padding: 1.15rem 0.75rem;
  border: none;
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
  background: transparent;
  color: inherit;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition:
    background-color 0.22s ease,
    padding-left 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.roster-row::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: #ffffff;
  transform: scaleY(0);
  transform-origin: center;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.roster-row:hover,
.roster-row.is-active {
  background: rgba(255, 255, 255, 0.05);
  padding-left: 1.15rem;
}

.roster-row.is-active::before {
  transform: scaleY(1);
}

.roster-code {
  font-family: var(--font-mono);
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-muted);
  transition: color 0.2s ease;
}

.roster-row.is-active .roster-code {
  color: #ffffff;
}

.roster-info {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
}

.roster-role {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.roster-name {
  font-size: clamp(1.05rem, 1.8vw, 1.32rem);
  font-weight: 700;
  color: rgba(255, 255, 255, 0.72);
  transition: color 0.2s ease;
}

.roster-row:hover .roster-name,
.roster-row.is-active .roster-name {
  color: #ffffff;
}

.roster-arrow {
  font-size: 1.1rem;
  color: var(--text-muted);
  opacity: 0;
  transform: translateX(-8px);
  transition:
    opacity 0.22s ease,
    transform 0.25s cubic-bezier(0.22, 1, 0.36, 1),
    color 0.2s ease;
}

.roster-row:hover .roster-arrow,
.roster-row.is-active .roster-arrow {
  opacity: 1;
  transform: translateX(0);
  color: #ffffff;
}

/* Stage Potret Pengurus */
.officer-stage {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 390px;
  padding: 1.35rem;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: #070709;
  overflow: hidden;
}

.stage-bg-code {
  position: absolute;
  right: 0.6rem;
  top: 0.2rem;
  font-size: 7.5rem;
  font-weight: 900;
  line-height: 0.85;
  letter-spacing: -0.05em;
  color: rgba(255, 255, 255, 0.045);
  pointer-events: none;
  user-select: none;
}

.stage-top {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stage-role-label {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #ffffff;
  border-bottom: 1px solid rgba(255, 255, 255, 0.35);
  padding-bottom: 0.2rem;
}

.stage-initials {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  padding: 0.2rem 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: var(--text-muted);
}

.stage-portrait-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: center;
  align-items: flex-end;
  gap: 0.6rem;
  height: 230px;
  margin: 0.75rem 0;
  will-change: transform;
}

.stage-photo-frame {
  height: 100%;
  flex: 1;
  max-width: 210px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
}

.stage-portrait-wrap.is-duo .stage-photo-frame {
  max-width: 155px;
}

.stage-photo {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center bottom;
  filter: drop-shadow(0 16px 24px rgba(0, 0, 0, 0.75));
}

.stage-photo-frame.is-full-photo .stage-photo {
  object-fit: cover;
  object-position: center top;
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.stage-bottom {
  position: relative;
  z-index: 2;
  border-top: 1px solid rgba(255, 255, 255, 0.16);
  padding-top: 0.9rem;
}

.stage-name {
  margin: 0 0 0.45rem;
  font-size: 1.18rem;
  font-weight: 800;
  color: #ffffff;
}

.stage-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.stage-tag {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--text-muted);
  padding: 0.18rem 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.16);
}

/* Ledger Buletin (Pengumuman & Kenangan) */
.ledger-section {
  margin-top: 4rem;
}

.ledger-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.22);
  padding-bottom: 0.9rem;
}

.ledger-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem;
}

.ledger-tab {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 0.45rem;
  padding: 0.25rem 0;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-family: inherit;
  font-size: 1.05rem;
  font-weight: 700;
  cursor: pointer;
  transition: color 0.2s ease;
}

.ledger-tab::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -0.95rem;
  height: 2px;
  background: #ffffff;
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.ledger-tab:hover,
.ledger-tab.is-active {
  color: #ffffff;
}

.ledger-tab.is-active::after {
  transform: scaleX(1);
}

.tab-num,
.tab-count {
  font-family: var(--font-mono);
  font-size: 0.76rem;
  color: var(--text-muted);
}

.ledger-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.ledger-filter-btn {
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: transparent;
  color: var(--text-muted);
  padding: 0.28rem 0.72rem;
  font-family: var(--font-mono);
  font-size: 0.74rem;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.ledger-filter-btn:hover {
  border-color: rgba(255, 255, 255, 0.45);
  color: #ffffff;
}

.ledger-filter-btn.is-active {
  background: #ffffff;
  border-color: #ffffff;
  color: #000000;
  font-weight: 700;
}

.ledger-list {
  display: flex;
  flex-direction: column;
}

.ledger-row {
  position: relative;
  transition: background-color 0.2s ease;
}

.ledger-hairline {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: rgba(255, 255, 255, 0.16);
  pointer-events: none;
  will-change: transform;
}

.ledger-row.is-open {
  background: rgba(255, 255, 255, 0.035);
}

.ledger-trigger {
  width: 100%;
  display: grid;
  grid-template-columns: 36px 96px minmax(0, 1fr) auto 28px;
  align-items: center;
  gap: 1rem;
  padding: 1.15rem 0.6rem;
  border: none;
  background: transparent;
  color: inherit;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  transition: padding-left 0.22s ease;
}

.ledger-trigger:hover {
  padding-left: 1rem;
}

.ledger-idx {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  color: var(--text-muted);
}

.ledger-cat {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #ffffff;
  padding: 0.18rem 0.45rem;
  border: 1px solid rgba(255, 255, 255, 0.24);
  text-align: center;
}

.ledger-heading {
  font-size: 1.02rem;
  font-weight: 700;
  color: #ffffff;
}

.ledger-date {
  font-family: var(--font-mono);
  font-size: 0.78rem;
  color: var(--text-muted);
}

.ledger-plus {
  font-family: var(--font-mono);
  font-size: 1.15rem;
  text-align: right;
  color: var(--text-muted);
}

.ledger-row.is-open .ledger-plus {
  color: #ffffff;
}

.ledger-body {
  padding: 0 0.6rem 1.25rem calc(36px + 96px + 2rem);
}

.ledger-body p {
  margin: 0;
  max-width: 68ch;
  color: var(--text-muted);
  font-size: 0.94rem;
  line-height: 1.65;
}

@media (max-width: 900px) {
  .class-board-section {
    padding: 3.25rem 0;
  }

  .board-editorial-head {
    margin-bottom: 1.5rem;
  }

  .structure-split {
    grid-template-columns: 1fr;
    gap: 0.9rem;
  }

  .officer-stage {
    order: -1;
    min-height: 290px;
    padding: 1rem;
  }

  .stage-bg-code {
    font-size: 4.5rem;
  }

  .roster-list {
    display: flex;
    flex-direction: row;
    gap: 0.5rem;
    border-top: none;
    overflow-x: auto;
    padding: 0.15rem 0 0.45rem;
    scroll-snap-type: x proximity;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }

  .roster-list::-webkit-scrollbar {
    display: none;
  }

  .roster-row {
    flex: 0 0 auto;
    width: auto;
    min-width: 148px;
    min-height: 52px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15rem;
    padding: 0.6rem 0.85rem;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(255, 255, 255, 0.03);
    scroll-snap-align: start;
  }

  .roster-row::before,
  .roster-arrow {
    display: none;
  }

  .roster-row:hover,
  .roster-row.is-active {
    padding-left: 0.85rem;
  }

  .roster-row.is-active {
    background: #ffffff;
    border-color: #ffffff;
    color: #000000;
  }

  .roster-row.is-active .roster-code,
  .roster-row.is-active .roster-role,
  .roster-row.is-active .roster-name {
    color: #000000;
  }

  .roster-code {
    font-size: 0.68rem;
  }

  .roster-role {
    font-size: 0.66rem;
  }

  .roster-name {
    font-size: 0.86rem;
    white-space: nowrap;
  }

  .ledger-section {
    margin-top: 2.25rem;
  }

  .ledger-toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: 0.75rem;
    padding-bottom: 0.7rem;
  }

  .ledger-tabs {
    gap: 1.15rem;
  }

  .ledger-tab {
    min-height: 44px;
    font-size: 0.94rem;
  }

  .ledger-tab::after {
    bottom: -2px;
  }

  .ledger-filters {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 0.2rem;
    scrollbar-width: none;
  }

  .ledger-filters::-webkit-scrollbar {
    display: none;
  }

  .ledger-filter-btn {
    flex: 0 0 auto;
    min-height: 36px;
    padding: 0 0.75rem;
    white-space: nowrap;
  }

  .ledger-trigger {
    grid-template-columns: 30px minmax(0, 1fr) 24px;
    gap: 0.6rem;
    min-height: 52px;
    padding: 0.85rem 0.25rem;
  }

  .ledger-trigger:hover {
    padding-left: 0.25rem;
  }

  .ledger-cat,
  .ledger-date {
    display: none;
  }

  .ledger-body {
    padding: 0 0.25rem 1rem calc(30px + 0.6rem);
  }
}
</style>
