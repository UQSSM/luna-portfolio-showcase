import { AudioLines, ChevronUp, Hourglass, Square } from 'lucide-react'
import { getSound, useAudio, useAudioMediaSession } from '../audio'
import { useI18n } from '../i18n'
import { playerMessages as p } from '../i18n/messages/player'
import { sheetMessages as messages } from '../i18n/messages/sheet'
import { useSoundLabels } from '../sounds/i18n'
import { getOfficialMix } from '../sounds/presets'
import { getRelaxPreset } from '../sounds/relaxPresets'
import { MixTransport, VolumeSlider, useTimerClock } from '../sounds/player-controls'
import { mixerDialogId, useMixerOverlay } from './MixerOverlay'
import './MiniPlayer.css'
import '../sounds/mixer.css'

export function MiniPlayer() {
  const audio = useAudio()
  const { t } = useI18n()
  const { section, openMixer } = useMixerOverlay()
  const labels = useSoundLabels()
  const timerActive = audio.sleepTimer.status !== 'idle'
  const timerClock = useTimerClock(audio.sleepTimer.remainingMs)
  const count = audio.tracks.length
  const playing = audio.tracks.filter((track) => track.status === 'playing' && !track.muted && track.volume > 0).length
  const preview = audio.auditionState
  const previewActive = preview.status === 'loading' || preview.status === 'playing'
  const previewTitle = preview.trackIds.length === 1 ? labels.title(preview.trackIds[0]) : t(p.mix)
  const preset = getOfficialMix(audio.presetId) ?? getRelaxPreset(audio.presetId)
  const single = count === 1 ? getSound(audio.tracks[0].id) : undefined
  const title = previewActive ? previewTitle : preset ? t(preset.title) : audio.mixName ?? (
    single ? labels.title(single.id)
      : audio.owner ? t(p.session)
        : count ? t(p.mix) : t(p.timer)
  )
  const timerLabel = timerActive ? t(p.timerTime, { time: timerClock }) : t(p.timer)

  useAudioMediaSession(title)

  if (!count && !previewActive && !timerActive && !audio.fading) return null

  let activity: string | undefined
  if (audio.fading) activity = t(p.fading)
  else if (previewActive) activity = t(preview.status === 'loading' ? p.loading : messages.preview)
  else if (count) activity = t(p.playingCount, { playing, total: count })

  return (
    <aside className="mini-player" aria-label={t(p.region)}>
      <button
        type="button"
        className="mini-player__track"
        aria-label={t(p.mixerLink)}
        aria-haspopup="dialog"
        aria-controls={mixerDialogId}
        aria-expanded={section !== null}
        onClick={event => openMixer('tracks', event.currentTarget)}
      >
        <span className="mix-glyph mini-player__glyph" data-playing={playing > 0 || preview.status === 'playing'} aria-hidden="true">
          <AudioLines size={20} />
        </span>
        <span className="mini-player__text">
          <strong title={title}>{title}</strong>
          {activity && <span>{activity}</span>}
        </span>
        <ChevronUp className="mini-player__expand" size={17} aria-hidden="true" />
      </button>
      {previewActive ? (
        <button type="button" className="mix-icon-button" aria-label={t(messages.stopPreview)} title={t(messages.stopPreview)}
          onClick={() => audio.stopAudition(preview.id ?? undefined)}>
          <Square size={15} fill="currentColor" aria-hidden="true" />
        </button>
      ) : <MixTransport compact />}
      <div className="mini-player__desktop-volume">
        <VolumeSlider compact label={t(p.master)} value={audio.masterVolume} onChange={audio.setMasterVolume} />
      </div>
      <button
        className="mix-icon-button mini-player__timer"
        aria-label={timerLabel}
        aria-haspopup="dialog"
        aria-controls={mixerDialogId}
        aria-expanded={section === 'timer'}
        title={timerLabel}
        type="button"
        onClick={event => openMixer('timer', event.currentTarget)}
      >
        <Hourglass size={18} aria-hidden="true" />
        {timerActive && <span className="mini-player__clock">{timerClock}</span>}
      </button>
    </aside>
  )
}

export default MiniPlayer
