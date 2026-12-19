export const GLYPHS = ['·', ':', '-', '=', '+', '*', '#', '%'] as const
export const SCRAMBLE_GLYPHS = [':', '-', '=', '+', '*', '#', '%'] as const
export const LOGO_ASPECT = 486 / 246

export interface GlyphCell {
  x: number
  y: number
  inLogo: boolean
  alpha: number
  r: number
  g: number
  b: number
  baseChar: string
  phase: number
  energy: number
  edgeFade: number
  revealThreshold: number
}

export interface GlyphGridState {
  cells: GlyphCell[]
  width: number
  height: number
  cellSize: number
}

export interface SampleLogoOptions {
  cellSize?: number
  maxWidthRatio?: number
  maxHeightRatio?: number
}

export interface RenderGlyphOptions {
  now: number
  isStatic?: boolean
  revealProgress?: number
  exitProgress?: number
  pointerActive?: boolean
  pointerX?: number
  pointerY?: number
  ambientDotAlpha?: number
  baseAlphaMultiplier?: number
}

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

function pickGlyph(alpha: number, phase: number): string {
  const n = clamp01(alpha * 0.72 + Math.sin(phase) * 0.14 + 0.16)
  const idx = Math.min(GLYPHS.length - 1, Math.max(1, Math.round(n * (GLYPHS.length - 1))))
  return GLYPHS[idx] ?? '+'
}

export function computeResponsiveCellSize(width: number): number {
  if (width < 520) return 7
  if (width < 860) return 9
  if (width < 1280) return 11
  return 12.5
}

export function sampleLogoGrid(
  logoImg: HTMLImageElement,
  width: number,
  height: number,
  options: SampleLogoOptions = {},
): GlyphGridState | null {
  if (!logoImg.complete || width <= 0 || height <= 0) return null

  const cellSize = options.cellSize ?? computeResponsiveCellSize(width)
  const cols = Math.floor(width / cellSize)
  const rows = Math.floor(height / cellSize)
  if (cols <= 0 || rows <= 0) return null

  const maxLogoW = width * (options.maxWidthRatio ?? 0.98)
  const maxLogoH = height * (options.maxHeightRatio ?? 0.94)
  const targetLogoW = Math.min(maxLogoW, maxLogoH * LOGO_ASPECT)
  const targetLogoH = targetLogoW / LOGO_ASPECT
  const logoLeft = (width - targetLogoW) / 2
  const logoTop = (height - targetLogoH) / 2

  const off = document.createElement('canvas')
  off.width = cols
  off.height = rows
  const offCtx = off.getContext('2d')
  if (!offCtx) return null

  const scaleX = cols / width
  const scaleY = rows / height
  offCtx.drawImage(
    logoImg,
    logoLeft * scaleX,
    logoTop * scaleY,
    targetLogoW * scaleX,
    targetLogoH * scaleY,
  )

  const imgData = offCtx.getImageData(0, 0, cols, rows).data
  const cells: GlyphCell[] = []

  for (let row = 0; row < rows; row++) {
    const ny = rows > 1 ? row / (rows - 1) : 0.5
    const y = (row + 0.5) * cellSize

    for (let col = 0; col < cols; col++) {
      const nx = cols > 1 ? col / (cols - 1) : 0.5
      const x = (col + 0.5) * cellSize
      const idx = (row * cols + col) * 4

      const rRaw = imgData[idx] ?? 0
      const gRaw = imgData[idx + 1] ?? 0
      const bRaw = imgData[idx + 2] ?? 0
      const aRaw = (imgData[idx + 3] ?? 0) / 255

      const inLogo = aRaw > 0.14
      const phase = col * 0.37 + row * 0.61 + ((col * 17 + row * 31) % 13) * 0.45

      const dx = (nx - 0.5) * 2
      const dy = (ny - 0.5) * 2
      const edgeDist = Math.sqrt(dx * dx + dy * dy)
      const edgeFade = clamp01(1 - edgeDist * 0.92)

      // Boost ERP2EEL blue gradient luminance so glyph cells stay vivid on #000000
      const r = Math.min(255, Math.round(lerp(56, rRaw, 0.72) + 18))
      const g = Math.min(255, Math.round(lerp(148, gRaw, 0.78) + 22))
      const b = Math.min(255, Math.round(lerp(248, bRaw, 0.82) + 12))

      const baseChar = inLogo ? pickGlyph(aRaw, phase) : '·'
      const revealThreshold = clamp01(
        Math.abs(nx - 0.5) * 1.15 + ((col * 13 + row * 29) % 11) * 0.03,
      )

      cells.push({
        x,
        y,
        inLogo,
        alpha: aRaw,
        r,
        g,
        b,
        baseChar,
        phase,
        energy: 0,
        edgeFade,
        revealThreshold,
      })
    }
  }

  return { cells, width, height, cellSize }
}

export function renderGlyphGrid(
  ctx: CanvasRenderingContext2D,
  state: GlyphGridState,
  opts: RenderGlyphOptions,
): void {
  const {
    now,
    isStatic = false,
    revealProgress = 1,
    exitProgress = 0,
    pointerActive = false,
    pointerX = -9999,
    pointerY = -9999,
    ambientDotAlpha = 0.09,
    baseAlphaMultiplier = 1,
  } = opts

  const { cells, width, height, cellSize } = state
  ctx.clearRect(0, 0, width, height)

  const t = now * 0.001
  const fontSize = Math.max(7, Math.round(cellSize * 0.92))
  ctx.font = `600 ${fontSize}px "JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const hoverRadius = Math.max(110, Math.min(240, width * 0.16))
  const hoverRadiusSq = hoverRadius * hoverRadius
  const exitFade = clamp01(1 - exitProgress)

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i]
    if (!cell) continue

    if (!isStatic && pointerActive) {
      const dx = cell.x - pointerX
      const dy = cell.y - pointerY
      const dSq = dx * dx + dy * dy
      if (dSq < hoverRadiusSq) {
        const force = Math.pow(1 - Math.sqrt(dSq) / hoverRadius, 1.15)
        if (force > cell.energy) cell.energy = force
      }
    }

    if (!isStatic) {
      cell.energy *= 0.94
      if (cell.energy < 0.004) cell.energy = 0
    }

    if (!cell.inLogo) {
      if (ambientDotAlpha <= 0) continue
      if (cell.edgeFade <= 0.02 && cell.energy <= 0.01) continue
      const dotAlpha =
        Math.min(0.45, cell.edgeFade * ambientDotAlpha + cell.energy * 0.24) * exitFade * baseAlphaMultiplier
      if (dotAlpha <= 0.01) continue
      const dotChar = cell.energy > 0.42 ? '+' : '·'
      ctx.fillStyle = `rgba(147, 197, 253, ${dotAlpha.toFixed(3)})`
      ctx.fillText(dotChar, cell.x, cell.y)
      continue
    }

    if (revealProgress < 1) {
      const localReveal = clamp01((revealProgress - cell.revealThreshold * 0.65) / 0.35)
      if (localReveal <= 0.02) continue
      const char =
        localReveal < 0.85
          ? (SCRAMBLE_GLYPHS[Math.floor((now * 0.03 + i) % SCRAMBLE_GLYPHS.length)] ?? '+')
          : cell.baseChar
      const alpha = cell.alpha * localReveal * 0.95 * exitFade * baseAlphaMultiplier
      ctx.fillStyle = `rgba(${cell.r}, ${cell.g}, ${cell.b}, ${alpha.toFixed(3)})`
      ctx.fillText(char, cell.x, cell.y)
      continue
    }

    if (exitProgress > 0.02) {
      const localExit = clamp01(1 - (exitProgress - cell.revealThreshold * 0.5) / 0.5)
      if (localExit <= 0.02) continue
      const char =
        localExit < 0.82
          ? (SCRAMBLE_GLYPHS[Math.floor((now * 0.035 + i) % SCRAMBLE_GLYPHS.length)] ?? '+')
          : cell.baseChar
      const alpha = cell.alpha * localExit * 0.92 * baseAlphaMultiplier
      ctx.fillStyle = `rgba(${cell.r}, ${cell.g}, ${cell.b}, ${alpha.toFixed(3)})`
      ctx.fillText(char, cell.x, cell.y)
      continue
    }

    let char = cell.baseChar
    let brightnessBoost = 0

    if (!isStatic) {
      const wave = Math.sin(t * 1.3 + cell.phase)
      if (wave > 0.96) {
        char = SCRAMBLE_GLYPHS[Math.floor(t * 4 + i) % SCRAMBLE_GLYPHS.length] ?? cell.baseChar
        brightnessBoost = 0.22
      } else {
        brightnessBoost = Math.max(0, wave) * 0.08
      }

      if (cell.energy > 0.08) {
        char =
          SCRAMBLE_GLYPHS[Math.floor(t * 18 + i + cell.energy * 5) % SCRAMBLE_GLYPHS.length] ??
          cell.baseChar
      }
    }

    const mix = clamp01(cell.energy * 0.82 + brightnessBoost)
    const r = Math.round(lerp(cell.r, 240, mix))
    const g = Math.round(lerp(cell.g, 249, mix))
    const b = Math.round(lerp(cell.b, 255, mix))
    const alpha = clamp01(cell.alpha * (0.86 + mix * 0.2)) * baseAlphaMultiplier

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`
    ctx.fillText(char, cell.x, cell.y)
  }
}
