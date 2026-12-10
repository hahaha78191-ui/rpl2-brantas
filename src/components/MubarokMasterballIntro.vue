<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const emit = defineEmits<{
  complete: []
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const phase = ref<'approach' | 'capture' | 'wobble' | 'caught'>('approach')
let rafId = 0

interface BurstParticle {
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
  const cy = height / 2
  const scaleFactor = Math.min(width / 720, height / 460) * 1.15
  const particles: BurstParticle[] = []
  let burstSpawned = false
  const startTime = performance.now()

  const drawArenaBg = () => {
    const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width, height) * 0.65)
    grad.addColorStop(0, '#130b24')
    grad.addColorStop(0.55, '#070a14')
    grad.addColorStop(1, '#02040a')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, width, height)

    // Garis arena tipis
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.14)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.ellipse(cx, cy + 72 * scaleFactor, 180 * scaleFactor, 36 * scaleFactor, 0, 0, Math.PI * 2)
    ctx.stroke()
  }

  const drawMysteryBox = (bx: number, by: number, scale: number) => {
    if (scale <= 0.01) return
    ctx.save()
    ctx.translate(bx, by)
    ctx.scale(scale * scaleFactor, scale * scaleFactor)

    ctx.fillStyle = '#0f172a'
    ctx.strokeStyle = '#38bdf8'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(-48, -48, 96, 96, 16)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#38bdf8'
    ctx.fillRect(-53, -55, 106, 18)

    ctx.shadowBlur = 0
    ctx.fillStyle = '#ffffff'
    ctx.font = '800 44px monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('?', 0, 10)
    ctx.restore()
  }

  const drawMasterBall3D = (
    bx: number,
    by: number,
    rot: number,
    openAmt: number,
    buttonGlow: boolean,
    drawCenterSlot?: () => void,
  ) => {
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(rot)
    ctx.scale(scaleFactor, scaleFactor)

    const r = 64
    const lidLift = openAmt * 62
    const botDrop = openAmt * 48

    // 1. Setengah bawah 3D (putih dengan bayangan bola 3D)
    ctx.save()
    ctx.translate(0, botDrop)

    // Rongga dalam bawah saat terbuka (efek 3D cekung)
    if (openAmt > 0.05) {
      ctx.fillStyle = '#090d1a'
      ctx.strokeStyle = '#312e81'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.ellipse(0, 0, r, 18 * openAmt, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()

      ctx.fillStyle = '#1f2937'
      ctx.beginPath()
      ctx.ellipse(0, 0, r * 0.9, 16 * openAmt, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    const botGrad = ctx.createRadialGradient(-18, 12, 6, 0, 14, r * 1.15)
    botGrad.addColorStop(0, '#ffffff')
    botGrad.addColorStop(0.55, '#e2e8f0')
    botGrad.addColorStop(1, '#64748b')
    ctx.fillStyle = botGrad
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI)
    if (openAmt > 0.05) {
      ctx.ellipse(0, 0, r, 14 * openAmt, 0, Math.PI, Math.PI * 2, true)
    } else {
      ctx.closePath()
    }
    ctx.fill()
    ctx.stroke()

    // Sabuk bawah saat tertutup/terbuka
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.ellipse(0, 0, r + 1, 7 + 5 * openAmt, 0, 0, Math.PI)
    ctx.fill()
    ctx.restore()

    // 2. Slot tengah (Mystery Box berada di antara bagian atas & bawah Master Ball)
    if (drawCenterSlot) {
      ctx.save()
      ctx.scale(1 / scaleFactor, 1 / scaleFactor)
      drawCenterSlot()
      ctx.restore()
    }

    // 3. Setengah atas 3D (ungu dengan highlight bola 3D, tonjolan pink, huruf M, tombol)
    ctx.save()
    ctx.translate(0, -lidLift)

    // Bagian dalam tutup atas saat terbuka
    if (openAmt > 0.05) {
      ctx.fillStyle = '#1e1b4b'
      ctx.beginPath()
      ctx.ellipse(0, 0, r, 15 * openAmt, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    const topGrad = ctx.createRadialGradient(-22, -32, 6, 0, -14, r * 1.15)
    topGrad.addColorStop(0, '#c084fc')
    topGrad.addColorStop(0.45, '#7c3aed')
    topGrad.addColorStop(1, '#3b0764')
    ctx.fillStyle = topGrad
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, r, Math.PI, Math.PI * 2)
    if (openAmt > 0.05) {
      ctx.ellipse(0, 0, r, 12 * openAmt, 0, 0, Math.PI, false)
    } else {
      ctx.closePath()
    }
    ctx.fill()
    ctx.stroke()

    // Tonjolan pink 3D kiri & kanan
    const drawPinkBump = (px: number, py: number, tilt: number) => {
      const bumpGrad = ctx.createRadialGradient(px - 3, py - 3, 2, px, py, 16)
      bumpGrad.addColorStop(0, '#fbcfe8')
      bumpGrad.addColorStop(0.5, '#ec4899')
      bumpGrad.addColorStop(1, '#831843')
      ctx.fillStyle = bumpGrad
      ctx.beginPath()
      ctx.ellipse(px, py, 15, 10, tilt, 0, Math.PI * 2)
      ctx.fill()
    }
    drawPinkBump(-32, -30, -0.52)
    drawPinkBump(32, -30, 0.52)

    // Kilau specular bola 3D
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)'
    ctx.beginPath()
    ctx.ellipse(-26, -42, 16, 7, -0.55, 0, Math.PI * 2)
    ctx.fill()

    // Huruf M putih
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 26px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('M', 0, -28)

    // Sabuk hitam 3D + tombol tengah
    ctx.fillStyle = '#0f172a'
    ctx.beginPath()
    ctx.ellipse(0, 2, r + 1, 9, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = buttonGlow ? '#dc7777' : '#cbd5e1'
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 3.5
    ctx.beginPath()
    ctx.arc(0, 2, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    ctx.restore()
    ctx.restore()
  }

  const spawnEscapeBurst = (bx: number, by: number) => {
    if (burstSpawned) return
    burstSpawned = true
    for (let i = 0; i < 64; i++) {
      const a = Math.random() * Math.PI * 2
      const spd = (3 + Math.random() * 9) * scaleFactor
      particles.push({
        x: bx,
        y: by,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: (3 + Math.random() * 6) * scaleFactor,
        life: 1,
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#22c55e' : '#c084fc',
      })
    }
  }

  const render = (now: number) => {
    const elapsedMs = now - startTime
    drawArenaBg()

    const boxX = cx
    const boxY = cy + 16 * scaleFactor

    if (elapsedMs < 850) {
      // Master Ball 3D muncul dari belakang Mystery Box
      phase.value = 'approach'
      const p = elapsedMs / 850
      const ease = 1 - Math.pow(1 - p, 3)
      const mbY = boxY - ease * 34 * scaleFactor
      const mbScale = 0.62 + ease * 0.38

      ctx.save()
      ctx.translate(cx, mbY)
      ctx.scale(mbScale, mbScale)
      drawMasterBall3D(0, 0, (1 - ease) * -0.35, 0, false)
      ctx.restore()

      drawMysteryBox(boxX, boxY + 26 * scaleFactor, 0.92)
    } else if (elapsedMs < 1950) {
      // Master Ball terbuka: Mystery Box berada tepat di antara belahan atas & bawah Master Ball
      phase.value = 'capture'
      const cp = (elapsedMs - 850) / 1100
      const openAmt = cp < 0.72 ? Math.min(1, cp / 0.25) : Math.max(0, 1 - (cp - 0.72) / 0.28)
      const boxScale = cp < 0.25 ? 0.85 : Math.max(0, 0.85 * (1 - (cp - 0.25) / 0.5))

      drawMasterBall3D(cx, cy, 0, openAmt, true, () => {
        if (boxScale > 0.02) {
          drawMysteryBox(0, 0, boxScale)
        }
      })
    } else if (elapsedMs < 3050) {
      // Efek bola bergoyang + kamera ikut bergetar saat menangkap
      phase.value = 'wobble'
      const wp = (elapsedMs - 1950) / 1100
      const wobbleAngle = Math.sin(wp * Math.PI * 6) * 0.36 * (1 - wp * 0.2)
      const camShakeX = Math.sin(wp * Math.PI * 18) * 9 * scaleFactor * (1 - wp * 0.25)
      const camShakeY = Math.cos(wp * Math.PI * 22) * 6 * scaleFactor * (1 - wp * 0.25)
      const pulseGlow = Math.sin(wp * Math.PI * 6) > 0

      ctx.save()
      ctx.translate(camShakeX, camShakeY)
      drawMasterBall3D(cx, cy, wobbleAngle, 0, pulseGlow)
      ctx.restore()
    } else if (elapsedMs < 3650) {
      // Tertangkap! Kilatan bintang + getaran impact lalu muncul card
      phase.value = 'caught'
      const ep = (elapsedMs - 3050) / 600
      const impactShakeX = (1 - ep) * Math.sin(ep * Math.PI * 12) * 10 * scaleFactor
      const impactShakeY = (1 - ep) * Math.cos(ep * Math.PI * 10) * 7 * scaleFactor
      spawnEscapeBurst(cx, cy)

      ctx.save()
      ctx.translate(impactShakeX, impactShakeY)
      drawMasterBall3D(cx, cy, 0, 0, true)

      particles.forEach((pt) => {
        pt.x += pt.vx
        pt.y += pt.vy
        pt.life = Math.max(0, pt.life - 0.025)
        ctx.globalAlpha = pt.life
        ctx.fillStyle = pt.color
        ctx.beginPath()
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2)
        ctx.fill()
      })
      ctx.globalAlpha = 1
      ctx.restore()
    } else {
      emit('complete')
      return
    }

    rafId = requestAnimationFrame(render)
  }

  rafId = requestAnimationFrame(render)
})

onUnmounted(() => {
  cancelAnimationFrame(rafId)
})
</script>

<template>
  <div class="mubarok-intro-wrap">
    <canvas ref="canvasRef" class="mubarok-intro-canvas"></canvas>

    <div class="mubarok-hud-tag" :class="{ caught: phase === 'caught' }">
      <template v-if="phase === 'approach'">MASTER BALL APPEARING...</template>
      <template v-else-if="phase === 'capture'">CAPTURING MYSTERY BOX...</template>
      <template v-else-if="phase === 'wobble'">SECURING TARGET...</template>
      <template v-else>MYSTERY BOX CAPTURED!</template>
    </div>
  </div>
</template>

<style scoped>
.mubarok-intro-wrap {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #02040a;
}

.mubarok-intro-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.mubarok-hud-tag {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  padding: 0.42rem 1.05rem;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(192, 132, 252, 0.6);
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: #e9d5ff;
  white-space: nowrap;
}

.mubarok-hud-tag.caught {
  border-color: rgba(34, 197, 94, 0.85);
  color: #86efac;
}
</style>
