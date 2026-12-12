<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { specialIntroAbsens, students, type MemberTheme, type Student } from '@/data/classData'
import { useGsapContext } from '@/composables/useGsapAnimations'
import MemberThumbStrip from './MemberThumbStrip.vue'
import waifuNino from '@/assets/spesialCard/raihaan/nino.png'
import waifuYotsuba from '@/assets/spesialCard/raihaan/yotsuba.png'
import waifuMiko from '@/assets/spesialCard/raihaan/miko.png'
import waifuIchika from '@/assets/spesialCard/raihaan/ichika.png'
import waifuItsuki from '@/assets/spesialCard/raihaan/itsuki.png'

const RandomizerSection = defineAsyncComponent(() => import('./RandomizerSection.vue'))
const specialStudent = ref<Student | null>(null)

// Panel detail anggota (tampilan HP). Disembunyikan sementara saat Special Card terbuka.
const detailStudent = ref<Student | null>(null)

watch([detailStudent, specialStudent], async () => {
  // Tunggu dulu: kartu spesial yang ditutup ikut mengubah overflow saat dilepas
  await nextTick()
  const locked = Boolean(detailStudent.value || specialStudent.value)
  document.body.style.overflow = locked ? 'hidden' : ''
})

const emit = defineEmits<{
  backHome: []
  openHomeroom: []
}>()

const membersRef = ref<HTMLElement | null>(null)
const projectListRef = ref<HTMLElement | null>(null)
const currentIndex = ref(0)
const { gsap, ScrollTrigger, initGsap } = useGsapContext(() => membersRef.value)

let pinTrigger: ScrollTrigger | null = null

const scrollProjects = (dir: -1 | 1) => {
  const el = projectListRef.value
  if (!el) return
  el.scrollBy({ top: dir * 118, behavior: 'smooth' })
}

const currentStudent = computed(() => students[currentIndex.value] ?? students[0])
const isHabibTheme = computed(() => currentStudent.value?.absen === 18)
const activeDecor = computed(() => currentStudent.value?.theme?.decor ?? 'minimal')

const getThemeVars = (t?: MemberTheme) => {
  return {
    '--m-bg': t?.bg ?? '#f8fafc',
    '--m-surface': t?.surface ?? '#ffffff',
    '--m-text': t?.text ?? '#0f172a',
    '--m-muted': t?.muted ?? '#64748b',
    '--m-accent': t?.accent ?? '#38bdf8',
    '--m-accent-text': t?.accentText ?? '#ffffff',
    '--m-border': t?.border ?? 'rgba(15, 23, 42, 0.16)',
    '--m-ghost': t?.ghost ?? 'rgba(2, 132, 199, 0.12)',
  }
}

const themeVars = computed(() => getThemeVars(currentStudent.value?.theme))

const formattedNumber = computed(() => String(currentIndex.value + 1).padStart(2, '0'))
const formattedTotal = computed(() => String(students.length).padStart(2, '0'))

const animateMemberIn = (direction: 1 | -1 = 1) => {
  gsap.killTweensOf('.member-anim-text, .member-anim-img, .member-anim-meta')

  gsap.fromTo(
    '.member-anim-text',
    { x: direction * -50, opacity: 0 },
    {
      x: 0,
      opacity: 1,
      duration: 0.55,
      stagger: 0.05,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    },
  )

  gsap.fromTo(
    '.member-anim-img',
    { x: direction * 45, scale: 1.04, opacity: 0 },
    {
      x: 0,
      scale: 1,
      opacity: 1,
      duration: 0.55,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    },
  )

  gsap.fromTo(
    '.member-anim-meta',
    { x: direction * 24, opacity: 0 },
    {
      x: 0,
      opacity: 1,
      duration: 0.42,
      stagger: 0.04,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
    },
  )
}

const setMemberIndex = async (targetIndex: number) => {
  if (students.length <= 1) return
  const normalized = (targetIndex + students.length) % students.length
  if (normalized === currentIndex.value) return

  const direction: 1 | -1 = normalized > currentIndex.value ? 1 : -1
  currentIndex.value = normalized
  await nextTick()
  animateMemberIn(direction)
}

const goToMember = (targetIndex: number) => {
  if (students.length <= 1) return
  const normalized = (targetIndex + students.length) % students.length

  if (pinTrigger) {
    const progress = normalized / (students.length - 1)
    const targetY = pinTrigger.start + progress * (pinTrigger.end - pinTrigger.start)
    window.scrollTo({ top: targetY, behavior: 'smooth' })
  } else {
    setMemberIndex(normalized)
  }
}

const handleKeyDown = (e: KeyboardEvent) => {
  if (specialStudent.value || !pinTrigger?.isActive) return

  const tag = (e.target as HTMLElement | null)?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return
  if (e.key === 'ArrowRight') {
    goToMember(currentIndex.value + 1)
  } else if (e.key === 'ArrowLeft') {
    goToMember(currentIndex.value - 1)
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)

  initGsap(() => {
    const section = membersRef.value
    if (!section) return

    const mm = gsap.matchMedia()

    // Animasi masuk & marquee saat Members dibuka (Desktop)
    mm.add('(min-width: 901px)', () => {
      gsap.from('.editorial-header, .showcase-stage', {
        y: 24,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      })

      gsap.fromTo(
        '.marquee-right',
        { xPercent: -50 },
        {
          xPercent: 0,
          duration: 18,
          repeat: -1,
          ease: 'none',
        },
      )
      gsap.fromTo(
        '.marquee-left',
        { xPercent: 0 },
        {
          xPercent: -50,
          duration: 16,
          repeat: -1,
          ease: 'none',
        },
      )

      // Pinned Scroll di desktop: scroll vertikal mengganti anggota 01 -> 36
      pinTrigger = ScrollTrigger.create({
        trigger: section,
        start: 'top top',
        end: () => `+=${Math.max(1200, (students.length - 1) * 75)}`,
        pin: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const idx = Math.round(self.progress * (students.length - 1))
          if (idx !== currentIndex.value) {
            setMemberIndex(idx)
          }
        },
      })

      return () => {
        pinTrigger = null
      }
    })
  })
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeyDown)
  pinTrigger = null
  if (detailStudent.value) document.body.style.overflow = ''
})
</script>

<template>
  <section
    id="members"
    ref="membersRef"
    class="members-fullscreen"
    :class="[`decor-mode-${activeDecor}`, { 'theme-habib': isHabibTheme }]"
    :style="themeVars"
  >
    <!-- Elemen Dekoratif Sesuai Tema Portofolio Masing-Masing -->
    <div v-if="activeDecor === 'cosmic'" class="decor-layer habib-cosmic-bg" aria-hidden="true">
      <div class="habib-orb habib-orb-1"></div>
      <div class="habib-orb habib-orb-2"></div>
      <svg class="habib-constellation" viewBox="0 0 1200 700" fill="none">
        <defs>
          <linearGradient id="habibArc" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#4C1D95" stop-opacity="0.2" />
            <stop offset="50%" stop-color="#8B5CF6" stop-opacity="0.75" />
            <stop offset="100%" stop-color="#C084FC" stop-opacity="1" />
          </linearGradient>
        </defs>
        <circle
          cx="620"
          cy="350"
          r="240"
          stroke="url(#habibArc)"
          stroke-width="1"
          stroke-dasharray="6 8"
          opacity="0.45"
        />
        <circle cx="620" cy="350" r="330" stroke="url(#habibArc)" stroke-width="1" opacity="0.25" />
        <path
          d="M120 140 L260 110 L370 190 L510 150"
          stroke="#8B5CF6"
          stroke-width="1"
          opacity="0.45"
        />
        <circle cx="120" cy="140" r="3" fill="#FFFFFF" />
        <circle cx="260" cy="110" r="3.5" fill="#A855F7" />
        <circle cx="370" cy="190" r="3" fill="#C084FC" />
        <circle cx="510" cy="150" r="2.5" fill="#8B5CF6" />
        <circle cx="960" cy="160" r="3" fill="#C084FC" />
        <circle cx="1040" cy="240" r="2.5" fill="#FFFFFF" />
        <circle cx="180" cy="540" r="3" fill="#A855F7" />
      </svg>
    </div>

    <div v-else-if="activeDecor === 'grid'" class="decor-layer decor-grid" aria-hidden="true">
      <div class="decor-glow-orb"></div>
      <div class="decor-corner decor-corner-tl"></div>
      <div class="decor-corner decor-corner-br"></div>
    </div>

    <div v-else-if="activeDecor === 'retro'" class="decor-layer decor-retro" aria-hidden="true">
      <div class="retro-window-bar">
        <span>C:\XI_RPL_2\GRENDY.EXE</span>
        <span class="retro-dots">_ □ ×</span>
      </div>
    </div>

    <div
      v-else-if="activeDecor === 'terminal'"
      class="decor-layer decor-terminal"
      aria-hidden="true"
    >
      <div class="terminal-dots"></div>
      <div class="terminal-bracket terminal-left">[</div>
      <div class="terminal-bracket terminal-right">]</div>
    </div>

    <div
      v-else-if="activeDecor === 'editorial'"
      class="decor-layer decor-editorial"
      aria-hidden="true"
    >
      <div class="editorial-ring"></div>
      <div class="editorial-dots"></div>
    </div>

    <div
      v-else-if="activeDecor === 'neobrutal'"
      class="decor-layer decor-neobrutal"
      aria-hidden="true"
    >
      <div class="neobrutal-block neobrutal-1"></div>
      <div class="neobrutal-block neobrutal-2"></div>
    </div>

    <div class="members-container">
      <!-- Top Editorial Header -->
      <header class="editorial-header">
        <div>
          <p class="editorial-sub">XI RPL 2 — CLASS MEMBERS</p>
          <h2 class="editorial-title">MEET THE PEOPLE</h2>
        </div>

        <div class="header-right">
          <div class="controls-bar">
            <button
              type="button"
              class="ctrl-btn"
              aria-label="Kembali ke Home"
              @click="emit('backHome')"
            >
              Home
            </button>
            <button
              type="button"
              class="ctrl-btn"
              aria-label="Buka halaman Wali Kelas"
              @click="emit('openHomeroom')"
            >
              Wali Kelas
            </button>
            <button
              type="button"
              class="ctrl-btn"
              aria-label="Previous member"
              @click="goToMember(currentIndex - 1)"
            >
              Prev
            </button>
            <button
              type="button"
              class="ctrl-btn ctrl-btn-primary"
              aria-label="Next member"
              @click="goToMember(currentIndex + 1)"
            >
              Next
            </button>
          </div>

          <div class="counter-pill">
            <span class="counter-current">{{ formattedNumber }}</span>
            <span class="counter-sep">/</span>
            <span class="counter-total">{{ formattedTotal }}</span>
          </div>
        </div>
      </header>

      <!-- Main Member Showcase (1 Anggota Fokus Utama di Tempat, Pinned Scroll) -->
      <div class="showcase-stage">
        <div class="left-nick-head member-anim-meta">
          <span class="left-nick-sub">PANGGILAN</span>
          <h3 class="left-nick-title">{{ currentStudent?.nickname }}</h3>
        </div>

        <span class="bg-giant-num member-anim-text" aria-hidden="true">
          {{ formattedNumber }}
        </span>

        <!-- Nama Lengkap Besar Multi-Layer di Belakang Foto PNG (Marquee Berjalan Terus) -->
        <div class="bg-fullname-layer" aria-hidden="true">
          <div class="bg-fullname-row">
            <div class="bg-fullname-track marquee-right">
              <span>{{ currentStudent?.name }} • {{ currentStudent?.name }} • </span>
              <span>{{ currentStudent?.name }} • {{ currentStudent?.name }} • </span>
            </div>
          </div>
          <div class="bg-fullname-row">
            <div class="bg-fullname-track bg-fullname-outline marquee-left">
              <span
                >{{ currentStudent?.nickname }} • XI RPL 2 • {{ currentStudent?.nickname }} •
              </span>
              <span
                >{{ currentStudent?.nickname }} • XI RPL 2 • {{ currentStudent?.nickname }} •
              </span>
            </div>
          </div>
          <div class="bg-fullname-row">
            <div class="bg-fullname-track marquee-right">
              <span>{{ currentStudent?.role ?? 'XI RPL 2' }} • {{ currentStudent?.name }} • </span>
              <span>{{ currentStudent?.role ?? 'XI RPL 2' }} • {{ currentStudent?.name }} • </span>
            </div>
          </div>
        </div>

        <div class="showcase-content">
          <!-- Kiri: ↑ + 2 Kartu Project + ↓ -->
          <aside class="side-projects member-anim-meta" aria-label="Project siswa">
            <button
              v-if="currentStudent?.projects?.length"
              type="button"
              class="proj-arrow-btn"
              aria-label="Scroll project ke atas"
              @click="scrollProjects(-1)"
            >
              ↑
            </button>

            <div
              v-if="currentStudent?.projects?.length"
              ref="projectListRef"
              class="project-menu-list"
            >
              <a
                v-for="(proj, pIdx) in currentStudent.projects"
                :key="proj.title"
                :href="currentStudent.portfolio"
                target="_blank"
                rel="noopener noreferrer"
                class="project-menu-item"
              >
                <div class="proj-thumb-box" aria-hidden="true">
                  <img
                    :src="proj.image ?? currentStudent.photo"
                    :alt="proj.title"
                    loading="lazy"
                    class="proj-thumb-bg"
                  />
                  <span class="proj-thumb-num">{{ String(pIdx + 1).padStart(2, '0') }}</span>
                </div>
                <div class="proj-menu-meta">
                  <strong class="proj-menu-title">{{ proj.title }}</strong>
                  <span class="proj-menu-link">Buka Web</span>
                </div>
              </a>
            </div>

            <button
              v-if="currentStudent?.projects?.length"
              type="button"
              class="proj-arrow-btn"
              aria-label="Scroll project ke bawah"
              @click="scrollProjects(1)"
            >
              ↓
            </button>

            <div v-if="!currentStudent?.projects?.length" class="project-empty-card">
              <span class="empty-label">XI RPL 2</span>
              <p class="empty-text">Anggota aktif kelas XI RPL 2 SMK Brantas Karangkates.</p>
            </div>
          </aside>

          <!-- Tengah: Fokus Potret PNG Transparan + Aura & Nameplate -->
          <div class="center-showcase">
            <div class="member-portrait-wrap">
              <div class="portrait-aura" aria-hidden="true"></div>
              <div
                v-if="currentStudent?.absen === 32"
                class="member-raihaan-waifus"
                aria-hidden="true"
              >
                <img :src="waifuYotsuba" alt="Yotsuba" class="m-waifu mw-top-left from-top" />
                <img :src="waifuMiko" alt="Miko" class="m-waifu mw-top-center from-top" />
                <img :src="waifuIchika" alt="Ichika" class="m-waifu mw-top-right from-top" />
                <img :src="waifuNino" alt="Nino" class="m-waifu mw-side-left from-bottom" />
                <img :src="waifuItsuki" alt="Itsuki" class="m-waifu mw-side-right from-bottom" />
              </div>
              <div class="portrait-frame">
                <img
                  v-if="currentStudent"
                  :src="currentStudent.photo"
                  :alt="currentStudent.name"
                  class="portrait-img member-anim-img"
                />
              </div>
              <div class="center-nameplate member-anim-meta">
                <span class="nameplate-num">{{ formattedNumber }}</span>
                <span class="nameplate-name">{{ currentStudent?.name }}</span>
                <div v-if="currentStudent?.theme?.tags?.length" class="nameplate-tags">
                  <span v-for="tag in currentStudent.theme.tags" :key="tag" class="nameplate-tag">
                    {{ tag }}
                  </span>
                </div>
                <div class="nameplate-actions">
                  <a
                    v-if="currentStudent?.portfolio"
                    :href="currentStudent.portfolio"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="portfolio-btn"
                  >
                    Portfolio
                  </a>
                  <button
                    v-if="currentStudent && specialIntroAbsens.has(currentStudent.absen)"
                    type="button"
                    class="special-card-btn"
                    @click="specialStudent = currentStudent"
                  >
                    ✦ Special Card
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Kanan: Panel Vertikal (Hanya Tag Jabatan + Select Member) -->
          <aside class="side-selector" aria-label="Pilih anggota">
            <div class="right-identity member-anim-meta">
              <span class="member-badge">
                {{ currentStudent?.role ?? 'Anggota XI RPL 2' }}
              </span>
            </div>

            <span class="selector-label">SELECT MEMBER</span>
            <MemberThumbStrip
              :students="students"
              :active-index="currentIndex"
              @select="goToMember"
            />
          </aside>
        </div>
      </div>

      <!-- Mobile Static Card Grid (Kotak-kotak + Nama Saja, Tanpa Animasi) -->
      <div class="mobile-members-grid">
        <button
          v-for="student in students"
          :key="student.id"
          type="button"
          class="mobile-member-card"
          :style="getThemeVars(student.theme)"
          aria-haspopup="dialog"
          @click="detailStudent = student"
        >
          <span
            v-if="specialIntroAbsens.has(student.absen)"
            class="mobile-special-mark"
            aria-label="Punya Special Card"
          >
            ✦
          </span>
          <span class="mobile-photo-box">
            <img :src="student.photo" :alt="student.name" loading="lazy" class="mobile-photo" />
          </span>
          <span class="mobile-member-name">{{ student.name }}</span>
        </button>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="sheet">
        <div
          v-if="detailStudent && !specialStudent"
          class="member-sheet-backdrop"
          @click.self="detailStudent = null"
        >
          <div
            class="member-sheet"
            :class="[
              `sheet-decor-${detailStudent.theme?.decor ?? 'minimal'}`,
              { 'sheet-habib': detailStudent.absen === 18 },
            ]"
            role="dialog"
            aria-modal="true"
            :aria-label="detailStudent.name"
            :style="getThemeVars(detailStudent.theme)"
          >
            <button
              type="button"
              class="sheet-close"
              aria-label="Tutup"
              @click="detailStudent = null"
            >
              ×
            </button>

            <!-- Latar ala desktop: pola tema, nomor raksasa, ring, dan nama berjalan -->
            <div :key="detailStudent.id" class="sheet-bg" aria-hidden="true">
              <span class="sheet-giant-num">
                {{ String(detailStudent.displayAbsen).padStart(2, '0') }}
              </span>
              <span class="sheet-ring"></span>
              <div class="sheet-marquee">
                <div class="sheet-track">
                  <span v-for="n in 2" :key="n">
                    {{ detailStudent.name }} • {{ detailStudent.name }} •&nbsp;
                  </span>
                </div>
                <div class="sheet-track sheet-track-outline sheet-track-reverse">
                  <span v-for="n in 2" :key="n">
                    {{ detailStudent.nickname }} • XI RPL 2 • {{ detailStudent.nickname }} • XI RPL
                    2 •&nbsp;
                  </span>
                </div>
                <div class="sheet-track">
                  <span v-for="n in 2" :key="n">
                    {{ detailStudent.role }} • {{ detailStudent.name }} •&nbsp;
                  </span>
                </div>
              </div>
            </div>

            <div class="sheet-body">
              <img :src="detailStudent.photo" :alt="detailStudent.name" class="sheet-photo" />
              <span class="sheet-absen">
                ABSEN {{ String(detailStudent.displayAbsen).padStart(2, '0') }} ·
                {{ detailStudent.nickname }}
              </span>
              <h3 class="sheet-name">{{ detailStudent.name }}</h3>
              <p class="sheet-role">{{ detailStudent.role }}</p>

              <div v-if="detailStudent.theme?.tags?.length" class="sheet-tags">
                <span v-for="tag in detailStudent.theme.tags" :key="tag" class="sheet-tag">
                  {{ tag }}
                </span>
              </div>

              <div class="sheet-actions">
                <button
                  v-if="specialIntroAbsens.has(detailStudent.absen)"
                  type="button"
                  class="sheet-btn sheet-btn-special"
                  @click="specialStudent = detailStudent"
                >
                  ✦ Special Card
                </button>
                <a
                  v-if="detailStudent.portfolio"
                  :href="detailStudent.portfolio"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="sheet-btn"
                >
                  Lihat Portofolio
                </a>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <RandomizerSection
      v-if="specialStudent"
      :preview-student="specialStudent"
      @close="specialStudent = null"
    />
  </section>
</template>

<style scoped>
.members-fullscreen {
  position: relative;
  width: 100%;
  height: 100vh;
  min-height: 640px;
  background: var(--m-bg, #ffffff);
  color: var(--m-text, #0b0f19);
  overflow: hidden;
  display: flex;
  align-items: stretch;
  padding: 5.2rem 0 1.5rem;
  transition:
    background-color 0.45s ease,
    color 0.45s ease;
}

/* Tema khusus Habib Alfino (Void Black & Cosmic Violet - habib-alfino.my.id) */
.members-fullscreen.theme-habib {
  background: #000000;
  color: #ffffff;
}

.members-fullscreen.theme-habib .editorial-header {
  border-bottom-color: rgba(255, 255, 255, 0.14);
}

.members-fullscreen.theme-habib .editorial-sub,
.members-fullscreen.theme-habib .counter-current,
.members-fullscreen.theme-habib .selector-label,
.members-fullscreen.theme-habib .member-nickname strong {
  color: #c084fc;
}

.members-fullscreen.theme-habib .editorial-title,
.members-fullscreen.theme-habib .member-fullname,
.members-fullscreen.theme-habib .member-nickname {
  color: #ffffff;
}

.members-fullscreen.theme-habib .counter-sep,
.members-fullscreen.theme-habib .counter-total {
  color: #94a3b8;
}

.members-fullscreen.theme-habib .ctrl-btn {
  border-color: #8b5cf6;
  background: rgba(16, 16, 26, 0.85);
  color: #ffffff;
}

.members-fullscreen.theme-habib .ctrl-btn:hover {
  background: rgba(139, 92, 246, 0.22);
}

.members-fullscreen.theme-habib .ctrl-btn-primary {
  background: #8b5cf6;
  border-color: #8b5cf6;
  color: #ffffff;
}

.members-fullscreen.theme-habib .ctrl-btn-primary:hover {
  background: #6d28d9;
  border-color: #6d28d9;
}

.members-fullscreen.theme-habib .bg-giant-num {
  -webkit-text-stroke-color: rgba(139, 92, 246, 0.28);
}

.members-fullscreen.theme-habib .name-top {
  color: rgba(139, 92, 246, 0.18);
}

.members-fullscreen.theme-habib .name-bottom {
  color: rgba(192, 132, 252, 0.24);
}

.members-fullscreen.theme-habib .member-badge {
  border-color: #8b5cf6;
  background: rgba(139, 92, 246, 0.16);
  color: #c084fc;
}

.habib-cosmic-bg {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
}

.habib-orb {
  position: absolute;
  border-radius: 50%;
  display: none;
  pointer-events: none;
}

.habib-orb-1 {
  width: 560px;
  height: 560px;
  top: -160px;
  left: -140px;
  background: radial-gradient(circle, rgba(109, 40, 217, 0.72) 0%, rgba(109, 40, 217, 0) 70%);
}

.habib-orb-2 {
  width: 620px;
  height: 620px;
  bottom: -180px;
  right: 2%;
  background: radial-gradient(circle, rgba(139, 92, 246, 0.65) 0%, rgba(139, 92, 246, 0) 70%);
}

.habib-constellation {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.project-showcase-box {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.project-showcase-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.projects-label {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--m-accent);
}

.projects-count {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  background: var(--m-ghost);
  color: var(--m-accent);
}

.project-showcase-scroll {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  max-height: 138px;
  overflow-y: auto;
  padding-right: 0.35rem;
  scrollbar-width: thin;
  scrollbar-color: var(--m-accent) transparent;
}

.project-showcase-scroll::-webkit-scrollbar {
  width: 4px;
}

.project-showcase-scroll::-webkit-scrollbar-thumb {
  background: var(--m-accent);
  border-radius: 999px;
}

.project-display-card {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.55rem 0.75rem;
  border-radius: 10px;
  border: 1px solid var(--m-border);
  background: var(--m-surface);
  color: var(--m-text);
  text-decoration: none;
  transition:
    border-color 0.2s ease,
    transform 0.15s ease;
}

.project-display-card:hover {
  border-color: var(--m-accent);
  transform: translateX(3px);
}

.proj-idx {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 800;
  color: var(--m-accent);
  flex-shrink: 0;
}

.proj-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.proj-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--m-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.proj-sub {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  color: var(--m-muted);
}

.member-portfolio-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  margin-top: 0.35rem;
}

.portfolio-btn {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.55rem 1.15rem;
  border-radius: 999px;
  border: 1.5px solid #0284c7;
  background: #101010;
  color: #0284c7;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 700;
  text-decoration: none;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    transform 0.15s ease;
}

.portfolio-btn:hover {
  background: #0284c7;
  color: #ffffff;
  transform: translateY(-2px);
}

.members-fullscreen.theme-habib .portfolio-btn {
  border-color: #8b5cf6;
  background: rgba(139, 92, 246, 0.16);
  color: #c084fc;
}

.members-fullscreen.theme-habib .portfolio-btn:hover {
  background: #8b5cf6;
  color: #ffffff;
}

.theme-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.theme-tag {
  padding: 0.28rem 0.65rem;
  border-radius: 6px;
  border: 1px solid var(--m-border);
  background: var(--m-surface);
  color: var(--m-muted);
  font-family: var(--font-mono);
  font-size: 0.72rem;
}

.decor-layer {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
}

/* Decor: Grid (Alina, Arlan, Huda, Desi, Fadhil, Hanna, Indi, Kanzha, Keysa, Shindy, Talitha) */
.decor-grid {
  background-image:
    linear-gradient(var(--m-ghost) 1px, transparent 1px),
    linear-gradient(90deg, var(--m-ghost) 1px, transparent 1px);
  background-size: 46px 46px;
}

.decor-glow-orb {
  display: none;
}

.decor-corner {
  position: absolute;
  width: 34px;
  height: 34px;
  border-color: var(--m-accent);
  border-style: solid;
  opacity: 0.45;
}

.decor-corner-tl {
  top: 5.5rem;
  left: 1.5rem;
  border-width: 2px 0 0 2px;
}

.decor-corner-br {
  bottom: 1.5rem;
  right: 1.5rem;
  border-width: 0 2px 2px 0;
}

/* Decor: Retro OS (Grendy) */
.decor-retro {
  background-image: radial-gradient(var(--m-ghost) 1.5px, transparent 1.5px);
  background-size: 18px 18px;
}

.retro-window-bar {
  position: absolute;
  top: 4.9rem;
  left: 50%;
  transform: translateX(-50%);
  width: min(92%, 1240px);
  display: flex;
  justify-content: space-between;
  padding: 0.28rem 0.75rem;
  background: #000080;
  color: #ffffff;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  opacity: 0.85;
}

/* Decor: Terminal (Barok, Wibian) */
.terminal-dots {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(var(--m-ghost) 1.5px, transparent 1.5px);
  background-size: 24px 24px;
}

.terminal-bracket {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  font-family: var(--font-mono);
  font-size: clamp(8rem, 20vw, 16rem);
  font-weight: 900;
  color: var(--m-ghost);
  opacity: 0.45;
}

.terminal-left {
  left: 1rem;
}

.terminal-right {
  right: 1rem;
}

/* Decor: Editorial Paper (Afa, Galuh, Nikko, Lukluul, Nazna, Raihaan) */
.decor-editorial .editorial-dots {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(var(--m-ghost) 1.5px, transparent 1.5px);
  background-size: 26px 26px;
}

.decor-editorial .editorial-ring {
  position: absolute;
  width: 480px;
  height: 480px;
  top: 50%;
  left: 52%;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 1.5px dashed var(--m-border);
  opacity: 0.65;
}

/* Decor: Neobrutal (Galuh) */
.decor-neobrutal {
  background-image: radial-gradient(var(--m-ghost) 1.5px, transparent 1.5px);
  background-size: 22px 22px;
}

.neobrutal-block {
  position: absolute;
  border: 2.5px solid #2e1065;
  box-shadow: 6px 6px 0 #2e1065;
  border-radius: 14px;
  opacity: 0.35;
}

.neobrutal-1 {
  width: 140px;
  height: 140px;
  top: 6rem;
  left: 2rem;
  background: #111111;
}

.neobrutal-2 {
  width: 100px;
  height: 100px;
  bottom: 2.5rem;
  left: 34%;
  background: #111111;
}

.member-sig {
  font-family: var(--font-mono);
  font-size: 0.82rem;
  color: var(--m-muted);
  margin-left: 0.35rem;
}

/* Welcome Opening Gate */
.welcome-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.welcome-gate {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 50%;
  background: #000000;
}

.welcome-gate-left {
  left: 0;
  border-right: 2px solid #0284c7;
}

.welcome-gate-right {
  right: 0;
  border-left: 2px solid #0284c7;
}

.welcome-center {
  position: relative;
  z-index: 2;
  text-align: center;
  padding: 0 1.5rem;
}

.welcome-sub {
  display: block;
  font-family: var(--font-mono);
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.22em;
  color: #0284c7;
  margin-bottom: 0.65rem;
}

.welcome-title {
  margin: 0;
  font-family: 'Orbitron', var(--font-sans);
  font-weight: 900;
  font-size: clamp(3rem, 11vw, 8.5rem);
  line-height: 1;
  letter-spacing: 0.06em;
  color: #0b0f19;
}

.members-container {
  position: relative;
  z-index: 2;
  width: 100%;
  max-width: 1280px;
  min-width: 0;
  margin: 0 auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 1rem;
}

.editorial-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 1rem;
  border-bottom: 1px solid var(--m-border, rgba(11, 15, 25, 0.12));
  padding-bottom: 0.85rem;
}

.editorial-sub {
  margin: 0 0 0.2rem;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  letter-spacing: 0.18em;
  color: var(--m-accent, #0284c7);
  font-weight: 700;
}

.editorial-title {
  margin: 0;
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(1.6rem, 3.4vw, 2.75rem);
  font-weight: 900;
  letter-spacing: 0.05em;
  color: var(--m-text, #0b0f19);
}

.header-right {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.controls-bar {
  display: flex;
  gap: 0.6rem;
}

.ctrl-btn {
  padding: 0.55rem 1.15rem;
  border-radius: 999px;
  border: 1.5px solid var(--m-accent, #0284c7);
  background: var(--m-surface, #ffffff);
  color: var(--m-text, #0b0f19);
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    transform 0.15s ease;
}

.ctrl-btn:hover {
  opacity: 0.9;
  transform: translateY(-2px);
}

.ctrl-btn-primary {
  background: var(--m-accent, #0284c7);
  color: var(--m-accent-text, #ffffff);
}

.ctrl-btn-primary:hover {
  opacity: 0.92;
}

.counter-pill {
  display: inline-flex;
  align-items: baseline;
  gap: 0.3rem;
  font-family: 'Orbitron', var(--font-mono);
}

.counter-current {
  font-size: clamp(1.6rem, 2.8vw, 2.25rem);
  font-weight: 900;
  color: var(--m-accent, #0284c7);
}

.counter-sep,
.counter-total {
  font-size: 0.95rem;
  color: var(--m-muted, rgba(11, 15, 25, 0.55));
}

.showcase-stage {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
  min-height: 410px;
}

.bg-giant-num {
  position: absolute;
  top: -1rem;
  right: 0.5rem;
  z-index: 1;
  font-family: 'Orbitron', var(--font-sans);
  font-weight: 900;
  font-size: clamp(6rem, 18vw, 15rem);
  line-height: 0.85;
  color: transparent;
  -webkit-text-stroke: 1.5px var(--m-ghost, rgba(2, 132, 199, 0.16));
  pointer-events: none;
  user-select: none;
}

.oversized-name-layer {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: center;
  pointer-events: none;
  user-select: none;
}

.name-line {
  font-family: 'Orbitron', var(--font-sans);
  font-weight: 900;
  text-transform: uppercase;
  line-height: 0.92;
  letter-spacing: 0.02em;
}

.name-top {
  font-size: clamp(2.2rem, 6.2vw, 5.4rem);
  color: var(--m-ghost, rgba(2, 132, 199, 0.14));
}

.name-bottom {
  font-size: clamp(2.6rem, 7.6vw, 6.6rem);
  color: var(--m-ghost, rgba(2, 132, 199, 0.2));
  align-self: flex-end;
  text-align: right;
}

.bg-fullname-layer {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.35rem;
  pointer-events: none;
  user-select: none;
  overflow: hidden;
}

.bg-fullname-row {
  width: 100%;
  overflow: hidden;
}

.bg-fullname-track {
  display: inline-flex;
  width: max-content;
  font-family: 'Orbitron', var(--font-sans);
  font-weight: 900;
  font-size: clamp(2.6rem, 6.8vw, 5.8rem);
  line-height: 0.95;
  text-transform: uppercase;
  white-space: nowrap;
  letter-spacing: 0.04em;
  color: var(--m-ghost, rgba(2, 132, 199, 0.16));
  will-change: transform;
}

.bg-fullname-track span {
  padding-right: 1.5rem;
}

.bg-fullname-outline {
  font-size: clamp(3.2rem, 8.2vw, 7rem);
  color: transparent;
  -webkit-text-stroke: 1.5px var(--m-ghost, rgba(2, 132, 199, 0.25));
}

.showcase-content {
  position: relative;
  z-index: 3;
  width: 100%;
  display: grid;
  grid-template-columns: 285px 1fr 255px;
  gap: 1.5rem;
  align-items: center;
}

/* Menu Project di Samping Kiri (Nama Panggilan + ↑ + 2 Kartu + ↓) */
.side-projects {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
}

.left-nick-head {
  position: absolute;
  top: 0.5rem;
  left: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  pointer-events: none;
}

.left-nick-sub {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--m-accent);
}

.left-nick-title {
  margin: 0;
  font-family: 'Orbitron', var(--font-sans);
  font-weight: 900;
  font-size: clamp(2rem, 3.6vw, 3.1rem);
  line-height: 1.05;
  text-transform: uppercase;
  color: var(--m-text);
}

.proj-arrow-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1.5px solid var(--m-border);
  background: var(--m-surface);
  color: var(--m-text);
  font-weight: 800;
  font-size: 0.95rem;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition:
    border-color 0.2s ease,
    transform 0.15s ease;
}

.proj-arrow-btn:hover {
  border-color: var(--m-accent);
  transform: scale(1.06);
}

.project-menu-list {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-height: 226px;
  overflow-y: auto;
  padding: 0.15rem 0.25rem;
  scrollbar-width: none;
}

.project-menu-list::-webkit-scrollbar {
  display: none;
}

.project-menu-item {
  flex: 0 0 102px;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.55rem 0.75rem;
  border-radius: 14px;
  border: 1.5px solid var(--m-border);
  background: var(--m-surface);
  color: var(--m-text);
  text-decoration: none;
  transition:
    transform 0.18s ease,
    border-color 0.2s ease;
}

.project-menu-item:hover {
  border-color: var(--m-accent);
  transform: translateY(-2px);
}

.proj-thumb-box {
  position: relative;
  width: 78px;
  height: 78px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid var(--m-border);
  background: var(--m-bg);
}

.proj-thumb-bg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  filter: brightness(0.75) saturate(1.1);
  display: block;
}

.proj-thumb-num {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 800;
  color: #ffffff;
  background: rgba(11, 15, 25, 0.38);
}

.proj-menu-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}

.proj-menu-title {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--m-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.proj-menu-link {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  color: var(--m-accent);
  font-weight: 700;
}

.project-empty-card {
  padding: 1rem;
  border-radius: 12px;
  border: 1.5px dashed var(--m-border);
  background: var(--m-surface);
}

.empty-label {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--m-accent);
}

.empty-text {
  margin: 0.35rem 0 0;
  font-size: 0.82rem;
  color: var(--m-muted);
}

/* Tengah: Fokus Potret PNG di Tengah */
.center-showcase {
  display: flex;
  justify-content: center;
  align-items: center;
  min-width: 0;
}

.right-identity {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.5rem 0.45rem 0.75rem;
  border-bottom: 1px solid var(--m-border);
  margin-bottom: 0.25rem;
}

.nameplate-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
  margin-top: 0.25rem;
}

.center-nameplate .portfolio-btn {
  align-self: center;
}

.special-card-btn {
  padding: 0.55rem 1.15rem;
  border-radius: 999px;
  border: 1.5px solid #f59e0b;
  background: linear-gradient(120deg, #fde68a, #f59e0b);
  color: #1c1203;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 800;
  cursor: pointer;
  transition:
    box-shadow 0.2s ease,
    transform 0.15s ease;
}

.special-card-btn:hover {
  box-shadow: 0 0 18px rgba(245, 158, 11, 0.6);
  transform: translateY(-2px);
}

.center-showcase .portrait-frame {
  position: relative;
  z-index: 4;
  max-width: 330px;
}

.member-raihaan-waifus {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
}

.m-waifu {
  position: absolute;
  width: clamp(145px, 16vw, 195px);
  height: clamp(185px, 22vw, 255px);
  object-fit: contain;
  object-position: bottom center;
}

/* 3 di atas */
.mw-top-left {
  top: -66px;
  left: -54px;
  z-index: 2;
  height: clamp(175px, 21vw, 240px);
  animation-delay: 0.08s;
}

.mw-top-center {
  top: -94px;
  left: 50%;
  margin-left: clamp(-82px, -9vw, -102px);
  width: clamp(164px, 18vw, 204px);
  z-index: 2;
  height: clamp(185px, 23vw, 260px);
  animation-delay: 0.16s;
}

.mw-top-right {
  top: -66px;
  right: -54px;
  z-index: 2;
  height: clamp(175px, 21vw, 240px);
  animation-delay: 0.24s;
}

/* 2 di samping pas di sebelah Raihaan */
.mw-side-left {
  bottom: 56px;
  left: -125px;
  z-index: 3;
  width: clamp(165px, 19vw, 225px);
  height: clamp(220px, 27vw, 310px);
  animation-delay: 0.32s;
}

.mw-side-right {
  bottom: 56px;
  right: -125px;
  z-index: 3;
  width: clamp(165px, 19vw, 225px);
  height: clamp(220px, 27vw, 310px);
  animation-delay: 0.4s;
}

.m-waifu.from-top {
  animation: mWaifuTop 0.58s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.m-waifu.from-bottom {
  animation: mWaifuBottom 0.58s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes mWaifuTop {
  from {
    opacity: 0;
    transform: translateY(-48px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes mWaifuBottom {
  from {
    opacity: 0;
    transform: translateY(48px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.portrait-aura {
  position: absolute;
  width: 290px;
  height: 290px;
  top: 46%;
  left: 50%;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  display: none;
  pointer-events: none;
  z-index: 0;
}

.center-nameplate {
  position: relative;
  z-index: 3;
  margin-top: -0.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  text-align: center;
}

.nameplate-num {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.16em;
  color: var(--m-accent);
}

.nameplate-name {
  font-family: 'Orbitron', var(--font-sans);
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--m-text);
  letter-spacing: 0.04em;
}

.nameplate-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.35rem;
}

.nameplate-tag {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  font-weight: 700;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  border: 1px solid var(--m-border);
  background: var(--m-surface);
  color: var(--m-accent);
}

.side-selector {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  min-width: 0;
}

.selector-label {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--m-accent, #0284c7);
  padding-left: 0.45rem;
}

.member-info {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.member-badge {
  align-self: flex-start;
  padding: 0.35rem 0.85rem;
  border-radius: 999px;
  border: 1px solid var(--m-accent, #0284c7);
  background: var(--m-surface, #e0f2fe);
  color: var(--m-accent, #0284c7);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.member-fullname {
  margin: 0;
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(1.5rem, 3vw, 2.55rem);
  line-height: 1.15;
  color: var(--m-text, #0b0f19);
}

.member-nickname {
  margin: 0;
  font-size: 1rem;
  color: var(--m-text, #0b0f19);
}

.member-nickname strong {
  color: var(--m-accent, #0284c7);
}

.member-portrait-wrap {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

.portrait-frame {
  position: relative;
  width: 100%;
  max-width: 310px;
  aspect-ratio: 3 / 4;
  overflow: visible;
  background: transparent;
}

.portrait-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center bottom;
  display: block;
  filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.24));
}

.overlap-outline-text {
  position: absolute;
  bottom: 1.15rem;
  left: -1.25rem;
  z-index: 4;
  font-family: 'Orbitron', var(--font-sans);
  font-weight: 900;
  font-size: clamp(2rem, 4.4vw, 3.6rem);
  text-transform: uppercase;
  color: transparent;
  -webkit-text-stroke: 1.5px rgba(255, 255, 255, 0.95);
  pointer-events: none;
  user-select: none;
}

.mobile-members-grid {
  display: none;
}

/* Panel detail anggota (dibuka dari grid HP) */
.member-sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(0, 0, 0, 0.7);
}

.member-sheet {
  position: relative;
  isolation: isolate;
  width: min(480px, 100%);
  height: 100dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--m-bg);
  color: var(--m-text);
  text-align: center;
}

.member-sheet.sheet-habib {
  background: #000000;
  color: #ffffff;
}

.sheet-enter-active,
.sheet-leave-active {
  transition: opacity 0.3s ease;
}

.sheet-enter-active .member-sheet,
.sheet-leave-active .member-sheet {
  transition: transform 0.3s cubic-bezier(0.32, 0.72, 0, 1);
}

.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
}

.sheet-enter-from .member-sheet,
.sheet-leave-to .member-sheet {
  transform: translateY(100%);
}

/* Jangan bisa dipencet lagi selama panel sedang menutup */
.sheet-leave-active {
  pointer-events: none;
}

.sheet-close {
  transition: transform 0.2s ease;
}

.sheet-close:active {
  transform: scale(0.85) rotate(90deg);
}

.sheet-bg {
  position: absolute;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
  background-image: radial-gradient(var(--m-ghost) 1.5px, transparent 1.5px);
  background-size: 24px 24px;
}

.sheet-decor-grid .sheet-bg {
  background-image:
    linear-gradient(var(--m-ghost) 1px, transparent 1px),
    linear-gradient(90deg, var(--m-ghost) 1px, transparent 1px);
  background-size: 46px 46px;
}

.sheet-decor-cosmic .sheet-bg {
  background-image:
    radial-gradient(circle at 0% 8%, rgba(109, 40, 217, 0.55), transparent 55%),
    radial-gradient(circle at 100% 92%, rgba(139, 92, 246, 0.5), transparent 55%);
  background-size: 100% 100%;
}

.sheet-giant-num {
  position: absolute;
  top: 3.5rem;
  right: 0.5rem;
  font-family: 'Orbitron', var(--font-sans);
  font-size: 8rem;
  font-weight: 900;
  line-height: 0.85;
  color: transparent;
  -webkit-text-stroke: 1.5px var(--m-ghost);
}

.sheet-ring {
  position: absolute;
  top: 36%;
  left: 50%;
  width: 118%;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 1.5px dashed var(--m-border);
  opacity: 0.65;
}

.sheet-marquee {
  position: absolute;
  top: 36%;
  left: 0;
  right: 0;
  transform: translateY(-50%);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.sheet-track {
  display: flex;
  width: max-content;
  white-space: nowrap;
  font-family: 'Orbitron', var(--font-sans);
  font-size: 3.4rem;
  font-weight: 900;
  line-height: 1.15;
  text-transform: uppercase;
  color: var(--m-ghost);
  animation: sheet-marquee 18s linear infinite;
}

.sheet-track-outline {
  color: transparent;
  -webkit-text-stroke: 1.5px var(--m-ghost);
}

.sheet-track-reverse {
  animation-direction: reverse;
}

@keyframes sheet-marquee {
  to {
    transform: translateX(-50%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .sheet-track {
    animation: none;
  }
}

.sheet-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.45rem;
  padding: 3.5rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom));
}

/* Rata tengah vertikal tanpa memotong konten saat layar pendek */
.sheet-body > :first-child {
  margin-top: auto;
}

.sheet-body > :last-child {
  margin-bottom: auto;
}

.sheet-close {
  position: absolute;
  z-index: 2;
  top: 0.75rem;
  right: 0.75rem;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid var(--m-border);
  background: var(--m-surface);
  color: var(--m-text);
  font-size: 1.4rem;
  cursor: pointer;
}

.sheet-photo {
  width: min(240px, 64vw);
  height: auto;
  max-height: 40dvh;
  flex-shrink: 0;
  object-fit: contain;
  filter: drop-shadow(0 14px 24px rgba(0, 0, 0, 0.25));
}

.sheet-absen {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: var(--m-accent);
}

.sheet-name {
  margin: 0;
  font-size: 1.25rem;
  line-height: 1.25;
}

.sheet-role {
  margin: 0;
  font-size: 0.85rem;
  color: var(--m-muted);
}

.sheet-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.35rem;
}

.sheet-tag {
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
  border: 1px solid var(--m-border);
  background: var(--m-surface);
  color: var(--m-accent);
  font-family: var(--font-mono);
  font-size: 0.66rem;
  font-weight: 700;
}

.sheet-actions {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  width: 100%;
  margin-top: 0.6rem;
}

.sheet-btn {
  display: block;
  padding: 0.8rem 1rem;
  border-radius: 999px;
  border: 1.5px solid var(--m-accent);
  background: var(--m-surface);
  color: var(--m-accent);
  font-family: var(--font-mono);
  font-size: 0.85rem;
  font-weight: 800;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
}

.sheet-btn-special {
  border-color: #f59e0b;
  background: linear-gradient(120deg, #fde68a, #f59e0b);
  color: #1c1203;
}

@media (max-width: 900px) {
  .members-fullscreen {
    height: auto;
    min-height: auto;
    background: var(--m-bg);
    color: var(--m-text);
    padding: 4.5rem 0 3rem;
    transition: none;
  }

  .welcome-overlay,
  .decor-layer,
  .showcase-stage,
  .header-right {
    display: none;
  }

  .mobile-members-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 0.85rem;
    margin-top: 0.5rem;
  }

  .mobile-member-card {
    background: var(--m-surface);
    border: 1.5px solid var(--m-border);
    border-radius: 12px;
    padding: 0.65rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    position: relative;
    font-family: inherit;
    cursor: pointer;
  }

  .mobile-member-card:active {
    transform: scale(0.97);
  }

  .mobile-special-mark {
    position: absolute;
    top: 0.3rem;
    right: 0.3rem;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #f59e0b;
    color: #1c1203;
    font-size: 0.8rem;
  }

  .mobile-photo-box {
    display: block;
    width: 100%;
    aspect-ratio: 3 / 4;
    border-radius: 8px;
    overflow: hidden;
    background: var(--m-bg);
  }

  .mobile-photo {
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: center bottom;
    display: block;
  }

  .mobile-member-name {
    margin: 0;
    font-size: 0.8rem;
    font-weight: 700;
    line-height: 1.25;
    text-align: center;
    color: var(--m-text);
  }
}
</style>
