import { useId, useState, type FormEvent } from 'react'
import { Hourglass, Pause, Play, Square, Volume2, X } from 'lucide-react'
import { MAX_SLEEP_MINUTES, MIN_SLEEP_MINUTES, SLEEP_TIMER_PRESETS, useAudio } from '../audio'
import { useLunaData } from '../data'
import { useI18n } from '../i18n'
import { playerMessages as p } from '../i18n/messages/player'

export function useTimerClock(remainingMs: number) {
  const { formatNumber } = useI18n()
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const parts = hours ? [hours, minutes, seconds % 60] : [minutes, seconds % 60]
  return parts.map((part) => formatNumber(part, {
    minimumIntegerDigits: 2,
    useGrouping: false,
  })).join(':')
}

export function VolumeSlider({ label, value, onChange, compact = false }: {
  label: string
  value: number
  onChange: (volume: number) => void
  compact?: boolean
}) {
  const { formatPercent } = useI18n()
  const valueText = formatPercent(value)
  return (
    <label className={compact ? 'mix-volume mix-volume--compact' : 'mix-volume'}>
      {compact && <Volume2 size={17} aria-hidden="true" />}
      <span className={compact ? 'sr-only' : 'mix-volume__label'}>{label}</span>
      <input
        type="range"
        min="0"
        max="100"
        value={Math.round(value * 100)}
        aria-valuetext={valueText}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber / 100)}
      />
      <span className="mix-volume__value" aria-hidden="true">{valueText}</span>
    </label>
  )
}

export function MixTransport({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n()
  const audio = useAudio()
  const { settings } = useLunaData()
  const playing = audio.tracks.some((track) => track.status === 'playing')
  const loading = audio.tracks.some((track) => track.status === 'loading')
  const canPause = playing || loading
  if (!audio.tracks.length) return null

  return (
    <div className="mix-transport">
      <button
        aria-label={t(canPause ? p.pauseAll : p.resumeAll)}
        className={compact ? 'mix-icon-button mix-icon-button--accent' : 'button button--secondary'}
        type="button"
        onClick={() => canPause ? audio.pauseAll() : void audio.resumeAll()}
      >
        {canPause ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
        {!compact && t(canPause ? p.pauseAll : p.resumeAll)}
      </button>
      {!audio.owner && (
        <details className="mix-stop" name={compact ? 'mini-player-options' : undefined}>
          <summary
            className={compact ? 'mix-icon-button' : 'button button--quiet'}
            aria-label={t(p.stop)}
          >
            <Square size={15} fill="currentColor" aria-hidden="true" />
            {!compact && t(p.stop)}
          </summary>
          <div className="mix-menu">
            <button type="button" className="button button--quiet" onClick={() => audio.clearMix()}>{t(p.stopNow)}</button>
            <button type="button" className="button button--quiet" onClick={(event) => {
              event.currentTarget.closest('details')?.removeAttribute('open')
              audio.fadeOut(settings.audio.fadeSeconds)
            }}>{t(p.fadeStop)}</button>
          </div>
        </details>
      )}
      {!compact && !audio.owner && (
        <button className="button button--quiet mix-clear" type="button" onClick={() => audio.clearMix()}>
          <X size={17} aria-hidden="true" />{t(p.clear)}
        </button>
      )}
    </div>
  )
}

export function SleepTimer({ inPopover = false }: { inPopover?: boolean }) {
  const { t } = useI18n()
  const audio = useAudio()
  const { settings } = useLunaData()
  const [duration, setDuration] = useState('30')
  const [custom, setCustom] = useState('120')
  const [invalid, setInvalid] = useState(false)
  const labelId = useId()
  const { status, remainingMs } = audio.sleepTimer
  const remaining = useTimerClock(remainingMs)
  const active = status !== 'idle'
  const timerCanPause = status === 'running' || status === 'paused'

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const minutes = Number(duration === 'custom' ? custom : duration)
    if (!Number.isInteger(minutes) || minutes < MIN_SLEEP_MINUTES || minutes > MAX_SLEEP_MINUTES) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    audio.startSleepTimer(minutes)
  }

  return (
    <section
      className={inPopover ? 'mix-timer mix-timer--popover' : 'surface mix-timer'}
      aria-labelledby={labelId}
    >
      <header className="mix-timer__heading">
        <span className="mix-glyph"><Hourglass size={17} aria-hidden="true" /></span>
        <h2 id={labelId}>{t(p.timer)}</h2>
        {active && (
          <span className="mix-timer__countdown" aria-label={t(p.timerTime, { time: remaining })}>
            {remaining}
          </span>
        )}
      </header>
      {active && (
        <div className="mix-timer__active">
          {timerCanPause ? (
            <button className="button button--secondary" type="button" onClick={status === 'paused' ? audio.resumeSleepTimer : audio.pauseSleepTimer}>
              {t(status === 'paused' ? p.timerResume : p.timerPause)}
            </button>
          ) : <span className="mix-timer__phase">{t(p.fading)}</span>}
          <button className="button button--quiet" type="button" onClick={audio.cancelSleepTimer}>{t(p.timerCancel)}</button>
        </div>
      )}
      <form className="mix-timer__form" onSubmit={start} noValidate>
        <label>
          <span>{t(p.timerLength)}</span>
          <select value={duration} onChange={(event) => { setDuration(event.currentTarget.value); setInvalid(false) }}>
            {SLEEP_TIMER_PRESETS.map((value) => <option key={value} value={value}>{t(p.minuteValue, { value })}</option>)}
            <option value="custom">{t(p.custom)}</option>
          </select>
        </label>
        {duration === 'custom' && (
          <label>
            <span>{t(p.customMins)}</span>
            <input type="number" inputMode="numeric" min={MIN_SLEEP_MINUTES} max={MAX_SLEEP_MINUTES} value={custom} aria-invalid={invalid}
              onChange={(event) => { setCustom(event.currentTarget.value); setInvalid(false) }} />
          </label>
        )}
        <button className="button button--secondary" type="submit">
          {t(active ? p.timerReset : p.timerStart)}
        </button>
      </form>
      {invalid && <p role="alert" className="sound-error">{t(p.timerInvalid)}</p>}
      <p className="mix-timer__hint">{t(p.timerHint, { seconds: settings.audio.fadeSeconds })}</p>
    </section>
  )
}
