<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { classInfo } from '@/data/classData'
import { useGsapContext } from '@/composables/useGsapAnimations'

const aboutRef = ref<HTMLElement | null>(null)
const { gsap, initGsap } = useGsapContext(() => aboutRef.value)
const highlightedWords = new Set([
  'sekadar',
  'belajar',
  'ide',
  'kode',
  'karya',
  'kreatif',
  'depan.',
])
let highlightColor = 0
const storyWords =
  `${classInfo.name} bukan sekadar kelas tapi ruang untuk belajar bersama berbagi ide menulis kode menciptakan karya digital menghadapi tantangan tumbuh kreatif menjaga kebersamaan dan membangun masa depan.`
    .split(/\s+/)
    .map((text, index) => ({
      text,
      initial: index < 5,
      highlight: highlightedWords.has(text) ? highlightColor++ % 5 : null,
    }))
const storyAccessibleText = storyWords.map((word) => word.text).join(' ')
const animatedWordCount = Math.max(1, storyWords.filter((word) => !word.initial).length)
const highlightDarkColors = ['#06121a', '#06160b', '#191400', '#1b0508', '#14081d']

onMounted(() => {
  initGsap(() => {
    const media = gsap.matchMedia()
    media.add('(min-width: 901px)', () => {
      const section = aboutRef.value
      const track = section?.querySelector<HTMLElement>('.about-horizontal-track')
      const intro = section?.querySelector<HTMLElement>('.about-intro-panel')
      const story = section?.querySelector<HTMLElement>('.about-story-panel')
      if (!section || !track || !intro || !story) return

      const horizontalDistance = () => Math.max(0, track.scrollWidth - section.clientWidth)
      const storyStart = (() => {
        return Math.max(0.08, Math.min(0.85, story.offsetLeft / Math.max(1, horizontalDistance())))
      })()
      const introDuration = Math.min(0.38, storyStart)
      const orbitStep = introDuration / 4
      const wordStagger = (1 - storyStart) / animatedWordCount

      // Entrance animation for intro panel: snappy & only plays when #about enters viewport
      const introEntrance = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 85%',
          once: true,
        },
      })

      introEntrance
        .fromTo(
          '.about-intro-meta',
          { opacity: 0, y: -10 },
          { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' },
        )
        .fromTo(
          ['.about-intro-kicker', '.about-intro-title', '.about-intro-school'],
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.36, stagger: 0.05, ease: 'power3.out' },
          '-=0.2',
        )
        .fromTo(
          '.about-intro-chip',
          { opacity: 0, y: 12, scale: 0.9 },
          { opacity: 1, y: 0, scale: 1, duration: 0.28, stagger: 0.04, ease: 'back.out(1.6)' },
          '-=0.22',
        )
        .fromTo(
          '.about-scroll-cue',
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' },
          '-=0.18',
        )

      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${horizontalDistance()}`,
          pin: true,
          scrub: 0.2,
          invalidateOnRefresh: true,
        },
      })

      timeline
        .to(track, { x: () => -horizontalDistance(), duration: 1, ease: 'none' }, 0)
        .fromTo(
          '.about-orbit-path',
          { strokeDashoffset: 18 },
          { strokeDashoffset: 0, duration: introDuration, ease: 'none' },
          0,
        )
        .fromTo(
          '.about-orbit-dot',
          { opacity: 0, scale: 0.4 },
          { opacity: 1, scale: 1, duration: 0.08, ease: 'back.out(2)' },
          0,
        )
        .to('.about-orbit-dot', { cx: 140, cy: 32, duration: orbitStep, ease: 'none' }, 0)
        .to('.about-orbit-dot', { cx: 430, cy: 36, duration: orbitStep, ease: 'none' }, orbitStep)
        .to(
          '.about-orbit-dot',
          { cx: 516, cy: 96, duration: orbitStep, ease: 'none' },
          orbitStep * 2,
        )
        .to(
          '.about-orbit-dot',
          { cx: 270, cy: 158, duration: orbitStep, ease: 'none' },
          orbitStep * 3,
        )
        .fromTo(
          '.about-story-overlay',
          { autoAlpha: 0, scale: 0.97 },
          { autoAlpha: 1, scale: 1, duration: 0.14, ease: 'none' },
          storyStart,
        )
        .fromTo(
          '.about-story-orbit-outer',
          { rotation: -9 },
          {
            rotation: 351,
            duration: 1 - storyStart,
            ease: 'none',
            transformOrigin: '50% 50%',
          },
          storyStart,
        )
        .fromTo(
          '.about-story-orbit-inner',
          { rotation: 12 },
          {
            rotation: -348,
            duration: 1 - storyStart,
            ease: 'none',
            transformOrigin: '50% 50%',
          },
          storyStart,
        )
        .fromTo(
          '.about-story-note',
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.18,
            stagger: 0.04,
            ease: 'power2.out',
          },
          storyStart,
        )
        .fromTo(
          '.about-word:not(.about-word-initial)',
          {
            opacity: 0,
            x: (index) => (index % 2 === 0 ? -36 : 36),
            y: (index) => (index % 3 === 0 ? -30 : 34),
            rotation: (index) => (index % 2 === 0 ? -5 : 5),
            scale: 0.82,
          },
          {
            opacity: 1,
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            duration: wordStagger * 0.85,
            stagger: wordStagger,
            ease: 'bounce.out',
          },
          storyStart,
        )

      // Animate highlighted words right as each word lands in center view
      const words = story.querySelectorAll<HTMLElement>('.about-word')
      words.forEach((el, index) => {
        const wordMeta = storyWords[index]
        if (!wordMeta || wordMeta.highlight === null) return
        const targetColor = highlightDarkColors[wordMeta.highlight] ?? '#06121a'
        const animIndex = wordMeta.initial ? 0 : Math.max(0, index - 5)
        const at = wordMeta.initial
          ? storyStart
          : Math.min(0.97, storyStart + animIndex * wordStagger + wordStagger * 0.25)
        timeline.fromTo(
          el,
          { backgroundSize: '0% 100%', color: '#f8f8f8' },
          {
            backgroundSize: '100% 100%',
            color: targetColor,
            duration: Math.min(wordStagger * 0.75, Math.max(0.01, 1 - at)),
            ease: 'power2.out',
          },
          at,
        )
      })
    })

    media.add('(max-width: 900px)', () => {
      const introTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: '.about-intro-panel',
          start: 'top 88%',
          once: true,
        },
      })

      introTimeline
        .fromTo(
          '.about-intro-meta',
          { opacity: 0, y: -10 },
          { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' },
        )
        .fromTo(
          ['.about-intro-kicker', '.about-intro-title', '.about-intro-school'],
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.34, stagger: 0.05, ease: 'power3.out' },
          '-=0.18',
        )
        .fromTo(
          '.about-orbit-path',
          { strokeDashoffset: 18 },
          { strokeDashoffset: 0, duration: 0.7, ease: 'power2.out' },
          '-=0.22',
        )
        .fromTo(
          '.about-orbit-dot',
          { opacity: 0, scale: 0.5 },
          { opacity: 1, scale: 1, duration: 0.22, ease: 'back.out(2)' },
          '-=0.45',
        )
        .fromTo(
          '.about-intro-chip',
          { opacity: 0, y: 12, scale: 0.9 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.26,
            stagger: 0.04,
            ease: 'back.out(1.6)',
          },
          '-=0.4',
        )
        .fromTo(
          '.about-scroll-cue',
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.24, ease: 'power2.out' },
          '-=0.15',
        )

      const storyTl = gsap.timeline({
        scrollTrigger: {
          trigger: '.about-story-panel',
          start: 'top 80%',
          once: true,
        },
      })

      storyTl.fromTo(
        '.about-word',
        {
          opacity: 0,
          x: (index) => (index % 2 === 0 ? -24 : 24),
          y: (index) => (index % 3 === 0 ? -20 : 22),
          scale: 0.88,
        },
        {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          duration: 0.35,
          stagger: 0.014,
          ease: 'bounce.out',
        },
      )

      const storyEl = aboutRef.value?.querySelector<HTMLElement>('.about-story-panel')
      storyEl?.querySelectorAll<HTMLElement>('.about-word').forEach((el, index) => {
        const wordMeta = storyWords[index]
        if (!wordMeta || wordMeta.highlight === null) return
        const targetColor = highlightDarkColors[wordMeta.highlight] ?? '#06121a'
        storyTl.fromTo(
          el,
          { backgroundSize: '0% 100%', color: '#f8f8f8' },
          {
            backgroundSize: '100% 100%',
            color: targetColor,
            duration: 0.35,
            ease: 'power2.out',
          },
          0.18 + index * 0.014,
        )
      })
    })
  })
})
</script>

<template>
  <section id="about" ref="aboutRef" class="section about-section" aria-labelledby="about-title">
    <div class="about-horizontal-track">
      <article class="about-intro-panel">
        <div class="about-intro-meta">
          <span>01 / WHO WE ARE</span>
          <span>{{ classInfo.name }}</span>
        </div>

        <div class="about-intro-content">
          <p class="about-intro-kicker">OUR CLASS · OUR STORY</p>
          <h2 id="about-title" class="about-intro-title">About <span>Us</span></h2>
          <p class="about-intro-school">{{ classInfo.school }} · {{ classInfo.academicYear }}</p>
          <div class="about-intro-chips">
            <span class="about-intro-chip">CODE</span>
            <span class="about-intro-chip">COLLABORATE</span>
            <span class="about-intro-chip">CREATE</span>
          </div>
        </div>

        <div class="about-motion-art" aria-hidden="true">
          <svg class="about-orbit" viewBox="0 0 540 190">
            <path
              class="about-orbit-path"
              pathLength="100"
              d="M24 96 C42 38 112 18 194 34 S330 68 420 34 S518 54 516 98 S424 172 334 150 S122 172 48 138 S10 112 24 96"
            />
            <circle class="about-orbit-dot" cx="24" cy="96" r="5" />
            <circle class="about-orbit-end" cx="516" cy="98" r="3.5" />
          </svg>
        </div>

        <p class="about-scroll-cue">SCROLL TO DISCOVER</p>
      </article>

      <div class="about-story-panel">
        <span class="about-story-index">02 / THE STORY</span>
        <p class="about-marquee-track" :aria-label="storyAccessibleText">
          <span
            v-for="(word, index) in storyWords"
            :key="`${word.text}-${index}`"
            class="about-word"
            :class="[
              word.initial ? 'about-word-initial' : '',
              word.highlight !== null ? `about-word-highlight-${word.highlight}` : '',
            ]"
            >{{ word.text }}</span
          >
        </p>
      </div>
    </div>

    <div class="about-story-overlay" aria-hidden="true">
      <div class="about-story-orbit about-story-orbit-outer">
        <span class="about-story-orbit-dot about-story-orbit-dot-green"></span>
      </div>
      <div class="about-story-orbit about-story-orbit-inner">
        <span class="about-story-orbit-dot about-story-orbit-dot-blue"></span>
      </div>
      <span class="about-story-note about-story-note-top">THE PEOPLE BEHIND THE CODE</span>
      <span class="about-story-note about-story-note-left">XI / RPL / 02</span>
      <span class="about-story-note about-story-note-bottom">LEARN · BUILD · GROW</span>
    </div>
  </section>
</template>

<style scoped>
.about-section {
  position: relative;
  display: flex;
  overflow: hidden;
  isolation: isolate;
  background: transparent;
  color: #ffffff;
}

.about-horizontal-track {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: stretch;
  width: max-content;
  min-width: 100%;
  height: 100vh;
  will-change: transform;
}

.about-intro-panel {
  position: relative;
  display: grid;
  flex: 0 0 100vw;
  place-items: center;
  width: 100vw;
  height: 100vh;
  min-height: 640px;
  overflow: hidden;
  isolation: isolate;
}

.about-intro-meta {
  position: absolute;
  z-index: 3;
  top: 2.4rem;
  right: 8vw;
  left: 8vw;
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  color: rgba(255, 255, 255, 0.58);
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.about-intro-content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 1.5rem;
  text-align: center;
}

.about-intro-kicker {
  margin: 0 0 1.25rem;
  color: #53ed91;
  font-family: var(--font-mono);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.2em;
}

.about-intro-title {
  margin: 0;
  color: #fff;
  font-size: clamp(5rem, 11vw, 10rem);
  font-weight: 850;
  letter-spacing: -0.085em;
  line-height: 0.9;
}

.about-intro-title span {
  color: #43c7ff;
}

.about-intro-school {
  margin: 1.5rem 0 0;
  color: rgba(255, 255, 255, 0.68);
  font-size: clamp(0.85rem, 1.3vw, 1.05rem);
  letter-spacing: 0.04em;
}

.about-intro-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.65rem;
  margin-top: 2rem;
}

.about-intro-chip {
  display: inline-flex;
  align-items: center;
  min-height: 2.1rem;
  padding: 0.45rem 0.8rem;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 999px;
  color: rgba(255, 255, 255, 0.8);
  font-family: var(--font-mono);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.about-motion-art {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 50%;
  width: min(1080px, 94vw);
  height: min(580px, 70vh);
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.about-orbit {
  position: absolute;
  top: 50%;
  left: 50%;
  display: block;
  width: min(800px, 83%);
  height: auto;
  overflow: visible;
  transform: translate(-50%, -50%);
}

.about-orbit-path {
  fill: none;
  stroke: rgba(255, 255, 255, 0.38);
  stroke-width: 1;
  stroke-linecap: round;
  stroke-dasharray: 100;
}

.about-orbit-dot {
  fill: #53ed91;
  transform-box: fill-box;
  transform-origin: center;
}

.about-orbit-end {
  fill: #ffdc52;
}

.about-spark {
  position: absolute;
  z-index: 2;
  color: #ffdc52;
  font-size: clamp(1.25rem, 2vw, 2rem);
  line-height: 1;
}

.about-spark-one {
  top: 31%;
  left: 20%;
}

.about-spark-two {
  right: 19%;
  bottom: 30%;
  color: #c99aff;
}

.about-scroll-cue {
  position: absolute;
  z-index: 3;
  right: 8vw;
  bottom: 2.2rem;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin: 0;
  color: rgba(255, 255, 255, 0.52);
  font-family: var(--font-mono);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.16em;
}

.about-scroll-cue span {
  color: #53ed91;
  font-size: 1.1rem;
}

.about-story-panel {
  position: relative;
  display: flex;
  flex: 0 0 auto;
  z-index: 2;
  align-items: center;
  width: max-content;
  min-width: 100vw;
  height: 100vh;
  overflow: hidden;
}

.about-story-index {
  position: absolute;
  top: 2.4rem;
  left: 8vw;
  color: rgba(255, 255, 255, 0.55);
  font-family: var(--font-mono);
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.14em;
}

.about-story-overlay {
  position: absolute;
  z-index: 1;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  transform-origin: center;
  visibility: hidden;
}

.about-story-orbit {
  position: absolute;
  top: 50%;
  left: 50%;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 50%;
  transform-origin: center;
}

.about-story-orbit-outer {
  width: min(1120px, 88vw);
  height: min(560px, 72vh);
  border-color: rgba(83, 237, 145, 0.18);
  transform: translate(-50%, -50%) rotate(-9deg);
}

.about-story-orbit-inner {
  width: min(900px, 70vw);
  height: min(440px, 58vh);
  border-style: dashed;
  border-color: rgba(67, 199, 255, 0.2);
  transform: translate(-50%, -50%) rotate(12deg);
  animation-play-state: paused;
}

.about-story-orbit-dot {
  position: absolute;
  top: 50%;
  left: 0;
  width: 0.65rem;
  height: 0.65rem;
  border: 2px solid #050505;
  border-radius: 50%;
  box-shadow: none;
  transform: translate(-50%, -50%);
}

.about-story-orbit-dot-green {
  color: #53ed91;
  background: #53ed91;
}

.about-story-orbit-dot-blue {
  color: #43c7ff;
  background: #43c7ff;
}

.about-story-note {
  position: absolute;
  color: rgba(255, 255, 255, 0.54);
  font-family: var(--font-mono);
  font-size: 0.62rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  white-space: nowrap;
}

.about-story-note-top {
  top: 13%;
  left: 12%;
}

.about-story-note-left {
  top: 48%;
  left: 8%;
  color: #53ed91;
}

.about-story-note-bottom {
  right: 12%;
  bottom: 13%;
}

.about-marquee-track {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 0;
  width: max-content;
  margin: 0;
  padding: 0 10vw;
  white-space: nowrap;
  will-change: transform;
}

.about-word {
  display: inline-block;
  flex: 0 0 auto;
  margin-left: 0.32em;
  color: #f8f8f8;
  white-space: nowrap;
  font-size: clamp(3.5rem, 8.2vw, 9rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.035em;
  transform-origin: center;
  will-change: transform, opacity;
}

.about-word:first-child {
  margin-left: 0;
}

.about-word-highlight-0,
.about-word-highlight-1,
.about-word-highlight-2,
.about-word-highlight-3,
.about-word-highlight-4 {
  padding: 0.025em 0.12em 0.07em;
  border-radius: 0.08em;
  color: #f8f8f8;
  background-repeat: no-repeat;
  background-position: left center;
  background-size: 0% 100%;
}

.about-word-highlight-0 {
  background-image: linear-gradient(#43c7ff, #43c7ff);
}

.about-word-highlight-1 {
  background-image: linear-gradient(#53ed91, #53ed91);
}

.about-word-highlight-2 {
  background-image: linear-gradient(#ffdc52, #ffdc52);
}

.about-word-highlight-3 {
  background-image: linear-gradient(#ff6678, #ff6678);
}

.about-word-highlight-4 {
  background-image: linear-gradient(#c99aff, #c99aff);
}

@media (min-width: 901px) {
  .about-section {
    height: max(100vh, 640px);
    min-height: 640px;
    padding: 0;
  }

  .about-horizontal-track,
  .about-story-panel {
    height: 100%;
  }

  .about-intro-panel {
    height: 100%;
  }
}

@media (max-width: 900px) {
  .about-section {
    display: block;
    height: auto;
    min-height: 0;
    padding: 0;
  }

  .about-story-overlay {
    display: none;
  }

  .about-horizontal-track {
    display: block;
    width: 100%;
    min-width: 0;
    height: auto;
    transform: none !important;
  }

  .about-intro-panel {
    width: 100%;
    height: 78svh;
    min-height: 560px;
  }

  .about-intro-meta {
    top: 1.5rem;
    right: 1.25rem;
    left: 1.25rem;
    font-size: 0.58rem;
  }

  .about-intro-content {
    padding: 0 1rem;
  }

  .about-intro-title {
    font-size: clamp(4.5rem, 16vw, 7rem);
  }

  .about-intro-school {
    max-width: 26rem;
    line-height: 1.6;
  }

  .about-intro-chips {
    gap: 0.45rem;
    margin-top: 1.5rem;
  }

  .about-intro-chip {
    min-height: 1.9rem;
    padding: 0.4rem 0.65rem;
    font-size: 0.54rem;
  }

  .about-motion-art {
    width: min(700px, 96vw);
    height: min(430px, 54svh);
  }

  .about-orbit {
    width: min(620px, 86%);
  }

  .about-spark-one {
    top: 29%;
    left: 8%;
  }

  .about-spark-two {
    right: 8%;
    bottom: 27%;
  }

  .about-scroll-cue {
    right: 1.25rem;
    bottom: 1.5rem;
  }

  .about-story-panel {
    display: flex;
    width: 100%;
    min-width: 0;
    height: auto;
    min-height: 75svh;
    padding: 5.5rem 0 4rem;
  }

  .about-marquee-track {
    flex-wrap: wrap;
    width: 100%;
    gap: 0;
    padding: 0 1.25rem;
    white-space: normal;
    transform: none !important;
  }

  .about-word {
    margin-left: 0.16em;
    font-size: clamp(2.4rem, 12vw, 5rem);
  }

  .about-story-index {
    top: 2rem;
    left: 1.25rem;
    font-size: 0.58rem;
  }
}
</style>
