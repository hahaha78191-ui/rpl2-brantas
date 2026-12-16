<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { classInfo } from '@/data/classData'
import { useGsapContext } from '@/composables/useGsapAnimations'

const props = withDefaults(
  defineProps<{
    activePage?: 'home' | 'homeroom' | 'members' | 'huda-esport'
  }>(),
  {
    activePage: 'home',
  },
)

const emit = defineEmits<{
  openHome: [target?: string]
  openMembers: []
  openHomeroom: []
  openHudaEsport: []
  openSection: [target: string]
}>()

const navRef = ref<HTMLElement | null>(null)
const isMenuOpen = ref(false)
const isPastHero = ref(false)
const isAboutActive = ref(false)
const { gsap, initGsap } = useGsapContext(() => navRef.value)

const navLinks = [
  { label: 'Wali Kelas', href: '#wali-kelas' },
  { label: 'Home', href: '#hero' },
  { label: 'About Us', href: '#about' },
  { label: 'Info Kelas', href: '#info-kelas' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Acak Siswa / Kelompok', href: '#randomizer' },
  { label: 'Huda Esport', href: '#huda-esport' },
  { label: 'View Members', href: '#members' },
]

const closeMenu = () => {
  isMenuOpen.value = false
}

const handleNavClick = (event: MouseEvent, href: string) => {
  closeMenu()
  if (href === '#members') {
    event.preventDefault()
    emit('openMembers')
  } else if (href === '#wali-kelas') {
    event.preventDefault()
    emit('openHomeroom')
  } else if (href === '#huda-esport') {
    event.preventDefault()
    emit('openHudaEsport')
  } else {
    event.preventDefault()
    if (href === '#hero') {
      emit('openHome', href)
    } else {
      emit('openSection', href)
    }
  }
}

const isLinkActive = (href: string) => {
  if (props.activePage === 'homeroom') return href === '#wali-kelas'
  if (props.activePage === 'members') return href === '#members'
  if (props.activePage === 'huda-esport') return href === '#huda-esport'
  return href === '#hero'
}

const handleScroll = () => {
  if (props.activePage !== 'home') {
    isPastHero.value = true
    isAboutActive.value = false
    return
  }

  isPastHero.value = window.scrollY > window.innerHeight * 0.75
  const aboutSection = document.getElementById('about')
  const viewportMiddle = window.innerHeight / 2
  isAboutActive.value = Boolean(
    aboutSection &&
      aboutSection.getBoundingClientRect().top <= viewportMiddle &&
      aboutSection.getBoundingClientRect().bottom >= viewportMiddle,
  )
}

watch(
  () => props.activePage,
  () => {
    handleScroll()
  },
)

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true })
  handleScroll()

  initGsap(() => {
    gsap.from('.nav-inner', {
      y: -24,
      opacity: 0,
      duration: 0.7,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    })
  })
})

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <header
    ref="navRef"
    class="navbar"
    :class="{ 'past-hero': isPastHero, 'about-active': isAboutActive }"
  >
    <div class="container nav-inner">
      <a href="#hero" class="brand" @click="handleNavClick($event, '#hero')">
        <span class="brand-text">{{ classInfo.name }}</span>
      </a>

      <nav id="main-navigation" class="nav-links" :class="{ open: isMenuOpen }" aria-label="Main navigation">
        <a
          v-for="link in navLinks"
          :key="link.href"
          :href="link.href"
          class="nav-link"
          :class="{ 'is-active': isLinkActive(link.href) }"
          @click="handleNavClick($event, link.href)"
        >
          {{ link.label }}
        </a>
      </nav>

      <button
        class="menu-toggle"
        type="button"
        :aria-label="isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'"
        aria-controls="main-navigation"
        :aria-expanded="isMenuOpen"
        :class="{ open: isMenuOpen }"
        @click="isMenuOpen = !isMenuOpen"
      >
        <span></span>
        <span></span>
        <span></span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.navbar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 50;
  background: transparent;
}

.nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 70px;
}

.brand {
  display: inline-flex;
  align-items: center;
  font-weight: 700;
  font-size: 1.1rem;
  color: #ffffff;
  text-shadow: 0 2px 10px rgba(15, 23, 42, 0.35);
  transition: color 0.25s ease, text-shadow 0.25s ease;
}

.nav-links {
  position: fixed;
  top: 50%;
  right: calc(1.25rem + 56px);
  display: none;
  flex-direction: column;
  align-items: stretch;
  gap: 0.25rem;
  width: min(320px, calc(100vw - 5.5rem));
  padding: 0.75rem;
  background: rgba(8, 8, 8, 0.97);
  border: 1px solid var(--border);
  border-radius: 14px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.18);
  transform: translateY(-50%);
}

.nav-link {
  padding: 0.65rem 0.75rem;
  border-radius: 8px;
  color: var(--text-primary);
  font-size: 0.95rem;
  font-weight: 600;
  transition: color 0.2s ease, background-color 0.2s ease;
}

.nav-link:hover,
.nav-link.is-active {
  color: var(--accent);
  background: var(--surface-hover);
}

.navbar.past-hero .brand {
  color: var(--text-primary);
  text-shadow: none;
}

.navbar.about-active .brand {
  color: #ffffff;
  text-shadow: 0 2px 10px rgba(15, 23, 42, 0.35);
}

.menu-toggle {
  position: fixed;
  top: 50%;
  right: 1.25rem;
  z-index: 51;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 5px;
  width: 44px;
  height: 44px;
  padding: 0;
  background: #080808;
  border: 1px solid var(--border);
  border-radius: 50%;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.16);
  cursor: pointer;
  transform: translateY(-50%);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.menu-toggle:hover {
  transform: translateY(-50%) scale(1.05);
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.2);
}

.menu-toggle span {
  width: 24px;
  height: 2px;
  background: var(--text-primary);
  border-radius: 999px;
  transition: transform 0.2s ease, opacity 0.2s ease;
}

.menu-toggle.open span:first-child {
  transform: translateY(3.5px) rotate(45deg);
}

.menu-toggle.open span:nth-child(2) {
  opacity: 0;
}

.menu-toggle.open span:last-child {
  transform: translateY(-3.5px) rotate(-45deg);
}

@media (max-width: 768px) {
  .nav-links {
    right: calc(0.75rem + 56px);
    width: min(320px, calc(100vw - 5rem));
  }

  .menu-toggle {
    right: 0.75rem;
  }
}

.nav-links.open {
  display: flex;
}
</style>
