import { useEffect, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>
}

let installPrompt: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt = event as InstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    installPrompt = null
    notify()
  })
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const media = window.matchMedia?.('(display-mode: standalone)').matches
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  return Boolean(media || iosStandalone)
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

export interface PwaState {
  canInstall: boolean
  installed: boolean
  controlled: boolean
  online: boolean
  ios: boolean
}

function snapshot(): PwaState {
  return {
    canInstall: Boolean(installPrompt),
    installed: isStandalone(),
    controlled: typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller),
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    ios: isIos(),
  }
}

export function usePwaState(): PwaState {
  const [state, setState] = useState<PwaState>(snapshot)

  useEffect(() => {
    const update = () => setState(snapshot())
    listeners.add(update)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    const sw = navigator.serviceWorker
    sw?.addEventListener?.('controllerchange', update)
    const media = window.matchMedia?.('(display-mode: standalone)')
    media?.addEventListener?.('change', update)
    return () => {
      listeners.delete(update)
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
      sw?.removeEventListener?.('controllerchange', update)
      media?.removeEventListener?.('change', update)
    }
  }, [])

  return state
}

export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!installPrompt) return 'unavailable'
  await installPrompt.prompt()
  const choice = await installPrompt.userChoice
  installPrompt = null
  notify()
  return choice.outcome
}

export interface StorageInfo {
  usage: number
  quota: number
  persisted: boolean
}

export async function getStorageInfo(): Promise<StorageInfo> {
  let usage = 0
  let quota = 0
  let persisted = false
  try {
    const estimate = await navigator.storage?.estimate?.()
    usage = estimate?.usage ?? 0
    quota = estimate?.quota ?? 0
  } catch {
    // 浏览器不支持时保持默认值
  }
  try {
    persisted = (await navigator.storage?.persisted?.()) ?? false
  } catch {
    // 忽略
  }
  return { usage, quota, persisted }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

export async function checkForUpdate(): Promise<'updated' | 'none' | 'unsupported'> {
  if (!('serviceWorker' in navigator)) return 'unsupported'
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) return 'unsupported'

  let found = false
  const onFound = () => {
    found = true
  }
  registration.addEventListener('updatefound', onFound)
  try {
    await registration.update()
    await new Promise((resolve) => window.setTimeout(resolve, 1200))
  } catch {
    // 网络失败时按无更新处理
  } finally {
    registration.removeEventListener('updatefound', onFound)
  }
  return found ? 'updated' : 'none'
}
