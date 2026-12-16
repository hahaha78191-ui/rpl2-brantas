<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import * as THREE from 'three'

const emit = defineEmits<{
  complete: []
}>()

type IntroPhase = 'race' | 'charge' | 'crash'

const canvasWrapRef = ref<HTMLElement | null>(null)
const phase = ref<IntroPhase>('race')
let cleanup: (() => void) | null = null

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

onMounted(() => {
  const wrap = canvasWrapRef.value
  if (!wrap) return

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(44, wrap.clientWidth / wrap.clientHeight, 0.1, 200)
  camera.position.set(0, 15.5, 11.5)
  camera.lookAt(0, 0.2, 0.2)

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(wrap.clientWidth, wrap.clientHeight)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  wrap.appendChild(renderer.domElement)

  // --- PENCAHAYAAN ---
  scene.add(new THREE.HemisphereLight('#ffffff', '#1e293b', 1.3))
  const sun = new THREE.DirectionalLight('#ffffff', 2.3)
  sun.position.set(4, 18, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 })
  sun.shadow.bias = -0.0005
  scene.add(sun)

  // --- LINTASAN LINE FOLLOWER (sesuai gambar track) ---
  const trackWaypoints = [
    [-6.6, -3.8],
    [-2.0, -3.8],
    [3.6, -3.8],
    [7.2, -3.8],
    [7.8, -2.7],
    [7.8, 2.7],
    [7.2, 3.8],
    [3.1, 3.8],
    [1.8, 3.4],
    [1.7, 0.8],
    [3.0, 0.2],
    [4.7, 0.8],
    [6.0, -0.3],
    [5.4, -1.6],
    [1.0, -1.8],
    [-0.2, -1.4],
    [-0.3, 2.4],
    [-1.2, 3.9],
    [-2.6, 2.2],
    [-3.8, 1.5],
    [-4.9, 2.8],
    [-6.0, 3.9],
    [-7.8, 2.4],
    [-7.4, 1.0],
    [-5.1, 0.1],
    [-5.2, -1.3],
    [-7.6, -2.0],
    [-7.5, -3.3],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z))

  const trackCurve = new THREE.CatmullRomCurve3(trackWaypoints, true, 'catmullrom', 0.35)
  const trackSamples = trackCurve.getPoints(360)

  const MAT_SIZE = 22
  const trackTex = canvasTexture(1024, 1024, (c) => {
    // Competition white mat background
    c.fillStyle = '#f1f5f9'
    c.fillRect(0, 0, 1024, 1024)

    // Subtle competition mat grid
    c.strokeStyle = 'rgba(15, 23, 42, 0.05)'
    c.lineWidth = 2
    for (let i = 0; i <= 1024; i += 64) {
      c.beginPath()
      c.moveTo(i, 0)
      c.lineTo(i, 1024)
      c.stroke()
      c.beginPath()
      c.moveTo(0, i)
      c.lineTo(1024, i)
      c.stroke()
    }

    // Outer racing border
    c.strokeStyle = '#e11d2e'
    c.lineWidth = 10
    c.strokeRect(20, 20, 984, 984)

    // Exact closed-loop black line track
    const toPx = (v: number) => ((v + MAT_SIZE / 2) / MAT_SIZE) * 1024
    c.strokeStyle = '#090c12'
    c.lineWidth = 24
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.beginPath()
    trackSamples.forEach((p, idx) => {
      const px = toPx(p.x)
      const py = toPx(p.z)
      if (idx === 0) c.moveTo(px, py)
      else c.lineTo(px, py)
    })
    c.closePath()
    c.stroke()
  })

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(MAT_SIZE, MAT_SIZE),
    new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.7, metalness: 0.05 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.05
  floor.receiveShadow = true
  scene.add(floor)

  // --- MATERIAL ROBOT ---
  const mat = (color: string, roughness = 0.6, metalness = 0.1) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness })
  const mBody = mat('#27292d', 0.55, 0.3)
  const mPcb = mat('#20242e', 0.65, 0.2)
  const mBlack = mat('#0b0c0e', 0.45)
  const mMetal = mat('#d4d8dd', 0.3, 0.85)
  const mRed = mat('#e11d2e', 0.4)
  const mWhite = mat('#f1f5f9', 0.5)
  const mOrange = mat('#d9653b', 0.5)

  const robot = new THREE.Group()
  robot.scale.setScalar(0.36)
  scene.add(robot)

  function add(
    geo: THREE.BufferGeometry,
    material: THREE.Material,
    x: number,
    y: number,
    z: number,
    parent: THREE.Object3D = robot,
  ) {
    const m = new THREE.Mesh(geo, material)
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
  const cyl = (r: number, h: number, s = 24) => new THREE.CylinderGeometry(r, r, h, s)

  const X = (px: number) => (px - 350) / 40
  const Z = (py: number) => (py - 370) / 40
  function plate(pts: number[][], material: THREE.Material, y: number, h: number) {
    const shape = new THREE.Shape(pts.map(([px, py]) => new THREE.Vector2(X(px!), -Z(py!))))
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: h,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 1,
    })
    geo.rotateX(-Math.PI / 2)
    return add(geo, material, 0, y, 0)
  }
  const mirror = (half: number[][]) => [...half, ...half.map(([x, y]) => [700 - x!, y!]).reverse()]
  const block = (
    px: number,
    py: number,
    w: number,
    d: number,
    y: number,
    h: number,
    m: THREE.Material,
  ) => add(box(w / 40, h, d / 40), m, X(px), y, Z(py))
  const disc = (
    px: number,
    py: number,
    r: number,
    y: number,
    h: number,
    m: THREE.Material,
    s = 24,
  ) => add(cyl(r / 40, h, s), m, X(px), y, Z(py))

  // --- KEPALA SENSOR ---
  const mHead = mat('#1b1f2a', 0.75, 0.15)
  plate(
    mirror([
      [350, 12],
      [303, 23],
      [221, 51],
      [211, 70],
      [182, 109],
      [177, 149],
      [150, 217],
      [148, 233],
      [179, 201],
      [200, 165],
      [226, 152],
      [240, 123],
      [295, 120],
      [316, 150],
    ]),
    mHead,
    0.3,
    0.35,
  )
  disc(350, 35, 8, 0.74, 0.14, mMetal)
  disc(350, 35, 3, 0.83, 0.06, mBlack)

  const sensorLeds: THREE.MeshStandardMaterial[] = []
  for (let i = 0; i < 14; i++) {
    const px = 252 + i * (196 / 13)
    const led = new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#ef4444',
      emissiveIntensity: i >= 5 && i <= 8 ? 2.5 : 0.25,
    })
    sensorLeds.push(led)
    block(px, 70, 8, 10, 0.22, 0.12, mBlack)
    add(new THREE.SphereGeometry(0.065, 12, 8), led, X(px), 0.18, Z(70))
  }

  // --- BATANG TENGAH ---
  plate(
    mirror([
      [316, 90],
      [316, 290],
    ]),
    mPcb,
    0.42,
    0.22,
  )
  block(350, 197, 12, 106, 0.7, 0.07, mWhite)
  for (let i = 0; i < 7; i++) {
    for (const px of [332, 368]) {
      disc(px, 164 + i * 15, 4, 0.67, 0.04, mMetal)
      disc(px, 164 + i * 15, 2.2, 0.69, 0.04, mBlack)
    }
  }

  // --- PCB UTAMA SEGITIGA ---
  plate(
    mirror([
      [307, 258],
      [290, 270],
      [205, 385],
      [196, 408],
      [215, 432],
      [215, 470],
      [190, 500],
      [190, 545],
      [260, 550],
    ]),
    mPcb,
    0.55,
    0.22,
  )
  block(350, 275, 24, 22, 0.94, 0.2, mBlack)
  block(350, 256, 22, 12, 0.9, 0.12, mWhite)
  for (const px of [318, 382]) {
    disc(px, 261, 10, 0.9, 0.16, mMetal)
    disc(px, 261, 5, 1.0, 0.1, mat('#2563eb'))
  }

  // OLED
  block(350, 345, 114, 98, 1.0, 0.28, mBlack)
  block(350, 307, 46, 16, 1.2, 0.14, mOrange)
  const screenTex = canvasTexture(256, 144, (c) => {
    c.fillStyle = '#17153b'
    c.fillRect(0, 0, 256, 144)
    c.strokeStyle = c.fillStyle = '#e5e7eb'
    c.lineWidth = 2
    c.font = 'bold 16px monospace'
    ;[
      ['WIFI', 8],
      ['KD:7820', 74],
      ['LS_ab', 160],
    ].forEach(([t, x]) => {
      c.strokeRect(x as number, 6, (t as string).length * 11 + 6, 24)
      c.fillText(t as string, (x as number) + 4, 24)
    })
    for (let i = 0; i < 14; i++) c.fillRect(8 + i * 17, 40, 14, 20)
    c.font = 'bold 40px monospace'
    c.fillText('V:138', 68, 101)
    c.font = 'bold 16px monospace'
    ;[
      ['SPE', 8],
      ['708', 60],
      ['BLADE', 118],
      ['GAS', 200],
    ].forEach(([t, x]) => {
      c.strokeRect(x as number, 112, (t as string).length * 11 + 6, 24)
      c.fillText(t as string, (x as number) + 4, 130)
    })
  })
  add(
    new THREE.PlaneGeometry(104 / 40, 60 / 40),
    new THREE.MeshBasicMaterial({ map: screenTex }),
    0,
    1.15,
    Z(345),
  ).rotation.x = -Math.PI / 2

  for (const px of [303, 397]) block(px, 301, 22, 15, 1.1, 0.35, mat('#1d6fe0', 0.4))

  for (const [px, py] of [
    [268, 325],
    [251, 344],
    [269, 361],
    [432, 325],
    [449, 344],
    [431, 361],
  ]) {
    block(px!, py!, 18, 18, 0.86, 0.12, mMetal)
    disc(px!, py!, 8, 0.97, 0.14, mBlack)
  }
  disc(238, 385, 13, 0.95, 0.3, mBlack)
  disc(238, 385, 6, 1.15, 0.14, mMetal)
  block(465, 382, 30, 24, 0.92, 0.2, mWhite).rotation.y = -0.65
  for (const [px, py] of [
    [306, 300],
    [394, 300],
    [215, 430],
    [485, 430],
  ]) {
    disc(px!, py!, 8, 0.85, 0.12, mMetal, 6)
  }
  for (const px of [245, 455]) disc(px, 405, 11, 0.8, 0.05, mat('#15803d'))

  block(350, 413, 108, 32, 1.12, 0.25, mBlack)
  for (let i = 0; i < 8; i++) {
    for (const py of [408, 420]) disc(318.5 + i * 9, py, 2.5, 1.28, 0.1, mMetal, 8)
  }
  for (const px of [291, 409]) block(px, 413, 20, 36, 1.2, 0.4, mWhite)
  for (const px of [258, 442]) block(px, 468, 14, 40, 1.85, 0.25, mWhite)

  // kabel pelangi
  ;['#2563eb', '#f59e0b', '#16a34a', '#facc15'].forEach((color, i) => {
    for (const s of [1, -1]) {
      const pts = [
        [283, 402 + i * 7, 1.35],
        [235 - i * 3, 406 + i * 8, 1.75],
        [214 + i * 5, 434 + i * 6, 2.05],
        [232 + i * 4, 454 + i * 6, 2.12],
        [258, 455 + i * 9, 1.98],
      ].map(([x, y, h]) => new THREE.Vector3(X(s === 1 ? x! : 700 - x!), h!, Z(y!)))
      add(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.045, 8),
        mat(color),
        0,
        0,
        0,
      )
    }
  })

  // --- MOTOR + RODA MERAH ---
  const wheels: THREE.Group[] = []
  const wz = Z(488)
  const along = (
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    px: number,
    parent: THREE.Object3D = robot,
  ) => {
    const o = add(geo, m, X(px), 1.1, wz, parent)
    o.rotation.z = Math.PI / 2
    return o
  }
  for (const s of [-1, 1]) {
    const P = (d: number) => 350 + s * d
    along(cyl(0.78, 2.2), mBody, P(120))
    along(cyl(0.92, 0.55), mMetal, P(160))
    along(cyl(0.86, 1.1), mat('#6b7078', 0.4, 0.8), P(192))
    for (let i = 0; i < 4; i++) along(cyl(0.89, 0.04), mBlack, P(177 + i * 10))
    const wheel = new THREE.Group()
    wheel.position.set(X(P(254)), 1.1, wz)
    robot.add(wheel)
    for (const [dx, h] of [
      [-0.39, 0.74],
      [0.39, 0.74],
    ]) {
      add(cyl(1.13, h!, 48), mRed, dx!, 0, 0, wheel).rotation.z = Math.PI / 2
    }
    add(cyl(1.05, 1.55, 48), mat('#991b1b'), 0, 0, 0, wheel).rotation.z = Math.PI / 2
    add(cyl(0.62, 0.2), mMetal, s * 0.84, 0, 0, wheel).rotation.z = Math.PI / 2
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2
      add(
        new THREE.SphereGeometry(0.13, 12, 8),
        mMetal,
        s * 0.93,
        Math.cos(a) * 0.42,
        Math.sin(a) * 0.42,
        wheel,
      )
    }
    wheels.push(wheel)
  }

  // --- RANGKA & SAYAP BELAKANG ---
  plate(
    mirror([
      [190, 520],
      [205, 552],
      [300, 552],
      [320, 535],
    ]),
    mBody,
    0.3,
    0.3,
  )
  plate(
    mirror([
      [350, 478],
      [322, 438],
      [300, 452],
      [262, 500],
      [215, 512],
      [208, 545],
      [238, 520],
      [300, 505],
      [325, 500],
    ]),
    mBody,
    1.75,
    0.22,
  )
  for (const px of [338, 362]) block(px, 475, 14, 52, 2.15, 0.6, mPcb)
  for (const s of [-1, 1]) {
    block(350 + s * 120, 525, 12, 45, 1.2, 1.2, mBody)
    for (const [d, py] of [
      [130, 438],
      [130, 540],
      [75, 548],
    ]) {
      disc(350 + s * d!, py!, 9, 0.75, 0.3, mMetal, 6)
    }
  }

  const onResize = () => {
    if (!wrap) return
    camera.aspect = wrap.clientWidth / wrap.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(wrap.clientWidth, wrap.clientHeight)
  }
  window.addEventListener('resize', onResize)

  // --- CHOREOGRAPHY: High-Speed Track Following -> Overshoot & Crash into Screen ---
  let animId = 0
  let startTime: number | null = null
  let lastTime = 0
  let launchPos: THREE.Vector3 | null = null

  const loop = (ts: number) => {
    if (startTime === null) {
      startTime = ts
      lastTime = ts
    }
    const elapsed = ts - startTime
    const dt = Math.min((ts - lastTime) / 1000, 0.05)
    lastTime = ts

    for (const wh of wheels) {
      wh.rotation.x -= 26 * dt
    }

    if (elapsed < 2150) {
      phase.value = 'race'
      // Follow the closed-loop track fast (~1.12 laps in 2.15s)
      const u = ((elapsed / 2150) * 1.12) % 1
      const pos = trackCurve.getPointAt(u)
      const tan = trackCurve.getTangentAt(u)
      const nextTan = trackCurve.getTangentAt((u + 0.015) % 1)

      // Compute turn curvature to light up left/right sensor LEDs realistically
      const crossY = tan.x * nextTan.z - tan.z * nextTan.x
      const ledCenter = 6.5 + Math.max(-4.5, Math.min(4.5, crossY * 18))
      sensorLeds.forEach((led, i) => {
        led.emissiveIntensity = Math.abs(i - ledCenter) < 2.2 ? 2.8 : 0.15
      })

      robot.position.set(pos.x, 0, pos.z)
      robot.rotation.x = 0
      robot.rotation.y = Math.atan2(-tan.x, -tan.z)
      robot.rotation.z = Math.max(-0.14, Math.min(0.14, crossY * 1.6))
    } else if (elapsed < 2680) {
      // Overshoot off the track and boost straight into the camera lens!
      phase.value = 'charge'
      if (!launchPos) {
        launchPos = robot.position.clone()
      }
      const chargeT = Math.min(1, (elapsed - 2150) / 530)
      const easeIn = chargeT * chargeT * chargeT

      const endPos = new THREE.Vector3(0, 13.6, 10.2)
      robot.position.lerpVectors(launchPos, endPos, easeIn)
      robot.scale.setScalar(0.36 + easeIn * 0.95)

      const dirX = endPos.x - launchPos.x
      const dirZ = endPos.z - launchPos.z
      robot.rotation.y = Math.atan2(-dirX, -dirZ)
      robot.rotation.x = easeIn * 0.72
      robot.rotation.z = 0
    } else if (elapsed < 3380) {
      phase.value = 'crash'
      const shakeMag = Math.max(0, 1 - (elapsed - 2680) / 700) * 0.45
      camera.position.set(
        (Math.random() - 0.5) * shakeMag,
        15.5 + (Math.random() - 0.5) * shakeMag,
        11.5 + (Math.random() - 0.5) * shakeMag,
      )
      camera.lookAt(0, 0.2, 0.2)
    } else {
      emit('complete')
      return
    }

    renderer.render(scene, camera)
    animId = requestAnimationFrame(loop)
  }

  animId = requestAnimationFrame(loop)

  cleanup = () => {
    cancelAnimationFrame(animId)
    window.removeEventListener('resize', onResize)
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        const list = Array.isArray(obj.material) ? obj.material : [obj.material]
        list.forEach((m) => m.dispose())
      }
    })
    trackTex.dispose()
    screenTex.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }
})

onUnmounted(() => cleanup?.())
</script>

<template>
  <div class="ahmad-intro-wrap" :class="`phase-${phase}`">
    <div ref="canvasWrapRef" class="ahmad-canvas"></div>

    <div class="racing-speed-lines" aria-hidden="true"></div>

    <div v-if="phase === 'crash'" class="crash-impact-overlay" aria-hidden="true">
      <div class="crash-flash"></div>
      <svg class="crash-crack-svg" viewBox="0 0 400 400" fill="none">
        <path
          d="M200 200 L142 110 L95 45 M200 200 L265 118 L345 62 M200 200 L312 224 L390 258 M200 200 L228 310 L256 390 M200 200 L118 282 L44 344 M200 200 L84 185 L12 162"
          stroke="rgba(255,255,255,0.85)"
          stroke-width="2.5"
          stroke-linecap="round"
        />
        <path
          d="M168 150 L132 162 M244 145 L286 156 M262 214 L292 184 M148 252 L162 296"
          stroke="rgba(225,29,46,0.75)"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>
    </div>

    <div class="ahmad-hud-tag" :class="{ crashed: phase === 'crash' }">
      <template v-if="phase === 'race'">LINE FOLLOWER · HIGH-SPEED PID TRACK RUN</template>
      <template v-else-if="phase === 'charge'">OVERDRIVE BOOST · INCOMING!</template>
      <template v-else>💥 IMPACT · FULL THROTTLE!</template>
    </div>
  </div>
</template>

<style scoped>
.ahmad-intro-wrap {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #090c12;
}

.ahmad-intro-wrap.phase-crash {
  animation: ahmad-screen-crash 0.1s 6;
}

@keyframes ahmad-screen-crash {
  0%,
  100% {
    transform: translate(0, 0);
  }
  25% {
    transform: translate(-12px, 8px) rotate(-0.6deg);
  }
  50% {
    transform: translate(10px, -9px) rotate(0.6deg);
  }
  75% {
    transform: translate(-8px, -6px);
  }
}

.ahmad-canvas {
  position: absolute;
  inset: 0;
}

.racing-speed-lines {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(circle at center, transparent 48%, rgba(225, 29, 46, 0.22) 100%);
}

.crash-impact-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  display: grid;
  place-items: center;
}

.crash-flash {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.72);
  animation: crash-flash-fade 0.55s ease-out forwards;
}

@keyframes crash-flash-fade {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

.crash-crack-svg {
  width: min(86vw, 680px);
  height: min(86vh, 680px);
  filter: none;
}

.ahmad-hud-tag {
  position: absolute;
  bottom: 34px;
  left: 50%;
  transform: translateX(-50%);
  padding: 9px 18px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(225, 29, 46, 0.55);
  color: #fecdd3;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  backdrop-filter: blur(8px);
  white-space: nowrap;
  pointer-events: none;
}

.ahmad-hud-tag.crashed {
  background: rgba(225, 29, 46, 0.85);
  color: #ffffff;
  border-color: #ffffff;
}
</style>
