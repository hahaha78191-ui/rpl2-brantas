<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import * as THREE from 'three'

const emit = defineEmits<{
  complete: []
}>()

interface AsciiArtConfig {
  /** Raw multiline string of your character's ASCII art */
  rawArt: string
  /** Phosphor color while tuning in (e.g., '#e2e8f0' monochrome white, '#4ade80' green, '#fbbf24' amber) */
  tintColor: string
  /** Title shown centered in the Windows 3.1 titlebar */
  windowTitle: string
  /** Optional font size override in px (auto-fitted to 640x480 if omitted) */
  fontSizePx?: number
}

const ASCII_CONFIG: AsciiArtConfig = {
  windowTitle: 'PORTRAIT.TXT',
  tintColor: '#e2f1ff',
  // Placeholder geometric badge until final character art is dropped in:
  rawArt: [
    '        .---.        ',
    '       /     \\       ',
    '      | () () |      ',
    '       \\  ^  /       ',
    '        |||||        ',
    '   [ ASCII SLOT ]    ',
  ].join('\n'),
}

const DURATION_MS = 3600
const CRT_W = 640
const CRT_H = 480

const canvasWrapRef = ref<HTMLElement | null>(null)
const flashOpacity = ref(0)
let cleanup: (() => void) | null = null

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
const easeInExpo = (t: number) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10))

function createCurvedCrtGeometry(width: number, height: number, segs = 16, bulge = 0.045) {
  const geo = new THREE.PlaneGeometry(width, height, segs, segs)
  const pos = geo.attributes.position
  if (!pos) return geo
  const halfW = width / 2
  const halfH = height / 2
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = bulge * (1 - (x / halfW) ** 2) * (1 - (y / halfH) ** 2)
    pos.setZ(i, z)
  }
  geo.computeVertexNormals()
  return geo
}

function createAsciiLayerCanvas(config: AsciiArtConfig): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = CRT_W
  canvas.height = CRT_H
  const ctx = canvas.getContext('2d')!

  const lines = config.rawArt.replace(/\r\n/g, '\n').split('\n')
  const maxCols = Math.max(1, ...lines.map((l) => l.length))
  const lineCount = Math.max(1, lines.length)

  // Leave comfortable inset for Windows 3.1 window borders & titlebar
  const availW = CRT_W - 88
  const availH = CRT_H - 120

  let fontSize = config.fontSizePx ?? 24
  if (!config.fontSizePx) {
    const byHeight = Math.floor(availH / (lineCount * 1.18))
    const byWidth = Math.floor(availW / (maxCols * 0.62))
    fontSize = Math.max(8, Math.min(36, Math.min(byHeight, byWidth)))
  }

  const lineHeight = Math.round(fontSize * 1.16)
  const totalHeight = lineCount * lineHeight
  const startY = Math.round((CRT_H - totalHeight) / 2 + 12)

  ctx.font = `700 ${fontSize}px "Courier New", Consolas, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = config.tintColor
  ctx.shadowColor = config.tintColor
  ctx.shadowBlur = 10

  lines.forEach((line, i) => {
    ctx.fillText(line, CRT_W / 2, startY + i * lineHeight)
  })

  return canvas
}

function drawScanlines(ctx: CanvasRenderingContext2D, alpha = 0.22) {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`
  for (let y = 0; y < CRT_H; y += 3) {
    ctx.fillRect(0, y, CRT_W, 1)
  }
}

function drawStaticNoise(
  ctx: CanvasRenderingContext2D,
  imgData: ImageData,
  intensity: number,
  tSec: number,
) {
  const data = imgData.data
  const rollY = ((tSec * 290) % (CRT_H + 80)) - 40
  const rollBand2 = ((tSec * 170 + 210) % (CRT_H + 60)) - 30

  for (let y = 0; y < CRT_H; y++) {
    const dist1 = Math.abs(y - rollY)
    const dist2 = Math.abs(y - rollBand2)
    const syncBoost = dist1 < 18 ? 48 : dist2 < 10 ? 30 : 0
    const rowJitter = dist1 < 18 ? Math.sin(y * 0.7 + tSec * 40) * 28 : 0

    for (let x = 0; x < CRT_W; x++) {
      const idx = (y * CRT_W + x) * 4
      const n = Math.random() * 235 + syncBoost + rowJitter
      const v = Math.max(0, Math.min(255, n * intensity))
      data[idx] = v * 0.94
      data[idx + 1] = v * 0.98
      data[idx + 2] = v
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(imgData, 0, 0)
}

function drawWin31Chrome(
  ctx: CanvasRenderingContext2D,
  title: string,
  reveal: number,
) {
  const padX = 16
  const padTop = 14
  const padBot = 14
  const w = CRT_W - padX * 2
  const h = CRT_H - padTop - padBot
  const titleH = 30

  ctx.save()
  ctx.globalAlpha = clamp01(reveal)

  // Classic 1992 Windows 3.1 outer black frame + 3D bevel border
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = 2
  ctx.strokeRect(padX, padTop, w, h)

  // Top/Left highlight + Bottom/Right shadow
  ctx.fillStyle = '#c0c0c0'
  ctx.fillRect(padX + 1, padTop + 1, w - 2, 5)
  ctx.fillRect(padX + 1, padTop + h - 6, w - 2, 5)
  ctx.fillRect(padX + 1, padTop + 1, 5, h - 2)
  ctx.fillRect(padX + w - 6, padTop + 1, 5, h - 2)

  ctx.fillStyle = '#ffffff'
  ctx.fillRect(padX + 1, padTop + 1, w - 3, 2)
  ctx.fillRect(padX + 1, padTop + 1, 2, h - 3)

  ctx.fillStyle = '#808080'
  ctx.fillRect(padX + 2, padTop + h - 3, w - 3, 2)
  ctx.fillRect(padX + w - 3, padTop + 2, 2, h - 3)

  // Inner client border around dark CRT workspace
  const innerX = padX + 6
  const innerY = padTop + 6 + titleH + 2
  const innerW = w - 12
  const innerH = h - 12 - titleH - 2
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = 1.5
  ctx.strokeRect(innerX, innerY, innerW, innerH)

  // Titlebar (Navy #000080)
  const tbX = padX + 6
  const tbY = padTop + 6
  const tbW = w - 12
  ctx.fillStyle = '#000080'
  ctx.fillRect(tbX, tbY, tbW, titleH)

  // Bottom separator under titlebar
  ctx.fillStyle = '#000000'
  ctx.fillRect(tbX, tbY + titleH, tbW, 2)

  // Left Control-Menu Box (authentic Win 3.1 minus-bar icon)
  const btnSize = titleH
  ctx.fillStyle = '#c0c0c0'
  ctx.fillRect(tbX, tbY, btnSize, btnSize)
  ctx.fillStyle = '#000000'
  ctx.fillRect(tbX + btnSize, tbY, 1, btnSize)
  // Slot bar inside control box
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(tbX + 7, tbY + 13, 16, 4)
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = 1
  ctx.strokeRect(tbX + 7, tbY + 13, 16, 4)

  // Right Minimize (down arrow) & Maximize (up arrow) buttons
  const drawTriBtn = (bx: number, up: boolean) => {
    ctx.fillStyle = '#c0c0c0'
    ctx.fillRect(bx, tbY, btnSize, btnSize)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(bx + 1, tbY + 1, btnSize - 2, 2)
    ctx.fillRect(bx + 1, tbY + 1, 2, btnSize - 2)
    ctx.fillStyle = '#808080'
    ctx.fillRect(bx + 1, tbY + btnSize - 2, btnSize - 2, 2)
    ctx.fillRect(bx + btnSize - 2, tbY + 1, 2, btnSize - 2)
    ctx.fillStyle = '#000000'
    ctx.fillRect(bx, tbY, 1, btnSize)

    const cx = bx + btnSize / 2
    const cy = tbY + btnSize / 2
    ctx.beginPath()
    if (up) {
      ctx.moveTo(cx, cy - 4)
      ctx.lineTo(cx - 5, cy + 4)
      ctx.lineTo(cx + 5, cy + 4)
    } else {
      ctx.moveTo(cx, cy + 4)
      ctx.lineTo(cx - 5, cy - 4)
      ctx.lineTo(cx + 5, cy - 4)
    }
    ctx.closePath()
    ctx.fill()
  }

  drawTriBtn(tbX + tbW - btnSize * 2, false)
  drawTriBtn(tbX + tbW - btnSize, true)

  // Centered Window Title
  ctx.font = '700 16px "MS Sans Serif", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.fillText(title, tbX + tbW / 2, tbY + titleH / 2 + 1)

  ctx.restore()
}

onMounted(() => {
  const wrap = canvasWrapRef.value
  if (!wrap) return

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  } catch {
    emit('complete')
    return
  }

  const width = Math.max(320, wrap.clientWidth || window.innerWidth)
  const height = Math.max(320, wrap.clientHeight || window.innerHeight)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#030306')

  const camera = new THREE.PerspectiveCamera(45, width / height, 0.05, 40)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setSize(width, height)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  wrap.appendChild(renderer.domElement)

  // --- LIGHTING ---
  const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.14)
  scene.add(ambientLight)

  // Dim top rim-light outlining the beige CRT silhouette in the dark
  const rimLight = new THREE.DirectionalLight(0xcbd5e1, 0.45)
  rimLight.position.set(-1.6, 3.2, -1.8)
  scene.add(rimLight)

  const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.16)
  fillLight.position.set(2.2, 1.4, 2.5)
  scene.add(fillLight)

  // Dynamic screen bounce PointLight just in front of CRT glass
  const screenBounceLight = new THREE.PointLight(0xe2f1ff, 0, 4.5, 1.6)
  screenBounceLight.position.set(0, 0.04, 0.68)

  // --- 2D CRT SCREEN CANVAS & TEXTURE ---
  const screenCanvas = document.createElement('canvas')
  screenCanvas.width = CRT_W
  screenCanvas.height = CRT_H
  const screenCtx = screenCanvas.getContext('2d')!
  const staticImgData = screenCtx.createImageData(CRT_W, CRT_H)
  const asciiCanvas = createAsciiLayerCanvas(ASCII_CONFIG)

  const crtCanvasTexture = new THREE.CanvasTexture(screenCanvas)
  crtCanvasTexture.colorSpace = THREE.SRGBColorSpace
  crtCanvasTexture.minFilter = THREE.LinearFilter
  crtCanvasTexture.magFilter = THREE.LinearFilter

  // --- PROCEDURAL 3D CRT MONITOR ---
  const monitorGroup = new THREE.Group()
  scene.add(monitorGroup)
  monitorGroup.add(screenBounceLight)

  const plasticBeigeMat = new THREE.MeshStandardMaterial({
    color: 0xd8d0c0,
    roughness: 0.65,
    metalness: 0.05,
  })
  const plasticBeigeDarkMat = new THREE.MeshStandardMaterial({
    color: 0xbdb4a2,
    roughness: 0.72,
    metalness: 0.04,
  })
  const plasticDarkMat = new THREE.MeshStandardMaterial({
    color: 0x2b2b2e,
    roughness: 0.8,
    metalness: 0.08,
  })
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x16241a })
  const screenMat = new THREE.MeshBasicMaterial({ map: crtCanvasTexture })
  const glassSheenMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1018,
    transparent: true,
    opacity: 0.14,
    roughness: 0.15,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    depthWrite: false,
  })

  const SCREEN_Y = 0.04

  // 1. Front Bezel Frame (1.68 x 1.32 outer, 1.36 x 1.02 recessed 4:3 window)
  const bezelGroup = new THREE.Group()
  monitorGroup.add(bezelGroup)

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    parent: THREE.Object3D = bezelGroup,
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }

  // Outer sculpted front frame
  addBox(1.68, 0.11, 0.16, 0, 0.605, 0.37, plasticBeigeMat) // Top
  addBox(1.68, 0.19, 0.16, 0, -0.565, 0.37, plasticBeigeMat) // Bottom
  addBox(0.16, 1.02, 0.16, -0.76, SCREEN_Y, 0.37, plasticBeigeMat) // Left
  addBox(0.16, 1.02, 0.16, 0.76, SCREEN_Y, 0.37, plasticBeigeMat) // Right

  // Inner sloped bezel lip + dark screen gasket
  addBox(1.42, 0.035, 0.08, 0, 0.545, 0.345, plasticBeigeDarkMat)
  addBox(1.42, 0.035, 0.08, 0, -0.465, 0.345, plasticBeigeDarkMat)
  addBox(0.035, 1.04, 0.08, -0.695, SCREEN_Y, 0.345, plasticBeigeDarkMat)
  addBox(0.035, 1.04, 0.08, 0.695, SCREEN_Y, 0.345, plasticBeigeDarkMat)
  addBox(1.42, 1.08, 0.04, 0, SCREEN_Y, 0.31, plasticDarkMat)

  // 2. Curved 4:3 CRT Screen Plane + Transparent Glass Sheen
  const crtGeo = createCurvedCrtGeometry(1.36, 1.02, 16, 0.045)
  const crtScreenMesh = new THREE.Mesh(crtGeo, screenMat)
  crtScreenMesh.position.set(0, SCREEN_Y, 0.335)
  monitorGroup.add(crtScreenMesh)

  const glassGeo = createCurvedCrtGeometry(1.36, 1.02, 16, 0.047)
  const glassSheenMesh = new THREE.Mesh(glassGeo, glassSheenMat)
  glassSheenMesh.position.set(0, SCREEN_Y, 0.344)
  monitorGroup.add(glassSheenMesh)

  // 3. Rear Cathode Housing (The "Hump")
  addBox(1.62, 1.26, 0.28, 0, 0, 0.15, plasticBeigeMat, monitorGroup)
  addBox(1.25, 0.95, 0.85, 0, 0.02, -0.34, plasticBeigeDarkMat, monitorGroup)
  // Tapered cathode tail cap
  addBox(0.72, 0.62, 0.22, 0, 0.02, -0.82, plasticBeigeDarkMat, monitorGroup)
  // Rear vent grooves
  for (let i = 0; i < 6; i++) {
    addBox(0.96, 0.022, 0.03, 0, 0.34 + i * 0.036, -0.58, plasticDarkMat, monitorGroup)
  }

  // 4. Tilt-and-Swivel Neck & Trapezoidal Pedestal Base (resting at y = -0.78)
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.16, 24),
    plasticBeigeDarkMat,
  )
  neck.position.set(0, -0.7, 0.08)
  monitorGroup.add(neck)

  const baseGeo = new THREE.CylinderGeometry(0.62, 0.78, 0.06, 4)
  baseGeo.rotateY(Math.PI / 4)
  baseGeo.scale(1.18, 1, 0.92)
  const basePlate = new THREE.Mesh(baseGeo, plasticBeigeMat)
  basePlate.position.set(0, -0.78, 0.08)
  monitorGroup.add(basePlate)

  // 5. Front Bezel Details: Power Button, LED & Brightness/Contrast Thumbwheels
  addBox(0.075, 0.044, 0.03, 0.53, -0.54, 0.45, plasticBeigeDarkMat)
  addBox(0.028, 0.018, 0.015, 0.62, -0.54, 0.46, ledMat)

  for (const wx of [-0.52, -0.41]) {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.018, 16),
      plasticDarkMat,
    )
    wheel.rotation.z = Math.PI / 2
    wheel.position.set(wx, -0.665, 0.39)
    monitorGroup.add(wheel)
  }

  // --- SCREEN RENDERING BY STORYBOARD PHASE ---
  const renderCrtScreen = (tSec: number) => {
    screenCtx.fillStyle = '#050507'
    screenCtx.fillRect(0, 0, CRT_W, CRT_H)

    if (tSec < 0.45) {
      // dark-emerge: powered off CRT glass
      crtCanvasTexture.needsUpdate = true
      return
    }

    if (tSec < 0.6) {
      // Horizontal cathode ignition line expanding vertically
      const p = easeOutCubic((tSec - 0.45) / 0.15)
      const lineH = Math.max(3, p * 44)
      const lineW = Math.min(CRT_W, 80 + p * (CRT_W - 80))
      const x = (CRT_W - lineW) / 2
      const y = (CRT_H - lineH) / 2

      const grad = screenCtx.createLinearGradient(0, y, 0, y + lineH)
      grad.addColorStop(0, 'rgba(226, 241, 255, 0)')
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)')
      grad.addColorStop(1, 'rgba(226, 241, 255, 0)')
      screenCtx.fillStyle = grad
      screenCtx.fillRect(x, y, lineW, lineH)

      screenCtx.fillStyle = '#ffffff'
      screenCtx.fillRect(x, CRT_H / 2 - 1.5, lineW, 3)
    } else if (tSec < 1.25) {
      // Heavy grainy white-noise static + rolling horizontal sync bars
      drawStaticNoise(screenCtx, staticImgData, 0.88, tSec)
      drawScanlines(screenCtx, 0.28)
    } else if (tSec < 2.55) {
      // tune-in-ascii: static clears via horizontal sine-wave distortion
      const tuneP = clamp01((tSec - 1.25) / 0.85)
      const noiseAlpha = Math.max(0, 1 - tuneP * 1.15)

      screenCtx.fillStyle = '#05080d'
      screenCtx.fillRect(0, 0, CRT_W, CRT_H)

      if (noiseAlpha > 0.02) {
        drawStaticNoise(screenCtx, staticImgData, 0.72 * noiseAlpha, tSec)
        screenCtx.fillStyle = `rgba(5, 8, 13, ${1 - noiseAlpha * 0.7})`
        screenCtx.fillRect(0, 0, CRT_W, CRT_H)
      }

      // Draw ASCII art sliced by scanline strips with decaying sine-wave horizontal sync jitter
      const maxWave = (1 - easeOutCubic(tuneP)) * 42
      const stripH = 4
      screenCtx.save()
      screenCtx.globalAlpha = 0.25 + 0.75 * easeOutCubic(tuneP)
      for (let y = 0; y < CRT_H; y += stripH) {
        const dx = Math.sin(y * 0.045 - tSec * 24) * maxWave
        screenCtx.drawImage(asciiCanvas, 0, y, CRT_W, stripH, dx, y, CRT_W, stripH)
      }
      screenCtx.restore()

      drawScanlines(screenCtx, 0.22)
    } else {
      // win31-frame & screen-dive: sharp phosphor ASCII + authentic Windows 3.1 window frame
      const winP = easeOutCubic(clamp01((tSec - 2.55) / 0.28))
      screenCtx.fillStyle = '#05080d'
      screenCtx.fillRect(0, 0, CRT_W, CRT_H)
      screenCtx.drawImage(asciiCanvas, 0, 0)
      drawWin31Chrome(screenCtx, ASCII_CONFIG.windowTitle, winP)

      const scanAlpha = tSec < 3.2 ? 0.2 : lerp(0.2, 0.06, clamp01((tSec - 3.2) / 0.35))
      drawScanlines(screenCtx, scanAlpha)
    }

    crtCanvasTexture.needsUpdate = true
  }

  // --- RESIZE HANDLER ---
  const onResize = () => {
    const w = Math.max(320, wrap.clientWidth || window.innerWidth)
    const h = Math.max(320, wrap.clientHeight || window.innerHeight)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
  }
  window.addEventListener('resize', onResize)

  // --- REDUCED MOTION PATH ---
  if (prefersReducedMotion) {
    monitorGroup.rotation.y = 0
    ledMat.color.setHex(0x22c55e)
    screenBounceLight.color.set(ASCII_CONFIG.tintColor)
    screenBounceLight.intensity = 1.4
    ambientLight.intensity = 0.28
    renderCrtScreen(2.9)

    const aspectZoom = camera.aspect < 1 ? 0.9 / Math.max(0.5, camera.aspect) : 0
    camera.position.set(0, 0.08, 2.3 + aspectZoom)
    camera.lookAt(0, SCREEN_Y, 0)
    renderer.render(scene, camera)

    const reducedTimer = window.setTimeout(() => {
      emit('complete')
    }, 1800)

    cleanup = () => {
      clearTimeout(reducedTimer)
      window.removeEventListener('resize', onResize)
      crtCanvasTexture.dispose()
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose()
          const list = Array.isArray(obj.material) ? obj.material : [obj.material]
          list.forEach((m) => m.dispose())
        }
      })
      renderer.dispose()
      renderer.domElement.remove()
    }
    return
  }

  // --- ANIMATION LOOP (0.00s – 3.60s) ---
  let rafId = 0
  let completed = false
  const startTime = performance.now()
  const lookTarget = new THREE.Vector3()

  const tick = (now: number) => {
    const elapsedMs = now - startTime
    const tSec = elapsedMs / 1000

    if (elapsedMs >= DURATION_MS) {
      if (!completed) {
        completed = true
        emit('complete')
      }
      return
    }

    // Small responsive pull-back on portrait viewports before the screen dive
    const portraitPad = camera.aspect < 1 ? (1 - camera.aspect) * 1.15 : 0

    // 1. Camera, Monitor Rotation & Lighting Choreography
    if (tSec < 0.45) {
      // dark-emerge: 0.00s – 0.45s
      const p = easeInOutCubic(tSec / 0.45)
      monitorGroup.rotation.y = lerp(-0.22, -0.17, p)
      camera.position.set(
        lerp(0.9, 0.65, p),
        lerp(0.25, 0.21, p),
        lerp(4.2 + portraitPad, 3.9 + portraitPad, p),
      )
      lookTarget.set(0, lerp(0.1, 0.09, p), 0)

      // LED blinks: off -> amber -> green
      if (tSec < 0.14) ledMat.color.setHex(0x16241a)
      else if (tSec < 0.28) ledMat.color.setHex(0xf59e0b)
      else ledMat.color.setHex(0x22c55e)

      screenBounceLight.intensity = 0
      rimLight.intensity = 0.45
    } else if (tSec < 1.25) {
      // crt-static: 0.45s – 1.25s
      const p = easeInOutCubic((tSec - 0.45) / 0.8)
      monitorGroup.rotation.y = lerp(-0.17, -0.02, p)
      camera.position.set(
        lerp(0.65, 0.08, p),
        lerp(0.21, 0.13, p),
        lerp(3.9 + portraitPad, 3.1 + portraitPad, p),
      )
      lookTarget.set(0, lerp(0.09, 0.06, p), 0)
      ledMat.color.setHex(0x22c55e)

      const flicker = 1.2 + Math.abs(Math.sin(tSec * 47) * Math.cos(tSec * 23)) * 0.8
      screenBounceLight.color.setHex(0xe2e8f0)
      screenBounceLight.intensity = tSec < 0.6 ? lerp(0.5, 1.4, (tSec - 0.45) / 0.15) : flicker
    } else if (tSec < 2.55) {
      // tune-in-ascii: 1.25s – 2.55s
      const p = easeOutCubic((tSec - 1.25) / 1.3)
      monitorGroup.rotation.y = lerp(-0.02, 0, p)
      camera.position.set(
        lerp(0.08, 0, p),
        lerp(0.13, 0.12, p),
        lerp(3.1 + portraitPad, 2.4 + portraitPad, p),
      )
      lookTarget.set(0, lerp(0.06, SCREEN_Y, p), 0)

      screenBounceLight.color.set(ASCII_CONFIG.tintColor)
      screenBounceLight.intensity = 1.35 + Math.sin(tSec * 8) * 0.08
    } else if (tSec < 3.2) {
      // win31-frame: 2.55s – 3.20s
      const p = easeInOutCubic((tSec - 2.55) / 0.65)
      monitorGroup.rotation.y = 0
      camera.position.set(
        0,
        lerp(0.12, SCREEN_Y, p),
        lerp(2.4 + portraitPad, 1.35 + portraitPad * 0.35, p),
      )
      lookTarget.set(0, SCREEN_Y, 0)

      screenBounceLight.color.setHex(0xdbeafe)
      screenBounceLight.intensity = lerp(1.4, 2.1, p)
      rimLight.intensity = lerp(0.45, 0.65, p)
    } else {
      // screen-dive: 3.20s – 3.60s
      const p = clamp01((tSec - 3.2) / 0.4)
      const expP = easeInExpo(p)
      monitorGroup.rotation.y = 0
      camera.position.set(0, SCREEN_Y, lerp(1.35 + portraitPad * 0.35, 0.55, expP))
      lookTarget.set(0, SCREEN_Y, 0)

      glassSheenMat.opacity = lerp(0.14, 0, clamp01(p * 1.4))
      ambientLight.intensity = lerp(0.14, 0, p)
      rimLight.intensity = lerp(0.65, 0, p)
      fillLight.intensity = lerp(0.16, 0, p)
      screenBounceLight.intensity = lerp(2.1, 0, p)

      // Subtle final phosphor flash at 3.50s
      flashOpacity.value = tSec >= 3.5 ? clamp01((tSec - 3.5) / 0.1) * 0.72 : 0
    }

    camera.lookAt(lookTarget)

    // 2. Update 2D CRT CanvasTexture
    renderCrtScreen(tSec)

    renderer.render(scene, camera)
    rafId = requestAnimationFrame(tick)
  }

  rafId = requestAnimationFrame(tick)

  cleanup = () => {
    cancelAnimationFrame(rafId)
    window.removeEventListener('resize', onResize)
    crtCanvasTexture.dispose()
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        const list = Array.isArray(obj.material) ? obj.material : [obj.material]
        list.forEach((m) => m.dispose())
      }
    })
    renderer.dispose()
    renderer.domElement.remove()
  }
})

onUnmounted(() => cleanup?.())
</script>

<template>
  <div class="grendy-crt-stage">
    <div ref="canvasWrapRef" class="grendy-crt-canvas"></div>
    <div
      class="grendy-phosphor-flash"
      aria-hidden="true"
      :style="{ opacity: flashOpacity }"
    ></div>
  </div>
</template>

<style scoped>
.grendy-crt-stage {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #030306;
}

.grendy-crt-canvas {
  position: absolute;
  inset: 0;
}

.grendy-phosphor-flash {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: #e2f1ff;
}
</style>
