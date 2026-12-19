<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { classInfo } from '@/data/classData'
import FooterGlyphLogo from '@/components/ui/FooterGlyphLogo.vue'
import { animateOnScroll, useGsapContext } from '@/composables/useGsapAnimations'

const emit = defineEmits<{
  openHome: [target?: string]
  openMembers: []
  openHomeroom: []
  openHudaEsport: []
  openSection: [target: string]
}>()

const footerRef = ref<HTMLElement | null>(null)
const { initGsap } = useGsapContext(() => footerRef.value)

const scrollToTop = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  initGsap(() => {
    animateOnScroll('.footer-inner > *', '.footer-inner', { y: 18, duration: 0.45, stagger: 0.08 })
  })
})
</script>

<template>
  <footer ref="footerRef" class="footer">
    <div class="footer-glyph-band">
      <FooterGlyphLogo />
    </div>

    <div class="container footer-inner">
      <div class="footer-brand">
        <strong>{{ classInfo.fullName }}</strong>
        <p class="footer-note">
          {{ classInfo.school }} • {{ classInfo.academicYear }} • {{ classInfo.totalStudents }} Siswa
        </p>
        <p class="footer-tagline">{{ classInfo.tagline }}</p>
      </div>

      <nav class="footer-nav" aria-label="Navigasi Footer">
        <button type="button" class="footer-link" @click="emit('openHome', '#hero')">Home</button>
        <button type="button" class="footer-link" @click="emit('openSection', '#about')">About</button>
        <button type="button" class="footer-link" @click="emit('openSection', '#info-kelas')">Info Kelas</button>
        <button type="button" class="footer-link" @click="emit('openSection', '#gallery')">Gallery</button>
        <button type="button" class="footer-link" @click="emit('openSection', '#randomizer')">Randomizer</button>
        <button type="button" class="footer-link" @click="emit('openHomeroom')">Wali Kelas</button>
        <button type="button" class="footer-link" @click="emit('openHudaEsport')">Human Danger</button>
        <button type="button" class="footer-link" @click="emit('openMembers')">Members</button>
      </nav>

      <div class="footer-actions">
        <button type="button" class="footer-top-btn" @click="scrollToTop">
          ↑ Ke Atas
        </button>
        <p class="footer-note">Dibuat oleh siswa {{ classInfo.name }}</p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  border-top: 1px solid var(--border);
  padding: 1.5rem 0 2.25rem;
  margin-top: 2rem;
  background: rgba(0, 0, 0, 0.45);
  overflow: hidden;
}

.footer-glyph-band {
  width: 100%;
  margin-bottom: 1.25rem;
}

.footer-inner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1.25rem 2rem;
}

.footer-brand strong {
  font-size: 1rem;
  color: var(--text-primary);
}

.footer-note {
  margin: 0.25rem 0 0;
  font-size: 0.85rem;
  color: var(--text-muted);
}

.footer-tagline {
  margin: 0.2rem 0 0;
  font-size: 0.78rem;
  font-family: var(--font-mono);
  color: var(--accent-secondary);
}

.footer-nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem 0.9rem;
}

.footer-link {
  border: none;
  background: transparent;
  padding: 0.2rem 0;
  font-family: inherit;
  font-size: 0.85rem;
  color: var(--text-muted);
  cursor: pointer;
  transition: color 0.2s ease;
}

.footer-link:hover {
  color: var(--text-primary);
}

.footer-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;
}

.footer-top-btn {
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text-primary);
  border-radius: 2px;
  min-height: 44px;
  padding: 0 0.95rem;
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.footer-top-btn:hover {
  border-color: var(--accent-secondary);
  background: var(--surface-hover);
}

.footer-top-btn:focus-visible {
  outline: 2px solid var(--accent-secondary);
  outline-offset: 2px;
}

@media (max-width: 760px) {
  .footer-actions {
    align-items: flex-start;
  }
}
</style>
