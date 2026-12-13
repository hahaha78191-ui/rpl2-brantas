<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { Student } from '@/data/classData'

const props = defineProps<{
  students: Student[]
  activeIndex: number
}>()

const emit = defineEmits<{
  select: [index: number]
}>()

const stripRef = ref<HTMLElement | null>(null)

watch(
  () => props.activeIndex,
  async (newIdx) => {
    await nextTick()
    const strip = stripRef.value
    if (!strip) return
    const activeBtn = strip.children[newIdx] as HTMLElement | undefined
    if (!activeBtn) return

    const isVertical = window.innerWidth > 900
    if (isVertical) {
      const targetTop = activeBtn.offsetTop - strip.clientHeight / 2 + activeBtn.offsetHeight / 2
      strip.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
    } else {
      const targetLeft = activeBtn.offsetLeft - strip.clientWidth / 2 + activeBtn.offsetWidth / 2
      strip.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' })
    }
  },
)
const getThumbVars = (student: Student) => {
  if (!student.theme) return undefined
  return {
    '--t-bg': '#101010',
    '--t-text': '#f8fafc',
    '--t-accent': student.theme.accent,
    '--t-accent-text': student.theme.accentText,
    '--t-border': 'rgba(255, 255, 255, 0.16)',
  }
}
</script>

<template>
  <div ref="stripRef" class="thumb-strip" role="listbox" aria-label="Daftar anggota XI RPL 2">
    <button
      v-for="(student, idx) in students"
      :key="student.id"
      type="button"
      class="thumb-item"
      :class="{ active: idx === activeIndex, 'has-theme': Boolean(student.theme) }"
      :style="getThumbVars(student)"
      :aria-selected="idx === activeIndex"
      @click="emit('select', idx)"
    >
      <img
        :src="student.photo"
        :alt="student.name"
        loading="eager"
        decoding="async"
        class="thumb-img"
      />
      <div class="thumb-meta">
        <span class="thumb-num">{{ String(idx + 1).padStart(2, '0') }}</span>
        <span class="thumb-name">
          {{ student.nickname }}
          <span v-if="student.portfolio" class="thumb-web" title="Memiliki website portfolio"
            >W</span
          >
        </span>
      </div>
    </button>
  </div>
</template>

<style scoped>
.thumb-strip {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 430px;
  gap: 0.55rem;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 0.35rem 0.45rem;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.35) #101010;
}

.thumb-strip::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}

.thumb-strip::-webkit-scrollbar-track {
  background: #101010;
  border-radius: 999px;
}

.thumb-strip::-webkit-scrollbar-thumb {
  background: rgba(2, 132, 199, 0.45);
  border-radius: 999px;
}

.thumb-item {
  flex: 0 0 auto;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.45rem 0.85rem 0.45rem 0.5rem;
  border-radius: 12px;
  border: 1.5px solid rgba(2, 132, 199, 0.2);
  border-left: 4px solid transparent;
  background: #101010;
  color: #f8fafc;
  cursor: pointer;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    transform 0.2s ease,
    color 0.2s ease;
}

.thumb-item.has-theme {
  border-color: var(--t-border);
  border-left-color: var(--t-accent);
  background: var(--t-bg);
  color: var(--t-text);
}

.thumb-item.has-theme .thumb-num,
.thumb-item.has-theme .thumb-web {
  color: var(--t-accent);
}

.thumb-item.has-theme:hover {
  border-color: var(--t-accent);
}

.thumb-item.has-theme.active {
  border-color: var(--t-accent);
  border-left-color: var(--t-text);
  background: var(--t-accent);
  color: var(--t-accent-text);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.2);
}

.thumb-item.has-theme.active .thumb-num,
.thumb-item.has-theme.active .thumb-web {
  color: var(--t-accent-text);
}

.thumb-item:hover {
  border-color: #0284c7;
  transform: translateX(-4px);
  background: #1a1a1a;
}

.thumb-item.active {
  border-color: #0284c7;
  border-left-color: #0b0f19;
  background: #0284c7;
  color: #ffffff;
  transform: translateX(-6px);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.2);
}

.thumb-img {
  width: 38px;
  height: 38px;
  border-radius: 8px;
  object-fit: cover;
  object-position: center top;
  display: block;
}

.thumb-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  line-height: 1.2;
}

.thumb-num {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  color: #0284c7;
  font-weight: 700;
}

.thumb-item.active .thumb-num {
  color: #e0f2fe;
}

.thumb-name {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.85rem;
  font-weight: 700;
  white-space: nowrap;
}

.thumb-web {
  font-size: 0.72rem;
  color: #0284c7;
}

.thumb-item.active .thumb-web {
  color: #ffffff;
}

.thumb-item.is-habib .thumb-web {
  color: #c084fc;
}

@media (max-width: 900px) {
  .thumb-strip {
    flex-direction: row;
    max-height: none;
    overflow-y: hidden;
    overflow-x: auto;
  }

  .thumb-item {
    width: auto;
    border-radius: 999px;
    border-left-width: 1.5px;
  }

  .thumb-item:hover,
  .thumb-item.active {
    transform: translateY(-2px);
    border-left-color: #0284c7;
  }

  .thumb-img {
    border-radius: 50%;
  }
}
</style>
