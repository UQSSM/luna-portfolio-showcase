import { useEffect, useId, useRef, useState } from 'react'
import { Check, Headphones, Heart, LoaderCircle, Plus, Search, Square } from 'lucide-react'
import { getSound, getSoundSource, SOUNDS, SOUND_CATEGORIES, useAudio, type SoundCategory, type SoundId, type Soundscape } from '../audio'
import { useLunaData } from '../data'
import { useI18n } from '../i18n'
import { audioOriginMessages } from '../i18n/messages/audioOrigin'
import { playerMessages as p } from '../i18n/messages/player'
import { sheetMessages as sheet } from '../i18n/messages/sheet'
import { soundLibraryMessages as l } from '../i18n/messages/soundLibrary'
import { soundsMessages as m } from '../i18n/messages/sounds'
import { useSoundLabels } from './i18n'
import { VolumeSlider } from './player-controls'
import { soundArt, trackIcons } from './visuals'
import './library.css'

type Filter = SoundCategory | 'all' | 'favorites'
const filters: readonly Filter[] = ['all', ...SOUND_CATEGORIES, 'favorites']

function searchText(value: string, language: string) {
  return value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase(language).trim()
}

export function SoundLibrary({ compact = false }: { compact?: boolean }) {
  const { language, t } = useI18n()
  const labels = useSoundLabels()
  const uniqueId = useId()
  const headingId = compact ? uniqueId : 'browse-sounds'
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [favoriteError, setFavoriteError] = useState(false)
  const { settings, updateSettings } = useLunaData()
  const audio = useAudio()
  const { stopAudition } = audio
  const auditionId = useRef<string | null>(null)
  const limitReached = audio.tracks.length >= audio.maxTracks
  const search = searchText(query, language)

  useEffect(() => () => {
    if (auditionId.current) stopAudition(auditionId.current)
  }, [stopAudition])

  const candidates = filter === 'favorites' ? [...new Set(settings.favorites)].flatMap((id) => getSound(id) ?? []) : SOUNDS
  const visible = candidates.filter((sound) => {
    const matchFilter = filter === 'favorites' || filter === 'all' || filter === sound.category
    if (!matchFilter || !search) return matchFilter
    return [labels.title(sound.id), labels.description(sound.id), labels.category(sound.category), sound.title]
      .some((value) => searchText(value, language).includes(search))
  })

  async function toggleFavorite(id: SoundId) {
    setFavoriteError(false)
    try {
      await updateSettings(({ favorites }) => ({
        favorites: favorites.includes(id)
          ? favorites.filter((favorite) => favorite !== id)
          : [...favorites, id],
      }))
    } catch {
      setFavoriteError(true)
    }
  }

  function audition(sound: Soundscape, playing: boolean) {
    if (playing && audio.auditionState.id) {
      stopAudition(audio.auditionState.id)
      return
    }
    const id = `library-${uniqueId}-${sound.id}`
    auditionId.current = id
    void audio.audition([{ id: sound.id, volume: 0.75 }], id)
  }

  return (
    <section className={compact ? 'sounds-library sounds-library--compact' : 'sounds-library'} aria-labelledby={headingId}>
      <div className="sounds-section-heading">
        <h2 id={headingId}>{t(m.explore)}</h2>
        <span>{t(p.trackCount, { count: visible.length })}</span>
      </div>
      <label className="sound-search">
        <Search size={17} aria-hidden="true" />
        <span className="sound-visually-hidden">{t(l.search)}</span>
        <input type="search" placeholder={t(l.search)} value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
      </label>
      <div className="sound-filters" aria-label={t(m.filter)} role="group">
        {filters.map((item) => (
          <button type="button" key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>
            {item === 'favorites' && <Heart size={15} aria-hidden="true" />}
            {item === 'all' || item === 'favorites' ? t(m[item]) : labels.category(item)}
          </button>
        ))}
      </div>
      {favoriteError && <p role="alert" className="sound-error">{t(m.favoriteError)}</p>}
      {limitReached && <p className="sound-library-hint" role="status">{t(m.voiceLimit, { count: audio.maxTracks })}</p>}
      {audio.owner && <p className="sound-library-hint">{t(sheet.reservedTracks)}</p>}
      {audio.auditionState.id === auditionId.current && audio.auditionState.error && (
        <p role="alert" className="sound-error">{t(audio.auditionState.error === 'unavailable' ? p.unavailable : p.playbackError)}</p>
      )}
      {visible.length > 0 && (
        <ul className="sound-grid">
          {visible.map((sound) => {
            const track = audio.tracks.find(({ id }) => id === sound.id)
            const auditionSelected = audio.auditionState.trackIds.length === 1 && audio.auditionState.trackIds[0] === sound.id
            const auditioning = auditionSelected && audio.auditionState.status === 'playing'
            const loadingAudition = auditionSelected && audio.auditionState.status === 'loading'
            return (
              <li key={sound.id}>
                <SoundCard
                  compact={compact}
                  sound={sound}
                  favorite={settings.favorites.includes(sound.id)}
                  added={Boolean(track)}
                  playing={track?.status === 'playing'}
                  auditioning={auditioning}
                  loadingAudition={loadingAudition}
                  volume={track?.volume}
                  disabled={Boolean(track?.owner) || (limitReached && !track)}
                  onMembershipToggle={() => {
                    if (track) audio.removeTrack(sound.id)
                    else void audio.addTrack(sound.id)
                  }}
                  onAudition={() => audition(sound, auditioning || loadingAudition)}
                  onFavorite={() => void toggleFavorite(sound.id)}
                  onVolumeChange={(volume) => audio.setTrackVolume(sound.id, volume)}
                />
              </li>
            )
          })}
        </ul>
      )}
      {!visible.length && search && <p className="sound-library-hint" role="status">{t(l.noMatches)}</p>}
      {!visible.length && !search && filter === 'favorites' && (
        <div className="surface sound-empty">
          <Heart size={26} aria-hidden="true" />
          <h3>{t(m.favoriteEmpty)}</h3>
          <p>{t(m.favoriteHint)}</p>
          <button className="button button--secondary" type="button" onClick={() => setFilter('all')}>{t(m.browse)}</button>
        </div>
      )}
    </section>
  )
}

function SoundCard({
  sound, compact, favorite, added, playing, auditioning, loadingAudition, volume, disabled,
  onMembershipToggle, onAudition, onFavorite, onVolumeChange,
}: {
  sound: Soundscape
  compact: boolean
  favorite: boolean
  added: boolean
  playing: boolean
  auditioning: boolean
  loadingAudition: boolean
  volume?: number
  disabled: boolean
  onMembershipToggle: () => void
  onAudition: () => void
  onFavorite: () => void
  onVolumeChange: (volume: number) => void
}) {
  const { t } = useI18n()
  const labels = useSoundLabels()
  const titleId = useId()
  const title = labels.title(sound.id)
  const Icon = trackIcons[sound.id]
  const source = getSoundSource(sound.id) === 'recording' ? audioOriginMessages.recording : audioOriginMessages.synthesized
  const previewActive = auditioning || loadingAudition
  const previewLabel = t(previewActive ? l.previewStop : l.preview, { track: title })
  const favoriteLabel = t(favorite ? m.favoriteRemove : m.favoriteAdd, { track: title })

  return (
    <article className={playing ? 'surface sound-card sound-card--playing' : 'surface sound-card'} aria-labelledby={titleId}>
      <div className={`sound-card__art sound-card__art--${sound.id}`} style={soundArt(sound.category, sound.color, sound.id)}>
        <span className="sound-card__category"><Icon size={13} aria-hidden="true" />{labels.category(sound.category)}</span>
        {!compact && (
          <button className="sound-round-button sound-card__favorite" type="button" aria-label={favoriteLabel} aria-pressed={favorite} onClick={onFavorite}>
            <Heart size={17} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      <div className="sound-card__caption">
        <h3 id={titleId}>{title}</h3>
        {!compact && <p>{labels.description(sound.id)}</p>}
        <span className="sound-card__source">{t(source)}</span>
      </div>
      <div className="sound-card__actions">
        <button
          className={added ? 'sound-membership sound-membership--added' : 'sound-membership'}
          type="button"
          aria-label={t(added ? l.removeAdded : p.addTrack, { track: title })}
          aria-pressed={added}
          disabled={disabled}
          onClick={onMembershipToggle}
        >
          {added ? <Check size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
          <span>{t(added ? l.added : l.add)}</span>
        </button>
        <button className="mix-icon-button sound-preview" type="button" aria-label={previewLabel} title={previewLabel}
          aria-pressed={previewActive} onClick={onAudition}>
          {loadingAudition ? <LoaderCircle className="sound-spinner" size={18} /> :
            auditioning ? <Square size={15} fill="currentColor" /> : <Headphones size={18} />}
        </button>
        {compact && (
          <button className="mix-icon-button sound-preview" type="button" aria-label={favoriteLabel} aria-pressed={favorite} onClick={onFavorite}>
            <Heart size={17} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>
      {volume !== undefined && (
        <div className="sound-card__volume">
          <VolumeSlider compact label={t(audioOriginMessages.libraryVolume, { track: title })}
            value={volume} onChange={onVolumeChange} />
        </div>
      )}
    </article>
  )
}
