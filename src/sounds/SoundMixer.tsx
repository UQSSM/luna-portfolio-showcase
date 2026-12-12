import { useId } from 'react'
import { AudioLines, LoaderCircle, Pause, Play, Save, Volume2, VolumeX, X } from 'lucide-react'
import { getSound, useAudio } from '../audio'
import { useI18n } from '../i18n'
import { playerMessages as p } from '../i18n/messages/player'
import { sheetMessages as sheet } from '../i18n/messages/sheet'
import { soundsMessages as m } from '../i18n/messages/sounds'
import { useSoundLabels } from './i18n'
import { getOfficialMix } from './presets'
import { getRelaxPreset } from './relaxPresets'
import { MixTransport, VolumeSlider } from './player-controls'
import { trackIcons } from './visuals'

export function SoundMixer({ onSave, onBrowse, embedded = false }: {
  onSave?: () => void
  onBrowse?: () => void
  embedded?: boolean
}) {
  const { t } = useI18n()
  const labels = useSoundLabels()
  const audio = useAudio()
  const headingId = useId()
  const preset = getOfficialMix(audio.presetId) ?? getRelaxPreset(audio.presetId)
  const label = preset ? t(preset.title) : audio.mixName
  const trackCount = audio.tracks.length

  return (
    <section id={embedded ? undefined : 'sound-mixer'}
      className={embedded ? 'sound-mixer sound-mixer--embedded' : 'surface sound-mixer'} aria-labelledby={headingId}>
      <header className="sound-mixer__heading">
        <span className="mix-glyph" aria-hidden="true"><AudioLines size={18} /></span>
        <div className="sound-mixer__title">
          <h2 id={headingId} className={embedded ? 'sr-only' : undefined}>{t(embedded ? sheet.tracks : p.mixer)}</h2>
          {label && <p>{label}</p>}
        </div>
        <span className="sound-mixer__counter">{t(p.slots, { count: trackCount, max: audio.maxTracks })}</span>
      </header>
      <VolumeSlider label={t(p.master)} value={audio.masterVolume} onChange={audio.setMasterVolume} />
      {trackCount > 0 ? (
        <>
          <ul className="sound-mixer__tracks">
            {audio.tracks.map((track) => {
              const sound = getSound(track.id)
              if (!sound) return null
              const name = labels.title(sound.id)
              const Icon = trackIcons[sound.id]
              const status = track.status
              const playing = status === 'playing'
              const loading = status === 'loading'
              const statusMessage = status === 'error'
                ? (track.error === 'unavailable' ? p.unavailable : p.playbackError)
                : p[status]

              return (
                <li key={sound.id} className="mix-track">
                  <span className="mix-glyph mix-track__glyph"><Icon size={18} aria-hidden="true" /></span>
                  <div className="mix-track__label">
                    <h3>{name}</h3>
                    <span className={status === 'error' ? 'mix-track__state mix-track__state--error' : 'mix-track__state'}>
                      {t(statusMessage)}
                    </span>
                  </div>
                  <div className="mix-track__volume">
                    <VolumeSlider
                      compact
                      label={t(p.volumeTrack, { track: name })}
                      value={track.volume}
                      onChange={(volume) => audio.setTrackVolume(sound.id, volume)}
                    />
                  </div>
                  <div className="mix-track__actions">
                    <button className="mix-icon-button" type="button" disabled={loading}
                      title={t(playing ? p.pauseTrack : p.resumeTrack, { track: name })}
                      aria-label={t(playing ? p.pauseTrack : p.resumeTrack, { track: name })}
                      onClick={() => playing ? audio.pauseTrack(sound.id) : void audio.resumeTrack(sound.id)}>
                      {loading ? <LoaderCircle size={17} className="sound-spinner" /> :
                        playing ? <Pause size={16} /> : <Play size={16} />}
                    </button>
                    <button className="mix-icon-button" type="button" aria-pressed={track.muted}
                      title={t(track.muted ? p.unmuteTrack : p.muteTrack, { track: name })}
                      aria-label={t(track.muted ? p.unmuteTrack : p.muteTrack, { track: name })}
                      onClick={() => audio.toggleMute(sound.id)}>
                      {track.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                    </button>
                    <button className="mix-icon-button" type="button" disabled={Boolean(track.owner)}
                      title={t(p.removeTrack, { track: name })}
                      aria-label={t(p.removeTrack, { track: name })}
                      onClick={() => audio.removeTrack(sound.id)}>
                      <X size={17} />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
          {audio.fading && <p className="sound-mixer__notice" role="status">{t(p.fading)}</p>}
          {audio.owner && <p className="sound-mixer__notice">{t(sheet.reservedTracks)}</p>}
          <div className="sound-mixer__actions">
            <MixTransport />
            {onSave && (
              <button className="button button--primary" type="button" onClick={onSave}>
                <Save size={17} aria-hidden="true" />{t(m.save)}
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="sound-mixer__empty">
          <p>{t(p.empty)}</p>
          {onBrowse
            ? <button type="button" className="button button--secondary" onClick={onBrowse}>{t(m.browse)}</button>
            : <a className="button button--secondary" href="#browse-sounds">{t(m.browse)}</a>}
        </div>
      )}
      {audio.error && (
        <p role="alert" className="sound-error">{t(audio.error === 'unavailable' ? p.unavailable : p.playbackError)}</p>
      )}
    </section>
  )
}
