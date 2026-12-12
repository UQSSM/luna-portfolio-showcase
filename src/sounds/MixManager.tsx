import { useId, useState, type ReactNode } from 'react'
import { AudioLines, ChevronDown, Heart, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { getSound, useAudio } from '../audio'
import { useLunaData, type MixTrack, type SavedMix } from '../data'
import { useI18n } from '../i18n'
import { playerMessages as p } from '../i18n/messages/player'
import { soundLibraryMessages as l } from '../i18n/messages/soundLibrary'
import { soundsMessages as m } from '../i18n/messages/sounds'
import { DeleteMixDialog, MixEditor } from './MixEditor'
import { useSoundLabels } from './i18n'
import { OFFICIAL_MIXES, getOfficialMix } from './presets'
import { getRelaxPreset } from './relaxPresets'
import { latestMixes } from './latestMixes'
import './library.css'

export function MixManager({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n()
  const labels = useSoundLabels()
  const headingId = useId()
  const [editor, setEditor] = useState<{ tracks: MixTrack[]; existing?: SavedMix }>()
  const [deletion, setDeletion] = useState<SavedMix>()
  const [notice, setNotice] = useState<'saved' | 'favorite-error' | null>(null)
  const { settings, savedMixes, toggleMixFavorite } = useLunaData()
  const audio = useAudio()
  const recentMixes = latestMixes(settings.audio.recentMixes)
  const favorites = savedMixes.filter((mix) => mix.favorite)
  const otherMixes = savedMixes.filter((mix) => !mix.favorite)

  function openSave() {
    setNotice(null)
    const tracks = audio.tracks.map(({ id, volume, muted }) => ({ id, volume, muted }))
    if (tracks.length) setEditor({ tracks })
  }

  async function toggleFavorite(id: string) {
    setNotice(null)
    try {
      await toggleMixFavorite(id)
    } catch {
      setNotice('favorite-error')
    }
  }

  function mixCard(mix: SavedMix) {
    return (
      <MixEntry key={mix.id} name={mix.name} tracks={mix.tracks}
        onLoad={() => void audio.loadMix(mix.tracks, { id: mix.id, name: mix.name })}>
        <button className="mix-icon-button" type="button"
          aria-label={t(mix.favorite ? l.mixFavoriteRemove : l.mixFavoriteAdd, { name: mix.name })}
          aria-pressed={Boolean(mix.favorite)} onClick={() => void toggleFavorite(mix.id)}>
          <Heart size={17} fill={mix.favorite ? 'currentColor' : 'none'} />
        </button>
        <button className="mix-icon-button" type="button" aria-label={t(m.editNamed, { name: mix.name })}
          title={t(m.editNamed, { name: mix.name })}
          onClick={() => { setNotice(null); setEditor({ tracks: mix.tracks, existing: mix }) }}>
          <Pencil size={16} />
        </button>
        <button className="mix-icon-button" type="button" aria-label={t(m.deleteNamed, { name: mix.name })}
          title={t(m.deleteNamed, { name: mix.name })}
          onClick={() => { setNotice(null); setDeletion(mix) }}>
          <Trash2 size={16} />
        </button>
      </MixEntry>
    )
  }

  return (
    <>
      <div className={compact ? 'sound-mix-workspace sound-mix-workspace--compact' : 'sound-mix-workspace'}>
        <section className="sound-combinations" aria-labelledby={`${headingId}-official`}>
          <div className="sounds-section-heading"><h2 id={`${headingId}-official`}>{t(m.presets)}</h2></div>
          <ul className="sound-presets">
            {OFFICIAL_MIXES.map((preset) => {
              const name = t(preset.title)
              return (
                <li key={preset.id} className="sound-presets__card">
                  <div className="sound-presets__cover">
                    <img src={import.meta.env.BASE_URL + 'art/' + preset.artwork} alt="" loading="lazy" />
                    <div className="sound-presets__body">
                      <span>{labels.category(preset.category)} · {t(m.presetTag)}</span>
                      <h3>{name}</h3>
                    </div>
                    <button className="sound-round-button sound-presets__play" type="button"
                      aria-label={t(m.playMix, { name })}
                      onClick={() => void audio.loadMix(preset.tracks, { id: preset.id, presetId: preset.id })}>
                      <Play size={17} fill="currentColor" />
                    </button>
                  </div>
                  <MixTracks name={name} tracks={preset.tracks} />
                </li>
              )
            })}
          </ul>
        </section>
        <section className="sound-combinations" aria-labelledby={`${headingId}-saved`}>
          <div className="sounds-section-heading">
            <h2 id={`${headingId}-saved`}>{t(m.saved)}</h2>
            {audio.tracks.length > 0 && (
              <button className="button button--secondary" type="button" onClick={openSave}>
                <Plus size={16} aria-hidden="true" />{t(m.saveCurrent)}
              </button>
            )}
          </div>
          {notice === 'saved' && <p className="sound-saved" role="status">{t(m.saveDone)}</p>}
          {notice === 'favorite-error' && <p role="alert" className="sound-error">{t(m.favoriteError)}</p>}
          {savedMixes.length === 0 && <p className="sound-saved-empty">{t(m.savedEmpty)}</p>}
          {favorites.length > 0 && (
            <div className="sound-saved-group">
              <h3>{t(l.favoriteMixes)}</h3>
              <ul className="sound-saved-list">{favorites.map(mixCard)}</ul>
            </div>
          )}
          {otherMixes.length > 0 && (
            <div className="sound-saved-group">
              <h3>{t(l.savedMixes)}</h3>
              <ul className="sound-saved-list">{otherMixes.map(mixCard)}</ul>
            </div>
          )}
        </section>
        {recentMixes.length > 0 && (
          <section className="sound-combinations" aria-labelledby={`${headingId}-recent`}>
            <div className="sounds-section-heading"><h2 id={`${headingId}-recent`}>{t(l.recentMixes)}</h2></div>
            <ul className="sound-saved-list sound-saved-list--recent">
              {recentMixes.map((mix, index) => {
                const preset = getOfficialMix(mix.presetId) ?? getRelaxPreset(mix.presetId)
                const singleSound = mix.tracks.length === 1 ? getSound(mix.tracks[0].id) : undefined
                const name = preset ? t(preset.title) : mix.name ?? (singleSound ? labels.title(singleSound.id) : t(p.mix))
                return (
                  <MixEntry key={`${mix.usedAt}-${index}`} name={name} tracks={mix.tracks} recent
                    onLoad={() => void audio.loadMix(mix.tracks, {
                      id: mix.presetId, name: mix.name, presetId: mix.presetId,
                    })} />
                )
              })}
            </ul>
          </section>
        )}
      </div>
      {editor && <MixEditor initialTracks={editor.tracks} existing={editor.existing}
        onClose={() => setEditor(undefined)} onSaved={() => { setEditor(undefined); setNotice('saved') }} />}
      {deletion && <DeleteMixDialog mix={deletion} onClose={() => setDeletion(undefined)} />}
    </>
  )
}

function MixEntry({ name, tracks, onLoad, recent, children }: {
  name: string
  tracks: readonly MixTrack[]
  onLoad: () => void
  recent?: boolean
  children?: ReactNode
}) {
  const { t } = useI18n()
  const available = tracks.filter(({ id }) => getSound(id)).length
  return (
    <li className="surface sound-saved-list__item">
      <span className="mix-glyph" aria-hidden="true"><AudioLines size={18} /></span>
      <div className="sound-saved-list__name">
        {recent ? <h3>{name}</h3> : <h4>{name}</h4>}
        <span>{t(p.trackCount, { count: tracks.length })}</span>
      </div>
      <div className="sound-saved-list__actions">
        <button className="mix-icon-button mix-icon-button--accent" type="button"
          aria-label={t(recent ? l.playRecent : m.playMix, { name })}
          title={t(available ? (recent ? l.playRecent : m.playMix) : l.noPlayable, { name })}
          disabled={!available}
          onClick={onLoad}>
          <Play size={16} fill="currentColor" />
        </button>
        {children}
      </div>
      <MixTracks name={name} tracks={tracks} />
      {available < tracks.length && (
        <p className="sound-saved-list__warning">{t(available ? l.missingTracks : l.noPlayable)}</p>
      )}
    </li>
  )
}

function MixTracks({ name, tracks }: { name: string; tracks: readonly MixTrack[] }) {
  const { t, formatPercent } = useI18n()
  const labels = useSoundLabels()
  return (
    <details className="mix-track-details">
      <summary aria-label={t(l.viewTracksNamed, { name })}>
        <ChevronDown size={16} aria-hidden="true" />{t(l.viewTracks)}
      </summary>
      <ul>
        {tracks.map((track) => {
          const sound = getSound(track.id)
          return (
            <li key={track.id}>
              <span>{sound ? labels.title(sound.id) : t(l.missingTrack, { id: track.id })}</span>
              <span>{track.muted ? t(l.muted) : formatPercent(track.volume)}</span>
            </li>
          )
        })}
      </ul>
    </details>
  )
}
