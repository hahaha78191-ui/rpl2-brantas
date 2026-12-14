<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { students } from '@/data/classData'
import { animateOnScroll, useGsapContext } from '@/composables/useGsapAnimations'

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
    tagline: '5v5 Land of Dawn Squad',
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

const rosterCards = computed(() => {
  if (!activeDivision.value) return []
  return activeDivision.value.entries
    .map((entry) => {
      const student = students.find((s) => s.absen === entry.absen)
      if (!student) return null
      return {
        ...entry,
        student,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
})

const selectDivision = async (id: RosterDivisionId) => {
  selectedDivisionId.value = id
  await nextTick()
  gsap.fromTo(
    '.roster-card',
    { y: 22, opacity: 0 },
    { y: 0, opacity: 1, duration: 0.4, stagger: 0.045, ease: 'power3.out', clearProps: 'transform,opacity' },
  )
}

onMounted(() => {
  initGsap(() => {
    animateOnScroll('.roster-header', '.roster-header', { y: 20, duration: 0.45 })
    animateOnScroll('.division-choice-card', '.division-choice-grid', {
      y: 22,
      stagger: 0.06,
      duration: 0.45,
    })
  })
})
</script>

<template>
  <section ref="squadRef" class="roster-page" aria-labelledby="roster-title">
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
            @click="selectedDivisionId = null"
          >
            Pilih Divisi
          </button>
          <button type="button" class="roster-btn-members" @click="emit('openMembers')">
            Semua Anggota
          </button>
        </div>

        <p class="roster-kicker">HUDA ESPORT · XI RPL 2</p>
        <h1 id="roster-title" class="roster-title">
          {{ activeDivision ? `ROSTER ${activeDivision.code}` : 'PILIH ROSTER' }}
        </h1>
        <p v-if="activeDivision" class="roster-subtitle">
          {{ activeDivision.name }} · {{ activeDivision.tagline }}
        </p>
        <p v-else class="roster-subtitle">
          Pilih divisi roster Huda Squad untuk melihat susunan pemain.
        </p>

        <div v-if="activeDivision" class="roster-tabs" role="tablist" aria-label="Pilih divisi roster">
          <button
            v-for="division in divisions"
            :key="division.id"
            type="button"
            role="tab"
            :aria-selected="division.id === selectedDivisionId"
            class="roster-tab"
            :class="{ 'is-active': division.id === selectedDivisionId }"
            @click="selectDivision(division.id)"
          >
            {{ division.code }}
          </button>
        </div>
      </header>

      <div v-if="!activeDivision" class="division-choice-grid">
        <button
          v-for="division in divisions"
          :key="division.id"
          type="button"
          class="division-choice-card"
          @click="selectDivision(division.id)"
        >
          <span class="division-choice-badge">DIVISI · {{ division.entries.length }} PLAYER</span>
          <span class="division-choice-code">{{ division.code }}</span>
          <span class="division-choice-name">{{ division.name }}</span>
          <span class="division-choice-tagline">{{ division.tagline }}</span>
          <span class="division-choice-cta">Lihat Roster →</span>
        </button>
      </div>

      <div v-else class="roster-grid">
        <article v-for="item in rosterCards" :key="`${selectedDivisionId}-${item.absen}`" class="roster-card">
          <div class="roster-photo-box">
            <img
              :src="item.student.photo"
              :alt="item.student.name"
              loading="eager"
              decoding="async"
              class="roster-photo"
            />
          </div>

          <div class="roster-nameplate">
            <span class="roster-name">{{ item.label }}</span>
          </div>

          <p class="roster-role">{{ item.role }}</p>
        </article>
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
  background-image:
    radial-gradient(circle at 12% 18%, rgba(56, 189, 248, 0.08), transparent 38%),
    radial-gradient(circle at 88% 82%, rgba(2, 132, 199, 0.08), transparent 40%);
  color: var(--text-primary);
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
  gap: 0.65rem;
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
  padding: 0.55rem 1.15rem;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.2s ease, background 0.2s ease;
}

.roster-btn-back {
  background: var(--surface);
  border: 1px solid var(--border);
  color: var(--text-primary);
}

.roster-btn-back:hover {
  border-color: rgba(255, 255, 255, 0.36);
  background: var(--surface-hover);
  transform: translateY(-1px);
}

.roster-btn-members {
  background: linear-gradient(135deg, var(--accent), var(--accent-secondary));
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #ffffff;
}

.roster-btn-members:hover {
  filter: brightness(1.08);
  border-color: var(--accent-secondary);
  transform: translateY(-1px);
}

.roster-kicker {
  margin: 0;
  color: var(--accent-secondary);
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.2em;
}

.roster-title {
  margin: 0;
  color: var(--text-primary);
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(2.6rem, 6vw, 4.4rem);
  font-weight: 900;
  letter-spacing: 0.06em;
  line-height: 1;
}

.roster-subtitle {
  margin: 0.15rem 0 0;
  color: var(--text-muted);
  font-size: 0.95rem;
}

.roster-tabs {
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.55rem;
  margin-top: 0.75rem;
  padding: 0.35rem;
  border-radius: 999px;
  background: var(--surface);
  border: 1px solid var(--border);
}

.roster-tab {
  padding: 0.5rem 1.25rem;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-family: 'Orbitron', var(--font-sans);
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  cursor: pointer;
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

.roster-tab:hover {
  color: var(--text-primary);
  background: rgba(255, 255, 255, 0.05);
}

.roster-tab.is-active {
  background: linear-gradient(135deg, var(--accent), var(--accent-secondary));
  border-color: rgba(56, 189, 248, 0.5);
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
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 0.55rem;
  padding: 2rem 1.75rem;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(11, 11, 11, 0.92) 0%, rgba(2, 132, 199, 0.14) 100%);
  border: 1.5px solid var(--border);
  box-shadow: 5px 6px 0 var(--accent);
  color: var(--text-primary);
  cursor: pointer;
  transition: transform 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
}

.division-choice-card:hover {
  transform: translateY(-4px);
  border-color: var(--accent-secondary);
  box-shadow: 5px 6px 0 var(--accent-secondary);
}

.division-choice-badge {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.14em;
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
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-primary);
}

.division-choice-tagline {
  font-size: 0.85rem;
  color: var(--text-muted);
}

.division-choice-cta {
  margin-top: 0.85rem;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--accent-secondary);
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
  background: linear-gradient(180deg, rgba(11, 11, 11, 0.72) 0%, rgba(2, 132, 199, 0.22) 100%);
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  transition: border-color 0.25s ease;
}

.roster-card:hover .roster-photo-box {
  border-color: rgba(56, 189, 248, 0.45);
}

.roster-photo {
  width: 92%;
  height: 94%;
  object-fit: cover;
  object-position: top center;
  transition: transform 0.35s ease;
}

.roster-card:hover .roster-photo {
  transform: scale(1.04);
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
  transition: border-color 0.25s ease, box-shadow 0.25s ease;
}

.roster-card:hover .roster-nameplate {
  border-color: var(--accent-secondary);
  box-shadow: 4px 5px 0 var(--accent-secondary);
}

.roster-name {
  display: block;
  color: var(--text-primary);
  font-family: 'Orbitron', var(--font-sans);
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.roster-role {
  margin: 0.65rem 0 0;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 0.74rem;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0.08em;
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
</style>
