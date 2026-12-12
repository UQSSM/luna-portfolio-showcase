import { useState } from 'react'
import { ArrowRight, AudioLines, CalendarDays, ChartNoAxesCombined, Focus, Moon, MoonStar, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getSound, useAudio } from '../audio'
import { useMixerOverlay } from '../components/MixerOverlay'
import { localDate, useLunaData, type MixTrack } from '../data'
import { useI18n } from '../i18n'
import { home } from '../i18n/messages/home'
import { weatherMessages } from '../i18n/messages/weather'
import { latestMixes } from '../sounds/latestMixes'
import { useSoundLabels } from '../sounds/i18n'
import { findOfficialMix, OFFICIAL_MIXES } from '../sounds/presets'
import { getRelaxPreset } from '../sounds/relaxPresets'
import { HomeWeatherCard, localWeatherPhase, useWeather } from '../weather'
import { useCityPhoto } from '../weather/cityPhoto'
import { cityBackground } from './cityBackground'
import { homeScene } from './homeScene'
import './home.css'

const modeNames = {
  combined: home.soundAndBreath,
  sound: home.soundOnly,
  breathing: home.breathOnly,
}

const greetings = { morning: home.morning, day: home.afternoon, evening: home.evening, night: home.night }

const calendarFormat: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }

export default function Home() {
  const { reflections, sessions, settings } = useLunaData()
  const { loadMix } = useAudio()
  const { openMixer } = useMixerOverlay()
  const { background, clock, preferences, locationStatus } = useWeather()
  const { language, t, formatDate, formatNumber, formatTime } = useI18n()
  const labels = useSoundLabels()
  const [failedCity, setFailedCity] = useState<string>()
  const [openingMix, setOpeningMix] = useState(false)
  const [mixNotice, setMixNotice] = useState<'error' | 'partial' | 'missing' | null>(null)
  const now = new Date(clock.now)
  const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const reflection = reflections.find((record) => record.date === localDate(now))
  const recentMixes = latestMixes(settings.audio.recentMixes)
  const lastSession = sessions[0]
  const lastPreset = getRelaxPreset(lastSession?.soundPresetId)
  const lastSounds = (lastSession?.soundIds ?? (lastSession?.soundId ? [lastSession.soundId] : []))
    .flatMap(id => {
      const sound = getSound(id)
      return sound ? [labels.title(sound.id)] : []
    })
  const lastSoundLabel = lastPreset ? t(lastPreset.title) : new Intl.ListFormat(language, { style: 'short' }).format(lastSounds)
  const scene = homeScene(background)
  const location = preferences.location
  const locationDenied = location?.type === 'device' && locationStatus === 'denied'
  const cityLocation = preferences.mode === 'weather' && !locationDenied ? location : null
  const city = cityBackground(cityLocation)
  const activeCity = city !== failedCity ? city : undefined
  const dynamic = useCityPhoto(activeCity ? null : cityLocation)
  const photo = dynamic && dynamic.src !== failedCity ? dynamic : undefined
  const imagePath = activeCity ? 'cities/' + activeCity + '.webp' : 'art/' + scene.art
  const image = photo?.src ?? import.meta.env.BASE_URL + imagePath
  const greetingPhase = background.source === 'default' ? localWeatherPhase(clock.hour) : background.phase

  async function playMix(tracks: readonly MixTrack[], identity?: { id?: string; name?: string; presetId?: string }) {
    const available = tracks.filter(track => getSound(track.id))
    if (!available.length) {
      setMixNotice('missing')
      return
    }

    setOpeningMix(true)
    setMixNotice(null)
    try {
      const playing = await loadMix(available, identity)
      setMixNotice(playing ? (available.length < tracks.length ? 'partial' : null) : 'error')
    } catch {
      setMixNotice('error')
    } finally {
      setOpeningMix(false)
    }
  }

  const duration = (seconds: number) => seconds >= 60
    ? formatNumber(seconds / 60, { style: 'unit', unit: 'minute', unitDisplay: 'short', maximumFractionDigits: 1 })
    : formatNumber(seconds, { style: 'unit', unit: 'second', unitDisplay: 'short' })

  return (
    <div className="home">
      <header className="home-header">
        <p className="home-date">
          <CalendarDays size={15} aria-hidden="true" />
          <time dateTime={now.toISOString()}>
            <span>{formatDate(now, calendarFormat)}</span>
            <span className="home-date__time">{formatTime(now)}</span>
          </time>
          <span className="home-date__zone" title={t(weatherMessages.timeZone)}>{deviceTimeZone}</span>
        </p>
        <h1>{t(greetings[greetingPhase])}</h1>
        <p>{t(home.tagline)}</p>
      </header>

      <section className="home-hero" aria-labelledby="hero-title"
        data-phase={background.phase} data-scene={scene.name} data-city={activeCity ?? (photo && "dynamic")}
        data-daylight={background.daylight} data-condition={background.condition ?? undefined} data-source={background.source}>
        <img key={image} className="home-hero__art" src={image}
          alt="" fetchPriority={photo ? 'auto' : 'high'} onError={() => {
            if (photo || activeCity) setFailedCity(photo?.src ?? activeCity)
          }} />
        <HomeWeatherCard photo={photo?.credit} />
        <div className="home-hero__content">
          <p className="eyebrow"><MoonStar size={16} strokeWidth={1.65} aria-hidden="true" /> {t(home.guided)}</p>
          <h2 id="hero-title">{t(home.hero)}</h2>
          <p>{t(home.heroDetails)}</p>
          <Link to="/relax" className="button button--primary"><Play size={16} fill="currentColor" aria-hidden="true" /> {t(home.start)}</Link>
        </div>
      </section>

      <div className="home-actions">
        <Link to="/sounds" className="home-action surface">
          <span className="home-action__icon"><AudioLines size={25} strokeWidth={1.65} aria-hidden="true" /></span>
          <span><strong>{t(home.explore)}</strong><span>{t(home.exploreDetails)}</span></span>
          <ArrowRight className="home-action__arrow" size={19} aria-hidden="true" />
        </Link>
        <Link to="/insights" className="home-action home-action--insights surface">
          <span className="home-action__icon"><ChartNoAxesCombined size={24} strokeWidth={1.65} aria-hidden="true" /></span>
          <span><strong>{t(home.insights)}</strong><span>{t(home.insightsDetails)}</span></span>
          <ArrowRight className="home-action__arrow" size={19} aria-hidden="true" />
        </Link>
      </div>

      <section className="home-mixes" aria-labelledby="recommendations-title">
        <header className="home-section-heading">
          <h2 id="recommendations-title">{t(home.recommendations)}</h2>
          <button type="button" className="home-text-link" onClick={() => openMixer('tracks')}>
            {t(home.openMixer)} <ArrowRight size={14} aria-hidden="true" />
          </button>
        </header>
        {mixNotice && <p className="storage-alert" role="status">
          {t(mixNotice === 'partial' ? home.partialMix : mixNotice === 'missing' ? home.missingMix : home.audioError)}
        </p>}
        <div className="home-mixes__grid">
          {OFFICIAL_MIXES.map(preset => (
            <button
              type="button"
              key={preset.id}
              className="home-mix"
              disabled={openingMix}
              onClick={() => void playMix(preset.tracks, { id: preset.id, presetId: preset.id })}
              aria-label={t(home.playMix, { title: t(preset.title) })}
            >
              <img src={`${import.meta.env.BASE_URL}art/${preset.artwork}`} alt="" loading="lazy" />
              <span className="home-mix__details">
                <strong>{t(preset.title)}</strong>
                <span>{t(home.trackCount, { count: preset.tracks.length })}</span>
              </span>
              <span className="home-mix__play"><Play size={15} fill="currentColor" aria-hidden="true" /></span>
            </button>
          ))}
        </div>
      </section>

      {recentMixes.length > 0 && (
        <section className="home-mixes" aria-labelledby="recent-mixes-title">
          <header className="home-section-heading"><h2 id="recent-mixes-title">{t(home.recentMixes)}</h2></header>
          <ul className="home-recent-mixes">
            {recentMixes.map(mix => {
              const official = OFFICIAL_MIXES.find(candidate => candidate.id === mix.presetId) ?? findOfficialMix(mix.tracks)
              const preset = getRelaxPreset(mix.presetId) ?? official
              const title = mix.name ?? (preset ? t(preset.title) : t(home.mix))
              return (
                <li key={mix.usedAt + mix.tracks.map(track => track.id).join('-')}>
                  <button
                    type="button"
                    className="home-recent-mix surface"
                    aria-label={t(home.playMix, { title })}
                    disabled={openingMix}
                    onClick={() => void playMix(mix.tracks, { id: preset?.id, presetId: preset?.id, name: mix.name })}
                  >
                    <span className="home-recent-mix__art">
                      {official ? <img src={`${import.meta.env.BASE_URL}art/${official.artwork}`} alt="" loading="lazy" />
                        : <AudioLines size={19} aria-hidden="true" />}
                    </span>
                    <span className="home-recent-mix__details"><strong>{title}</strong><small>{t(home.trackCount, { count: mix.tracks.length })}</small></span>
                    <Play className="home-recent-mix__play" size={15} fill="currentColor" aria-hidden="true" />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="home-overview">
        <section aria-labelledby="today-title">
          <h2 id="today-title">{t(home.today)}</h2>
          <div className="home-panel surface">
            <div className="home-metrics">
              <div><Moon size={17} aria-hidden="true" /><span>{t(home.quality)}</span><strong>{reflection ? `${reflection.sleepQuality === undefined ? '—' : formatNumber(reflection.sleepQuality)}/${formatNumber(5)}` : '—'}</strong></div>
              <div><Focus size={17} aria-hidden="true" /><span>{t(home.focus)}</span><strong>{reflection ? `${reflection.focus === undefined ? '—' : formatNumber(reflection.focus)}/${formatNumber(5)}` : '—'}</strong></div>
            </div>
            <p>{t(reflection ? home.saved : home.checkInDetails)}</p>
            <Link className="home-text-link" to="/journal">{t(reflection ? home.openJournal : home.addCheckIn)} <ArrowRight size={14} aria-hidden="true" /></Link>
          </div>
        </section>
        <section aria-labelledby="recent-title">
          <h2 id="recent-title">{t(home.recentSession)}</h2>
          <div className="home-panel home-panel--recent surface">
            <span className="home-recent__icon"><MoonStar size={23} strokeWidth={1.6} aria-hidden="true" /></span>
            {lastSession ? (
              <>
                <strong>{t(modeNames[lastSession.mode])}</strong>
                <p>{lastSoundLabel && <>{lastSoundLabel} · </>}{duration(lastSession.durationSeconds)} · {t(lastSession.completed ? home.completed : home.ended)}</p>
                <p>{formatDate(lastSession.startedAt, { dateStyle: 'medium', timeStyle: 'short' })}</p>
              </>
            ) : (
              <>
                <strong>{t(home.noSession)}</strong>
                <p>{t(home.noSessionDetails)}</p>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
