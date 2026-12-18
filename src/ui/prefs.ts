// 跨序章教学与正式三层攀登统一的战速与减弱动态偏好读写。
const SPEED_KEY = 'mage-path.quick'
const LEGACY_ACADEMY_KEY = 'academy.speed'
const REDUCED_KEY = 'mage-path.reduced'
const AUTO_READ_KEY = 'mage-path.auto-read'

export function getAutoSlowRead(): boolean {
  try {
    return localStorage.getItem(AUTO_READ_KEY) === '1'
  } catch {
    return false
  }
}

export function setAutoSlowRead(on: boolean): void {
  try {
    localStorage.setItem(AUTO_READ_KEY, on ? '1' : '0')
  } catch {}
}

export function getBattleFast(): boolean {
  try {
    const saved = localStorage.getItem(SPEED_KEY)
    if (saved === '1') return true
    if (saved === '0') return false
    return sessionStorage.getItem(LEGACY_ACADEMY_KEY) === '2'
  } catch {
    return false
  }
}

export function setBattleFast(fast: boolean): void {
  try {
    localStorage.setItem(SPEED_KEY, fast ? '1' : '0')
    sessionStorage.setItem(LEGACY_ACADEMY_KEY, fast ? '2' : '1')
  } catch {}
}

function syncReducedAttr(reduced: boolean) {
  try {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.dataset.reducedMotion = reduced ? '1' : '0'
    }
  } catch {}
}

export function isReducedMotion(): boolean {
  let reduced = false
  try {
    const saved = localStorage.getItem(REDUCED_KEY)
    if (saved === '1') reduced = true
    else if (saved === '0') reduced = false
    else reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  } catch {
    reduced = false
  }
  syncReducedAttr(reduced)
  return reduced
}

export function setReducedMotion(reduced: boolean): void {
  try {
    localStorage.setItem(REDUCED_KEY, reduced ? '1' : '0')
  } catch {}
  syncReducedAttr(reduced)
}

isReducedMotion()
