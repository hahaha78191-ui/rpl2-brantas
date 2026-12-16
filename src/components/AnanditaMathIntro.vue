<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useGsapContext } from '@/composables/useGsapAnimations'

const emit = defineEmits<{
  complete: []
}>()

const introRef = ref<HTMLElement | null>(null)
const { gsap, initGsap } = useGsapContext(() => introRef.value)

const stars = Array.from({ length: 20 }, (_, idx) => ({
  id: idx,
  left: `${(idx * 17 + 7) % 94}%`,
  top: `${(idx * 21 + 6) % 72}%`,
  size: `${2 + (idx % 2)}px`,
  isMote: idx % 2 === 1,
}))

onMounted(() => {
  initGsap(() => {
    // Kunci seluruh lapisan kelopak di satu titik pusat agar tetap menyatu saat mekar
    gsap.set(['.rose-core-spiral', '.rose-mid-petals', '.rose-outer-petals'], {
      svgOrigin: '120 146',
      force3D: true,
    })

    const tl = gsap.timeline({
      defaults: { force3D: true },
      onComplete: () => emit('complete'),
    })

    // Transisi masuk halus
    tl.fromTo(
      '.gothic-fadein',
      { opacity: 1 },
      { opacity: 0, duration: 0.55, ease: 'power2.out' },
      0,
    )

    // Atmosfer berlapis: parallax awan badai, kabut tanah bergeser, denyut halo bulan & partikel abu perak melayang
    tl.fromTo('.cloud-a', { xPercent: -4 }, { xPercent: 5, duration: 5.0, ease: 'sine.inOut' }, 0)
      .fromTo('.cloud-b', { xPercent: 4 }, { xPercent: -5, duration: 5.0, ease: 'sine.inOut' }, 0)
      .fromTo(
        '.ground-mist',
        { xPercent: -6 },
        { xPercent: 6, duration: 5.0, ease: 'sine.inOut' },
        0,
      )
      .to(
        '.moon-halo',
        { scale: 1.09, opacity: 0.92, duration: 2.3, repeat: 1, yoyo: true, ease: 'sine.inOut' },
        0,
      )
      .to(
        '.floating-mote',
        { y: -38, opacity: 0.72, duration: 4.8, stagger: 0.08, ease: 'sine.inOut' },
        0,
      )

    // Kamera mulai dari kiri menyorot pohon gothic & burung gagak (0-0.65s), lalu mengikuti terbang ke bulan
    tl.fromTo(
      '.camera-rig',
      { xPercent: 22, yPercent: -12, scale: 1.48 },
      { xPercent: 0, yPercent: 0, scale: 1.18, duration: 2.15, ease: 'power2.inOut' },
      0.65,
    )

    // Burung gagak bertengger di dahan pohon (0-0.65s), lalu lepas landas terbang ke tengah bulan
    tl.set('.crow-flight', { x: '-26vw', y: '0vh', scale: 0.9, rotation: -4, opacity: 1 }, 0).to(
      '.crow-flight',
      { x: -92, y: -42, scale: 0.92, rotation: 4, duration: 2.15, ease: 'power2.out' },
      0.65,
    )

    // Kepakan sayap mulai saat lepas landas (0.65s) hingga keluar layar (~3.48s)
    tl.to(
      ['.crow-wing-front', '.crow-wing-back'],
      {
        scaleY: 0.48,
        rotation: -14,
        duration: 0.24,
        repeat: 11,
        yoyo: true,
        ease: 'sine.inOut',
        transformOrigin: '86px 58px',
      },
      0.65,
    )

    // Momen 2.8s: gagak meletakkan teratai + sparkle ring tipis, lalu terbang keluar; kamera sorot bunga
    tl.to('.crow-beak-rose', { opacity: 0, duration: 0.12 }, 2.8)
      .to(
        '.crow-flight',
        {
          x: '36vw',
          y: '-36vh',
          scale: 0.62,
          rotation: -14,
          opacity: 0,
          duration: 0.65,
          ease: 'power2.in',
        },
        2.8,
      )
      .to(
        '.camera-rig',
        { xPercent: 0, yPercent: 4, scale: 1.48, duration: 0.55, ease: 'power3.out' },
        2.8,
      )
      .fromTo(
        '.sparkle-ring',
        { scale: 0.25, opacity: 0.9 },
        { scale: 1.55, opacity: 0, duration: 0.72, ease: 'power2.out' },
        2.8,
      )
      .fromTo(
        '.black-rose-at-moon',
        { scale: 0, opacity: 0, rotation: -4 },
        { scale: 0.48, opacity: 1, rotation: 2.5, duration: 0.45, ease: 'back.out(1.4)' },
        2.8,
      )

    // Momen 3.3s–4.55s: teratai mekar bertahap dengan ayunan halus & pancaran aura perak di belakang bunga
    tl.to(
      '.camera-rig',
      { xPercent: 0, yPercent: 4, scale: 1.62, duration: 1.25, ease: 'power2.out' },
      3.3,
    )
      .to(
        '.black-rose-at-moon',
        { scale: 1.35, rotation: 0, duration: 1.25, ease: 'power3.out' },
        3.3,
      )
      .fromTo(
        '.lotus-silver-aura',
        { scale: 0.35, opacity: 0 },
        { scale: 1.35, opacity: 0.88, duration: 1.1, ease: 'power2.out' },
        3.3,
      )
      .fromTo(
        '.rose-core-spiral',
        { scale: 0.72 },
        { scale: 1, duration: 0.48, ease: 'power2.out' },
        3.3,
      )
      .fromTo(
        '.rose-mid-petals',
        { scale: 0.35, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.62, ease: 'power3.out' },
        3.56,
      )
      .fromTo(
        '.rose-outer-petals',
        { scale: 0.25, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.72, ease: 'power3.out' },
        3.84,
      )

    // Penutup 4.75s: kilatan cahaya bulan (moonlight flash) menyatu dengan kemunculan kartu dark-gothic
    tl.fromTo(
      '.moonlight-flash',
      { opacity: 0, scale: 0.85 },
      { opacity: 0.95, scale: 1.15, duration: 0.28, ease: 'power2.in' },
      4.75,
    ).to('.moonlight-flash', { opacity: 0.15, duration: 0.2, ease: 'power1.out' }, 5.03)
  })
})
</script>

<template>
  <div ref="introRef" class="anandita-gothic-intro">
    <div class="camera-rig">
      <!-- Langit Badai & Kabut (Parallax lambat tanpa filter: blur) -->
      <div class="storm-sky" aria-hidden="true">
        <div class="storm-cloud cloud-a"></div>
        <div class="storm-cloud cloud-b"></div>
      </div>

      <!-- Bintang Malam & Partikel Abu Perak Melayang -->
      <div class="night-stars" aria-hidden="true">
        <span
          v-for="star in stars"
          :key="star.id"
          :class="star.isMote ? 'floating-mote' : 'night-star'"
          :style="{ left: star.left, top: star.top, width: star.size, height: star.size }"
        ></span>
      </div>

      <!-- Sinar Bulan Volumetrik (God Rays ringan tanpa blur) -->
      <div class="moon-god-rays" aria-hidden="true">
        <span class="god-ray ray-1"></span>
        <span class="god-ray ray-2"></span>
        <span class="god-ray ray-3"></span>
      </div>

      <!-- Siluet Reruntuhan Katedral / Menara Gothic (2 Layer Kedalaman) & Pohon Gothic -->
      <svg class="gothic-tree" viewBox="0 0 260 320" fill="none" aria-hidden="true">
        <path
          d="M92 320 C96 250, 92 200, 78 156 C62 126, 36 106, 14 82 C38 92, 62 108, 82 128 C78 92, 66 56, 46 24 C70 48, 88 82, 98 122 C118 96, 148 78, 198 66 C214 62, 232 62, 246 66 C220 72, 194 84, 166 102 C142 118, 124 142, 118 168 C134 152, 158 142, 186 138 C162 150, 140 164, 122 184 C118 228, 124 276, 134 320 Z"
          fill="#070a10"
          stroke="#1e293b"
          stroke-width="1.5"
        />
        <path
          d="M168 98 C184 82, 198 60, 206 38"
          stroke="#070a10"
          stroke-width="5"
          stroke-linecap="round"
        />
        <path
          d="M62 114 C46 96, 36 74, 34 52"
          stroke="#070a10"
          stroke-width="4"
          stroke-linecap="round"
        />
      </svg>

      <!-- Kabut Rendah di Atas Reruntuhan -->
      <div class="ground-mist" aria-hidden="true"></div>

      <svg
        class="wasteland-horizon"
        viewBox="0 0 1440 360"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <!-- Layer Belakang (#0f172a): Menara & Katedral Jauh -->
        <path
          d="M0 250 L70 250 L70 180 L90 120 L110 180 L110 240 L185 240 L185 165 L205 130 L225 165 L225 245 L330 245 L330 190 Q360 145 390 190 L390 250 L540 250 L540 195 L560 150 L580 195 L580 255 L860 255 L860 185 L885 135 L910 185 L910 250 L1020 250 L1020 160 Q1055 110 1090 160 L1090 245 L1190 245 L1190 135 L1220 55 L1250 135 L1250 240 L1340 240 L1340 175 L1365 115 L1390 175 L1390 245 L1440 245 L1440 360 L0 360 Z"
          fill="#0f172a"
          opacity="0.88"
        />
        <!-- Layer Depan (#04060a): Pilar Runcing & Gerbang Gothic Tajam -->
        <path
          d="M0 285 L45 285 L45 220 L62 175 L79 220 L79 285 L150 285 L150 240 Q180 195 210 240 L210 290 L290 290 L290 245 L306 205 L322 245 L322 295 L470 295 L470 260 Q505 225 540 260 L540 300 L900 300 L900 255 Q935 215 970 255 L970 295 L1120 295 L1120 210 L1142 150 L1164 210 L1164 285 L1275 285 L1275 185 L1300 110 L1325 185 L1325 280 L1440 280 L1440 360 L0 360 Z"
          fill="#04060a"
        />
      </svg>

      <!-- Bulan Buatan Sendiri -->
      <div class="custom-moon-stage" aria-hidden="true">
        <div class="moon-halo"></div>
        <svg class="custom-moon-svg" viewBox="0 0 260 260" fill="none">
          <defs>
            <radialGradient id="ananditaMoonGrad" cx="38%" cy="34%" r="65%">
              <stop offset="0%" stop-color="#f8fafc" />
              <stop offset="55%" stop-color="#cbd5e1" />
              <stop offset="100%" stop-color="#64748b" />
            </radialGradient>
            <mask id="crescentMask">
              <rect width="260" height="260" fill="black" />
              <circle cx="130" cy="130" r="96" fill="white" />
              <circle cx="158" cy="110" r="80" fill="black" />
            </mask>
          </defs>

          <circle cx="130" cy="130" r="96" fill="url(#ananditaMoonGrad)" opacity="0.16" />

          <g mask="url(#crescentMask)">
            <circle cx="130" cy="130" r="96" fill="url(#ananditaMoonGrad)" />
            <circle cx="84" cy="108" r="15" fill="#94a3b8" opacity="0.28" />
            <circle cx="100" cy="170" r="19" fill="#64748b" opacity="0.25" />
            <circle cx="68" cy="144" r="10" fill="#94a3b8" opacity="0.24" />
          </g>

          <path
            d="M178 48 A96 96 0 1 0 208 186 A80 80 0 1 1 178 48 Z"
            stroke="#f1f5f9"
            stroke-width="1.6"
            opacity="0.72"
          />
          <path
            d="M130 10 L133 24 L147 27 L133 30 L130 44 L127 30 L113 27 L127 24 Z"
            fill="#f8fafc"
            opacity="0.88"
          />
        </svg>

        <!-- Sparkle Ring saat teratai diletakkan & Aura Perak di belakang teratai -->
        <div class="sparkle-ring"></div>
        <div class="lotus-silver-aura"></div>

        <!-- Bunga Teratai Hitam & Abu-Abu (Simetris di Tengah Bulan) -->
        <div class="black-rose-at-moon">
          <svg class="black-rose-svg" viewBox="0 0 240 200" fill="none">
            <g class="rose-outer-petals">
              <path
                d="M120 154 C92 144, 54 126, 36 98 C64 100, 96 116, 120 144 Z"
                fill="#27272a"
                stroke="#e4e4e7"
                stroke-width="1.5"
              />
              <path
                d="M120 154 C148 144, 186 126, 204 98 C176 100, 144 116, 120 144 Z"
                fill="#27272a"
                stroke="#e4e4e7"
                stroke-width="1.5"
              />
              <path
                d="M120 150 C84 130, 58 98, 56 64 C84 80, 106 108, 120 142 Z"
                fill="#3f3f46"
                stroke="#e4e4e7"
                stroke-width="1.5"
              />
              <path
                d="M120 150 C156 130, 182 98, 184 64 C156 80, 134 108, 120 142 Z"
                fill="#3f3f46"
                stroke="#e4e4e7"
                stroke-width="1.5"
              />
              <path
                d="M120 154 C106 166, 92 170, 78 166 C92 156, 106 150, 120 150 Z"
                fill="#18181b"
                stroke="#cbd5e1"
                stroke-width="1.3"
              />
              <path
                d="M120 154 C134 166, 148 170, 162 166 C148 156, 134 150, 120 150 Z"
                fill="#18181b"
                stroke="#cbd5e1"
                stroke-width="1.3"
              />
            </g>

            <g class="rose-mid-petals">
              <path
                d="M120 146 C88 118, 76 84, 84 48 C106 70, 116 104, 120 140 Z"
                fill="#52525b"
                stroke="#f4f4f5"
                stroke-width="1.4"
              />
              <path
                d="M120 146 C152 118, 164 84, 156 48 C134 70, 124 104, 120 140 Z"
                fill="#52525b"
                stroke="#f4f4f5"
                stroke-width="1.4"
              />
              <path
                d="M120 146 C96 124, 88 94, 96 66 C110 84, 118 110, 120 142 Z"
                fill="#71717a"
                stroke="#f4f4f5"
                stroke-width="1.3"
              />
              <path
                d="M120 146 C144 124, 152 94, 144 66 C130 84, 122 110, 120 142 Z"
                fill="#71717a"
                stroke="#f4f4f5"
                stroke-width="1.3"
              />
            </g>

            <g class="rose-core-spiral">
              <path
                d="M120 146 C102 114, 102 74, 120 40 C138 74, 138 114, 120 146 Z"
                fill="#09090b"
                stroke="#f8fafc"
                stroke-width="1.6"
              />
              <path
                d="M120 142 C110 116, 112 86, 120 60 C128 86, 130 116, 120 142 Z"
                fill="#18181b"
                stroke="#e2e8f0"
                stroke-width="1.2"
              />
              <path d="M120 66 V136" stroke="#cbd5e1" stroke-width="1.1" opacity="0.6" />
            </g>
          </svg>
        </div>
      </div>

      <!-- Burung Gagak Terbang Membawa Teratai -->
      <div class="crow-flight" aria-hidden="true">
        <svg class="crow-svg" viewBox="0 0 180 120" fill="none">
          <path
            class="crow-wing-back"
            d="M84 56 C62 18, 26 12, 10 34 C32 38, 56 48, 76 62 Z"
            fill="#09090b"
            stroke="#cbd5e1"
            stroke-width="1.4"
          />
          <path
            d="M52 68 L14 78 L28 64 L16 58 L54 60 Z"
            fill="#18181b"
            stroke="#94a3b8"
            stroke-width="1.2"
          />
          <path
            d="M48 64 C64 48, 96 44, 118 52 C126 44, 138 42, 148 48 L166 53 L146 60 C138 68, 122 76, 98 78 C78 80, 58 74, 48 64 Z"
            fill="#09090b"
            stroke="#e2e8f0"
            stroke-width="1.6"
          />
          <circle cx="137" cy="51" r="2.2" fill="#f8fafc" />
          <path
            class="crow-wing-front"
            d="M92 58 C78 16, 42 4, 18 22 C44 28, 66 44, 82 62 Z"
            fill="#18181b"
            stroke="#e2e8f0"
            stroke-width="1.6"
          />
          <g class="crow-beak-rose">
            <path
              d="M156 56 Q164 68 158 80"
              stroke="#94a3b8"
              stroke-width="2"
              stroke-linecap="round"
            />
            <path
              d="M161 58 C154 54, 154 45, 161 40 C168 45, 168 54, 161 58 Z"
              fill="#09090b"
              stroke="#f8fafc"
              stroke-width="1.3"
            />
            <path
              d="M161 58 C156 55, 152 48, 155 43 C158 47, 160 52, 161 58 Z"
              fill="#52525b"
              stroke="#e4e4e7"
              stroke-width="1.1"
            />
            <path
              d="M161 58 C166 55, 170 48, 167 43 C164 47, 162 52, 161 58 Z"
              fill="#52525b"
              stroke="#e4e4e7"
              stroke-width="1.1"
            />
          </g>
        </svg>
      </div>
    </div>

    <div class="gothic-fadein" aria-hidden="true"></div>
    <div class="moonlight-flash" aria-hidden="true"></div>
  </div>
</template>

<style scoped>
.anandita-gothic-intro {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  overflow: hidden;
  background: #030508;
}

.camera-rig {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    circle at 50% 38%,
    rgba(30, 27, 75, 0.72) 0%,
    #090d16 48%,
    #020305 88%
  );
  transform-origin: center center;
  will-change: transform;
}

.storm-sky {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.storm-cloud {
  position: absolute;
  border-radius: 50%;
  will-change: transform;
}

.cloud-a {
  top: -16%;
  left: 10%;
  width: 62vw;
  height: 54vh;
  background: radial-gradient(circle, rgba(203, 213, 225, 0.22) 0%, rgba(203, 213, 225, 0) 68%);
}

.cloud-b {
  top: 4%;
  right: 4%;
  width: 56vw;
  height: 48vh;
  background: radial-gradient(circle, rgba(15, 23, 42, 0.72) 0%, rgba(15, 23, 42, 0) 70%);
}

.night-stars {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.night-star {
  position: absolute;
  border-radius: 50%;
  background: #e2e8f0;
  opacity: 0.45;
}

.floating-mote {
  position: absolute;
  border-radius: 50%;
  background: #cbd5e1;
  opacity: 0.28;
  will-change: transform, opacity;
}

.moon-god-rays {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: none;
  overflow: hidden;
}

.god-ray {
  position: absolute;
  top: 22%;
  left: 50%;
  height: 85vh;
  transform-origin: top center;
  background: linear-gradient(
    180deg,
    rgba(226, 232, 240, 0.16) 0%,
    rgba(148, 163, 184, 0.04) 55%,
    transparent 100%
  );
}

.ray-1 {
  width: 140px;
  margin-left: -70px;
  opacity: 0.08;
  transform: rotate(-18deg);
}

.ray-2 {
  width: 190px;
  margin-left: -95px;
  opacity: 0.06;
  transform: rotate(2deg);
}

.ray-3 {
  width: 130px;
  margin-left: -65px;
  opacity: 0.09;
  transform: rotate(20deg);
}

.ground-mist {
  position: absolute;
  left: -12%;
  right: -12%;
  bottom: 12vh;
  height: 18vh;
  z-index: 2;
  pointer-events: none;
  background: radial-gradient(
    ellipse at center,
    rgba(148, 163, 184, 0.2) 0%,
    rgba(100, 116, 139, 0.08) 48%,
    transparent 76%
  );
  will-change: transform;
}

.gothic-tree {
  position: absolute;
  left: 6%;
  bottom: 14vh;
  width: clamp(220px, 28vw, 350px);
  height: auto;
  z-index: 3;
  pointer-events: none;
}

.wasteland-horizon {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 36vh;
  min-height: 200px;
  z-index: 2;
  pointer-events: none;
}

.custom-moon-stage {
  position: relative;
  z-index: 3;
  width: clamp(300px, 46vmin, 450px);
  height: clamp(300px, 46vmin, 450px);
  margin-top: -10vh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.moon-halo {
  position: absolute;
  inset: -28%;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(226, 232, 240, 0.24) 0%,
    rgba(148, 163, 184, 0.08) 46%,
    transparent 72%
  );
  pointer-events: none;
  will-change: transform, opacity;
}

.custom-moon-svg {
  width: 100%;
  height: 100%;
}

.sparkle-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 150px;
  height: 150px;
  margin-left: -75px;
  margin-top: -75px;
  border-radius: 50%;
  border: 1.5px solid rgba(248, 250, 252, 0.85);
  box-shadow: none;
  opacity: 0;
  pointer-events: none;
  will-change: transform, opacity;
}

.lotus-silver-aura {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 240px;
  height: 240px;
  margin-left: -120px;
  margin-top: -120px;
  border-radius: 50%;
  background: none;
  opacity: 0;
  pointer-events: none;
  will-change: transform, opacity;
}

.black-rose-at-moon {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 168px;
  height: 168px;
  margin-left: -84px;
  margin-top: -84px;
  opacity: 0;
  will-change: transform, opacity;
}

.black-rose-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.crow-flight {
  position: absolute;
  z-index: 4;
  left: 50%;
  top: 45%;
  width: 185px;
  height: 122px;
  pointer-events: none;
  will-change: transform, opacity;
}

.crow-svg {
  width: 100%;
  height: 100%;
}

.gothic-fadein {
  position: absolute;
  inset: 0;
  z-index: 7;
  background: #030508;
  pointer-events: none;
}

.moonlight-flash {
  position: absolute;
  inset: -10%;
  z-index: 8;
  background: radial-gradient(
    circle at center,
    #ffffff 0%,
    #e2e8f0 38%,
    rgba(15, 23, 42, 0.92) 85%
  );
  opacity: 0;
  pointer-events: none;
  will-change: transform, opacity;
}
</style>
