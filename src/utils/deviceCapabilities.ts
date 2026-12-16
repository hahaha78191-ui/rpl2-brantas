let cachedLowEnd: boolean | null = null

export function isLowEndDevice(): boolean {
  if (cachedLowEnd !== null) return cachedLowEnd
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false

  const nav = navigator as Navigator & {
    deviceMemory?: number
    connection?: {
      saveData?: boolean
      effectiveType?: string
    }
  }
  const lowMemory = typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2
  const lowCores =
    typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2
  const dataSaver = nav.connection?.saveData === true
  const slowConnection =
    nav.connection?.effectiveType === 'slow-2g' || nav.connection?.effectiveType === '2g'
  const mobileDevice =
    window.matchMedia?.('(max-width: 700px), (pointer: coarse)').matches ?? false
  const reducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  cachedLowEnd =
    lowMemory || lowCores || dataSaver || slowConnection || mobileDevice || reducedMotion
  if (cachedLowEnd && typeof document !== 'undefined') {
    document.documentElement.dataset.lowEnd = 'true'
  }
  return cachedLowEnd
}
