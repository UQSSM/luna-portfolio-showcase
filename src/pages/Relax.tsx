import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { ArrowRight, AudioLines, Check, Headphones, Moon, Pause, Play, RotateCcw, SlidersHorizontal, Square, Volume2, Wind } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { getSound, SOUNDS, useAudio, type SoundId } from '../audio'
import { useMixerOverlay } from '../components/MixerOverlay'
import { useLunaData, type Session } from '../data'
import { useI18n } from '../i18n'
import { relaxMessages as m, relaxMixMessages as mixes } from '../i18n/messages/relax'
import { RelaxMixPicker, type AppliedRelaxMix } from '../relax/RelaxMixPicker'
import { BREATHING_PRESETS, breathingStep, elapsedMilliseconds, type SessionOptions } from '../relax/sessionClock'
import { useRelaxSession } from '../relax/useRelaxSession'
import { useSoundLabels } from '../sounds/i18n'
import { getRelaxPreset } from '../sounds/relaxPresets'
import './relax.css'

const MODES = [
  { id: 'combined', detail: m.combinedDetail, icon: AudioLines },
  { id: 'sound', detail: m.soundDetail, icon: Headphones },
  { id: 'breathing', detail: m.breathingDetail, icon: Wind },
] as const

// Keep stored mood values compatible with previous sessions and backups.
const MOODS = [
  { id: 'calm', label: m.calm, stored: 'Calm', sound: 'soft-piano' },
  { id: 'a-bit-tense', label: m.aBitTense, stored: 'A bit tense', sound: 'gentle-rain' },
  { id: 'very-tense', label: m.veryTense, stored: 'Very tense', sound: 'ocean-waves' },
  { id: 'overwhelmed', label: m.overwhelmed, stored: 'Overwhelmed', sound: 'gentle-rain' },
] as const

type Mood = (typeof MOODS)[number]
type CustomField = 'inhale' | 'exhale' | 'duration'

const FEEDBACK = [m.notRelaxed, m.slightlyRelaxed, m.same, m.moreRelaxed, m.veryRelaxed]
const DEFAULT_TRACK = 'gentle-rain'
const MIN_CUSTOM = 1
const MAX_CUSTOM = 30

function validCustomValue(value: number) {
  return Number.isInteger(value) && value >= MIN_CUSTOM && value <= MAX_CUSTOM
}

function BreathingOrb({ cue, expansion, stepSeconds, soundOnly = false }: {
  cue?: string
  expansion?: number
  stepSeconds?: string
  soundOnly?: boolean
}) {
  const easedExpansion = expansion === undefined ? undefined : (1 - Math.cos(Math.PI * expansion)) / 2
  const scale = easedExpansion === undefined ? 1 : 0.78 + 0.37 * easedExpansion
  const Symbol = soundOnly ? Headphones : Moon
  return (
    <div className="relax-orbit" style={{ '--relax-orb-scale': scale } as CSSProperties}>
      <div className="relax-orbit__halo" aria-hidden="true" />
      <div className="relax-orbit__ring relax-orbit__ring--large" aria-hidden="true" />
      <div className="relax-orbit__ring relax-orbit__ring--middle" aria-hidden="true" />
      <div className="relax-orbit__orb" aria-hidden="true" />
      {cue ? (
        <div className="relax-orbit__content">
          <span className="relax-orbit__cue" aria-live="polite">{cue}</span>
          {stepSeconds !== undefined && <span className="relax-orbit__seconds" aria-hidden="true">{stepSeconds}</span>}
        </div>
      ) : <Symbol className="relax-orbit__icon" size={33} strokeWidth={1.3} aria-hidden="true" />}
    </div>
  )
}

function FeedbackForm({ saving, onSubmit }: { saving: boolean; onSubmit: (score?: number) => Promise<void> }) {
  const [rating, setRating] = useState<number>()
  const { t, formatNumber } = useI18n()
  const section = useRef<HTMLElement>(null)
  useEffect(() => section.current?.focus(), [])
  return (
    <section className="surface relax-feedback" aria-labelledby="relax-feedback-title" tabIndex={-1} ref={section}>
      <div className="relax-feedback__seal"><Check aria-hidden="true" size={26} /></div>
      <h2 id="relax-feedback-title">{t(m.feedbackTitle)}</h2>
      <p className="muted">{t(m.feedbackIntro)}</p>
      <div className="relax-feedback__ratings" role="group" aria-label={t(m.rating)}>
        {FEEDBACK.map((label, index) => (
          <button
            className="choice relax-feedback__rating"
            key={index}
            type="button"
            aria-pressed={rating === index + 1}
            onClick={() => setRating(index + 1)}
            disabled={saving}
          >
            <span aria-hidden="true">{formatNumber(index + 1)}</span>{t(label)}
          </button>
        ))}
      </div>
      <div className="relax-actions">
        <button type="button" className="button button--primary" disabled={rating === undefined || saving} onClick={() => void onSubmit(rating)}>
          {t(m.saveFeedback)}
        </button>
        <button type="button" className="button button--quiet" disabled={saving} onClick={() => void onSubmit()}>
          {t(m.skipFeedback)}
        </button>
      </div>
    </section>
  )
}

function RelaxExperience() {
  const { t, formatNumber, formatPercent } = useI18n()
  const { title: soundTitle, description: soundDescription } = useSoundLabels()
  const { openMixer } = useMixerOverlay()
  const [params] = useSearchParams()
  const [mode, setMode] = useState<Session['mode']>(() => MODES.find(({ id }) => id === params.get('mode'))?.id ?? 'combined')
  const [mood, setMood] = useState<Mood | 'not-sure' | null>(() => {
    if (params.get('mood') === 'not-sure') return 'not-sure'
    return MOODS.find(({ id }) => id === params.get('mood')) ?? null
  })
  const [moodSkipped, setMoodSkipped] = useState(false)
  const [soundChoice, setSoundChoice] = useState<SoundId | ''>(() => getSound(params.get('sound'))?.id ?? '')
  const [soundSource, setSoundSource] = useState<'single' | 'recommended'>('single')
  const [appliedMix, setAppliedMix] = useState<AppliedRelaxMix | null>(null)
  const [preset, setPreset] = useState<'gentle' | 'standard' | 'custom'>('gentle')
  const [customInhale, setCustomInhale] = useState('4')
  const [customExhale, setCustomExhale] = useState('6')
  const [duration, setDuration] = useState<1 | 2 | 3 | 'custom'>(1)
  const [customMinutes, setCustomMinutes] = useState('5')
  const [invalidField, setInvalidField] = useState<CustomField | null>(null)
  const session = useRelaxSession()
  const audio = useAudio()
  const recommendedMood = mood === 'not-sure' ? null : mood
  const soundId = soundChoice || recommendedMood?.sound || DEFAULT_TRACK
  const activeSection = useRef<HTMLElement>(null)
  const startButton = useRef<HTMLButtonElement>(null)
  const active = session.clock !== null
  const activeBackground = audio.tracks.filter((track) => track.status === 'playing' || track.status === 'loading')
  const background = activeBackground.length === 1 ? activeBackground[0] : undefined
  const range = { min: formatNumber(MIN_CUSTOM), max: formatNumber(MAX_CUSTOM) }
  const useRecommendedMix = mode !== 'breathing' && soundSource === 'recommended'
  const relevantTracks = !appliedMix ? [] : audio.tracks.filter((track) =>
    !appliedMix.preExistingIds.has(track.id) || appliedMix.preset.tracks.some((item) => item.id === track.id))
  const claimableTracks = !appliedMix ? [] : relevantTracks.filter((track) => !appliedMix.preExistingIds.has(track.id))
  const mixReady = claimableTracks.length > 0 || relevantTracks.some((track) => track.status === 'playing')
  const appliedTitle = appliedMix ? t(appliedMix.preset.title) : null

  useEffect(() => {
    if (active || session.loading) activeSection.current?.focus()
  }, [active, session.loading])

  useEffect(() => {
    if (session.notice) startButton.current?.focus({ preventScroll: true })
  }, [session.notice])

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (useRecommendedMix && (!appliedMix || !mixReady)) return
    const minutes = duration === 'custom' ? Number(customMinutes) : duration
    const breathing = preset === 'custom'
      ? { inhaleSeconds: Number(customInhale), exhaleSeconds: Number(customExhale) }
      : BREATHING_PRESETS[preset]
    const fields: [CustomField, number][] = [['duration', minutes]]
    if (mode !== 'sound' && preset === 'custom') {
      fields.push(['inhale', breathing.inhaleSeconds], ['exhale', breathing.exhaleSeconds])
    }
    const invalid = fields.find(([, value]) => !validCustomValue(value))?.[0]
    if (invalid) {
      setInvalidField(invalid)
      event.currentTarget.querySelector<HTMLInputElement>(`#relax-${invalid}`)?.focus()
      return
    }

    setInvalidField(null)
    const options: SessionOptions = {
      mode,
      durationSeconds: minutes * 60,
      ...(mode !== 'sound' && { breathing }),
      ...(mode !== 'breathing' && !useRecommendedMix && { soundId }),
      ...(useRecommendedMix && appliedMix && {
        mix: {
          presetId: appliedMix.preset.id,
          ownedIds: claimableTracks.map((track) => track.id),
          trackIds: relevantTracks.filter((track) => !appliedMix.preExistingIds.has(track.id) || track.status === 'playing').map((track) => track.id),
        },
      }),
      ...(mood && { mood: mood === 'not-sure' ? 'Not sure' : mood.stored }),
    }
    void session.begin(options)
  }

  const clock = session.clock
  const elapsed = clock ? elapsedMilliseconds(clock, session.clockTime) : 0
  const secondsRemaining = clock ? Math.max(0, clock.options.durationSeconds - Math.floor(elapsed / 1000)) : 0
  const countdown = `${formatNumber(Math.floor(secondsRemaining / 60))}:${formatNumber(secondsRemaining % 60, { minimumIntegerDigits: 2 })}`
  const phase = clock?.options.breathing && breathingStep(clock.options.breathing, elapsed)
  const sessionSound = getSound(clock?.options.soundId)
  const sessionTrack = clock ? audio.tracks.find((track) => track.owner === clock.id && track.id === sessionSound?.id) : undefined
  const sessionMix = getRelaxPreset(clock?.options.mix?.presetId)
  const volumeText = sessionTrack && formatPercent(sessionTrack.volume)
  const paused = clock?.runningSince === null
  const cue = paused ? m.paused : phase ? (phase.cue === 'Inhale' ? m.inhale : m.exhale) : m.listening
  const configuring = !session.feedback && !clock && !session.loading

  return (
    <div className="relax-page">
      <header className="page-heading relax-heading">
        <div className="relax-heading__title">
          <p className="eyebrow">{t(m.eyebrow)}</p>
          <h1>{t(m.title)}</h1>
        </div>
        {configuring && (
          <div className="relax-heading__start">
            <button className="button button--primary relax-start" type="submit" form="relax-setup" ref={startButton} disabled={useRecommendedMix && !mixReady}>
              <Play size={17} aria-hidden="true" /> {t(m.start)} <ArrowRight className="relax-start__arrow" size={17} aria-hidden="true" />
            </button>
            {useRecommendedMix && !mixReady && <small className="muted">{t(mixes.choose)}</small>}
          </div>
        )}
        <p className="relax-heading__intro">{t(m.intro)}</p>
      </header>

      {configuring && (
        <>
          <div className="relax-modes" role="group" aria-label={t(m.modeGroup)}>
            {MODES.map(({ id, detail, icon: Icon }) => (
              <button
                type="button"
                className="choice relax-mode"
                aria-label={t(m[id])}
                aria-pressed={mode === id}
                key={id}
                onClick={() => { setMode(id); setInvalidField(null) }}
              >
                <span className="relax-mode__icon"><Icon size={19} aria-hidden="true" /></span>
                <span><strong>{t(m[id])}</strong><small>{t(detail)}</small></span>
              </button>
            ))}
          </div>
          {activeBackground.length > 0 && (
            <div className="relax-background-sound">
              <div className="relax-background-sound__copy">
                <Headphones size={18} aria-hidden="true" />
                <div>
                  <p>{background ? t(m.backgroundPlaying, { sound: soundTitle(background.id) }) : t(m.backgroundMix)}</p>
                  <small className="muted">{t(mode === 'breathing' ? m.mixWillPause : useRecommendedMix ? mixes.alreadyPlaying : m.mixWillSwitch)}</small>
                </div>
              </div>
              <button className="button button--quiet" type="button" onClick={() => audio.pauseAll()}>{t(m.pauseBackground)}</button>
            </div>
          )}
          <div className="relax-layout">
            <section className="surface relax-art" aria-label={t(m.preview)}>
              <BreathingOrb soundOnly={mode === 'sound'} />
              <div className="relax-art__copy">
                <h2>{mode === 'sound' ? useRecommendedMix ? appliedTitle ?? t(mixes.recommendations) : soundTitle(soundId) : t(m.guide)}</h2>
                <p>{mode === 'sound' ? useRecommendedMix ? t(mixReady ? mixes.alreadyPlaying : mixes.choose) : soundDescription(soundId) : t(m.guideIntro)}</p>
              </div>
            </section>
            <form className="surface relax-setup" id="relax-setup" onSubmit={start} noValidate>
              <h2>{t(m.setup)}</h2>
              {mode !== 'sound' && (
                <fieldset>
                  <legend>{t(m.rhythm)}</legend>
                  <div className="relax-choices">
                    {(['gentle', 'standard', 'custom'] as const).map((value) => (
                      <button className="choice" key={value} type="button" aria-pressed={preset === value} onClick={() => { setPreset(value); setInvalidField(null) }}>{t(m[value])}</button>
                    ))}
                  </div>
                  {preset === 'custom' ? (
                    <div className="relax-custom">
                      <label className="field" htmlFor="relax-inhale">
                        {t(m.inhaleSeconds)}
                        <input id="relax-inhale" type="number" inputMode="numeric" min={MIN_CUSTOM} max={MAX_CUSTOM} required value={customInhale} aria-invalid={invalidField === 'inhale'} aria-describedby={invalidField === 'inhale' ? 'relax-validation' : undefined} onChange={(event) => { setCustomInhale(event.target.value); setInvalidField(null) }} />
                      </label>
                      <label className="field" htmlFor="relax-exhale">
                        {t(m.exhaleSeconds)}
                        <input id="relax-exhale" type="number" inputMode="numeric" min={MIN_CUSTOM} max={MAX_CUSTOM} required value={customExhale} aria-invalid={invalidField === 'exhale'} aria-describedby={invalidField === 'exhale' ? 'relax-validation' : undefined} onChange={(event) => { setCustomExhale(event.target.value); setInvalidField(null) }} />
                      </label>
                    </div>
                  ) : (
                    <p className="relax-setting-hint">{t(m.rhythmTiming, { inhale: formatNumber(BREATHING_PRESETS[preset].inhaleSeconds), exhale: formatNumber(BREATHING_PRESETS[preset].exhaleSeconds) })}</p>
                  )}
                </fieldset>
              )}
              <fieldset>
                <legend>{t(m.duration)}</legend>
                <div className="relax-choices">
                  {([1, 2, 3] as const).map((minutes) => (
                    <button className="choice" type="button" key={minutes} aria-pressed={duration === minutes} onClick={() => { setDuration(minutes); setInvalidField(null) }}>{t(m.minutes, { minutes: formatNumber(minutes) })}</button>
                  ))}
                  <button className="choice" type="button" aria-label={t(m.customDuration)} aria-pressed={duration === 'custom'} onClick={() => { setDuration('custom'); setInvalidField(null) }}>{t(m.custom)}</button>
                </div>
                {duration === 'custom' && (
                  <label className="field relax-custom-number" htmlFor="relax-duration">
                    {t(m.minutesRange, range)}
                    <input id="relax-duration" type="number" inputMode="numeric" min={MIN_CUSTOM} max={MAX_CUSTOM} required value={customMinutes} aria-invalid={invalidField === 'duration'} aria-describedby={invalidField === 'duration' ? 'relax-validation' : undefined} onChange={(event) => { setCustomMinutes(event.target.value); setInvalidField(null) }} />
                  </label>
                )}
              </fieldset>
              {mode !== 'breathing' && (
                <fieldset>
                  <legend>{t(m.soundscape)}</legend>
                  <div className="relax-choices">
                    {(['single', 'recommended'] as const).map((source) => (
                      <button className="choice" type="button" key={source} aria-pressed={source === soundSource} onClick={() => setSoundSource(source)}>{t(mixes[source])}</button>
                    ))}
                  </div>
                  {!useRecommendedMix ? (
                    <div className="field relax-sound-field">
                      <select id="relax-sound" aria-label={t(m.soundscape)} value={soundId} onChange={(event) => setSoundChoice(getSound(event.target.value)?.id ?? '')}>
                        {!SOUNDS.some(({ id }) => id === soundId) && <option value={soundId}>{soundTitle(soundId)}</option>}
                        {SOUNDS.map((sound) => <option key={sound.id} value={sound.id}>{soundTitle(sound.id)}</option>)}
                      </select>
                      {recommendedMood && soundChoice && soundChoice !== recommendedMood.sound && (
                        <button type="button" className="relax-text-button" onClick={() => setSoundChoice('')}>{t(m.useRecommendation)}</button>
                      )}
                    </div>
                  ) : (
                    <p className="relax-setting-hint" role="status">{mixReady ? appliedTitle : t(mixes.choose)}</p>
                  )}
                </fieldset>
              )}
              {invalidField && <p className="relax-alert relax-validation" id="relax-validation" role="alert">{t(invalidField === 'duration' ? m.invalidDuration : m.invalidBreathing, range)}</p>}
            </form>
            <section className="surface relax-mood" aria-labelledby="relax-mood-title">
              <div className="relax-mood__heading">
                <h2 id="relax-mood-title">{t(m.moodTitle)}</h2><small>{t(m.optional)}</small>
              </div>
              {moodSkipped ? (
                <div className="relax-mood__skip"><p className="muted">{t(m.moodSkipped)}</p><button className="relax-text-button" type="button" onClick={() => setMoodSkipped(false)}>{t(m.chooseMood)}</button></div>
              ) : (
                <>
                  <div className="relax-choices" role="group" aria-label={t(m.moodChoices)}>
                    {MOODS.map((option) => (
                      <button className="choice" key={option.id} type="button" aria-pressed={recommendedMood?.id === option.id} onClick={() => setMood(option)}>{t(option.label)}</button>
                    ))}
                  </div>
                  <div className="relax-mood__footer">
                    <p className="relax-setting-hint" aria-live="polite">
                      {recommendedMood ? t(m.suggestedSound, { sound: soundTitle(recommendedMood.sound) }) : t(mood === 'not-sure' ? m.anySound : m.moodHint)}
                    </p>
                    <div className="relax-mood__actions">
                      <button className="relax-text-button" type="button" aria-pressed={mood === 'not-sure'} onClick={() => setMood('not-sure')}>{t(m.notSure)}</button>
                      <button className="relax-text-button" type="button" onClick={() => { setMood(null); setMoodSkipped(true) }}>{t(m.skip)}</button>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
          {useRecommendedMix && <RelaxMixPicker applied={appliedMix} onApplied={setAppliedMix} />}
        </>
      )}

      {session.loading && (
        <section className="surface relax-active" aria-label={t(m.loadingLabel)} tabIndex={-1} ref={activeSection}>
          <BreathingOrb soundOnly={mode === 'sound'} />
          <h2>{t(m.loadingTitle)}</h2>
          <p className="muted" role="status">{t(m.loadingSound, { sound: useRecommendedMix && appliedTitle ? appliedTitle : soundTitle(soundId) })}</p>
          <button className="button button--secondary" type="button" onClick={session.cancelLoading}>{t(m.cancel)}</button>
        </section>
      )}

      {clock && (
        <section className="surface relax-active" aria-label={t(m.inProgress)} data-paused={paused} tabIndex={-1} ref={activeSection}>
          <div className="relax-active__mode"><span className="relax-active__dot" aria-hidden="true" />{t(m[clock.options.mode])}</div>
          <BreathingOrb cue={t(cue)} expansion={phase?.expansion} stepSeconds={!paused && phase ? formatNumber(phase.seconds) : undefined} soundOnly={!phase} />
          <div className="relax-active__clock">
            <time dateTime={`PT${secondsRemaining}S`} aria-label={t(m.secondsRemaining, { seconds: formatNumber(secondsRemaining) })}>{countdown}</time>
            <span className="muted">{t(m.remaining)}</span>
            <progress className="relax-progress" aria-label={t(m.progress)} max={clock.options.durationSeconds * 1000} value={elapsed} />
          </div>
          {sessionSound && (
            <div className="relax-active__audio">
              <p className="relax-active__sound"><Headphones size={16} aria-hidden="true" /> {soundTitle(sessionSound.id)}</p>
              {sessionTrack && (
                <label className="relax-volume">
                  <Volume2 size={17} aria-hidden="true" />
                  <input type="range" aria-label={t(m.volume)} aria-valuetext={volumeText} min="0" max="100" value={Math.round(sessionTrack.volume * 100)} onChange={(event) => audio.setTrackVolume(sessionSound.id, Number(event.target.value) / 100, clock.id)} />
                  <span className="relax-volume__value" aria-hidden="true">{volumeText}</span>
                </label>
              )}
            </div>
          )}
          {sessionMix && (
            <div className="relax-active__audio">
              <p className="relax-active__sound"><Headphones size={16} aria-hidden="true" /> {t(sessionMix.title)}</p>
              <button className="button button--quiet" type="button" onClick={() => openMixer('tracks')}><SlidersHorizontal size={16} aria-hidden="true" /> {t(mixes.edit)}</button>
              {clock.options.mix?.ownedIds.length !== clock.options.mix?.trackIds.length && <small className="muted">{t(mixes.addedPlayback)}</small>}
            </div>
          )}
          {session.error && <p className="relax-alert relax-active__error" role="alert">{t(m[session.error])}</p>}
          <div className="relax-actions">
            {paused ? (
              <button className="button button--primary" type="button" disabled={session.resuming} onClick={() => void session.resume()}><Play size={17} aria-hidden="true" /> {t(session.resuming ? m.resuming : m.resume)}</button>
            ) : (
              <button className="button button--primary" type="button" onClick={session.pause}><Pause size={17} aria-hidden="true" /> {t(m.pause)}</button>
            )}
            <button className="button button--secondary" type="button" onClick={session.stop}><Square size={16} aria-hidden="true" /> {t(m.stop)}</button>
            <button className="button button--quiet" type="button" onClick={session.restart}><RotateCcw size={16} aria-hidden="true" /> {t(m.restart)}</button>
          </div>
        </section>
      )}

      {session.feedback && <FeedbackForm saving={session.saving} onSubmit={session.submitFeedback} />}
      {session.notice && <p className="relax-notice" role="status"><Check size={17} aria-hidden="true" />{t(m[session.notice])}</p>}
      {session.error && !clock && <p className="relax-alert" role="alert">{t(m[session.error])}</p>}
      {session.unsaved && <div className="relax-alert" role="alert">{t(m.unsaved)} <button type="button" className="relax-text-button" disabled={session.saving} onClick={() => void session.retrySave()}>{t(m.retrySave)}</button></div>}
    </div>
  )
}

export function Relax() {
  const { isDemo } = useLunaData()
  return <RelaxExperience key={isDemo ? 'demo' : 'personal'} />
}

export default Relax
