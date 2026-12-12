import { useEffect, useRef, useState } from 'react'
import { Headphones, SlidersHorizontal, Square, Waves } from 'lucide-react'
import { useAudio, type SoundId } from '../audio'
import { useMixerOverlay } from '../components/MixerOverlay'
import { useI18n } from '../i18n'
import { relaxMessages, relaxMixMessages as m } from '../i18n/messages/relax'
import { useSoundLabels } from '../sounds/i18n'
import { RELAX_PRESETS, type RelaxPreset } from '../sounds/relaxPresets'

export interface AppliedRelaxMix {
  preset: RelaxPreset
  preExistingIds: ReadonlySet<SoundId>
}

export function RelaxMixPicker({ applied, onApplied }: {
  applied: AppliedRelaxMix | null
  onApplied(value: AppliedRelaxMix): void
}) {
  const audio = useAudio()
  const { openMixer } = useMixerOverlay()
  const { t } = useI18n()
  const { title } = useSoundLabels()
  const [choosing, setChoosing] = useState<RelaxPreset['id'] | null>(null)
  const [busy, setBusy] = useState<RelaxPreset['id'] | null>(null)
  const [error, setError] = useState<{ id: RelaxPreset['id']; message: 'limit' | 'applyError' } | null>(null)
  const previewId = useRef<string | null>(null)
  const { stopAudition } = audio

  useEffect(() => () => {
    if (previewId.current) stopAudition(previewId.current)
  }, [stopAudition])

  async function apply(preset: RelaxPreset, mode: 'replace' | 'merge') {
    if (busy) return

    stopAudition()
    setBusy(preset.id)
    setError(null)
    const preExistingIds = new Set<SoundId>(mode === 'merge' ? audio.tracks.map((track) => track.id) : [])
    try {
      const result = mode === 'merge'
        ? await audio.mergeMix(preset.tracks)
        : await audio.loadMix(preset.tracks, { presetId: preset.id }) ? 'playing' : 'playback'

      if (result !== 'playing') {
        setError({ id: preset.id, message: result === 'limit' ? 'limit' : 'applyError' })
        return
      }
      onApplied({ preset, preExistingIds })
      setChoosing(null)
    } catch {
      setError({ id: preset.id, message: 'applyError' })
    } finally {
      setBusy(null)
    }
  }

  function requestApply(preset: RelaxPreset) {
    if (audio.tracks.length) {
      setChoosing(preset.id)
      setError(null)
    } else {
      void apply(preset, 'replace')
    }
  }

  function preview(preset: RelaxPreset, playing: boolean) {
    if (playing) {
      audio.stopAudition(preset.id)
    } else {
      previewId.current = preset.id
      void audio.audition(preset.tracks, preset.id)
    }
  }

  return (
    <section className="relax-recipes" aria-labelledby="relax-recipes-title">
      <h2 id="relax-recipes-title">{t(m.recommendations)}</h2>
      <div className="relax-recipes__grid">
        {RELAX_PRESETS.map((preset) => {
          const matchingPreview = audio.auditionState.id === preset.id
          const auditioning = matchingPreview && (audio.auditionState.status === 'playing' || audio.auditionState.status === 'loading')
          const isApplied = applied?.preset.id === preset.id && audio.tracks.length > 0
          const addingTooMany = new Set([...audio.tracks, ...preset.tracks].map((item) => item.id)).size > audio.maxTracks

          return (
            <article key={preset.id} className="surface relax-recipe" aria-label={t(preset.title)}>
              <div className="relax-recipe__heading">
                <span className="relax-mode__icon"><Waves size={19} aria-hidden="true" /></span>
                <div>
                  <h3>{t(preset.title)}</h3>
                  {isApplied && <p className="relax-recipe__applied">{t(m.applied)}</p>}
                </div>
              </div>
              <ul className="relax-recipe__tracks">
                {preset.tracks.map((track) => <li key={track.id}>{title(track.id)}</li>)}
              </ul>
              <div className="relax-recipe__actions">
                <button className="button button--quiet" type="button" aria-pressed={auditioning} disabled={busy !== null} onClick={() => preview(preset, auditioning)}>
                  {auditioning ? <Square size={15} aria-hidden="true" /> : <Headphones size={15} aria-hidden="true" />}
                  {t(auditioning ? m.stopPreview : m.preview)}
                </button>
                {choosing !== preset.id && (
                  <button className="button button--secondary" type="button" disabled={busy !== null} onClick={() => requestApply(preset)}>
                    {t(busy === preset.id ? m.loading : m.apply)}
                  </button>
                )}
                {isApplied && (
                  <button className="button button--quiet" type="button" onClick={() => openMixer('tracks')}>
                    <SlidersHorizontal size={15} aria-hidden="true" /> {t(m.edit)}
                  </button>
                )}
              </div>
              {choosing === preset.id && (
                <div className="relax-recipe__choice" role="group" aria-label={t(m.howToApply)}>
                  <p>{t(m.howToApply)}</p>
                  <div className="relax-recipe__actions">
                    <button className="button button--secondary" type="button" disabled={busy !== null} onClick={() => void apply(preset, 'replace')}>{t(m.replace)}</button>
                    <button className="button button--secondary" type="button" disabled={busy !== null || addingTooMany} onClick={() => void apply(preset, 'merge')}>{t(m.add)}</button>
                    <button className="button button--quiet" type="button" disabled={busy !== null} onClick={() => { setChoosing(null); setError(null) }}>{t(relaxMessages.cancel)}</button>
                  </div>
                  {addingTooMany && <p className="muted">{t(m.limit, { count: audio.maxTracks })}</p>}
                </div>
              )}
              {busy === preset.id && <p role="status" className="muted relax-setting-hint">{t(m.loading)}</p>}
              {matchingPreview && audio.auditionState.status === 'error' && <p className="relax-alert" role="alert">{t(m.previewError)}</p>}
              {error?.id === preset.id && <p className="relax-alert" role="alert">{t(m[error.message], { count: audio.maxTracks })}</p>}
            </article>
          )
        })}
      </div>
    </section>
  )
}
