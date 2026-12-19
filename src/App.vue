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

const sectionPaths = new Set(['about', 'info-kelas', 'gallery', 'randomizer'])

const getRouteFromLocation = (): { page: PageView; section?: string } => {
  if (typeof window === 'undefined') return { page: 'home' }

  const rawPath = window.location.pathname.replace(/\/+$/, '').toLowerCase()
  const rawHash = window.location.hash.replace(/^#\/?/, '').toLowerCase()
  const segment = (rawPath && rawPath !== '' ? rawPath.replace(/^\/+/, '') : rawHash) || ''

  if (segment === 'wali-kelas') return { page: 'homeroom' }
  if (segment === 'members') return { page: 'members' }
  if (segment === 'huda-esport' || segment === 'huda-squad' || segment === 'human-danger') {
    return { page: 'huda-esport' }
  }
  if (sectionPaths.has(segment)) return { page: 'home', section: segment }
  return { page: 'home' }
}

const getPathForRoute = (page: PageView, section?: string): string => {
  if (page === 'homeroom') return '/wali-kelas'
  if (page === 'members') return '/members'
  if (page === 'huda-esport') return '/human-danger'
  const cleanSection = section?.replace(/^[#/]+/, '').toLowerCase()
  if (cleanSection && cleanSection !== 'hero' && sectionPaths.has(cleanSection)) {
    return `/${cleanSection}`
  }
  return '/'
}

const isMobileView = typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches
const isLowEnd = isLowEndDevice()
const initialRoute = getRouteFromLocation()
const activePage = ref<PageView>(initialRoute.page)
const showIntro = ref(!isMobileView && !isLowEnd && activePage.value === 'home' && !initialRoute.section)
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
  const cleanSection = section?.replace(/^[#/]+/, '')
  const targetPath = getPathForRoute(page, cleanSection)

  const pageChanged = activePage.value !== page
  activePage.value = page

  if (typeof window !== 'undefined') {
    const currentUrl = window.location.pathname + window.location.hash
    if (currentUrl !== targetPath) {
      window.history.pushState(null, '', targetPath)
    }
  }

  await nextTick()

  if (page === 'home' && cleanSection && cleanSection !== 'hero') {
    scrollToElement(cleanSection)
  } else {
    forceScrollTop()
  }

  if (pageChanged) {
    await nextTick()
    ScrollTrigger.refresh()
  }
}

const scrollToHome = (target?: string) => {
  void openPage('home', target ?? 'hero')
}

const openSection = (section: string) => {
  void openPage('home', section)
}

const handleRouteChange = async () => {
  const { page, section } = getRouteFromLocation()
  activePage.value = page
  await nextTick()

  if (page === 'home' && section && section !== 'hero') {
    scrollToElement(section)
  } else {
    forceScrollTop()
  }

  ScrollTrigger.refresh()
}

const pageTitleMap: Record<PageView, string> = {
  home: 'XI RPL 2 | Website Kelas',
  homeroom: 'Wali Kelas — XI RPL 2',
  members: 'Anggota Kelas — XI RPL 2',
  'huda-esport': 'Human Danger — XI RPL 2',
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
  window.addEventListener('popstate', handleRouteChange)
  window.addEventListener('hashchange', handleRouteChange)

  // Clean up any legacy #hash URL into a clean pathname URL
  const { page, section } = getRouteFromLocation()
  const cleanPath = getPathForRoute(page, section)
  if (window.location.hash || window.location.pathname !== cleanPath) {
    window.history.replaceState(null, '', cleanPath)
  }

  startBackgroundImagePreload()
  initSmoother()

  if (page === 'home' && section && section !== 'hero') {
    nextTick(() => scrollToElement(section))
  }
})

onUnmounted(() => {
  window.removeEventListener('popstate', handleRouteChange)
  window.removeEventListener('hashchange', handleRouteChange)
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
