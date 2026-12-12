import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Plus, Volume2, VolumeX, X } from 'lucide-react'
import { getSound, MAX_TRACKS, SOUNDS } from '../audio'
import { MAX_SAVED_MIXES, useLunaData, type MixTrack, type SavedMix } from '../data'
import { useI18n } from '../i18n'
import { playerMessages as p } from '../i18n/messages/player'
import { soundLibraryMessages as l } from '../i18n/messages/soundLibrary'
import { soundsMessages as m } from '../i18n/messages/sounds'
import { useSoundLabels } from './i18n'
import { VolumeSlider } from './player-controls'

function MixDialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const { t } = useI18n()
  const id = useId()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.open = true
    return () => {
      if (typeof dialog.close === 'function') dialog.close()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="mix-dialog"
      aria-labelledby={id}
      onCancel={(event) => { event.preventDefault(); onClose() }}
    >
      <header className="mix-dialog__heading">
        <h2 id={id}>{title}</h2>
        <button className="mix-icon-button" type="button" aria-label={t(m.cancel)} onClick={onClose}>
          <X size={19} />
        </button>
      </header>
      {children}
    </dialog>
  )
}

export function MixEditor({ initialTracks, existing, onClose, onSaved }: {
  initialTracks: MixTrack[]
  existing?: SavedMix
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useI18n()
  const labels = useSoundLabels()
  const { savedMixes, saveMix } = useLunaData()
  const [name, setName] = useState(existing?.name ?? '')
  const [overwrite, setOverwrite] = useState(existing?.id ?? '')
  const [tracks, setTracks] = useState(initialTracks)
  const [selected, setSelected] = useState('')
  const [error, setError] = useState<'name' | 'save' | null>(null)
  const [pending, setPending] = useState(false)
  const limitReached = savedMixes.length >= MAX_SAVED_MIXES
  const unusedTracks = SOUNDS.filter(({ id }) => !tracks.some((track) => track.id === id))
  const selectedSound = getSound(selected)
  const hasMissingTrack = tracks.some(({ id }) => !getSound(id))

  function changeTrack(id: string, patch: Partial<MixTrack>) {
    setTracks((current) => current.map((track) => track.id === id ? { ...track, ...patch } : track))
  }

  function addTrack() {
    const sound = unusedTracks.find(({ id }) => id === selected)
    if (!sound || tracks.length >= MAX_TRACKS) return
    setTracks((current) => [...current, { id: sound.id, volume: 0.65, muted: false }])
    setSelected('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('name')
      return
    }
    setPending(true)
    setError(null)
    try {
      await saveMix({ id: overwrite || undefined, name: trimmed, tracks })
      onSaved()
    } catch {
      setError('save')
      setPending(false)
    }
  }

  return (
    <MixDialog title={t(existing ? m.editMix : m.saveCurrent)} onClose={onClose}>
      <form className="mix-dialog__form" onSubmit={(event) => void submit(event)} noValidate>
        {!existing && savedMixes.length > 0 && (
          <label className="mix-dialog__field">
            <span>{t(m.overwriteChoice)}</span>
            <select value={overwrite} onChange={(event) => {
              const id = event.currentTarget.value
              setOverwrite(id)
              setName(savedMixes.find((mix) => mix.id === id)?.name ?? '')
              setError(null)
            }}>
              <option value="" disabled={limitReached}>{t(m.saveAsNew)}</option>
              {savedMixes.map((mix) => <option key={mix.id} value={mix.id}>{mix.name}</option>)}
            </select>
          </label>
        )}
        {limitReached && !existing && <p className="mix-dialog__hint">{t(m.limit, { count: MAX_SAVED_MIXES })}</p>}
        <label className="mix-dialog__field">
          <span>{t(m.mixName)}</span>
          <input
            type="text"
            maxLength={80}
            value={name}
            autoFocus
            required
            aria-invalid={error === 'name'}
            onChange={(event) => { setName(event.currentTarget.value); setError(null) }}
          />
        </label>
        {hasMissingTrack && <p className="mix-dialog__hint">{t(l.missingTracks)}</p>}
        <ul className="mix-dialog__tracks">
          {tracks.map((track) => {
            const sound = getSound(track.id)
            const name = sound ? labels.title(sound.id) : t(l.missingTrack, { id: track.id })
            return (
              <li key={track.id}>
                <div className="mix-dialog__track-label">
                  <span>{name}</span>
                  <button className="mix-icon-button" type="button" aria-pressed={track.muted}
                    aria-label={t(track.muted ? p.unmuteTrack : p.muteTrack, { track: name })}
                    onClick={() => changeTrack(track.id, { muted: !track.muted })}>
                    {track.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  </button>
                  <button className="mix-icon-button" type="button"
                    aria-label={t(p.removeTrack, { track: name })}
                    onClick={() => setTracks((current) => current.filter(({ id }) => id !== track.id))}>
                    <X size={17} />
                  </button>
                </div>
                <VolumeSlider compact label={t(p.volumeTrack, { track: name })} value={track.volume}
                  onChange={(volume) => changeTrack(track.id, { volume })} />
              </li>
            )
          })}
        </ul>
        {tracks.length < MAX_TRACKS && (
          <div className="mix-dialog__add">
            <label className="mix-dialog__field">
              <span>{t(m.explore)}</span>
              <select value={selected} onChange={(event) => setSelected(event.currentTarget.value)}>
                <option value="" disabled>{t(m.browse)}</option>
                {unusedTracks.map(({ id }) => <option key={id} value={id}>{labels.title(id)}</option>)}
              </select>
            </label>
            <button className="mix-icon-button" type="button" disabled={!selected}
              aria-label={t(p.addTrack, { track: selectedSound ? labels.title(selectedSound.id) : '' })}
              onClick={addTrack}><Plus size={18} /></button>
          </div>
        )}
        {error && <p role="alert" className="sound-error">{t(error === 'name' ? m.nameRequired : m.saveError)}</p>}
        <footer className="mix-dialog__actions">
          <button className="button button--quiet" type="button" onClick={onClose}>{t(m.cancel)}</button>
          <button className="button button--primary" type="submit"
            disabled={pending || !tracks.length || (limitReached && !overwrite)}>
            {t(!existing && overwrite ? m.update : m.save)}
          </button>
        </footer>
      </form>
    </MixDialog>
  )
}

export function DeleteMixDialog({ mix, onClose }: { mix: SavedMix; onClose: () => void }) {
  const { t } = useI18n()
  const { deleteMix } = useLunaData()
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function remove() {
    setPending(true)
    setFailed(false)
    try {
      await deleteMix(mix.id)
      onClose()
    } catch {
      setFailed(true)
      setPending(false)
    }
  }

  return (
    <MixDialog title={t(m.deleteTitle)} onClose={onClose}>
      <p className="mix-dialog__hint">{t(m.deleteText, { name: mix.name })}</p>
      {failed && <p role="alert" className="sound-error">{t(m.saveError)}</p>}
      <footer className="mix-dialog__actions">
        <button className="button button--quiet" type="button" onClick={onClose}>{t(m.cancel)}</button>
        <button className="button button--danger" type="button" disabled={pending} onClick={() => void remove()}>
          {t(m.delete)}
        </button>
      </footer>
    </MixDialog>
  )
}
