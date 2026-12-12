import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

type InstallChoice = { outcome: 'accepted' | 'dismissed' }
type InstallPrompt = Event & {
  prompt(): Promise<InstallChoice | void>
  userChoice: Promise<InstallChoice>
}

type UpdateState = 'idle' | 'waiting' | 'reload'
type PwaState = {
  installed: boolean
  canInstall: boolean
  installing: boolean
  installFailed: boolean
  install(): Promise<void>
  updateVisible: boolean
  updating: boolean
  updateFailed: boolean
  updateBlocked: boolean
  setUpdateBlocked(blocked: boolean): void
  applyUpdate(): void
  dismissUpdate(): void
}

const PwaContext = createContext<PwaState | null>(null)
const standaloneQuery = '(display-mode: standalone)'

function isStandalone() {
  return window.matchMedia?.(standaloneQuery).matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function PwaProvider({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(isStandalone)
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(null)
  const [installing, setInstalling] = useState(false)
  const [installFailed, setInstallFailed] = useState(false)
  const [update, setUpdate] = useState<UpdateState>('idle')
  const [updateHidden, setUpdateHidden] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [updateFailed, setUpdateFailed] = useState(false)
  const [updateBlocked, setUpdateBlocked] = useState(false)
  const blocked = useRef(false)
  const registration = useRef<ServiceWorkerRegistration | null>(null)
  const activationTimer = useRef<number | undefined>(undefined)

  useLayoutEffect(() => {
    blocked.current = updateBlocked
  }, [updateBlocked])

  useEffect(() => {
    const listeners = new AbortController()
    const options = { signal: listeners.signal }
    const displayMode = window.matchMedia?.(standaloneQuery)

    displayMode?.addEventListener?.('change', () => {
      if (isStandalone()) setInstalled(true)
    }, options)
    window.addEventListener('appinstalled', () => {
      setInstalled(true)
      setInstallPrompt(null)
    }, options)
    window.addEventListener('beforeinstallprompt', (event) => {
      const prompt = event as InstallPrompt
      if (typeof prompt.prompt !== 'function') return
      event.preventDefault()
      setInstallFailed(false)
      setInstallPrompt(prompt)
    }, options)

    if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator)) {
      return () => listeners.abort()
    }

    const workers = navigator.serviceWorker
    let controlled = Boolean(workers.controller)
    let lastChecked = 0
    const checkForUpdate = () => {
      if (!registration.current || !navigator.onLine || document.visibilityState === 'hidden') return
      const now = Date.now()
      if (now - lastChecked < 60_000) return
      lastChecked = now
      void registration.current.update().catch(() => {})
    }

    workers.addEventListener('controllerchange', () => {
      if (!workers.controller) return
      if (activationTimer.current !== undefined) {
        window.clearTimeout(activationTimer.current)
        activationTimer.current = undefined
        setUpdating(false)
        if (!blocked.current) {
          window.location.reload()
          return
        }
      }
      if (controlled) {
        setUpdate('reload')
        setUpdateHidden(false)
        setUpdateFailed(false)
      }
      controlled = true
    }, options)

    window.addEventListener('online', checkForUpdate, options)
    window.addEventListener('focus', checkForUpdate, options)
    document.addEventListener('visibilitychange', checkForUpdate, options)

    void workers.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' }).then((workerRegistration) => {
      if (listeners.signal.aborted) return
      registration.current = workerRegistration
      const offerUpdate = () => {
        if (!workers.controller) return
        setUpdate('waiting')
        setUpdateHidden(false)
        setUpdateFailed(false)
      }
      const observeInstall = () => {
        const worker = workerRegistration.installing
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') offerUpdate()
        }, options)
      }
      if (workerRegistration.waiting) offerUpdate()
      observeInstall()
      workerRegistration.addEventListener('updatefound', observeInstall, options)
    }).catch(() => {
      // The web app remains available when offline caching is unavailable.
    })

    return () => {
      listeners.abort()
      window.clearTimeout(activationTimer.current)
      activationTimer.current = undefined
      registration.current = null
    }
  }, [])

  async function install() {
    if (!installPrompt || installing) return
    setInstalling(true)
    setInstallPrompt(null)
    try {
      const choice = await installPrompt.prompt() ?? await installPrompt.userChoice
      if (choice.outcome === 'accepted') setInstalled(true)
    } catch {
      setInstallFailed(true)
    } finally {
      setInstalling(false)
    }
  }

  function applyUpdate() {
    if (blocked.current) return
    if (update === 'reload') {
      window.location.reload()
      return
    }
    const worker = registration.current?.waiting
    if (!worker) {
      setUpdateFailed(true)
      return
    }

    setUpdating(true)
    setUpdateFailed(false)
    activationTimer.current = window.setTimeout(() => {
      activationTimer.current = undefined
      setUpdating(false)
      setUpdateFailed(true)
    }, 15_000)
    try {
      worker.postMessage({ type: 'LUNA_ACTIVATE_UPDATE' })
    } catch {
      window.clearTimeout(activationTimer.current)
      activationTimer.current = undefined
      setUpdating(false)
      setUpdateFailed(true)
    }
  }

  return (
    <PwaContext.Provider value={{
      installed,
      canInstall: installPrompt !== null || installing,
      installing,
      installFailed,
      install,
      updateVisible: update !== 'idle' && !updateHidden,
      updating,
      updateFailed,
      updateBlocked,
      setUpdateBlocked,
      applyUpdate,
      dismissUpdate: () => setUpdateHidden(true),
    }}>
      {children}
    </PwaContext.Provider>
  )
}

export function usePwaUpdateBlock(dirty: boolean) {
  const setBlocked = useContext(PwaContext)?.setUpdateBlocked
  useLayoutEffect(() => {
    setBlocked?.(dirty)
    return () => setBlocked?.(false)
  }, [dirty, setBlocked])
}

export function usePwa() {
  const state = useContext(PwaContext)
  if (!state) throw new Error('Use PWA controls inside PwaProvider.')
  return state
}
