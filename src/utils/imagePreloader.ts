import { students } from '@/data/classData'
import { isLowEndDevice } from '@/utils/deviceCapabilities'

const galleryAssets = import.meta.glob<string>(
  '../assets/{Gallery,background}/*.{png,jpg,jpeg,webp}',
  { eager: true, import: 'default' },
)

let started = false

function preloadSingle(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      img.onload = null
      img.onerror = null
      resolve()
    }
    img.onerror = () => {
      img.onload = null
      img.onerror = null
      resolve()
    }
    img.src = url
  })
}

/**
 * Preload semua foto siswa & galeri secara bertahap di background
 * agar gambar langsung muncul tanpa menunggu lazy-load saat halaman/kartu dibuka.
 */
export function startBackgroundImagePreload(): void {
  if (started || typeof window === 'undefined') return
  started = true

  // Hemat RAM pada perangkat low-end (mis. laptop/HP RAM 1–2 GB): biarkan browser lazy-load sesuai kebutuhan
  if (isLowEndDevice()) return

  const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return

  const urls = Array.from(
    new Set<string>([
      ...students.map((s) => s.photo).filter(Boolean),
      ...Object.values(galleryAssets).filter(Boolean),
    ]),
  )
  if (urls.length === 0) return

  const runQueue = () => {
    const concurrency = isLowEndDevice() ? 2 : 4
    let index = 0

    const next = async () => {
      while (index < urls.length) {
        const url = urls[index++]
        if (url) await preloadSingle(url)
      }
    }

    for (let i = 0; i < Math.min(concurrency, urls.length); i++) {
      void next()
    }
  }

  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
  if (idle) {
    idle(runQueue, { timeout: 1200 })
  } else {
    window.setTimeout(runQueue, 400)
  }
}
