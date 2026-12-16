<script setup lang="ts">
// Equalizer hijau di bawah layar, digerakkan oleh frekuensi lagu kartu yang sedang diputar
import { onMounted, onUnmounted, useTemplateRef } from 'vue'
import { getCardAnalyser } from '@/utils/specialAudio'

const canvasRef = useTemplateRef<HTMLCanvasElement>('canvasRef')
let frame = 0

onMounted(() => {
  const canvas = canvasRef.value
  const g = canvas?.getContext('2d')
  if (!canvas || !g) return

  const data = new Uint8Array(512)
  let levels: number[] = []

  const draw = () => {
    frame = requestAnimationFrame(draw)

    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    g.clearRect(0, 0, width, height)

    const analyser = getCardAnalyser()
    if (!analyser) return
    analyser.getByteFrequencyData(data)

    const bars = Math.max(14, Math.min(48, Math.floor(width / 34)))
    if (levels.length !== bars) levels = new Array<number>(bars).fill(0)

    const gap = 5
    const barWidth = (width - gap * (bars + 1)) / bars
    const segment = 9
    const step = segment + 4

    // Gradasi hijau tua (bawah) ke hijau muda (puncak)
    const gradient = g.createLinearGradient(0, height, 0, 0)
    gradient.addColorStop(0, '#2d6a4f')
    gradient.addColorStop(0.55, '#40c057')
    gradient.addColorStop(1, '#b2f2bb')
    g.fillStyle = gradient

    // Pita frekuensi logaritmik: kiri bass (dentuman), kanan nada tinggi
    const first = 2
    const last = Math.floor(analyser.frequencyBinCount * 0.55)
    for (let i = 0; i < bars; i++) {
      const from = Math.floor(first * (last / first) ** (i / bars))
      const to = Math.max(from + 1, Math.floor(first * (last / first) ** ((i + 1) / bars)))
      let peak = 0
      for (let bin = from; bin < to; bin++) peak = Math.max(peak, data[bin] ?? 0)

      // Nada tinggi lebih lemah dari bass, jadi diperkuat sedikit
      const target = Math.min(1, (peak / 255) ** 1.7 * (1 + (i / bars) ** 2 * 2.2))
      // Naik cepat mengikuti beat, turun pelan
      const current = levels[i] ?? 0
      const level = target > current ? target : current * 0.86
      levels[i] = level

      const segments = Math.round((level * height) / step)
      const x = gap + i * (barWidth + gap)
      for (let s = 0; s < segments; s++) {
        g.fillRect(x, height - (s + 1) * step, barWidth, segment)
      }
    }
  }

  draw()
})

onUnmounted(() => cancelAnimationFrame(frame))
</script>

<template>
  <canvas ref="canvasRef" class="beat-bars" aria-hidden="true"></canvas>
</template>

<style scoped>
.beat-bars {
  position: fixed;
  left: 0;
  bottom: 0;
  width: 100%;
  height: 22vh;
  z-index: 141; /* di atas latar gelap kartu (140) */
  pointer-events: none;
  opacity: 0.9;
}

@media (max-width: 640px) {
  .beat-bars {
    height: 11vh;
    opacity: 0.75;
  }
}
</style>
