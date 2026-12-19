<script setup lang="ts">
import { defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { ScrollSmoother } from 'gsap/ScrollSmoother'
import { isLowEndDevice } from '@/composables/useGsapAnimations'
import { startBackgroundImagePreload } from '@/utils/imagePreloader'
import NavbarSection from './components/sections/NavbarSection.vue'
import HeroSection from './components/sections/HeroSection.vue'
import AboutSection from './components/sections/AboutSection.vue'
import IntroGlyphTransition from './components/ui/IntroGlyphTransition.vue'
import siteMotif from '@/assets/gallery-motif.svg'

const SchoolIntro3D = defineAsyncComponent(() => import('./components/3d/SchoolIntro3D.vue'))
const ClassBoardSection = defineAsyncComponent(() => import('./components/sections/ClassBoardSection.vue'))
const HomeroomSection = defineAsyncComponent(() => import('./components/sections/HomeroomTimelineSection.vue'))
const MembersSection = defineAsyncComponent(() => import('./components/sections/MembersSection.vue'))
const HudaSquadSection = defineAsyncComponent(() => import('./components/sections/HudaSquadSection.vue'))
const GallerySection = defineAsyncComponent(() => import('./components/sections/GallerySection.vue'))
const RandomizerSection = defineAsyncComponent(() => import('./components/sections/RandomizerSection.vue'))
const FooterSection = defineAsyncComponent(() => import('./components/sections/FooterSection.vue'))

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, ScrollSmoother)

type PageView = 'home' | 'homeroom' | 'members' | 'huda-esport'

const getPageFromHash = (): PageView => {
  if (typeof window === 'undefined') return 'home'
  const hash = window.location.hash.toLowerCase()
  if (hash === '#wali-kelas') return 'homeroom'
  if (hash === '#members') return 'members'
  if (hash === '#huda-esport' || hash === '#huda-squad') return 'huda-esport'
  return 'home'
}

const isMobileView = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches
const isLowEnd = isLowEndDevice()
const activePage = ref<PageView>(getPageFromHash())
const showIntro = ref(!isMobileView && !isLowEnd && activePage.value === 'home')
const showTransition = ref(false)

let smoother: ScrollSmoother | null = null
let contentResizeObserver: ResizeObserver | null = null
let contentRefreshTimer: number | null = null

const destroySmoother = () => {
  if (contentRefreshTimer !== null) {
    clearTimeout(contentRefreshTimer)
    contentRefreshTimer = null
  }
  contentResizeObserver?.disconnect()
  contentResizeObserver = null
  if (smoother) {
    smoother.kill()
    smoother = null
  }
}

const initSmoother = () => {
  destroySmoother()
  if (isLowEnd || showIntro.value || activePage.value !== 'home') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  const wrapper = document.getElementById('smooth-wrapper')
  const content = document.getElementById('smooth-content')
  if (!wrapper || !content) return

  smoother = ScrollSmoother.create({
    wrapper,
    content,
    smooth: 1.2,
    smoothTouch: 0,
    effects: false,
    normalizeScroll: { allowNestedScroll: true },
    ignoreMobileResize: true,
  })

  if (typeof ResizeObserver !== 'undefined') {
    let lastH = content.scrollHeight
    contentResizeObserver = new ResizeObserver(() => {
      const nextH = content.scrollHeight
      if (Math.abs(nextH - lastH) < 4) return
      lastH = nextH
      if (contentRefreshTimer !== null) clearTimeout(contentRefreshTimer)
      contentRefreshTimer = window.setTimeout(() => {
        contentRefreshTimer = null
        ScrollTrigger.sort()
        ScrollTrigger.refresh()
      }, 90)
    })
    contentResizeObserver.observe(content)
  }
}

const forceScrollTop = () => {
  if (smoother) {
    smoother.scrollTop(0)
  }
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  document.documentElement.scrollTop = 0
  document.body.scrollTop = 0
}

const handleIntroComplete = async () => {
  forceScrollTop()
  showTransition.value = true
  showIntro.value = false
  await nextTick()
  initSmoother()
  smoother?.paused(true)
  forceScrollTop()
  requestAnimationFrame(() => {
    forceScrollTop()
    ScrollTrigger.refresh()
  })
}

const handleTransitionDone = () => {
  showTransition.value = false
  forceScrollTop()
  smoother?.paused(false)
  requestAnimationFrame(() => {
    forceScrollTop()
    ScrollTrigger.refresh()
  })
}

const scrollToElement = (section: string) => {
  const target = section.replace(/^#/, '')
  const el = document.getElementById(target)
  if (!el) return
  if (smoother) {
    smoother.scrollTo(el, true, 'top top')
    return
  }
  gsap.to(window, {
    scrollTo: { y: el, autoKill: true },
    duration: isLowEnd ? 0.35 : 0.75,
    ease: 'power3.out',
  })
}

const openPage = async (page: PageView, section?: string) => {
  const targetHash =
    page === 'homeroom'
      ? '#wali-kelas'
      : page === 'members'
        ? '#members'
        : page === 'huda-esport'
          ? '#huda-esport'
          : section
            ? `#${section.replace(/^#/, '')}`
            : '#hero'

  const pageChanged = activePage.value !== page
  activePage.value = page

  if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
    window.history.pushState(null, '', targetHash)
  }

  await nextTick()

  if (page === 'home' && section && section.replace(/^#/, '') !== 'hero') {
    scrollToElement(section)
  } else {
    forceScrollTop()
  }

  if (pageChanged) {
    await nextTick()
    ScrollTrigger.refresh()
  }
}

const scrollToHome = (target?: string) => {
  void openPage('home', target ?? '#hero')
}

const openSection = (section: string) => {
  void openPage('home', section)
}

const handleHashChange = async () => {
  const nextPage = getPageFromHash()
  const hash = window.location.hash
  activePage.value = nextPage
  await nextTick()

  if (nextPage === 'home' && hash && hash !== '#hero') {
    scrollToElement(hash)
  } else {
    forceScrollTop()
  }

  ScrollTrigger.refresh()
}

const pageTitleMap: Record<PageView, string> = {
  home: 'XI RPL 2 | Website Kelas',
  homeroom: 'Wali Kelas — XI RPL 2',
  members: 'Anggota Kelas — XI RPL 2',
  'huda-esport': 'Huda Esport — XI RPL 2',
}

const updateDocumentTitle = (page: PageView) => {
  if (typeof document !== 'undefined') {
    document.title = pageTitleMap[page]
  }
}

watch(
  activePage,
  (page) => {
    updateDocumentTitle(page)
  },
  { immediate: true },
)

watch([activePage, showIntro], async ([page, intro]) => {
  if (page !== 'home' || intro) {
    destroySmoother()
    return
  }
  await nextTick()
  initSmoother()
  ScrollTrigger.refresh()
})

onMounted(() => {
  window.addEventListener('hashchange', handleHashChange)
  startBackgroundImagePreload()
  initSmoother()
})

onUnmounted(() => {
  window.removeEventListener('hashchange', handleHashChange)
  destroySmoother()
})
</script>

<template>
  <SchoolIntro3D v-if="showIntro" @complete="handleIntroComplete" />

  <div v-else class="app-shell">
    <IntroGlyphTransition v-if="showTransition" @done="handleTransitionDone" />
    <div
      v-if="activePage !== 'huda-esport'"
      class="site-motif-background"
      :style="{ backgroundImage: 'url(' + siteMotif + ')' }"
      aria-hidden="true"
    ></div>
    <NavbarSection
      v-if="activePage !== 'huda-esport'"
      :active-page="activePage"
      @open-home="scrollToHome"
      @open-members="openPage('members')"
      @open-homeroom="openPage('homeroom')"
      @open-huda-esport="openPage('huda-esport')"
      @open-section="openSection"
    />
    <div v-if="activePage === 'home'" id="smooth-wrapper">
      <div id="smooth-content">
        <main>
          <HeroSection @open-members="openPage('members')" />
          <AboutSection />
          <ClassBoardSection />
          <GallerySection />
          <RandomizerSection />
          <SchoolIntro3D mode="showcase" />
        </main>
        <FooterSection
          @open-home="scrollToHome"
          @open-members="openPage('members')"
          @open-homeroom="openPage('homeroom')"
          @open-huda-esport="openPage('huda-esport')"
          @open-section="openSection"
        />
      </div>
    </div>
    <main v-else-if="activePage === 'homeroom'">
      <HomeroomSection
        @back-home="openPage('home')"
        @open-members="openPage('members')"
      />
      <FooterSection
        @open-home="scrollToHome"
        @open-members="openPage('members')"
        @open-homeroom="openPage('homeroom')"
        @open-huda-esport="openPage('huda-esport')"
        @open-section="openSection"
      />
    </main>
    <main v-else-if="activePage === 'members'">
      <MembersSection
        @back-home="openPage('home')"
        @open-homeroom="openPage('homeroom')"
      />
    </main>
    <main v-else-if="activePage === 'huda-esport'" class="huda-page-main">
      <HudaSquadSection
        @back-home="openPage('home')"
        @open-home="scrollToHome"
        @open-members="openPage('members')"
        @open-homeroom="openPage('homeroom')"
        @open-section="openSection"
      />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  position: relative;
  isolation: isolate;
  min-height: 100vh;
  background: #000000;
}

.site-motif-background {
  position: fixed;
  z-index: 0;
  inset: -24px;
  background-repeat: repeat;
  background-position: 0 0;
  background-size: 220px 220px;
  opacity: 0.22;
  -webkit-mask-image: radial-gradient(ellipse at center, transparent 0%, rgba(0, 0, 0, 0.3) 36%, #000000 86%);
  mask-image: radial-gradient(ellipse at center, transparent 0%, rgba(0, 0, 0, 0.3) 36%, #000000 86%);
  pointer-events: none;
  animation: site-motif-drift 54s ease-in-out infinite;
}

@keyframes site-motif-drift {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }

  50% {
    transform: translate3d(-16px, 12px, 0);
  }
}

.app-shell > main,
.app-shell > footer {
  position: relative;
  z-index: 1;
}

@media (max-width: 700px) {
  .site-motif-background {
    background-size: 180px 180px;
    opacity: 0.15;
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-motif-background {
    animation: none;
  }
}

:global(html[data-low-end='true']) .site-motif-background {
  animation: none;
}
</style>
