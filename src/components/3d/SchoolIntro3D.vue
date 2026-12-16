<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { useGsapContext } from '@/composables/useGsapAnimations'
import chibiGirlsUrl from '@/assets/background/chibi_girls.png'
import chibiBoysUrl from '@/assets/background/chibi_boys.png'

const props = withDefaults(defineProps<{ mode?: 'intro' | 'showcase' }>(), { mode: 'intro' })
const isShowcase = props.mode === 'showcase'

const emit = defineEmits<{
  complete: []
}>()

const trackRef = ref<HTMLElement | null>(null)
const canvasWrapRef = ref<HTMLElement | null>(null)
const progress = ref(0)
const isFinished = ref(false)
const { gsap, initGsap } = useGsapContext(() => trackRef.value)

interface IntroStep {
  num: string
  label: string
  tag: string
  title: string
  desc: string
}

const steps: IntroStep[] = [
  {
    num: '01',
    label: 'Area & Gazebo',
    tag: 'SMK BRANTAS KARANGKATES • 3D VIEW',
    title: 'Gedung Utama & Gazebo Pandawa.',
    desc: 'Scroll untuk menjelajahi lapangan hijau dengan 5 Gazebo Pandawa menuju ruang kelas XI RPL 2 di lantai 4.',
  },
  {
    num: '02',
    label: 'Menara Tangga',
    tag: 'ARSITEKTUR IKONIK • 4 LANTAI',
    title: 'Menara Tangga & Koridor Biru.',
    desc: 'Naik melewati menara tangga tengah khas gedung utama menuju koridor lantai 4.',
  },
  {
    num: '03',
    label: 'Kelas XI RPL 2',
    tag: 'LANTAI 4 • RUANG PRAKTIKUM & TEORI',
    title: 'Ruang Kelas XI RPL 2.',
    desc: 'Berada di lantai 4 gedung utama — tempat 36 siswa belajar pemrograman dan membangun karya digital.',
  },
  {
    num: '04',
    label: 'Masuk Portal',
    tag: 'PORTAL DIGITAL • XI RPL 2',
    title: 'Memasuki Website Kelas...',
    desc: 'Membuka halaman utama XI RPL 2 SMK Brantas Karangkates.',
  },
]

const activeStepIndex = computed(() => {
  if (progress.value < 0.28) return 0
  if (progress.value < 0.6) return 1
  if (progress.value < 0.88) return 2
  return 3
})


const finishIntro = () => {
  if (isShowcase || isFinished.value) return
  isFinished.value = true
  gsap.to('.three-sticky', {
    opacity: 0,
    duration: 0.45,
    ease: 'power2.out',
    onComplete: () => {
      emit('complete')
    },
  })
}

// Cleanup handles for Three.js
let cleanupThree: (() => void) | null = null
let resetCamera: (() => void) | null = null
const handleResetView = () => resetCamera?.()

function createSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  fgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = bgHex
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.strokeStyle = accentHex
  ctx.lineWidth = 8
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20)

  ctx.fillStyle = fgHex
  ctx.font = '900 40px Orbitron, Segoe UI, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, canvas.width / 2, subtitle ? 78 : canvas.height / 2)

  if (subtitle) {
    ctx.fillStyle = accentHex
    ctx.font = '700 24px monospace'
    ctx.fillText(subtitle, canvas.width / 2, 134)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// repeatX / repeatY diatur per area supaya ukuran paving tetap seragam (~2.4 unit per tile)
function createHerringbonePavingTextures(
  maxAnisotropy: number,
  repeatX = 16,
  repeatY = 13,
): {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
} {
  const size = 512
  const cells = 16 // Multiple of 4 for exact seamless 2:1 herringbone tiling
  const cell = size / cells // 32px
  const gap = 3

  const colorCanvas = document.createElement('canvas')
  colorCanvas.width = size
  colorCanvas.height = size
  const cCtx = colorCanvas.getContext('2d')!

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bCtx = bumpCanvas.getContext('2d')!

  // Dark mortar/sand joint base
  cCtx.fillStyle = '#47403b'
  cCtx.fillRect(0, 0, size, size)

  bCtx.fillStyle = '#181818'
  bCtx.fillRect(0, 0, size, size)

  const hash = (ix: number, iy: number) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453
    return n - Math.floor(n)
  }

  const drawBrick = (px: number, py: number, w: number, h: number, seedX: number, seedY: number) => {
    const r1 = hash(seedX, seedY)
    const r2 = hash(seedX + 19, seedY + 47)

    // Warm grey-taupe weathered concrete tones matching reference photo
    const baseR = Math.round(134 + (r1 - 0.5) * 22)
    const baseG = Math.round(125 + (r1 - 0.5) * 20)
    const baseB = Math.round(118 + (r1 - 0.5) * 18)

    const bx = px + gap / 2
    const by = py + gap / 2
    const bw = w - gap
    const bh = h - gap

    // Subtle top/left bevel highlight & bottom/right shadow
    cCtx.fillStyle = `rgb(${baseR - 14}, ${baseG - 14}, ${baseB - 13})`
    cCtx.fillRect(bx, by, bw, bh)

    cCtx.fillStyle = `rgb(${baseR + 10}, ${baseG + 10}, ${baseB + 9})`
    cCtx.fillRect(bx, by, bw - 2, bh - 2)

    cCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`
    cCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4)

    // Concrete aggregate speckles
    for (let s = 0; s < 10; s++) {
      const sr = hash(seedX * 7 + s, seedY * 13 + s)
      const sy = hash(seedX * 11 + s, seedY * 5 + s)
      const delta = s % 2 === 0 ? 14 : -15
      cCtx.fillStyle = `rgba(${baseR + delta}, ${baseG + delta}, ${baseB + delta}, 0.45)`
      cCtx.fillRect(bx + 3 + sr * (bw - 6), by + 3 + sy * (bh - 6), 2, 2)
    }

    // Bump height (slight uneven settling per paving block like real concrete)
    const bumpVal = Math.round(195 + (r2 - 0.5) * 44)
    bCtx.fillStyle = '#8c8c8c'
    bCtx.fillRect(bx, by, bw, bh)
    bCtx.fillStyle = `rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`
    bCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4)
  }

  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const d = (((gx - gy) % 4) + 4) % 4
      if (d === 0) {
        // Horizontal 2x1 paving block (wrap across right/left edge if gx === cells - 1)
        drawBrick(gx * cell, gy * cell, cell * 2, cell, gx, gy)
        if (gx === cells - 1) {
          drawBrick(-cell, gy * cell, cell * 2, cell, gx, gy)
        }
      } else if (d === 3) {
        // Vertical 1x2 paving block (wrap across bottom/top edge if gy === cells - 1)
        drawBrick(gx * cell, gy * cell, cell, cell * 2, gx, gy)
        if (gy === cells - 1) {
          drawBrick(gx * cell, -cell, cell, cell * 2, gx, gy)
        }
      }
    }
  }

  const setupTiling = (tex: THREE.CanvasTexture) => {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.center.set(0.5, 0.5)
    tex.rotation = Math.PI / 4
    tex.repeat.set(repeatX, repeatY)
    tex.anisotropy = maxAnisotropy
  }

  const map = new THREE.CanvasTexture(colorCanvas)
  map.colorSpace = THREE.SRGBColorSpace
  setupTiling(map)

  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  setupTiling(bumpMap)

  return { map, bumpMap }
}

function createHippedRoof(width: number, depth: number, height: number, material: THREE.Material): THREE.Mesh {
  // Membuat atap limasan (hipped roof) seperti foto satelit SMK Brantas
  const hw = width / 2
  const hd = depth / 2
  const ridgeHalf = Math.max(0.4, hw - hd * 0.85)

  const vertices = new Float32Array([
    // Base rectangle (y = 0)
    -hw, 0,  hd, // 0: front-left
     hw, 0,  hd, // 1: front-right
     hw, 0, -hd, // 2: back-right
    -hw, 0, -hd, // 3: back-left
    // Top ridge (y = height)
    -ridgeHalf, height, 0, // 4: ridge-left
     ridgeHalf, height, 0, // 5: ridge-right
  ])

  const indices = [
    // Front slope
    0, 1, 5,
    0, 5, 4,
    // Back slope
    2, 3, 4,
    2, 4, 5,
    // Left hip
    3, 0, 4,
    // Right hip
    1, 2, 5,
    // Bottom cap
    0, 3, 2,
    0, 2, 1,
  ]

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
  geom.setIndex(indices)
  geom.computeVertexNormals()

  const mesh = new THREE.Mesh(geom, material)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

onMounted(() => {
  const wrap = canvasWrapRef.value
  const track = trackRef.value
  if (!wrap || (!isShowcase && !track)) return

  // --- THREE.JS SCENE SETUP ---
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#eaf5fc')
  scene.fog = new THREE.FogExp2('#eaf5fc', 0.011)

  const camera = new THREE.PerspectiveCamera(42, wrap.clientWidth / wrap.clientHeight, 0.1, 240)
  camera.position.set(-15.5, 12.5, 27.5)

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: isShowcase, powerPreference: 'high-performance' })
  renderer.setSize(wrap.clientWidth, wrap.clientHeight)
  const isSmallScreen = window.innerWidth <= 900
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isSmallScreen ? 1.5 : 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.95
  wrap.appendChild(renderer.domElement)

  // --- LIGHTING (Bright Morning Tropical Sunlight) ---
  const hemiLight = new THREE.HemisphereLight('#ffffff', '#bae6fd', 0.95)
  hemiLight.position.set(0, 30, 0)
  scene.add(hemiLight)

  const sunLight = new THREE.DirectionalLight('#fff8eb', 1.85)
  sunLight.position.set(26, 34, 40)
  sunLight.target.position.set(1, 0, 14)
  scene.add(sunLight.target)
  sunLight.castShadow = true
  sunLight.shadow.mapSize.set(3072, 3072)
  sunLight.shadow.camera.near = 2
  sunLight.shadow.camera.far = 120
  const d = 48
  sunLight.shadow.camera.left = -d
  sunLight.shadow.camera.right = d
  sunLight.shadow.camera.top = d
  sunLight.shadow.camera.bottom = -d
  sunLight.shadow.bias = -0.0005
  scene.add(sunLight)

  const classroomLight = new THREE.PointLight('#38bdf8', 1.75, 13)
  classroomLight.position.set(5.2, 8.1, 0.6)
  scene.add(classroomLight)

  // --- SHARED MATERIALS (SMK Brantas Palette from Reference Photos) ---
  const matSkyWall = new THREE.MeshStandardMaterial({ color: '#7ccbe9', roughness: 0.65 })
  const matInnerWall = new THREE.MeshStandardMaterial({ color: '#dff1fa', roughness: 0.75 })
  const matRoyalPillar = new THREE.MeshStandardMaterial({ color: '#1363b8', roughness: 0.5 })
  const matWhiteTrim = new THREE.MeshStandardMaterial({ color: '#e6edf4', roughness: 0.55 })
  const matRoofTile = new THREE.MeshStandardMaterial({ color: '#863c39', roughness: 0.72, flatShading: true })
  const matWindowDark = new THREE.MeshStandardMaterial({ color: '#1e3a5f', roughness: 0.25, metalness: 0.35 })
  const matWindowFrost = new THREE.MeshStandardMaterial({ color: '#a9d8ea', roughness: 0.3, metalness: 0.1 })
  const matCanopy = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 })
  // Material menara tangga (kontras supaya kedalaman terbaca)
  const matStairBack = new THREE.MeshStandardMaterial({ color: '#3f95c4', roughness: 0.7 })
  const matStairConcrete = new THREE.MeshStandardMaterial({ color: '#aeb9c6', roughness: 0.9 })
  const matStairFloor = new THREE.MeshStandardMaterial({ color: '#8d99a8', roughness: 0.9 })
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const disposableTextures: THREE.Texture[] = []

  // Material paving dengan skala tile menyesuaikan ukuran area
  const makePavedMaterial = (repX: number, repY: number) => {
    const tex = createHerringbonePavingTextures(maxAniso, repX, repY)
    disposableTextures.push(tex.map, tex.bumpMap)
    return new THREE.MeshStandardMaterial({
      map: tex.map,
      bumpMap: tex.bumpMap,
      bumpScale: 0.045,
      roughness: 0.9,
    })
  }
  const matCourtyard = makePavedMaterial(33.6, 21.1) // seluruh halaman (80.5 x 50.5)
  const matPassage = makePavedMaterial(1.8, 6) // jalur tembus lantai 1 (4.4 x 14.3)

  const matGrass = new THREE.MeshStandardMaterial({ color: '#58a83f', roughness: 0.85 })
  const matBushRed = new THREE.MeshStandardMaterial({ color: '#b83b48', roughness: 0.8 })
  const matTrunk = new THREE.MeshStandardMaterial({ color: '#6b4f3a', roughness: 0.9 })
  const matWoodGazebo = new THREE.MeshStandardMaterial({ color: '#7c5333', roughness: 0.78 })
  const matWoodDeck = new THREE.MeshStandardMaterial({ color: '#9a6b43', roughness: 0.72 })
  const matLeaf1 = new THREE.MeshStandardMaterial({ color: '#4d9e36', roughness: 0.78, flatShading: true })
  const matLeaf2 = new THREE.MeshStandardMaterial({ color: '#66ba49', roughness: 0.75, flatShading: true })

  // Cutaway materials (fade out when camera enters XI RPL 2 classroom on Floor 4)
  const cutawayMaterials: THREE.MeshStandardMaterial[] = []
  const makeCutawayMat = (base: THREE.MeshStandardMaterial) => {
    const m = base.clone()
    m.transparent = true
    m.opacity = 1
    cutawayMaterials.push(m)
    return m
  }
  const matCutawaySky = makeCutawayMat(matSkyWall)
  const matCutawayPillar = makeCutawayMat(matRoyalPillar)
  const matCutawayTrim = makeCutawayMat(matWhiteTrim)

  const worldGroup = new THREE.Group()
  scene.add(worldGroup)

  // --- 1. DIORAMA BASE & COURTYARD ---
  // Alas: x -40 .. 42, z -11 .. 41 (mengikuti bbmodel)
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(82, 0.8, 52), matWhiteTrim)
  plinth.position.set(1, -0.4, 15)
  plinth.receiveShadow = true
  worldGroup.add(plinth)

  const courtyard = new THREE.Mesh(new THREE.BoxGeometry(80.5, 0.12, 50.5), matCourtyard)
  courtyard.position.set(1, 0.05, 15)
  courtyard.receiveShadow = true
  worldGroup.add(courtyard)

  // Lapangan rumput utama di depan gedung utama
  const lawnCurb = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.15, 9.4), matWhiteTrim)
  lawnCurb.position.set(0, 0.08, 13)
  lawnCurb.receiveShadow = true
  worldGroup.add(lawnCurb)

  const frontLawn = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.18, 8.6), matGrass)
  frontLawn.position.set(0, 0.1, 13)
  frontLawn.receiveShadow = true
  worldGroup.add(frontLawn)

  // Lapangan rumput kedua di sisi kiri (x -25.2 .. -16.8, z 8.7 .. 17.3)
  const sideLawnCurb = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.15, 9.4), matWhiteTrim)
  sideLawnCurb.position.set(-21, 0.08, 13)
  sideLawnCurb.receiveShadow = true
  worldGroup.add(sideLawnCurb)

  const sideLawn = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.18, 8.6), matGrass)
  sideLawn.position.set(-21, 0.1, 13)
  sideLawn.receiveShadow = true
  worldGroup.add(sideLawn)

  // --- GAZEBO PANDAWA ---
  function addPandawaGazebo(name: string, x: number, z: number, rotY = 0) {
    const g = new THREE.Group()
    g.position.set(x, 0.08, z)
    g.rotation.y = rotY

    // Raised base & wooden deck
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.2, 2.35), matWhiteTrim)
    base.position.y = 0.1
    base.castShadow = true
    base.receiveShadow = true
    g.add(base)

    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.1, 2.15), matWoodDeck)
    deck.position.y = 0.24
    deck.castShadow = true
    deck.receiveShadow = true
    g.add(deck)

    // 4 Wooden Corner Pillars
    const postOffsets: [number, number][] = [
      [-0.92, -0.92],
      [0.92, -0.92],
      [-0.92, 0.92],
      [0.92, 0.92],
    ]
    for (const [px, pz] of postOffsets) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.78, 0.13), matWoodGazebo)
      post.position.set(px, 1.12, pz)
      post.castShadow = true
      g.add(post)
    }

    // Perimeter wooden benches & railings + center low table
    const benchLeft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 1.85), matWoodDeck)
    benchLeft.position.set(-0.76, 0.56, 0)
    g.add(benchLeft)

    const benchRight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 1.85), matWoodDeck)
    benchRight.position.set(0.76, 0.56, 0)
    g.add(benchRight)

    const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.85), matWoodGazebo)
    railLeft.position.set(-0.92, 0.68, 0)
    g.add(railLeft)

    const railRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 1.85), matWoodGazebo)
    railRight.position.set(0.92, 0.68, 0)
    g.add(railRight)

    const table = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.75), matWoodGazebo)
    table.position.set(0, 0.46, 0)
    table.castShadow = true
    g.add(table)

    // Pyramidal Terracotta Roof (Atap Limasan Gazebo) + Finial
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.05, 4), matRoofTile)
    roof.position.y = 2.48
    roof.rotation.y = Math.PI / 4
    roof.castShadow = true
    roof.receiveShadow = true
    g.add(roof)

    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 0.28, 6), matWoodGazebo)
    finial.position.y = 3.1
    g.add(finial)

    // Pandawa Nameplate Sign (both front & back eaves so always readable)
    const gzTex = createSignTexture(name, 'GAZEBO PANDAWA', '#14181f', '#ffffff', '#38bdf8')
    disposableTextures.push(gzTex)
    const signMat = new THREE.MeshBasicMaterial({ map: gzTex })

    const signFront = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.38, 0.06), signMat)
    signFront.position.set(0, 1.92, 1.06)
    g.add(signFront)

    const signBack = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.38, 0.06), signMat)
    signBack.position.set(0, 1.92, -1.06)
    signBack.rotation.y = Math.PI
    g.add(signBack)

    worldGroup.add(g)
  }

  // Posisi gazebo mengikuti bbmodel (semua menghadap lurus, tanpa rotasi)
  addPandawaGazebo('SADEWA', 12.3, 22.6)
  addPandawaGazebo('NAKULA', 7.6, 17.0)
  addPandawaGazebo('ARJUNA', 0, 17.4)
  addPandawaGazebo('BIMA', -7.6, 17.0)
  addPandawaGazebo('YUDHISTIRA', -15.3, 13.6)
  addPandawaGazebo('KRESNA', -19.125, 18.675)

  // Shrubs along the front of the building (green + red bougainvillea like Photo 2)
  for (let i = -12; i <= 12; i += 1.3) {
    if (i > -4.2 && i < 1.2) continue // Leave entrance clear
    const isRed = i > -8 && i < -4.2
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45 + (Math.abs(i) % 3) * 0.08, 1),
      isRed ? matBushRed : matLeaf1,
    )
    bush.position.set(i, 0.42, 3.65)
    bush.castShadow = true
    bush.receiveShadow = true
    worldGroup.add(bush)
  }

  // --- 2. MAIN 4-STORY SCHOOL BUILDING ---
  const bldgWidth = 26
  const bldgDepth = 6.2
  const floorH = 2.15
  const numFloors = 4
  const totalH = floorH * numFloors

  // --- MENARA TANGGA (dipakai bersama gedung utama & addWing) ---
  function buildStairTower(
    parent: THREE.Object3D,
    tx: number,
    nF: number,
    signTitle: string,
    signSub: string,
  ) {
    const tW = 4.6
    const zB = 3.0 // sisi belakang menara
    const zF = 6.1 // sisi depan menara
    const zC = (zB + zF) / 2
    const hTot = nF * floorH
    const tH = hTot + 0.55

    const add = (
      w: number,
      h: number,
      dd: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      cast = true,
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat)
      m.position.set(x, y, z)
      m.castShadow = cast
      m.receiveShadow = true
      parent.add(m)
      return m
    }

    // Pilar 4x3
    const colsX = [tx - tW / 2, tx - tW / 6, tx + tW / 6, tx + tW / 2]
    for (const cx of colsX) {
      for (const cz of [zB, zC, zF]) {
        add(0.28, tH, 0.28, matRoyalPillar, cx, tH / 2, cz)
      }
    }

    // Dinding belakang lebih gelap -> kontras kedalaman
    add(tW, hTot, 0.08, matStairBack, tx, hTot / 2, 1.82, false)

    // Lantai dasar menara (lebih gelap dari paving)
    add(tW, 0.06, zF - zB, matStairFloor, tx, 0.14, zC, false)

    // Tangga U-shape per lantai
    const n = 7
    const rise = floorH / 2 / n
    const zBl = zB + 0.6 // ujung belakang tangga
    const zFl = zF - 0.7 // ujung depan tangga (awal bordes)
    const run = (zFl - zBl) / n
    const sw = tW / 2 - 0.4
    const xL = tx - tW / 4
    const xR = tx + tW / 4

    for (let f = 0; f < nF; f++) {
      const yBase = f * floorH
      const base = yBase + 0.17

      // Anak tangga hanya sampai lantai teratas (tidak tembus ke atap)
      if (f < nF - 1) {
        // Flight 1 (kiri dari sudut pandang depan): naik dari belakang ke depan, anak tangga solid
        for (let i = 0; i < n; i++) {
          const h = (i + 1) * rise
          add(sw, h, run, matStairConcrete, xR, base + h / 2, zBl + (i + 0.5) * run, false)
        }
        // Bordes tengah
        add(
          tW - 0.3,
          0.16,
          zF - 0.05 - zFl,
          matStairConcrete,
          tx,
          base + floorH / 2 - 0.08,
          (zFl + zF - 0.05) / 2,
          false,
        )
        // Flight 2 (kanan dari sudut pandang depan): naik dari depan ke belakang, anak tangga melayang tipis
        for (let i = 0; i < n; i++) {
          const top = base + floorH / 2 + (i + 1) * rise
          add(sw, 0.14, run, matStairConcrete, xL, top - 0.07, zFl - (i + 0.5) * run, false)
        }
      }

      if (f >= 1) {
        // Bordes koridor di lantai atas
        add(tW, 0.16, 0.6, matStairConcrete, tx, yBase + 0.09, zB + 0.3, false)
        // Parapet samping & depan (biru muda) supaya menara terasa berongga
        for (const sx of [-1, 1]) {
          add(0.18, 0.92, zF - zB, matSkyWall, tx + sx * (tW / 2), yBase + 0.55, zC, false)
        }
        add(tW, 0.92, 0.2, matSkyWall, tx, yBase + 0.55, zF - 0.2, false)
        // Pagar pengaman di lantai teratas sejajar dengan garis koridor (zB) dan menyambung ke parapet samping
        if (f === nF - 1) {
          add(tW / 2, 0.92, 0.18, matSkyWall, xR, yBase + 0.55, zB, false)
        }
      }
    }

    // Balok pengikat (depth 0.34 supaya tidak z-fighting dengan pilar)
    for (let f = 1; f <= nF; f++) {
      const ty = f * floorH
      add(tW + 0.3, 0.22, 0.34, matWhiteTrim, tx, ty, zF, false)
      for (const sx of [-1, 1]) {
        add(0.22, 0.22, zF - zB + 0.34, matWhiteTrim, tx + sx * (tW / 2), ty, zC, false)
      }
    }

    // Slab atas + atap
    add(tW + 1.1, 0.22, zF - zB + 1.3, matWhiteTrim, tx, tH + 0.1, zC, false)
    const tRoof = createHippedRoof(tW + 1.4, zF - zB + 1.6, 1.55, matRoofTile)
    tRoof.position.set(tx, tH + 0.21, zC)
    parent.add(tRoof)

    // Atap teras
    const pRoof = createHippedRoof(tW + 1.2, 2.2, 0.85, matRoofTile)
    pRoof.position.set(tx, floorH + 0.15, zF + 0.8)
    parent.add(pRoof)

    if (!signTitle) return // menara tanpa papan nama

    // Papan nama (digeser keluar supaya tidak z-fighting dengan balok)
    const tex = createSignTexture(signTitle, signSub, '#14181f', '#ffffff', '#38bdf8')
    disposableTextures.push(tex)
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.68, 0.12),
      new THREE.MeshBasicMaterial({ map: tex }),
    )
    sign.position.set(tx, floorH + 1.15, zF + 0.3)
    parent.add(sign)
  }

  // Back & side walls + recessed classroom corridor wall (Floors 1-3 solid, Floor 4 open bay for XI RPL 2)
  const lowerFloorsH = floorH * 3
  const coreLower = new THREE.Mesh(
    new THREE.BoxGeometry(bldgWidth - 0.4, lowerFloorsH, bldgDepth - 1.6),
    matInnerWall,
  )
  coreLower.position.set(0, lowerFloorsH / 2, -0.55)
  coreLower.castShadow = true
  coreLower.receiveShadow = true
  worldGroup.add(coreLower)

  // Floor 4 left & right solid blocks leaving x: 2.3 .. 8.1 open for XI RPL 2 classroom
  const coreTopLeft = new THREE.Mesh(new THREE.BoxGeometry(15.1, floorH, bldgDepth - 1.6), matInnerWall)
  coreTopLeft.position.set(-5.25, lowerFloorsH + floorH / 2, -0.55)
  coreTopLeft.castShadow = true
  coreTopLeft.receiveShadow = true
  worldGroup.add(coreTopLeft)

  const coreTopRight = new THREE.Mesh(new THREE.BoxGeometry(4.7, floorH, bldgDepth - 1.6), matInnerWall)
  coreTopRight.position.set(10.45, lowerFloorsH + floorH / 2, -0.55)
  coreTopRight.castShadow = true
  coreTopRight.receiveShadow = true
  worldGroup.add(coreTopRight)

  // Classroom XI RPL 2 on Floor 4 (f = 3, x: 2.3 .. 8.1, y: 6.45 .. 8.60)
  const classRoomGroup = new THREE.Group()
  classRoomGroup.position.set(5.2, lowerFloorsH + 0.14, 0.1)
  worldGroup.add(classRoomGroup)

  const roomFloor = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.12, 4.4),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.4 }),
  )
  roomFloor.receiveShadow = true
  classRoomGroup.add(roomFloor)

  const roomWallMat = new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.7 })
  const roomBackWall = new THREE.Mesh(new THREE.BoxGeometry(5.8, floorH - 0.2, 0.15), roomWallMat)
  roomBackWall.position.set(0, (floorH - 0.2) / 2, -2.1)
  classRoomGroup.add(roomBackWall)

  // Cutaway front corridor wall of XI RPL 2 (fades transparent as camera enters Floor 4)
  const roomFrontCutaway = new THREE.Mesh(new THREE.BoxGeometry(5.8, floorH - 0.2, 0.12), matCutawayTrim)
  roomFrontCutaway.position.set(0, (floorH - 0.2) / 2, 1.65)
  classRoomGroup.add(roomFrontCutaway)

  // Whiteboard XI RPL 2 inside Floor 4 classroom
  const boardTex = createSignTexture('XI RPL 2', '', '#ffffff', '#0b0f19', '#0284c7')
  disposableTextures.push(boardTex)
  const whiteboard = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.9),
    new THREE.MeshBasicMaterial({ map: boardTex }),
  )
  whiteboard.position.set(0, 1.5, -2.0)
  classRoomGroup.add(whiteboard)

  // Chibi XI RPL 2 students (class photo style) instead of desks
  const texLoader = new THREE.TextureLoader()
  const addChibiRow = (url: string, width: number, aspect: number, y: number, z: number) => {
    const tex = texLoader.load(url)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = maxAniso
    disposableTextures.push(tex)
    const h = width / aspect
    const row = new THREE.Mesh(
      new THREE.PlaneGeometry(width, h),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide }),
    )
    row.position.set(0, y + h / 2, z)
    classRoomGroup.add(row)
  }

  // Riser step so the standing girls row is visible behind the squatting boys
  const riser = new THREE.Mesh(
    new THREE.BoxGeometry(5.0, 0.36, 0.6),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6 }),
  )
  riser.position.set(0, 0.06 + 0.18, -1.62)
  riser.receiveShadow = true
  classRoomGroup.add(riser)

  addChibiRow(chibiGirlsUrl, 4.6, 1340 / 234, 0.42, -1.62)
  addChibiRow(chibiBoysUrl, 3.8, 1289 / 318, 0.06, -0.95)

  // Floors, Sky-Blue Balcony Parapets, Windows & Terracotta Awnings
  for (let f = 0; f < numFloors; f++) {
    const yBase = f * floorH

    // Floor slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(bldgWidth, 0.18, bldgDepth), matWhiteTrim)
    slab.position.set(0, yBase + 0.09, 0)
    slab.castShadow = true
    slab.receiveShadow = true
    worldGroup.add(slab)

    // Classroom windows along front corridor wall (z = 1.78)
    for (let wx = -11.5; wx <= 11.5; wx += 2.3) {
      if (wx > -3.8 && wx < 1.0) continue // Stair tower zone
      if (f === 3 && wx > 2.0 && wx < 8.4) continue // Open cutaway XI RPL 2 room on Floor 4!
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.95, 0.08), matWindowDark)
      win.position.set(wx, yBase + 1.2, 1.76)
      worldGroup.add(win)
    }

    // Upper floor Sky-Blue Balcony Parapets (f >= 1)
    if (f >= 1) {
      // Perpanjangan slab ke kiri (-15 .. -13) menuju gedung penghubung
      const slabExt = new THREE.Mesh(new THREE.BoxGeometry(2, 0.18, bldgDepth), matWhiteTrim)
      slabExt.position.set(-14, yBase + 0.09, 0)
      slabExt.castShadow = true
      slabExt.receiveShadow = true
      worldGroup.add(slabExt)

      // Left wing parapet (-15 .. -3.8)
      const leftW = 11.2
      const pLeft = new THREE.Mesh(new THREE.BoxGeometry(leftW, 0.92, 0.22), matSkyWall)
      pLeft.position.set(-15 + leftW / 2, yBase + 0.55, 2.98)
      pLeft.castShadow = true
      pLeft.receiveShadow = true
      worldGroup.add(pLeft)

      // Right wing parapet: split into cutaway bay (0.8 .. 8.6 on Floor 4 / f === 3) vs solid
      if (f === 3) {
        const pCut = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.92, 0.22), matCutawaySky)
        pCut.position.set(4.7, yBase + 0.55, 2.98)
        worldGroup.add(pCut)

        const pRightEnd = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.92, 0.22), matSkyWall)
        pRightEnd.position.set(10.8, yBase + 0.55, 2.98)
        pRightEnd.castShadow = true
        worldGroup.add(pRightEnd)
      } else {
        const rightW = 12.2
        const pRight = new THREE.Mesh(new THREE.BoxGeometry(rightW, 0.92, 0.22), matSkyWall)
        pRight.position.set(13 - rightW / 2, yBase + 0.55, 2.98)
        pRight.castShadow = true
        pRight.receiveShadow = true
        worldGroup.add(pRight)
      }

      // Small terracotta sun-awning (kanopi genteng) between floors like Photo 1 & 2
      const awningL = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.1, 0.65), matRoofTile)
      awningL.position.set(-9.4, yBase + 0.05, 3.3)
      awningL.rotation.x = 0.22
      worldGroup.add(awningL)

      const awningRMat = f === 3 ? matCutawayTrim : matRoofTile
      const awningR = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.1, 0.65), awningRMat)
      awningR.position.set(6.9, yBase + 0.05, 3.3)
      awningR.rotation.x = 0.22
      worldGroup.add(awningR)
    }
  }

  // Sisi kiri gedung utama: balkon belok ke belakang (x = -15), menyambung ke gedung penghubung
  for (let f = 1; f <= 2; f++) {
    const yBase = f * floorH
    const sideParapet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 5.55), matSkyWall)
    sideParapet.position.set(-14.94, yBase + 0.55, 0.04)
    sideParapet.castShadow = true
    sideParapet.receiveShadow = true
    worldGroup.add(sideParapet)

    const sideAwning = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 5.6), matRoofTile)
    sideAwning.position.set(-15.3, yBase + 0.05, 0.82)
    sideAwning.rotation.z = 0.22
    worldGroup.add(sideAwning)
  }
  for (const pz of [-1.58, 0.75, 2.97]) {
    const sideCol = new THREE.Mesh(new THREE.BoxGeometry(0.3, floorH * 3, 0.3), matRoyalPillar)
    sideCol.position.set(-14.97, (floorH * 3) / 2, pz)
    sideCol.castShadow = true
    worldGroup.add(sideCol)
  }

  // Top roof ceiling slab + Main Hipped Terracotta Roof
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(bldgWidth + 0.8, 0.22, bldgDepth + 0.8), matWhiteTrim)
  topSlab.position.set(0, totalH + 0.11, 0)
  worldGroup.add(topSlab)

  const mainRoof = createHippedRoof(bldgWidth + 1.2, bldgDepth + 1.2, 2.1, matRoofTile)
  mainRoof.position.set(0, totalH + 0.22, 0)
  worldGroup.add(mainRoof)

  // Secondary smaller hipped roof accent on right wing (matching Satellite Photo 3)
  const rightAccentRoof = createHippedRoof(4.2, 4.4, 1.35, matRoofTile)
  rightAccentRoof.position.set(8.2, totalH + 0.22, 1.4)
  worldGroup.add(rightAccentRoof)

  // Iconic Royal-Blue Vertical Columns along main facade (z = 3.02)
  for (let px = -12.6; px <= 12.6; px += 2.1) {
    if (px > -3.9 && px < 0.9) continue // Tower has its own grid columns
    const isCutawayBay = px > 1.8 && px < 8.6
    if (isCutawayBay) {
      // Solid pillar on Floors 1-3, cutaway pillar on Floor 4
      const colLower = new THREE.Mesh(new THREE.BoxGeometry(0.3, lowerFloorsH, 0.3), matRoyalPillar)
      colLower.position.set(px, lowerFloorsH / 2, 3.02)
      colLower.castShadow = true
      worldGroup.add(colLower)

      const colTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, floorH, 0.3), matCutawayPillar)
      colTop.position.set(px, lowerFloorsH + floorH / 2, 3.02)
      worldGroup.add(colTop)
    } else {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.3, totalH, 0.3), matRoyalPillar)
      col.position.set(px, totalH / 2, 3.02)
      col.castShadow = true
      worldGroup.add(col)
    }
  }

  // --- 3. MENARA TANGGA TENGAH ---
  buildStairTower(worldGroup, -1.5, numFloors, 'SMK BRANTAS', 'KARANGKATES • JL. WIRA BHUMI')

  // --- 3B. CELAH KAMAR MANDI (penghubung gedung utama dan gedung B) ---
  // Lantai 1: bolong / jalur tembus ke belakang berlantai paving
  // Lantai 2-4: blok kamar mandi
  const gapX0 = 13
  const gapW = 4.4
  const gapCX = gapX0 + gapW / 2 // 15.2
  const wing2X0 = gapX0 + gapW // 17.4

  const passage = new THREE.Mesh(new THREE.BoxGeometry(gapW, 0.1, 14.3), matPassage)
  passage.position.set(gapCX, 0.11, -2.35)
  passage.receiveShadow = true
  worldGroup.add(passage)

  // Pilar biru di empat sudut jalur tembus
  for (const px of [gapX0 + 0.35, gapX0 + gapW - 0.35]) {
    for (const pz of [3.02, -3.02]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.3, floorH, 0.3), matRoyalPillar)
      pillar.position.set(px, floorH / 2, pz)
      pillar.castShadow = true
      worldGroup.add(pillar)
    }
  }

  const wcTex = createSignTexture('WC', '', '#0b4a7a', '#ffffff', '#7ccbe9')
  disposableTextures.push(wcTex)
  const wcSignMat = new THREE.MeshBasicMaterial({ map: wcTex })

  for (let f = 1; f < numFloors; f++) {
    const yBase = f * floorH

    const gapSlab = new THREE.Mesh(new THREE.BoxGeometry(gapW, 0.18, bldgDepth), matWhiteTrim)
    gapSlab.position.set(gapCX, yBase + 0.09, 0)
    gapSlab.castShadow = true
    gapSlab.receiveShadow = true
    worldGroup.add(gapSlab)

    const wcBlock = new THREE.Mesh(new THREE.BoxGeometry(gapW, floorH - 0.18, bldgDepth - 1.6), matInnerWall)
    wcBlock.position.set(gapCX, yBase + 0.18 + (floorH - 0.18) / 2, -0.55)
    wcBlock.castShadow = true
    wcBlock.receiveShadow = true
    worldGroup.add(wcBlock)

    const gapParapet = new THREE.Mesh(new THREE.BoxGeometry(gapW, 0.92, 0.22), matSkyWall)
    gapParapet.position.set(gapCX, yBase + 0.55, 2.98)
    gapParapet.castShadow = true
    worldGroup.add(gapParapet)

    // Jendela kaca buram kecil khas kamar mandi + papan WC
    for (const wx of [-1.5, 1.5]) {
      const frost = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.06), matWindowFrost)
      frost.position.set(gapCX + wx, yBase + 1.3, 1.78)
      worldGroup.add(frost)
    }
    const wcSign = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.05), wcSignMat)
    wcSign.position.set(gapCX, yBase + 1.45, 1.79)
    worldGroup.add(wcSign)
  }

  const gapTopSlab = new THREE.Mesh(new THREE.BoxGeometry(gapW + 0.6, 0.22, bldgDepth + 0.8), matWhiteTrim)
  gapTopSlab.position.set(gapCX, totalH + 0.11, 0)
  worldGroup.add(gapTopSlab)

  const gapRoof = createHippedRoof(gapW + 1.4, bldgDepth + 1.2, 1.1, matRoofTile)
  gapRoof.position.set(gapCX, totalH + 0.22, 0)
  worldGroup.add(gapRoof)

  // --- 3C. GEDUNG TAMBAHAN (mirip gedung utama) ---
  // px/pz = posisi pusat, rotY = rotasi (π/2 = fasad menghadap +x), W = panjang,
  // tx = posisi menara tangga di sepanjang gedung (null = tanpa menara),
  // floors = jumlah lantai, flatRoof = atap datar tanpa limasan
  function addWing(o: {
    px: number
    pz: number
    rotY: number
    W: number
    tx: number | null
    floors?: number
    flatRoof?: boolean
    signTitle?: string
    signSub?: string
    y0?: number // tinggi dasar gedung
    extra?: { from: number; to: number } // 1 lantai tambahan di sebagian panjang gedung (x lokal)
    pillarsX?: number[] // posisi pilar fasad (x lokal); default grid tiap 2.1
    skipWindows?: [number, number] // rentang x lokal tanpa jendela
    facadeTo?: number // parapet & kanopi berhenti di x lokal ini
    awningFrom?: number // kanopi mulai dari x lokal ini
    accentRoof?: boolean // atap aksen kecil (default aktif bila ada menara)
    towerFloors?: number // jumlah lantai menara (default = lantai gedung)
  }) {
    const nF = o.floors ?? numFloors
    const hTotal = nF * floorH
    const hasTower = o.tx !== null
    const tx = o.tx ?? 0
    const W = o.W
    const half = W / 2
    const facadeTo = o.facadeTo ?? half
    const awningFrom = o.awningFrom ?? -half

    const wing = new THREE.Group()
    wing.position.set(o.px, o.y0 ?? 0, o.pz)
    wing.rotation.y = o.rotY
    worldGroup.add(wing)

    const box = (
      w: number,
      h: number,
      dd: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      cast = true,
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat)
      m.position.set(x, y, z)
      m.castShadow = cast
      m.receiveShadow = true
      wing.add(m)
      return m
    }

    box(W - 0.4, hTotal, bldgDepth - 1.6, matInnerWall, 0, hTotal / 2, -0.55)
    if (o.extra) {
      const { from, to } = o.extra
      box(to - from - 0.4, floorH, bldgDepth - 1.6, matInnerWall, (from + to) / 2, hTotal + floorH / 2, -0.55)
    }

    // Segmen parapet/kanopi (terbelah di sekitar menara tangga bila ada)
    const segs: [number, number][] = hasTower
      ? [
          [-half, tx - 2.4],
          [tx + 2.4, facadeTo],
        ]
      : [[-half, facadeTo]]

    const addWindows = (yBase: number, lo: number, hi: number) => {
      for (let wx = -half + 1.4; wx <= half - 1.4; wx += 2.3) {
        if (wx < lo || wx > hi) continue
        if (hasTower && Math.abs(wx - tx) < 2.9) continue
        if (o.skipWindows && wx > o.skipWindows[0] && wx < o.skipWindows[1]) continue
        box(1.45, 0.95, 0.08, matWindowDark, wx, yBase + 1.2, 1.76, false)
      }
    }
    const addParapet = (yBase: number, lo: number, hi: number) => {
      for (const [a0, b0] of segs) {
        const a = Math.max(a0, lo)
        const b = Math.min(b0, hi)
        if (b - a < 0.5) continue
        box(b - a, 0.92, 0.22, matSkyWall, (a + b) / 2, yBase + 0.55, 2.98)
      }
    }
    const addAwning = (yBase: number, lo: number, hi: number) => {
      for (const [a0, b0] of segs) {
        const a = Math.max(a0, lo, awningFrom)
        const b = Math.min(b0, hi)
        if (b - a < 0.5) continue
        const awning = box(b - a, 0.1, 0.65, matRoofTile, (a + b) / 2, yBase + 0.05, 3.3, false)
        awning.rotation.x = 0.22
      }
    }

    for (let f = 0; f < nF; f++) {
      const yBase = f * floorH
      box(W, 0.18, bldgDepth, matWhiteTrim, 0, yBase + 0.09, 0)
      addWindows(yBase, -half, half)
      if (f >= 1) {
        addParapet(yBase, -half, half)
        addAwning(yBase, -half, half)
      }
    }

    // Lantai tambahan (bagian gedung yang lebih tinggi)
    if (o.extra) {
      const { from, to } = o.extra
      addWindows(hTotal, from, to)
      addParapet(hTotal, from, to)
      addAwning(hTotal, -half, half)
      box(to - from + 0.8, 0.22, bldgDepth + 0.8, matWhiteTrim, (from + to) / 2, hTotal + floorH + 0.11, 0, false)
    }

    box(W + 0.8, 0.22, bldgDepth + 0.8, matWhiteTrim, 0, hTotal + 0.11, 0, false)
    if (!o.flatRoof) {
      const roof = createHippedRoof(W + 1.2, bldgDepth + 1.2, 2.1, matRoofTile)
      roof.position.set(0, hTotal + 0.22, 0)
      wing.add(roof)
    }

    // Pilar biru fasad
    const gridX: number[] = []
    for (let cx = -half + 1.0; cx <= half - 1.0; cx += 2.1) gridX.push(cx)
    for (const cx of o.pillarsX ?? gridX) {
      if (hasTower && Math.abs(cx - tx) < 2.4) continue
      const n = o.extra && cx >= o.extra.from && cx <= o.extra.to ? nF + 1 : nF
      box(0.3, n * floorH, 0.3, matRoyalPillar, cx, (n * floorH) / 2, 3.02)
    }

    if (!hasTower) return

    // Atap aksen kecil di sisi kanan, seperti gedung utama
    if (o.accentRoof !== false) {
      const accent = createHippedRoof(4.2, 4.4, 1.35, matRoofTile)
      accent.position.set(half - 3.2, hTotal + 0.22, 1.4)
      wing.add(accent)
    }

    // Menara tangga terbuka (pakai fungsi yang sama dengan gedung utama)
    buildStairTower(wing, tx, o.towerFloors ?? nF, o.signTitle ?? '', o.signSub ?? '')
  }

  // Gedung B: menyambung ke kanan lewat celah kamar mandi (menara di x = 23)
  const wing2W = 19.6
  const wing2CX = wing2X0 + wing2W / 2 // 27.2
  const wing2TowerX = 23.0
  addWing({
    px: wing2CX,
    pz: 0,
    rotY: 0,
    W: wing2W,
    tx: wing2TowerX - wing2CX,
    signTitle: 'GEDUNG B',
    signSub: 'RUANG KELAS • LANTAI 1-4',
  })

  // Semak di depan gedung kedua
  for (let i = wing2X0 + 1.6; i <= wing2X0 + wing2W - 1.6; i += 1.3) {
    if (Math.abs(i - wing2TowerX) < 3.4) continue
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45 + (Math.abs(i) % 3) * 0.08, 1),
      matLeaf1,
    )
    bush.position.set(i, 0.42, 3.65)
    bush.castShadow = true
    bush.receiveShadow = true
    worldGroup.add(bush)
  }

  // --- 3D. GEDUNG PENGHUBUNG (di belakang-kiri gedung utama, fasad menghadap +z) ---
  // Mengikuti bbmodel: x -40 .. -11, z -8.7 .. -2.5. 2 lantai, dan 3 lantai di x -21 .. -13.
  // Menara tangga terbuka 2 lantai di x -26 .. -20.3 menghadap ke lapangan.
  addWing({
    px: -25.5,
    pz: -5.6,
    rotY: 0,
    W: 29,
    tx: 2.35, // menara di x dunia -23.15
    floors: 2,
    flatRoof: true,
    extra: { from: 4.5, to: 12.5 },
    pillarsX: [-6.3, -4.3, -2.2, -0.2, 4.9, 7.0, 9.1],
    facadeTo: 10.5, // parapet berhenti di x = -15 (tempat balkon gedung utama belok)
    awningFrom: -6.5, // kanopi mulai x = -32 supaya tidak menabrak gedung C
    accentRoof: false,
  })

  // Atap limasan kecil di atas bagian 3 lantai
  const linkRoof = createHippedRoof(5.8, 4.2, 0.9, matRoofTile)
  linkRoof.position.set(-17, floorH * 3 + 0.22, -6)
  worldGroup.add(linkRoof)

  // --- 3E. GEDUNG C (tegak lurus, memanjang ke depan, fasad menghadap +x) ---
  // Mengikuti bbmodel: 3 lantai, x -38.5 .. -26.75, z -2.8 .. 24.4, dasar y = 0.175
  const gedungCX = -34.375
  const gedungCZ = 10.775
  const gedungCY0 = 0.175
  addWing({
    px: gedungCX,
    pz: gedungCZ,
    rotY: Math.PI / 2,
    W: 26,
    tx: null,
    floors: 3,
    y0: gedungCY0,
    pillarsX: [-12.6, -10.5, -8.4, -6.3, -4.2, -2.1, 0, 4.2, 6.3, 8.4, 10.5],
    skipWindows: [-0.5, 2.6], // bidang polos tanpa jendela di dinding fasad
  })

  // Kanopi abu-abu di depan gedung C (z 11.9 .. 23.775)
  const canopyZ0 = 11.9
  const canopyZ1 = 23.775
  const canopyLen = canopyZ1 - canopyZ0
  const canopyCZ = (canopyZ0 + canopyZ1) / 2
  const canopySlab = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.2, canopyLen), matCanopy)
  canopySlab.position.set(-29.075, gedungCY0 + floorH + 0.275, canopyCZ)
  canopySlab.castShadow = true
  canopySlab.receiveShadow = true
  worldGroup.add(canopySlab)

  // Tiang kanopi di tepi luar (x = -27.35)
  for (const pz of [12.85, 14.85, 17.375, 19.375, 21.375, 23.375]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, floorH, 0.3), matRoyalPillar)
    post.position.set(-27.35, gedungCY0 + floorH / 2, pz)
    post.castShadow = true
    worldGroup.add(post)
  }

  // Dinding biru muda di bawah kanopi: sisi luar (x = -27.4) dan sisi ujung depan (z = 23.36)
  const hallLow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.92, 11.2), matSkyWall)
  hallLow.position.set(-27.4, 0.6, 18.175)
  hallLow.castShadow = true
  hallLow.receiveShadow = true
  worldGroup.add(hallLow)

  const hallHigh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.3, 11.2), matSkyWall)
  hallHigh.position.set(-27.4, 1.71, 18.175)
  hallHigh.castShadow = true
  worldGroup.add(hallHigh)

  const hallEnd = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.17, 0.28), matSkyWall)
  hallEnd.position.set(-30.1, 1.225, 23.36)
  hallEnd.castShadow = true
  hallEnd.receiveShadow = true
  worldGroup.add(hallEnd)

  // --- 4. LUSH SHADE TREES (Matching Photo 1, 2 & Satellite Photo 3) ---
  function addShadeTree(x: number, z: number, scale = 1) {
    const g = new THREE.Group()
    g.position.set(x, 0, z)
    g.scale.setScalar(scale)

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 3.2, 7), matTrunk)
    trunk.position.y = 1.6
    trunk.castShadow = true
    g.add(trunk)

    const puffs: [number, number, number, number, THREE.Material][] = [
      [0, 4.1, 0, 1.9, matLeaf1],
      [-1.3, 3.6, 0.7, 1.45, matLeaf2],
      [1.4, 3.7, 0.5, 1.5, matLeaf2],
      [0.3, 4.7, -0.8, 1.55, matLeaf1],
      [-0.9, 4.4, -0.6, 1.35, matLeaf2],
    ]
    for (const [px, py, pz, r, m] of puffs) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m)
      puff.position.set(px, py, pz)
      puff.castShadow = true
      puff.receiveShadow = true
      g.add(puff)
    }
    worldGroup.add(g)
  }

  // Tiga pohon di depan gedung utama (posisi sesuai denah)
  addShadeTree(13.8, 7.4, 1.25) // pohon besar paling kanan
  addShadeTree(-8.8, 7.2, 0.9)
  addShadeTree(-14.2, 7.2, 1.2)

  // --- 5. CAMERA SPLINE & SCROLL CHOREOGRAPHY (CLIMBING TO FLOOR 4 XI RPL 2) ---
  const camCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-15.5, 12.5, 27.5),
    new THREE.Vector3(-2.2, 8.2, 15.8),
    new THREE.Vector3(4.9, 7.85, 6.2),
    new THREE.Vector3(5.2, 7.75, 1.6),
  ])

  const lookCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.5, 4.4, 5.5),
    new THREE.Vector3(-1.2, 6.4, 3.2),
    new THREE.Vector3(5.1, 7.6, -0.8),
    new THREE.Vector3(5.2, 7.55, -1.9),
  ])

  let mouseX = 0
  let mouseY = 0
  const onPointerMove = (e: PointerEvent) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true })

  const onResize = () => {
    if (!wrap) return
    camera.aspect = wrap.clientWidth / wrap.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(wrap.clientWidth, wrap.clientHeight)
  }
  window.addEventListener('resize', onResize)

  let animId = 0
  const camPosTarget = new THREE.Vector3()
  const lookTarget = new THREE.Vector3()
  const currentCamPos = new THREE.Vector3(-15.5, 12.5, 27.5)
  const currentLook = new THREE.Vector3(-0.5, 4.4, 5.5)

  // Showcase mode: free orbit viewer (drag putar, scroll/pinch zoom, klik kanan / 2 jari geser)
  let controls: OrbitControls | null = null
  let showcaseResize: (() => void) | null = null
  if (isShowcase) {
    // Display mode: model melayang di atas latar gelap bergrid (tanpa kabut), seluruh model terlihat
    scene.background = null
    scene.fog = null
    renderer.setClearColor(0x000000, 0)

    const bounds = new THREE.Box3().setFromObject(worldGroup)
    const center = bounds.getCenter(new THREE.Vector3())
    const radius = bounds.getSize(new THREE.Vector3()).length() / 2
    const viewDir = new THREE.Vector3(-0.32, 0.62, 0.72).normalize()
    const homeTarget = center.clone().setY(0)
    const homePos = new THREE.Vector3()

    const fitDistance = () => {
      const vFov = THREE.MathUtils.degToRad(camera.fov)
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect)
      return (radius / Math.sin(Math.min(vFov, hFov) / 2)) * 0.82
    }
    const computeHome = () => {
      homePos.copy(homeTarget).addScaledVector(viewDir, fitDistance())
    }
    computeHome()

    camera.far = 600
    camera.position.copy(homePos)
    camera.updateProjectionMatrix()

    controls = new OrbitControls(camera, renderer.domElement)
    controls.target.copy(homeTarget)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.enablePan = true
    controls.enableZoom = true
    controls.minDistance = 4
    controls.maxDistance = fitDistance() * 2
    controls.maxPolarAngle = Math.PI / 2 - 0.03
    controls.autoRotate = false
    const ctrl = controls
    ctrl.update()
    resetCamera = () => {
      computeHome()
      camera.position.copy(homePos)
      ctrl.target.copy(homeTarget)
      ctrl.update()
    }
    // Re-fit when the viewer is resized (e.g. rotate HP)
    showcaseResize = () => {
      ctrl.maxDistance = fitDistance() * 2
    }
    window.addEventListener('resize', showcaseResize)
  }

  let showcaseObserver: IntersectionObserver | null = null
  let isShowcaseVisible = true

  const renderLoop = () => {
    if (isShowcase && !isShowcaseVisible) {
      animId = 0
      return
    }
    animId = requestAnimationFrame(renderLoop)
    if (controls) {
      controls.update()
      renderer.render(scene, camera)
      return
    }
    const t = Math.min(1, Math.max(0, progress.value))

    camCurve.getPointAt(t, camPosTarget)
    lookCurve.getPointAt(t, lookTarget)

    // Subtle mouse parallax (stronger when outside building, fades to 0 inside classroom)
    const parallaxStrength = (1 - t) * 1.15
    camPosTarget.x += mouseX * parallaxStrength
    camPosTarget.y += -mouseY * parallaxStrength * 0.5

    currentCamPos.lerp(camPosTarget, 0.09)
    currentLook.lerp(lookTarget, 0.09)

    camera.position.copy(currentCamPos)
    camera.lookAt(currentLook)

    // Smooth cutaway opacity as camera approaches Floor 4 XI RPL 2 classroom
    const cutOpacity = t < 0.36 ? 1 : Math.max(0.06, 1 - (t - 0.36) / 0.28)
    for (const m of cutawayMaterials) {
      m.opacity = cutOpacity
    }

    renderer.render(scene, camera)
  }
  renderLoop()

  if (isShowcase && typeof IntersectionObserver !== 'undefined') {
    showcaseObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting)
        isShowcaseVisible = visible
        if (visible && animId === 0) {
          renderLoop()
        }
      },
      { rootMargin: '120px 0px' },
    )
    showcaseObserver.observe(wrap)
  }

  // GSAP ScrollTrigger driving progress 0 -> 1 (intro only)
  if (!isShowcase) initGsap(() => {
    gsap.timeline({
      scrollTrigger: {
        trigger: track as HTMLElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.35,
        onUpdate: (self) => {
          progress.value = self.progress
          if (!isShowcase && self.progress >= 0.96 && !isFinished.value) {
            finishIntro()
          }
        },
      },
    })
  })

  cleanupThree = () => {
    cancelAnimationFrame(animId)
    showcaseObserver?.disconnect()
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('resize', onResize)
    if (showcaseResize) window.removeEventListener('resize', showcaseResize)
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose())
        } else {
          obj.material.dispose()
        }
      }
    })
    for (const tex of disposableTextures) {
      tex.dispose()
    }
    controls?.dispose()
    resetCamera = null
    renderer.dispose()
    renderer.domElement.remove()
  }
})

onUnmounted(() => {
  cleanupThree?.()
})
</script>

<template>
  <!-- SHOWCASE: free 3D model viewer before footer -->
  <section v-if="isShowcase" id="campus3d" class="campus-showcase">
    <div class="container showcase-layout">
      <div class="showcase-stage">
        <div ref="canvasWrapRef" class="showcase-canvas"></div>
        <span class="showcase-hint">
          <span class="hint-desktop">Drag putar • Scroll zoom • Klik kanan geser</span>
          <span class="hint-mobile">1 jari putar • Pinch zoom • 2 jari geser</span>
        </span>
        <button type="button" class="showcase-reset" @click="handleResetView">Reset</button>
      </div>

      <aside class="showcase-info">
        <span class="showcase-tag">3D Campus</span>
        <h2>Kampus 3 SMK Brantas Karangkates</h2>
        <div class="showcase-accuracy-badge">
          <span class="accuracy-dot" aria-hidden="true"></span>
          <span>Akurasi Model: 60%</span>
        </div>
        <p class="showcase-desc">
          Model 3D ini merupakan representasi visual dari <strong>Kampus 3 SMK Brantas Karangkates</strong>
          dengan tingkat akurasi sekitar <strong>60%</strong> dibanding kondisi aslinya.
        </p>
        <p class="showcase-desc showcase-desc-muted">
          Struktur utama gedung, koridor, gazebo, halaman, hingga ruang kelas XI RPL 2 disesuaikan
          untuk kebutuhan eksplorasi interaktif di web, sehingga beberapa detail ukuran dan ornamen
          masih disederhanakan.
        </p>
      </aside>
    </div>
  </section>

  <div
    v-else
    :id="isShowcase ? 'campus3d' : undefined"
    ref="trackRef"
    class="three-track"
    :class="{ 'is-showcase': isShowcase }"
  >
    <div class="three-sticky">
      <!-- Three.js WebGL Canvas -->
      <div ref="canvasWrapRef" class="three-canvas-wrap" aria-hidden="true"></div>

      <!-- Top Bar -->
      <header class="three-topbar">
        <span class="three-brand">XI RPL 2 • 3D CAMPUS</span>
        <button v-if="!isShowcase" type="button" class="skip-btn" @click="finishIntro">
          Lewati Intro
        </button>
      </header>

      <!-- Left Title Overlay (text only, no background) -->
      <div class="three-info-card">
        <h1 class="three-title">Kelas XI RPL 2</h1>
        <span class="three-tag">SMK Brantas Karangkates</span>
      </div>

      <!-- Bottom Step Indicator (01..04) -->
      <footer class="three-steps-bar">
        <div
          v-for="(s, idx) in steps"
          :key="s.num"
          class="step-item"
          :class="{ active: idx === activeStepIndex, done: idx < activeStepIndex }"
        >
          <span class="step-num">{{ s.num }}</span>
          <span class="step-label">{{ isShowcase && idx === 3 ? 'Di Dalam Kelas' : s.label }}</span>
        </div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.three-track {
  position: relative;
  width: 100%;
  height: 340vh;
  z-index: 60;
  background: #000000;
}

/* Showcase mode: free orbit viewer section */
.campus-showcase {
  padding: clamp(3.5rem, 7vw, 5.5rem) 0;
}

.showcase-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(280px, 0.9fr);
  gap: clamp(1.5rem, 3.5vw, 3rem);
  align-items: center;
}

.showcase-stage {
  position: relative;
  width: 100%;
  height: clamp(340px, 48vh, 460px);
  min-height: 320px;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.55);
  overflow: hidden;
  /* Latar gelap bergrid seperti display/editor 3D */
  background-color: #111318;
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
  background-size: 28px 28px;
}

.showcase-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.9rem;
}

.showcase-tag {
  display: block;
  font-family: var(--font-mono);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #38bdf8;
}

.showcase-info h2 {
  margin: 0;
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(1.35rem, 2.5vw, 2rem);
  line-height: 1.25;
  color: #ffffff;
}

.showcase-accuracy-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.85rem;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.35);
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  color: #7dd3fc;
}

.accuracy-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #38bdf8;
}

.showcase-desc {
  margin: 0;
  font-size: 0.96rem;
  line-height: 1.7;
  color: #e2e8f0;
}

.showcase-desc strong {
  color: #ffffff;
}

.showcase-desc-muted {
  font-size: 0.9rem;
  color: var(--text-muted);
}

.showcase-canvas {
  position: absolute;
  inset: 0;
  cursor: grab;
}

.showcase-canvas:active {
  cursor: grabbing;
}

.showcase-hint {
  position: absolute;
  left: 1rem;
  bottom: 1rem;
  padding: 0.4rem 0.8rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.14);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: #e2e8f0;
  pointer-events: none;
}

.hint-mobile {
  display: none;
}

.showcase-reset {
  position: absolute;
  right: 1rem;
  bottom: 1rem;
  padding: 0.45rem 0.9rem;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.45);
  background: rgba(15, 23, 42, 0.7);
  color: #38bdf8;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.showcase-reset:hover {
  background: #0284c7;
  color: #ffffff;
}

@media (max-width: 900px) {
  .showcase-layout {
    grid-template-columns: 1fr;
  }

  .showcase-stage {
    height: 360px;
    min-height: 300px;
  }

  .hint-desktop {
    display: none;
  }

  .hint-mobile {
    display: inline;
  }
}

/* Showcase mode: same scroll-driven 3D tour, placed as a normal page section (before footer) */
.three-track.is-showcase {
  z-index: 1;
  height: 300vh;
}

.three-sticky {
  position: sticky;
  top: 0;
  width: 100%;
  height: 100vh;
  overflow: hidden;
  display: flex;
  align-items: center;
}

.three-canvas-wrap {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
}

.three-topbar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1.25rem 2rem;
}

.three-brand {
  font-family: 'Orbitron', var(--font-sans);
  font-weight: 900;
  font-size: 1rem;
  letter-spacing: 0.06em;
  color: #ffffff;
  padding: 0.4rem 0.85rem;
  border-radius: 999px;
  background: rgba(8, 8, 8, 0.82);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.skip-btn {
  padding: 0.52rem 1.15rem;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  background: rgba(8, 8, 8, 0.88);
  backdrop-filter: blur(10px);
  color: #ffffff;
  font-family: var(--font-mono);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.15s ease;
}

.skip-btn:hover {
  background: #0284c7;
  color: #ffffff;
  transform: translateY(-2px);
}

.three-info-card {
  position: absolute;
  left: clamp(1.25rem, 4vw, 3.5rem);
  bottom: 7.25rem;
  z-index: 15;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  max-width: min(34rem, calc(100% - 6rem));
  pointer-events: none;
}

.three-tag {
  font-family: var(--font-mono);
  font-size: clamp(0.8rem, 1.2vw, 1rem);
  font-weight: 800;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #0284c7;
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.9);
}

.three-title {
  margin: 0;
  font-family: 'Orbitron', var(--font-sans);
  font-size: clamp(2rem, 4.2vw, 3.4rem);
  line-height: 1.08;
  font-weight: 900;
  color: #ffffff;
  text-shadow: 0 2px 18px rgba(0, 0, 0, 0.9);
}

.three-desc {
  margin: 0;
  font-size: 0.9rem;
  color: #d4d4d8;
  line-height: 1.55;
}

.three-progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-top: 0.25rem;
}

.three-progress-head {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 0.74rem;
  color: #a1a1aa;
}

.three-progress-head strong {
  color: #0284c7;
}

.three-progress-bar {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: rgba(2, 132, 199, 0.16);
  overflow: hidden;
}

.three-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #0284c7, #38bdf8);
  transition: width 0.08s linear;
}

.three-steps-bar {
  position: absolute;
  bottom: 1.35rem;
  left: 2rem;
  right: 2rem;
  z-index: 20;
  display: flex;
  gap: 1.5rem;
  padding: 0.75rem 1.25rem;
  border-radius: 14px;
  background: rgba(8, 8, 8, 0.86);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.step-item {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.8rem;
  color: #a1a1aa;
  font-weight: 600;
  transition: color 0.2s ease;
}

.step-item.active {
  color: #0284c7;
  font-weight: 800;
}

.step-item.done {
  color: #0b0f19;
}

.step-num {
  font-family: var(--font-mono);
  font-size: 0.72rem;
}

@media (max-width: 900px) {
  .three-info-card {
    left: 1rem;
    bottom: 5.75rem;
    max-width: calc(100% - 2rem);
  }

  .three-steps-bar {
    left: 1rem;
    right: 1rem;
    bottom: 0.85rem;
    gap: 0.75rem;
    overflow-x: auto;
  }
}
</style>
