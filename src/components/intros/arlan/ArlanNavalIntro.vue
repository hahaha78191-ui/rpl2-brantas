<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  complete: []
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const phase = ref<'lock' | 'missile' | 'destroyed'>('lock')
let rafId = 0

interface ExplosionParticle {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  life: number
  color: string
}

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const width = Math.max(320, window.innerWidth)
  const height = Math.max(320, window.innerHeight)
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  canvas.width = width * dpr
  canvas.height = height * dpr
  ctx.scale(dpr, dpr)

  const cx = width / 2
  const cy = height / 2 + 24
  const scaleFactor = Math.min(width / 760, height / 460) * 1.15
  const horizonY = cy + 38 * scaleFactor

  const particles: ExplosionParticle[] = []
  let exploded = false
  const startTime = performance.now()

  const drawRadarGrid = () => {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)'
    ctx.lineWidth = 1
    const step = 36
    for (let x = 0; x <= width; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
    for (let y = 0; y <= height; y += step) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }

    // Horizon & ocean sheen
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, height)
    seaGrad.addColorStop(0, 'rgba(14, 116, 144, 0.25)')
    seaGrad.addColorStop(1, 'rgba(2, 6, 23, 0.9)')
    ctx.fillStyle = seaGrad
    ctx.fillRect(0, horizonY, width, height - horizonY)

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)'
    ctx.beginPath()
    ctx.moveTo(0, horizonY)
    ctx.lineTo(width, horizonY)
    ctx.stroke()
  }

  const drawGermanWarship = (shipX: number, shipY: number, sinkProgress: number) => {
    ctx.save()
    ctx.translate(shipX, shipY + sinkProgress * 48 * scaleFactor)
    ctx.rotate(sinkProgress * 0.2)
    ctx.scale(scaleFactor, scaleFactor)
    ctx.globalAlpha = Math.max(0, 1 - sinkProgress * 0.85)

    // Lambung kapal (bow di kanan dengan step forecastle, stern miring di kiri sesuai referensi)
    ctx.fillStyle = '#0f172a'
    ctx.strokeStyle = '#94a3b8'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(-175, 24)
    ctx.lineTo(-162, 0)
    ctx.lineTo(54, 0)
    ctx.lineTo(72, -10)
    ctx.lineTo(182, -16)
    ctx.lineTo(166, 24)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Garis dek putih tipis seperti siluet referensi
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(-158, -2)
    ctx.lineTo(54, -2)
    ctx.lineTo(72, -12)
    ctx.stroke()

    // Turret belakang (kiri) & turret depan bertingkat (kanan)
    ctx.fillStyle = '#1e293b'
    ctx.fillRect(-138, -10, 26, 8)
    ctx.fillRect(-108, -16, 28, 12)
    ctx.fillRect(68, -20, 28, 10)
    ctx.fillRect(98, -19, 26, 9)

    // Laras meriam
    ctx.strokeStyle = '#cbd5e1'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(-138, -7)
    ctx.lineTo(-156, -9)
    ctx.moveTo(-108, -12)
    ctx.lineTo(-128, -14)
    ctx.moveTo(96, -16)
    ctx.lineTo(118, -18)
    ctx.moveTo(124, -15)
    ctx.lineTo(146, -17)
    ctx.stroke()

    // Superstruktur utama + 2 cerobong + tiang tinggi (sesuai siluet referensi)
    ctx.fillStyle = '#1e293b'
    ctx.strokeStyle = '#64748b'
    ctx.lineWidth = 1.2

    // Blok bangunan tengah
    ctx.beginPath()
    ctx.moveTo(-92, -3)
    ctx.lineTo(-82, -26)
    ctx.lineTo(-22, -26)
    ctx.lineTo(-12, -46)
    ctx.lineTo(44, -46)
    ctx.lineTo(58, -3)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()

    // Cerobong belakang (kiri, lebih tinggi dengan topi)
    ctx.fillRect(-74, -52, 22, 26)
    ctx.fillRect(-78, -56, 30, 5)
    // Tiang kecil di cerobong belakang
    ctx.beginPath()
    ctx.moveTo(-63, -56)
    ctx.lineTo(-63, -72)
    ctx.stroke()

    // Cerobong tengah (kedua)
    ctx.fillRect(-34, -48, 20, 22)
    ctx.fillRect(-36, -51, 24, 4)

    // Anjungan & tiang utama (kanan tengah)
    ctx.fillRect(2, -62, 34, 16)
    ctx.fillRect(8, -78, 20, 16)
    ctx.fillRect(13, -96, 10, 18)

    // Tiang radar & palang atas
    ctx.strokeStyle = '#cbd5e1'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(18, -96)
    ctx.lineTo(18, -124)
    ctx.moveTo(4, -104)
    ctx.lineTo(32, -104)
    ctx.moveTo(9, -112)
    ctx.lineTo(27, -112)
    ctx.stroke()

    // Tiang bendera kecil di haluan (kanan)
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(176, -16)
    ctx.lineTo(176, -34)
    ctx.stroke()

    ctx.restore()
  }

  const drawCrosshair = (tx: number, ty: number, locked: boolean, lockAnim: number) => {
    ctx.save()
    ctx.translate(tx, ty)
    const radius = (locked ? 56 : 74 - lockAnim * 18) * scaleFactor
    ctx.strokeStyle = locked ? '#ef4444' : '#38bdf8'
    ctx.lineWidth = 2

    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.stroke()

    // Crosshair lines
    const gap = 14 * scaleFactor
    const ext = radius + 16 * scaleFactor
    ctx.beginPath()
    ctx.moveTo(-ext, 0)
    ctx.lineTo(-gap, 0)
    ctx.moveTo(gap, 0)
    ctx.lineTo(ext, 0)
    ctx.moveTo(0, -ext)
    ctx.lineTo(0, -gap)
    ctx.moveTo(0, gap)
    ctx.lineTo(0, ext)
    ctx.stroke()

    // Corner lock brackets
    const b = radius * 0.78
    const len = 14 * scaleFactor
    ctx.beginPath()
    ctx.moveTo(-b, -b + len)
    ctx.lineTo(-b, -b)
    ctx.lineTo(-b + len, -b)
    ctx.moveTo(b - len, -b)
    ctx.lineTo(b, -b)
    ctx.lineTo(b, -b + len)
    ctx.moveTo(-b, b - len)
    ctx.lineTo(-b, b)
    ctx.lineTo(-b + len, b)
    ctx.moveTo(b - len, b)
    ctx.lineTo(b, b)
    ctx.lineTo(b, b - len)
    ctx.stroke()

    ctx.restore()
  }

  const spawnExplosion = (ex: number, ey: number) => {
    if (exploded) return
    exploded = true
    for (let i = 0; i < 65; i++) {
      const a = Math.random() * Math.PI * 2
      const spd = (2.5 + Math.random() * 8.5) * scaleFactor
      particles.push({
        x: ex,
        y: ey,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 2.2 * scaleFactor,
        r: (3 + Math.random() * 7) * scaleFactor,
        life: 1,
        color: i % 3 === 0 ? '#fef08a' : i % 2 === 0 ? '#f97316' : '#ef4444',
      })
    }
  }

  const render = (now: number) => {
    const elapsedMs = now - startTime
    ctx.fillStyle = '#050a12'
    ctx.fillRect(0, 0, width, height)

    const shipX = cx + 60 * scaleFactor
    const shipY = horizonY - 12 * scaleFactor
    const targetX = shipX + 4 * scaleFactor
    const targetY = shipY - 30 * scaleFactor

    // Kamera aktif: menyapu mencari kapal lalu zoom-in ke target
    let camX = targetX
    let camY = targetY
    let camZoom = 1

    if (elapsedMs < 1450) {
      phase.value = 'lock'
      const p = elapsedMs / 1450
      const ease = 1 - Math.pow(1 - Math.min(1, p / 0.78), 3)
      // Sapuan kamera dari kiri-atas ke kapal + efek zoom mencari target
      const searchWave = Math.sin(p * Math.PI * 2.2) * (1 - ease) * 45 * scaleFactor
      camX = targetX - (1 - ease) * 240 * scaleFactor + searchWave
      camY = targetY - (1 - ease) * 75 * scaleFactor
      camZoom = 0.85 + ease * 0.45 + Math.sin(p * Math.PI * 3) * (1 - ease) * 0.08
    } else if (elapsedMs < 2350) {
      phase.value = 'missile'
      const mp = (elapsedMs - 1450) / 900
      camZoom = 1.3 - mp * 0.05
    } else {
      phase.value = 'destroyed'
      const dp = (elapsedMs - 2350) / 1400
      camZoom = 1.25 + (dp < 0.2 ? dp * 0.5 : (1 - dp) * 0.08)
    }

    // Gambar dunia (grid, laut, kapal, rudal, ledakan) melalui transform kamera
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(camZoom, camZoom)
    ctx.translate(-camX, -camY)

    drawRadarGrid()

    if (elapsedMs < 1450) {
      drawGermanWarship(shipX, shipY, 0)
    } else if (elapsedMs < 2350) {
      const mp = (elapsedMs - 1450) / 900
      const easeMp = mp * mp
      const startX = targetX
      const startY = targetY + (height / 2) / camZoom + 30
      const mx = startX
      const my = startY + (targetY - startY) * easeMp

      drawGermanWarship(shipX, shipY, 0)

      ctx.save()
      const trailGrad = ctx.createLinearGradient(mx, my, mx, my + 72 * scaleFactor)
      trailGrad.addColorStop(0, '#fef08a')
      trailGrad.addColorStop(0.45, '#f97316')
      trailGrad.addColorStop(1, 'rgba(239, 68, 68, 0)')
      ctx.strokeStyle = trailGrad
      ctx.lineWidth = 6 * scaleFactor
      ctx.beginPath()
      ctx.moveTo(mx, my + 8 * scaleFactor)
      ctx.lineTo(mx, my + 72 * scaleFactor)
      ctx.stroke()

      ctx.fillStyle = '#f8fafc'
      ctx.beginPath()
      ctx.moveTo(mx, my - 12 * scaleFactor)
      ctx.lineTo(mx + 4.5 * scaleFactor, my + 8 * scaleFactor)
      ctx.lineTo(mx - 4.5 * scaleFactor, my + 8 * scaleFactor)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    } else if (elapsedMs < 3750) {
      const dp = (elapsedMs - 2350) / 1400
      spawnExplosion(targetX, targetY)
      drawGermanWarship(shipX, shipY, Math.min(1, dp * 1.1))

      if (dp < 0.55) {
        ctx.strokeStyle = `rgba(254, 240, 138, ${1 - dp / 0.55})`
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.arc(targetX, targetY, dp * 290 * scaleFactor, 0, Math.PI * 2)
        ctx.stroke()
      }

      particles.forEach((pt) => {
        pt.x += pt.vx
        pt.y += pt.vy
        pt.vy += 0.14 * scaleFactor
        pt.life = Math.max(0, pt.life - 0.018)
        ctx.globalAlpha = pt.life
        ctx.fillStyle = pt.color
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2)
        ctx.fill()
      })
      ctx.globalAlpha = 1
    } else {
      ctx.restore()
      emit('complete')
      return
    }

    ctx.restore()

    // Scope tetap di tengah layar seperti kamera optik/periskop
    const isLocked = elapsedMs >= 1080
    drawCrosshair(cx, cy, isLocked, Math.min(1, elapsedMs / 1080))

    rafId = requestAnimationFrame(render)
  }

  rafId = requestAnimationFrame(render)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
})
</script>

<template>
  <div class="arlan-intro-wrap" :class="`phase-${phase}`">
    <canvas ref="canvasRef" class="arlan-intro-canvas"></canvas>

    <div class="arlan-hud-tag" :class="{ locked: phase !== 'lock' }">
      <template v-if="phase === 'lock'">LOCKING TARGET · GERMAN BATTLESHIP</template>
      <template v-else-if="phase === 'missile'">MISSILE LAUNCHED · IMPACT IMMINENT</template>
      <template v-else>TARGET DESTROYED</template>
    </div>
  </div>
</template>

<style scoped>
.arlan-intro-wrap {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #050a12;
}

.arlan-intro-wrap.phase-destroyed {
  animation: arlan-impact-shake 0.14s 4;
}

@keyframes arlan-impact-shake {
  0%,
  100% {
    transform: translate(0, 0);
  }
  25% {
    transform: translate(-6px, 4px);
  }
  75% {
    transform: translate(6px, -4px);
  }
}

.arlan-intro-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.arlan-hud-tag {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  padding: 0.42rem 1.05rem;
  border-radius: 999px;
  background: rgba(5, 10, 18, 0.84);
  border: 1px solid rgba(56, 189, 248, 0.55);
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: #7dd3fc;
  white-space: nowrap;
}

.arlan-hud-tag.locked {
  border-color: rgba(239, 68, 68, 0.8);
  color: #fca5a5;
}
</style>
