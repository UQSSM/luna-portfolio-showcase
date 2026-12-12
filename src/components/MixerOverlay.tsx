import {
  createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState,
  type KeyboardEvent, type PointerEvent, type ReactNode,
} from 'react'
import { AudioLines, Hourglass, Layers3, Music2, Plus, X } from 'lucide-react'
import { useI18n } from '../i18n'
import { playerMessages as p } from '../i18n/messages/player'
import { sheetMessages as messages } from '../i18n/messages/sheet'
import { shell } from '../i18n/messages/shell'
import { SoundMixer } from '../sounds/SoundMixer'
import { SleepTimer } from '../sounds/player-controls'
import './MixerOverlay.css'

const SoundLibrary = lazy(() => import('../sounds/SoundLibrary').then(({ SoundLibrary }) => ({ default: SoundLibrary })))
const MixManager = lazy(() => import('../sounds/MixManager').then(({ MixManager }) => ({ default: MixManager })))

export const mixerDialogId = 'global-mixer'

const sections = [
  { id: 'tracks', Icon: Music2 },
  { id: 'library', Icon: Plus },
  { id: 'mixes', Icon: Layers3 },
  { id: 'timer', Icon: Hourglass },
] as const

export type MixerSection = typeof sections[number]['id']

const MixerContext = createContext<{
  section: MixerSection | null
  openMixer(section?: MixerSection, trigger?: HTMLElement): void
  closeMixer(): void
} | null>(null)

export function MixerOverlayProvider({ children }: { children: ReactNode }) {
  const [section, setSection] = useState<MixerSection | null>(null)
  const trigger = useRef<HTMLElement | null>(null)

  const openMixer = useCallback((next: MixerSection = 'tracks', opener?: HTMLElement) => {
    if (section === null) {
      trigger.current = opener ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    }
    setSection(next)
  }, [section])
  const closeMixer = useCallback(() => setSection(null), [])
  const restoreFocus = useCallback(() => {
    const element = trigger.current
    trigger.current = null
    if (element?.isConnected && element !== document.body) {
      element.focus({ preventScroll: true })
    } else {
      document.getElementById('main-content')?.focus({ preventScroll: true })
    }
  }, [])

  return (
    <MixerContext.Provider value={{ section, openMixer, closeMixer }}>
      {children}
      <MixerOverlay restoreFocus={restoreFocus} />
    </MixerContext.Provider>
  )
}

export function useMixerOverlay() {
  const context = useContext(MixerContext)
  if (!context) throw new Error('useMixerOverlay must be used within MixerOverlayProvider')
  return context
}

function MixerOverlay({ restoreFocus }: { restoreFocus: () => void }) {
  const { section, openMixer, closeMixer } = useMixerOverlay()
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const tabs = useRef<Partial<Record<MixerSection, HTMLButtonElement>>>({})
  const backdropPress = useRef(false)
  const drag = useRef<{ pointerId: number; y: number; time: number } | null>(null)
  const isOpen = section !== null

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (!isOpen) {
      if (element.open) {
        if (typeof element.close === 'function') element.close()
        else element.open = false
        restoreFocus()
      }
      return
    }

    if (!element.open) {
      if (typeof element.showModal === 'function') element.showModal()
      else element.open = true
      closeButton.current?.focus({ preventScroll: true })
    }

    const viewport = window.visualViewport
    if (!viewport) return
    function updateViewport() {
      if (!viewport || !element) return
      const inset = viewport.scale === 1
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0
      element.style.setProperty('--mixer-keyboard-inset', `${inset}px`)
    }

    updateViewport()
    viewport.addEventListener('resize', updateViewport)
    viewport.addEventListener('scroll', updateViewport)
    return () => {
      viewport.removeEventListener('resize', updateViewport)
      viewport.removeEventListener('scroll', updateViewport)
      element.style.removeProperty('--mixer-keyboard-inset')
    }
  }, [isOpen, restoreFocus])

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [section])

  function selectTab(next: MixerSection) {
    openMixer(next)
    tabs.current[next]?.focus({ preventScroll: true })
  }

  function navigateTabs(event: KeyboardEvent<HTMLDivElement>) {
    if (section === null) return
    const index = sections.findIndex(({ id }) => id === section)
    let next: number
    switch (event.key) {
      case 'ArrowLeft': next = (index + sections.length - 1) % sections.length; break
      case 'ArrowRight': next = (index + 1) % sections.length; break
      case 'Home': next = 0; break
      case 'End': next = sections.length - 1; break
      default: return
    }
    event.preventDefault()
    selectTab(sections[next].id)
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return
    drag.current = { pointerId: event.pointerId, y: event.clientY, time: event.timeStamp }
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dialog.current?.setAttribute('data-dragging', '')
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start || start.pointerId !== event.pointerId) return
    dialog.current?.style.setProperty('--mixer-drag', `${Math.max(0, event.clientY - start.y)}px`)
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const start = drag.current
    if (!start || start.pointerId !== event.pointerId) return
    drag.current = null
    dialog.current?.removeAttribute('data-dragging')
    dialog.current?.style.removeProperty('--mixer-drag')

    const distance = event.clientY - start.y
    const elapsed = Math.max(1, event.timeStamp - start.time)
    if (!cancelled && (distance > 104 || (distance > 36 && distance / elapsed > .6))) closeMixer()
  }

  return (
    <dialog
      id={mixerDialogId}
      className="mixer-overlay"
      ref={dialog}
      aria-labelledby="global-mixer-title"
      onCancel={event => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        closeMixer()
      }}
      onClose={event => {
        if (event.target !== event.currentTarget || event.currentTarget.open || !isOpen) return
        closeMixer()
        restoreFocus()
      }}
      onPointerDown={event => { backdropPress.current = event.target === event.currentTarget }}
      onClick={event => {
        if (backdropPress.current && event.target === event.currentTarget) closeMixer()
        backdropPress.current = false
      }}
    >
      {isOpen && (
        <>
          <header className="mixer-overlay__header">
            <div
              className="mixer-overlay__grip"
              aria-hidden="true"
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={finishDrag}
              onPointerCancel={event => finishDrag(event, true)}
              onLostPointerCapture={event => finishDrag(event, true)}
            />
            <div className="mixer-overlay__heading">
              <span className="mix-glyph" aria-hidden="true"><AudioLines size={20} /></span>
              <h2 id="global-mixer-title">{t(p.mixer)}</h2>
              <button ref={closeButton} className="mix-icon-button" type="button" aria-label={t(messages.close)} onClick={closeMixer}>
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="mixer-overlay__tabs" role="tablist" aria-label={t(messages.tabs)} onKeyDown={navigateTabs}>
              {sections.map(({ id, Icon }) => (
                <button
                  key={id}
                  id={`mixer-tab-${id}`}
                  aria-controls={`mixer-panel-${id}`}
                  aria-selected={section === id}
                  role="tab"
                  tabIndex={section === id ? 0 : -1}
                  type="button"
                  ref={element => { if (element) tabs.current[id] = element }}
                  onClick={() => openMixer(id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{t(messages[id])}</span>
                </button>
              ))}
            </div>
          </header>
          <div className="mixer-overlay__scroll" ref={scroller}>
            <Suspense fallback={<p className="route-loading" role="status">{t(shell.loading)}</p>}>
              {sections.map(({ id }) => (
                <div key={id} role="tabpanel" id={`mixer-panel-${id}`} aria-labelledby={`mixer-tab-${id}`} hidden={section !== id}>
                  {section === id && id === 'tracks' && <SoundMixer embedded onBrowse={() => selectTab('library')} />}
                  {section === id && id === 'library' && <SoundLibrary compact />}
                  {section === id && id === 'mixes' && <MixManager compact />}
                  {section === id && id === 'timer' && <SleepTimer inPopover />}
                </div>
              ))}
            </Suspense>
          </div>
        </>
      )}
    </dialog>
  )
}
