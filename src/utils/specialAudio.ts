/**
 * Web Audio API synthesizer for special student intro backsounds.
 * Generates bespoke thematic music/SFX per student without external audio assets.
 */
import raihaanMusic from '@/components/intros/raihaan/assets/final.mp3'

let activeCtx: AudioContext | null = null
let activeTimers: number[] = []
let activeNodes: AudioNode[] = []
let activeAudioEl: HTMLAudioElement | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!activeCtx || activeCtx.state === 'closed') {
    activeCtx = new Ctx()
  }
  if (activeCtx.state === 'suspended') {
    void activeCtx.resume()
  }
  return activeCtx
}

export function playExplosionSfx(intensity = 1): void {
  const ctx = getAudioContext()
  if (!ctx) return

  // Sub-bass shockwave thump
  playTone(ctx, 135, 0, 0.95, 'sine', Math.min(0.28, 0.22 * intensity), 24)
  // Low crunch impact
  playTone(ctx, 88, 0, 0.55, 'sawtooth', Math.min(0.18, 0.14 * intensity), 28)
  // Wide explosion roar (lowpass noise)
  playNoiseBurst(ctx, 0, 0.9, 1100, 'lowpass', Math.min(0.26, 0.22 * intensity))
  // High debris crackle tail
  playNoiseBurst(ctx, 0.06, 0.45, 2200, 'bandpass', Math.min(0.14, 0.11 * intensity))
}
// Lagu intro yang tetap diputar selama kartu terbuka, baru berhenti saat kartu ditutup
let cardMusic: HTMLAudioElement | null = null

export function keepCardMusic(audio: HTMLAudioElement): void {
  stopCardMusic()
  cardMusic = audio
}

export function stopCardMusic(): void {
  cardMusic?.pause()
  cardMusic = null
  cardSource?.disconnect()
  cardAnalyser?.disconnect()
  cardSource = null
  cardAnalyser = null
}

// Penganalisis frekuensi lagu kartu (dipakai efek beat)
let cardSource: MediaElementAudioSourceNode | null = null
let cardAnalyser: AnalyserNode | null = null

export function getCardAnalyser(): AnalyserNode | null {
  if (!cardMusic || cardAnalyser) return cardAnalyser
  const ctx = getAudioContext()
  // Jangan sambungkan sebelum AudioContext aktif, nanti lagunya jadi bisu
  if (!ctx || ctx.state !== 'running') return null

  cardSource = ctx.createMediaElementSource(cardMusic)
  cardAnalyser = ctx.createAnalyser()
  cardAnalyser.fftSize = 1024
  cardAnalyser.smoothingTimeConstant = 0.7
  cardAnalyser.minDecibels = -85
  cardAnalyser.maxDecibels = -15
  cardSource.connect(cardAnalyser)
  cardAnalyser.connect(ctx.destination)
  return cardAnalyser
}

export function stopSpecialBacksound(): void {
  if (activeAudioEl) {
    activeAudioEl.pause()
    activeAudioEl.currentTime = 0
    activeAudioEl = null
  }
  activeTimers.forEach((id) => window.clearTimeout(id))
  activeTimers = []
  activeNodes.forEach((node) => {
    try {
      if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
        ;(node as OscillatorNode).stop()
      }
      node.disconnect()
    } catch {
      // Ignore already-stopped nodes
    }
  })
  activeNodes = []
}

function schedule(delayMs: number, fn: () => void): void {
  const id = window.setTimeout(fn, delayMs)
  activeTimers.push(id)
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.14,
  endFreq?: number,
): void {
  const now = ctx.currentTime + startOffsetSec
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, now)
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec)
  }

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.03, durationSec * 0.25))
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(now)
  osc.stop(now + durationSec + 0.02)
  activeNodes.push(osc, gain)
}

function playNoiseBurst(
  ctx: AudioContext,
  startOffsetSec: number,
  durationSec: number,
  filterFreq: number,
  filterType: BiquadFilterType = 'bandpass',
  gainPeak = 0.12,
): void {
  const sampleRate = ctx.sampleRate
  const length = Math.max(1, Math.floor(sampleRate * durationSec))
  const buffer = ctx.createBuffer(1, length, sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1
  }

  const src = ctx.createBufferSource()
  src.buffer = buffer

  const filter = ctx.createBiquadFilter()
  filter.type = filterType
  filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + startOffsetSec)

  const gain = ctx.createGain()
  const now = ctx.currentTime + startOffsetSec
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

  src.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)

  src.start(now)
  src.stop(now + durationSec + 0.02)
  activeNodes.push(src, filter, gain)
}

export function playSpecialBacksound(absen: number): void {
  stopSpecialBacksound()
  const ctx = getAudioContext()
  if (!ctx) return

  switch (absen) {
    case 1: {
      // Afa: Mailbox delivery chimes + paper whoosh
      playNoiseBurst(ctx, 0.05, 0.35, 900, 'bandpass', 0.08)
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 987.77, 1046.5]
      notes.forEach((n, i) => playTone(ctx, n, 0.15 + i * 0.22, 0.38, 'triangle', 0.14))
      break
    }
    case 2: {
      // Ahmad: High-speed Line Follower motor zipping -> overdrive boost -> screen crash impact
      ;[0.02, 0.56, 1.1, 1.62].forEach((t, idx) => {
        playTone(ctx, 320 + idx * 65, t, 0.44, 'sawtooth', 0.09, 740 + idx * 90)
        playNoiseBurst(ctx, t + 0.36, 0.12, 1800, 'bandpass', 0.08)
      })
      schedule(2100, () => {
        playTone(ctx, 420, 0, 0.56, 'sawtooth', 0.14, 1320)
      })
      schedule(2680, () => {
        playExplosionSfx(1.3)
        playNoiseBurst(ctx, 0, 0.35, 2400, 'highpass', 0.14)
      })
      break
    }
    case 5: {
      // Anandita: Pocket watch ticks -> crow flight shimmer -> black rose bloom chord
      ;[0.15, 0.55, 0.95, 1.35, 1.75].forEach((t) => {
        playTone(ctx, 980, t, 0.04, 'triangle', 0.06, 620)
      })
      playNoiseBurst(ctx, 0.25, 0.45, 720, 'bandpass', 0.05)
      schedule(2000, () => {
        playTone(ctx, 329.63, 0, 0.45, 'sine', 0.09)
      })
      schedule(2650, () => {
        ;[220.0, 261.63, 329.63, 440.0, 659.25].forEach((f, i) =>
          playTone(ctx, f, i * 0.09, 1.25, 'sine', 0.1),
        )
      })
      break
    }
    case 7: {
      // Arkana: Binocular zoom servo sweeps + fast running footsteps + target lock chime
      playTone(ctx, 240, 0.1, 0.5, 'sine', 0.08, 420)
      playTone(ctx, 420, 1.35, 0.55, 'sine', 0.08, 280)
      playTone(ctx, 280, 2.7, 0.5, 'sine', 0.1, 660)
      for (let i = 0; i < 14; i++) {
        playNoiseBurst(ctx, 0.08 + i * 0.22, 0.06, 650, 'lowpass', 0.08)
      }
      schedule(2850, () => {
        playTone(ctx, 880, 0, 0.28, 'triangle', 0.12)
        playTone(ctx, 1174.66, 0.16, 0.45, 'triangle', 0.12)
      })
      break
    }
    case 8: {
      // Arlan: Naval radar sonar pings + deep ship horn
      playTone(ctx, 98, 0.05, 1.1, 'sawtooth', 0.09, 92)
      playTone(ctx, 146.83, 0.05, 1.1, 'triangle', 0.08, 138)
      ;[0.35, 1.15, 1.95].forEach((t) => playTone(ctx, 1174.66, t, 0.42, 'sine', 0.14))
      playNoiseBurst(ctx, 0.2, 2.2, 420, 'lowpass', 0.06)
      break
    }
    case 11: {
      // Choerul: Loud air-raid warning siren -> missile drop whistle -> nuclear explosion
      playTone(ctx, 420, 0.02, 0.52, 'sawtooth', 0.22, 980)
      playTone(ctx, 430, 0.02, 0.52, 'square', 0.12, 995)
      playTone(ctx, 980, 0.54, 0.48, 'sawtooth', 0.22, 420)
      playTone(ctx, 995, 0.54, 0.48, 'square', 0.12, 430)
      playTone(ctx, 420, 1.02, 0.52, 'sawtooth', 0.24, 1040)
      playTone(ctx, 430, 1.02, 0.52, 'square', 0.13, 1055)
      playTone(ctx, 1040, 1.54, 0.46, 'sawtooth', 0.22, 440)
      schedule(1850, () => {
        playTone(ctx, 1450, 0, 0.68, 'sine', 0.16, 260)
      })
      schedule(2550, () => {
        playExplosionSfx(1.55)
        playTone(ctx, 62, 0.05, 1.4, 'sawtooth', 0.2, 22)
      })
      break
    }
    case 14: {
      // Fadhil: Spider-Verse portal bass + glitch zaps + hero hits
      playTone(ctx, 55, 0.05, 0.9, 'sawtooth', 0.14, 42)
      playNoiseBurst(ctx, 0.08, 0.45, 1800, 'bandpass', 0.11)
      ;[0.7, 1.42, 2.14].forEach((t, idx) => {
        playTone(ctx, 220 + idx * 90, t, 0.16, 'sawtooth', 0.12, 880)
        playNoiseBurst(ctx, t + 0.04, 0.14, 2400, 'highpass', 0.09)
      })
      schedule(2850, () => {
        playTone(ctx, 110, 0, 0.65, 'square', 0.09, 55)
        playTone(ctx, 659.25, 0.55, 0.55, 'triangle', 0.13)
      })
      break
    }
    case 15: {
      // Nikko: Nahida Dendro magical harp & chimes
      const harp = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98]
      harp.forEach((f, i) => playTone(ctx, f, 0.08 + i * 0.24, 0.65, 'sine', 0.12))
      ;[587.33, 880, 1174.66].forEach((f) => playTone(ctx, f, 2.0, 1.1, 'triangle', 0.08))
      break
    }
    case 17: {
      // Grendy: CRT power-on hum -> static crackle -> tune-in lock -> Windows 3.1 chime
      playTone(ctx, 180, 0.04, 0.06, 'square', 0.08, 70)
      playTone(ctx, 60, 0.1, 0.35, 'sine', 0.07, 62)
      schedule(450, () => {
        playTone(ctx, 1240, 0, 0.12, 'sine', 0.09, 280)
        playNoiseBurst(ctx, 0.12, 0.68, 1750, 'bandpass', 0.12)
      })
      schedule(1250, () => {
        playTone(ctx, 196, 0, 0.75, 'sine', 0.08, 220)
        playNoiseBurst(ctx, 0, 0.35, 1100, 'lowpass', 0.07)
      })
      schedule(2550, () => {
        const win31Chord = [261.63, 329.63, 392.0, 523.25, 659.25]
        win31Chord.forEach((f, i) => playTone(ctx, f, i * 0.09, 0.75, 'triangle', 0.11))
      })
      schedule(3200, () => {
        playTone(ctx, 220, 0, 0.38, 'sine', 0.09, 660)
      })
      break
    }
    case 18: {
      // Habib: Solar hum -> warning alarm (1.05s) -> blackhole suction (1.75s) -> SUPERNOVA EXPLOSION (3.65s)
      playTone(ctx, 64, 0.05, 1.0, 'sine', 0.09, 72)
      ;[1.05, 1.3, 1.55].forEach((t) => playTone(ctx, 880, t, 0.14, 'square', 0.08, 660))
      schedule(1750, () => {
        playTone(ctx, 48, 0, 1.85, 'sawtooth', 0.13, 28)
        playTone(ctx, 96, 0.05, 1.8, 'sine', 0.14, 440)
        playNoiseBurst(ctx, 0.1, 1.7, 360, 'lowpass', 0.11)
      })
      schedule(3650, () => {
        playExplosionSfx(1.25)
      })
      break
    }
    case 20: {
      // Indi: Soft garden chime (0-2.3s) -> sudden power-cut click (2.3s) -> Windows shutdown sweep (2.65s)
      const floralNotes = [523.25, 659.25, 783.99, 1046.5, 987.77]
      floralNotes.forEach((f, i) => playTone(ctx, f, 0.08 + i * 0.3, 0.45, 'sine', 0.11))
      schedule(2300, () => {
        playTone(ctx, 180, 0, 0.08, 'square', 0.08, 42)
      })
      schedule(2650, () => {
        const shutdownChime = [659.25, 523.25, 392.0]
        shutdownChime.forEach((f, i) => playTone(ctx, f, i * 0.24, 0.42, 'sine', 0.12))
      })
      schedule(4450, () => {
        playTone(ctx, 260, 0, 0.65, 'sine', 0.12, 36)
      })
      break
    }
    case 24: {
      // Lukluul: Rose petals romantic waltz harp + bloom chord
      const waltz = [349.23, 440, 523.25, 659.25, 587.33, 698.46, 880, 1046.5]
      waltz.forEach((f, i) => playTone(ctx, f, 0.08 + i * 0.21, 0.58, 'sine', 0.12))
      schedule(1820, () => {
        ;[523.25, 659.25, 783.99, 1046.5].forEach((f) =>
          playTone(ctx, f, 0, 1.05, 'triangle', 0.11),
        )
      })
      break
    }
    case 26: {
      // Melda: Rose Ridge ascent — trailhead strike -> mountain wind -> cloud breakthrough -> summit chord
      playTone(ctx, 220, 0.42, 0.14, 'triangle', 0.11, 110)
      playNoiseBurst(ctx, 0.42, 0.18, 1400, 'bandpass', 0.09)
      ;[329.63, 392.0, 493.88, 587.33].forEach((f, i) =>
        playTone(ctx, f, 1.5 + i * 0.48, 0.75, 'sine', 0.09),
      )
      schedule(3300, () => {
        playNoiseBurst(ctx, 0, 1.45, 520, 'lowpass', 0.08)
        playTone(ctx, 261.63, 0.2, 1.2, 'triangle', 0.08, 392.0)
      })
      schedule(5050, () => {
        playTone(ctx, 659.25, 0, 0.45, 'triangle', 0.12)
        playTone(ctx, 783.99, 0.14, 0.55, 'sine', 0.11)
      })
      schedule(6100, () => {
        ;[392.0, 493.88, 587.33, 783.99, 987.77].forEach((f, i) =>
          playTone(ctx, f, i * 0.06, 0.9, 'sine', 0.11),
        )
      })
      break
    }
    case 27: {
      // Mubarok: Masterball wobble ticks -> burst explosion + catch fanfare
      ;[0.35, 1.05, 1.75].forEach((t) => {
        playTone(ctx, 320, t, 0.12, 'triangle', 0.13, 520)
      })
      schedule(2350, () => {
        playExplosionSfx(0.85)
        const fanfare = [523.25, 659.25, 783.99, 1046.5]
        fanfare.forEach((f, i) => playTone(ctx, f, i * 0.13, 0.42, 'triangle', 0.14))
      })
      break
    }
    case 28: {
      // Nazna: Sunflower stem grow notes -> sunny golden bloom chord
      const growNotes = [261.63, 329.63, 392.0, 493.88, 523.25]
      growNotes.forEach((f, i) => playTone(ctx, f, 0.08 + i * 0.2, 0.42, 'triangle', 0.12))
      schedule(1150, () => {
        ;[523.25, 659.25, 783.99, 1174.66].forEach((f, i) =>
          playTone(ctx, f, i * 0.08, 1.25, 'sine', 0.12),
        )
        playTone(ctx, 1567.98, 0.35, 0.9, 'sine', 0.09)
      })
      break
    }
    case 32: {
      // Raihaan: Putar musik dari folder asset spesial Raihaan (final.mp3)
      const audio = new Audio(raihaanMusic)
      audio.volume = 0.85
      activeAudioEl = audio
      void audio.play().catch(() => {})
      break
    }
    case 36: {
      // Wibian: Storm wind rumble -> stepped electric leader zaps -> massive thunderbolt strike
      playNoiseBurst(ctx, 0.05, 1.0, 320, 'lowpass', 0.09)
      playTone(ctx, 58, 0.05, 1.1, 'sine', 0.08, 46)
      ;[0.95, 1.22, 1.48, 1.74, 2.0, 2.18].forEach((t, idx) => {
        playTone(ctx, 260 + idx * 110, t, 0.11, 'sawtooth', 0.08 + idx * 0.012, 760 + idx * 140)
        playNoiseBurst(ctx, t, 0.09, 2600 + idx * 350, 'bandpass', 0.08 + idx * 0.01)
      })
      schedule(2350, () => {
        playExplosionSfx(1.35)
        playTone(ctx, 72, 0.02, 1.35, 'sawtooth', 0.18, 24)
        playNoiseBurst(ctx, 0.02, 0.55, 3400, 'highpass', 0.16)
      })
      break
    }
  }
}
