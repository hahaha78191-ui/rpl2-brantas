<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { students } from '@/data/classData'
import { isLowEndDevice, useGsapContext } from '@/composables/useGsapAnimations'

const emit = defineEmits<{
  backHome: []
  openMembers: []
}>()

const squadRef = ref<HTMLElement | null>(null)
const { gsap, initGsap } = useGsapContext(() => squadRef.value)

type RosterDivisionId = 'ml' | 'ff' | 'wtws'

interface RosterEntry {
  absen: number
  label: string
  role: string
}

interface RosterDivision {
  id: RosterDivisionId
  code: string
  name: string
  tagline: string
  entries: RosterEntry[]
}

const divisions: RosterDivision[] = [
  {
    id: 'ml',
    code: 'ML',
    name: 'Mobile Legends',
    tagline: '5v5 Land of Dawn Unit',
    entries: [
      { absen: 1, label: 'AFA', role: 'ROAM' },
      { absen: 11, label: 'CRYXX', role: 'JUNGLER · GOLD · ROAM' },
      { absen: 2, label: 'XYLINK', role: 'ALL ROLE' },
      { absen: 18, label: 'XYRENN', role: 'JUNGLER · ROAM · EXP · GOLD' },
      { absen: 15, label: 'NAHIKO', role: 'GOLD · JUNGLER · ROAM' },
      { absen: 36, label: 'AOZORA WILLY', role: 'MID LANE · JUNGLER · GOLD LANE' },
      { absen: 27, label: 'MDMK', role: 'ROAM · MID' },
      { absen: 7, label: 'ARKAN', role: 'ALL ROLE' },
      { absen: 14, label: 'DHILZZ', role: 'EXP · JUNGLER' },
    ],
  },
  {
    id: 'ff',
    code: 'FF',
    name: 'Free Fire',
    tagline: 'Battle Royale Booyah Unit',
    entries: [
      { absen: 36, label: 'WIBI', role: 'SNIPER' },
      { absen: 7, label: 'ARKAN', role: 'RUSHER' },
      { absen: 17, label: 'GRENDOT', role: 'SUPPORT' },
      { absen: 8, label: 'AUL NIZHUMI', role: 'RUSHER' },
      { absen: 32, label: 'KINK AAN', role: 'BOOMBER' },
    ],
  },
  {
    id: 'wtws',
    code: 'WT / WS',
    name: 'WT / WS',
    tagline: 'Special Division Roster',
    entries: [
      { absen: 5, label: 'ANANDITA', role: 'STRATEGIST · ABSEN 05' },
      { absen: 20, label: 'INDI', role: 'ANALYST · ABSEN 20' },
      { absen: 31, label: 'OLIVIA', role: 'GUARDIAN · ABSEN 31' },
    ],
  },
]

const selectedDivisionId = ref<RosterDivisionId | null>(null)

const activeDivision = computed(
  () => divisions.find((division) => division.id === selectedDivisionId.value) ?? null,
)

const divisionPreviews = computed(() =>
  divisions.map((division) => ({
    ...division,
    previewNames: division.entries.slice(0, 4).map((entry) => entry.label),
    extraCount: Math.max(0, division.entries.length - 4),
  })),
)

const rosterCards = computed(() => {
  if (!activeDivision.value) return []
  return activeDivision.value.entries
    .map((entry) => {
      const student = students.find((s) => s.absen === entry.absen)
      if (!student) return null
      return {
        ...entry,
        roles: entry.role.split(' · ').map((part) => part.trim()),
        absenCode: String(entry.absen).padStart(2, '0'),
        student,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
})

const shouldReduceMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const animateHeaderSwap = () => {
  if (shouldReduceMotion()) return
  const lowEnd = isLowEndDevice()
  gsap.killTweensOf('.roster-header-dynamic')
  gsap.fromTo(
    '.roster-header-dynamic',
    { y: lowEnd ? 6 : 12, opacity: 0 },
    {
      y: 0,
      opacity: 1,
      duration: lowEnd ? 0.22 : 0.34,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    },
  )
}

const animateDivisionCards = () => {
  if (shouldReduceMotion()) return
  const lowEnd = isLowEndDevice()
  gsap.killTweensOf('.division-choice-card')
  gsap.fromTo(
    '.division-choice-card',
    { y: lowEnd ? 12 : 24, scale: lowEnd ? 1 : 0.98, opacity: 0 },
    {
      y: 0,
      scale: 1,
      opacity: 1,
      duration: lowEnd ? 0.28 : 0.44,
      stagger: lowEnd ? 0.035 : 0.06,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    },
  )
}

const animateRosterCards = () => {
  if (shouldReduceMotion()) return
  const lowEnd = isLowEndDevice()
  gsap.killTweensOf('.roster-card')
  gsap.fromTo(
    '.roster-card',
    { y: lowEnd ? 14 : 24, scale: lowEnd ? 1 : 0.97, opacity: 0 },
    {
      y: 0,
      scale: 1,
      opacity: 1,
      duration: lowEnd ? 0.26 : 0.42,
      stagger: lowEnd ? 0.03 : 0.045,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    },
  )
}

const selectDivision = async (id: RosterDivisionId) => {
  if (selectedDivisionId.value === id) return
  selectedDivisionId.value = id
  await nextTick()
  animateHeaderSwap()
  animateRosterCards()
}

const backToDivisions = async () => {
  if (!selectedDivisionId.value) return
  selectedDivisionId.value = null
  await nextTick()
  animateHeaderSwap()
  animateDivisionCards()
}

const handleTabKeydown = (event: KeyboardEvent, currentIndex: number) => {
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  event.preventDefault()
  const delta = event.key === 'ArrowRight' ? 1 : -1
  const nextIndex = (currentIndex + delta + divisions.length) % divisions.length
  const nextDivision = divisions[nextIndex]
  if (!nextDivision) return
  selectDivision(nextDivision.id)
  nextTick(() => {
    const tabEl = squadRef.value?.querySelector<HTMLButtonElement>(
      `#tab-${nextDivision.id}`,
    )
    tabEl?.focus()
  })
}

onMounted(() => {
  initGsap(() => {
    if (shouldReduceMotion()) return
    const lowEnd = isLowEndDevice()
    gsap.fromTo(
      '.roster-header',
      { y: lowEnd ? 10 : 18, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: lowEnd ? 0.26 : 0.42,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      },
    )
    animateDivisionCards()
  })
})
</script>

<template>
  <section ref="squadRef" class="roster-page" aria-labelledby="roster-title">
    <div class="roster-broadcast-rule" aria-hidden="true"></div>

    <div class="container roster-container">
      <header class="roster-header">
        <div class="roster-top-bar">
          <button type="button" class="roster-btn-back" @click="emit('backHome')">
            Kembali ke Home
          </button>
          <button
            v-if="activeDivision"
            type="button"
            class="roster-btn-back"
            @click="backToDivisions"
          >
            Pilih Divisi
          </button>
          <button type="button" class="roster-btn-members" @click="emit('openMembers')">
            Semua Anggota
          </button>
        </div>

        <p class="roster-kicker">HUDA ESPORT · XI RPL 2</p>

        <div class="roster-header-dynamic">
          <h1 id="roster-title" class="roster-title">
            {{ activeDivision ? `ROSTER ${activeDivision.code}` : 'HUDA ESPORT' }}
          </h1>
          <p v-if="activeDivision" class="roster-subtitle">
            {{ activeDivision.name }} · {{ activeDivision.tagline }}
          </p>
          <p v-else class="roster-subtitle">
            Pilih divisi roster Huda Esport untuk melihat susunan pemain.
          </p>
        </div>

        <div
          v-if="activeDivision"
          class="roster-tabs"
          role="tablist"
          aria-label="Pilih divisi roster Huda Esport"
        >
          <button
            v-for="(division, index) in divisions"
            :id="`tab-${division.id}`"
            :key="division.id"
            type="button"
            role="tab"
            :aria-selected="division.id === selectedDivisionId"
            :aria-controls="`panel-${division.id}`"
            :tabindex="division.id === selectedDivisionId ? 0 : -1"
            class="roster-tab"
            :class="{ 'is-active': division.id === selectedDivisionId }"
            @click="selectDivision(division.id)"
            @keydown="handleTabKeydown($event, index)"
          >
            {{ division.code }}
          </button>
        </div>
      </header>

      <div v-if="!activeDivision" class="division-choice-grid">
        <button
          v-for="division in divisionPreviews"
          :key="division.id"
          type="button"
          class="division-choice-card"
          @click="selectDivision(division.id)"
        >
          <span class="division-choice-watermark" aria-hidden="true">{{ division.code }}</span>

          <div class="division-choice-top">
            <span class="division-choice-badge">DIVISI · {{ division.entries.length }} PLAYER</span>
          </div>

          <span class="division-choice-code">{{ division.code }}</span>
          <span class="division-choice-name">{{ division.name }}</span>
          <span class="division-choice-tagline">{{ division.tagline }}</span>

          <div class="division-preview-strip" aria-hidden="true">
            <span
              v-for="playerName in division.previewNames"
              :key="playerName"
              class="division-preview-tag"
            >
              {{ playerName }}
            </span>
            <span v-if="division.extraCount > 0" class="division-preview-more">
              +{{ division.extraCount }}
            </span>
          </div>

          <span class="division-choice-cta">Buka Roster</span>
        </button>
      </div>

      <div
        v-else
        :id="`panel-${activeDivision.id}`"
        role="tabpanel"
        :aria-labelledby="`tab-${activeDivision.id}`"
      >
        <div v-if="rosterCards.length === 0" class="roster-empty">
          <p class="roster-empty-title">Belum ada pemain terdaftar pada divisi ini.</p>
          <button type="button" class="roster-btn-back" @click="backToDivisions">
            Kembali ke Daftar Divisi
          </button>
        </div>

        <div v-else class="roster-grid">
          <article
            v-for="item in rosterCards"
            :key="`${selectedDivisionId}-${item.absen}`"
            class="roster-card"
          >
            <div class="roster-photo-box">
              <span class="roster-absen-tag">#{{ item.absenCode }}</span>
              <img
                :src="item.student.photo"
                :alt="`${item.label} (${item.student.name})`"
                width="400"
                height="420"
                loading="eager"
                decoding="async"
                class="roster-photo"
              />
              <div class="roster-photo-scrim" aria-hidden="true"></div>
            </div>

            <div class="roster-nameplate">
              <span class="roster-name">{{ item.label }}</span>
            </div>

            <div class="roster-roles">
              <span v-for="roleItem in item.roles" :key="roleItem" class="roster-role-chip">
                {{ roleItem }}
              </span>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.roster-page {
  position: relative;
  min-height: 100vh;
  padding: 6.5rem 0 5rem;
  background-color: transparent;
  color: var(--text-primary);
  overflow-x: clip;
}

.roster-broadcast-rule {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: min(92vw, 760px);
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(56, 189, 248, 0.5) 50%,
    transparent 100%
  );
  pointer-events: none;
}

.roster-container {
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
}

.roster-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 0.75rem;
}

.roster-header-dynamic {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}

.roster-top-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}

.roster-btn-back,
.roster-btn-members {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0.6rem 1.25rem;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
  transition:
    transform 0.2s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.roster-btn-back {
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-primary);
}

.roster-btn-back:hover {
  border-color: rgba(255, 255, 255, 0.42);
  background: var(--surface-hover);
  transform: translateY(-2px);
}

.roster-btn-back:active {
  transform: translateY(0);
}

.roster-btn-members {
  background: linear-gradient(135deg, #0369a1, var(--accent));
  border: 1px solid rgba(56, 189, 248, 0.5);
  color: #ffffff;
}

.roster-btn-members:hover {
  background: linear-gradient(135deg, var(--accent), #0369a1);
  border-color: var(--accent-secondary);
  transform: translateY(-2px);
}

.roster-btn-members:active {
  transform: translateY(0);
}

.roster-btn-back:focus-visible,
.roster-btn-members:focus-visible,
.roster-tab:focus-visible,
.division-choice-card:focus-visible {
  outline: 2px solid var(--accent-secondary);
  outline-offset: 3px;
}

.roster-kicker {
  margin: 0;
  color: var(--accent-secondary);
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.18em;
}

.roster-title {
  margin: 0;
  color: var(--text-primary);
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(2.4rem, 6vw, 4.25rem);
  font-weight: 900;
  letter-spacing: 0.06em;
  line-height: 1.04;
}

.roster-subtitle {
  margin: 0.2rem 0 0;
  color: var(--text-muted);
  font-size: 0.96rem;
  max-width: 52ch;
}

.roster-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.45rem;
  margin-top: 0.65rem;
  padding: 0.35rem;
  border-radius: 10px;
  background: var(--surface);
  border: 1px solid var(--border);
}

.roster-tab {
  min-height: 44px;
  padding: 0.5rem 1.3rem;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-family: 'Orbitron', var(--font-sans);
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.roster-tab:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.06);
}

.roster-tab.is-active {
  background: linear-gradient(135deg, #0369a1, var(--accent));
  border-color: rgba(56, 189, 248, 0.55);
  color: #ffffff;
}

.division-choice-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.5rem;
  margin-top: 0.5rem;
}

.division-choice-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 0.55rem;
  padding: 1.85rem 1.65rem;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(11, 11, 11, 0.96) 0%, rgba(2, 132, 199, 0.12) 100%);
  border: 1.5px solid var(--border);
  box-shadow: 5px 6px 0 var(--accent);
  color: var(--text-primary);
  cursor: pointer;
  transition:
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
    border-color 0.22s ease,
    box-shadow 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.division-choice-card:hover {
  transform: translateY(-4px);
  border-color: var(--accent-secondary);
  box-shadow: 7px 8px 0 var(--accent-secondary);
}

.division-choice-card:active {
  transform: translateY(-1px);
  box-shadow: 4px 5px 0 var(--accent-secondary);
}

.division-choice-watermark {
  position: absolute;
  top: 0.75rem;
  right: 1rem;
  font-family: 'Orbitron', var(--font-sans);
  font-size: 2.8rem;
  font-weight: 900;
  line-height: 1;
  letter-spacing: 0.04em;
  color: rgba(56, 189, 248, 0.08);
  pointer-events: none;
  user-select: none;
}

.division-choice-top {
  display: flex;
  align-items: center;
  width: 100%;
}

.division-choice-badge {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--accent-secondary);
}

.division-choice-code {
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(2rem, 4vw, 2.75rem);
  font-weight: 900;
  letter-spacing: 0.06em;
  line-height: 1.05;
  color: var(--text-primary);
}

.division-choice-name {
  font-size: 1.08rem;
  font-weight: 700;
  color: var(--text-primary);
}

.division-choice-tagline {
  font-size: 0.88rem;
  color: var(--text-muted);
}

.division-preview-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.45rem;
}

.division-preview-tag,
.division-preview-more {
  padding: 0.22rem 0.5rem;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--text-primary);
}

.division-preview-more {
  color: var(--accent-secondary);
  border-color: rgba(56, 189, 248, 0.3);
}

.division-choice-cta {
  margin-top: auto;
  padding-top: 0.9rem;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent-secondary);
  transition: transform 0.2s ease;
}

.division-choice-card:hover .division-choice-cta {
  transform: translateX(3px);
}

.roster-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  padding: 3rem 1.5rem;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface);
  text-align: center;
}

.roster-empty-title {
  margin: 0;
  color: var(--text-muted);
  font-size: 0.95rem;
}

.roster-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2.25rem 1.75rem;
}

.roster-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.roster-photo-box {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1.05;
  background: linear-gradient(180deg, rgba(11, 11, 11, 0.82) 0%, rgba(2, 132, 199, 0.2) 100%);
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  transition:
    border-color 0.25s ease,
    transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.roster-card:hover .roster-photo-box {
  border-color: rgba(56, 189, 248, 0.55);
  transform: translateY(-3px);
}

.roster-absen-tag {
  position: absolute;
  top: 0.65rem;
  left: 0.65rem;
  z-index: 2;
  padding: 0.2rem 0.5rem;
  border-radius: 5px;
  background: rgba(11, 11, 11, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: var(--accent-secondary);
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.roster-photo {
  width: 92%;
  height: 94%;
  object-fit: cover;
  object-position: top center;
  transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
}

.roster-card:hover .roster-photo {
  transform: scale(1.045);
}

.roster-photo-scrim {
  position: absolute;
  inset: auto 0 0 0;
  height: 28%;
  background: linear-gradient(180deg, transparent 0%, rgba(0, 0, 0, 0.55) 100%);
  pointer-events: none;
}

.roster-nameplate {
  position: relative;
  z-index: 2;
  width: 84%;
  margin-top: -1.35rem;
  padding: 0.55rem 0.75rem;
  background: var(--surface);
  border: 1.5px solid rgba(56, 189, 248, 0.65);
  border-radius: 10px;
  box-shadow: 4px 5px 0 var(--accent);
  transition:
    border-color 0.25s ease,
    box-shadow 0.25s cubic-bezier(0.22, 1, 0.36, 1),
    transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}

.roster-card:hover .roster-nameplate {
  border-color: var(--accent-secondary);
  box-shadow: 5px 6px 0 var(--accent-secondary);
  transform: translateY(-2px);
}

.roster-name {
  display: block;
  color: var(--text-primary);
  font-family: 'Orbitron', var(--font-sans);
  font-size: 0.84rem;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.roster-roles {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.35rem;
  margin-top: 0.7rem;
}

.roster-role-chip {
  padding: 0.18rem 0.48rem;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

@media (max-width: 1024px) {
  .division-choice-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .roster-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .roster-page {
    padding: 5.5rem 0 4rem;
  }

  .division-choice-grid {
    grid-template-columns: 1fr;
  }

  .roster-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.75rem 1rem;
  }

  .roster-nameplate {
    width: 90%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .roster-btn-back,
  .roster-btn-members,
  .roster-tab,
  .division-choice-card,
  .division-choice-cta,
  .roster-photo-box,
  .roster-photo,
  .roster-nameplate {
    transition: none !important;
  }

  .roster-btn-back:hover,
  .roster-btn-members:hover,
  .division-choice-card:hover,
  .division-choice-card:hover .division-choice-cta,
  .roster-card:hover .roster-photo-box,
  .roster-card:hover .roster-photo,
  .roster-card:hover .roster-nameplate {
    transform: none !important;
  }
}
</style>
