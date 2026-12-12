import { useEffect, useOptimistic, useState, useTransition } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowUpRight, AudioLines, Bell, CalendarDays, Clock3, FlaskConical, LockKeyhole, PauseCircle, VolumeX,
} from 'lucide-react'
import { AccountDeletionCard } from '../cloud/AccountDeletionCard'
import { AccountCard } from '../cloud/AccountCard'
import { FADE_SECONDS, useLunaData, type FadeSeconds, type ReminderSettings } from '../data'
import { downloadBackup } from '../data/backupDownload'
import { useI18n } from '../i18n'
import { privacyMessages } from '../i18n/messages/privacy'
import { settingsMessages as messages } from '../i18n/messages/settings'
import { PwaInstall } from '../pwa'
import { AudioCacheSettings } from '../pwa/AudioCacheSettings'
import { browserPermission, type BrowserPermission } from '../reminders/schedule'
import { ThemeSettings, useThemePreference } from '../theme'
import { WeatherSettings, useWeather } from '../weather'
import './Settings.css'

const permissionLabels = {
  default: messages.permissionDefault,
  granted: messages.permissionGranted,
  denied: messages.permissionDenied,
  unsupported: messages.permissionUnsupported,
} satisfies Record<BrowserPermission, unknown>

type ReminderNotice = 'reminderSaveError' | 'permissionError'

function SettingsSwitch({
  id,
  label,
  checked,
  disabled,
  onChange,
}: {
  id: string
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="settings-switch" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-label={label}
        aria-describedby={`${id}-hint`}
        checked={checked}
        disabled={disabled}
        onChange={event => onChange(event.target.checked)}
      />
      <span aria-hidden="true" />
    </label>
  )
}

function PlaybackSettings() {
  const { t, formatNumber } = useI18n()
  const { ready, settings, updateSettings } = useLunaData()
  const [saving, startSaving] = useTransition()
  const [notice, setNotice] = useState(false)
  const [duration, setDurationPreview] = useOptimistic(settings.audio.fadeSeconds)

  function changeDuration(fadeSeconds: FadeSeconds) {
    setNotice(false)
    startSaving(async () => {
      setDurationPreview(fadeSeconds)
      try {
        await updateSettings(current => ({ audio: { ...current.audio, fadeSeconds } }))
      } catch {
        setNotice(true)
      }
    })
  }

  return (
    <section className="surface settings-card" aria-labelledby="settings-audio">
      <div className="settings-card-title">
        <span className="settings-card-icon"><AudioLines size={21} aria-hidden="true" /></span>
        <h2 id="settings-audio">{t(messages.audioTitle)}</h2>
      </div>
      <fieldset className="settings-fade" aria-describedby="fade-duration-hint" disabled={saving || !ready}>
        <legend>{t(messages.fadeDuration)}</legend>
        <p id="fade-duration-hint">{t(messages.fadeHint)}</p>
        <div className="settings-fade-options">
          {FADE_SECONDS.map(seconds => (
            <label key={seconds}>
              <input
                type="radio"
                name="fade-duration"
                value={seconds}
                checked={duration === seconds}
                onChange={() => changeDuration(seconds)}
              />
              <span>{formatNumber(seconds, { style: 'unit', unit: 'second', unitDisplay: 'long' })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {notice && <p className="settings-error" role="alert">{t(messages.audioSaveError)}</p>}
    </section>
  )
}

function ReminderSettingsCard() {
  const { t, language } = useI18n()
  const { isDemo, ready, settings, updateSettings } = useLunaData()
  const [permission, setPermission] = useState(browserPermission)
  const [askingPermission, setAskingPermission] = useState(false)
  const [saving, startSaving] = useTransition()
  const [reminders, updateReminderPreview] = useOptimistic(
    settings.reminders,
    (current, changes: Partial<ReminderSettings>) => ({ ...current, ...changes }),
  )
  const [timeDraft, setTimeDraft] = useState<string | null>(null)
  const [notice, setNotice] = useState<ReminderNotice | null>(null)
  const controlsDisabled = saving || !ready

  useEffect(() => {
    function refreshPermission() {
      setPermission(browserPermission())
    }

    window.addEventListener('focus', refreshPermission)
    document.addEventListener('visibilitychange', refreshPermission)
    return () => {
      window.removeEventListener('focus', refreshPermission)
      document.removeEventListener('visibilitychange', refreshPermission)
    }
  }, [])

  function changeReminders(changes: Partial<ReminderSettings>) {
    setNotice(null)
    startSaving(async () => {
      updateReminderPreview(changes)
      try {
        await updateSettings(current => ({ reminders: { ...current.reminders, ...changes } }))
      } catch {
        setNotice('reminderSaveError')
      }
    })
  }

  async function requestPermission() {
    setAskingPermission(true)
    setNotice(null)
    try {
      setPermission(await Notification.requestPermission())
    } catch {
      setNotice('permissionError')
    } finally {
      setAskingPermission(false)
    }
  }

  return (
    <section className="surface settings-card settings-reminders" aria-labelledby="settings-reminders">
      <div className="settings-card-title">
        <span className="settings-card-icon"><Bell size={21} aria-hidden="true" /></span>
        <div>
          <h2 id="settings-reminders">{t(messages.schedule)}</h2>
          <p>{t(messages.scheduleHint)}</p>
        </div>
      </div>

      <div className="settings-row">
        <div>
          <label className="settings-row-label" htmlFor="reminder-enabled">{t(messages.enableReminders)}</label>
          <p id="reminder-enabled-hint">{t(messages.frequency)}</p>
        </div>
        <SettingsSwitch id="reminder-enabled" label={t(messages.enableReminders)} checked={reminders.enabled}
          disabled={controlsDisabled} onChange={enabled => changeReminders({ enabled })} />
      </div>

      <div className="settings-row settings-row--time">
        <div className="settings-row-text">
          <Clock3 size={17} aria-hidden="true" />
          <div>
            <label className="settings-row-label" htmlFor="reminder-time">{t(messages.reminderTime)}</label>
            <p id="reminder-time-hint">{t(messages.timeHint)}</p>
          </div>
        </div>
        <div className="settings-time field">
          <input
            id="reminder-time"
            type="time"
            lang={language}
            aria-describedby="reminder-time-hint"
            required
            value={timeDraft ?? reminders.time}
            disabled={!ready}
            onChange={event => {
              const time = event.target.value
              setTimeDraft(time)
              if (time) changeReminders({ time })
            }}
            onBlur={() => setTimeDraft(null)}
          />
        </div>
      </div>

      <fieldset className="settings-days" disabled={controlsDisabled}>
        <legend><CalendarDays size={17} aria-hidden="true" /> {t(messages.reminderDays)}</legend>
        <div className="settings-options">
          <label>
            <input type="checkbox" checked={reminders.weekdays}
              onChange={event => changeReminders({ weekdays: event.target.checked })} />
            <span>{t(messages.weekdays)} <small>{t(messages.weekdaysHint)}</small></span>
          </label>
          <label>
            <input type="checkbox" checked={reminders.weekends}
              onChange={event => changeReminders({ weekends: event.target.checked })} />
            <span>{t(messages.weekends)} <small>{t(messages.weekendsHint)}</small></span>
          </label>
        </div>
        {!reminders.weekdays && !reminders.weekends && <p>{t(messages.selectDaysHint)}</p>}
      </fieldset>

      <div className="settings-row">
        <div className="settings-row-text">
          <PauseCircle size={17} aria-hidden="true" />
          <div>
            <label className="settings-row-label" htmlFor="reminder-paused">{t(messages.pauseReminders)}</label>
            <p id="reminder-paused-hint">{t(messages.pauseHint)}</p>
          </div>
        </div>
        <SettingsSwitch id="reminder-paused" label={t(messages.pauseReminders)} checked={reminders.paused}
          disabled={controlsDisabled} onChange={paused => changeReminders({ paused })} />
      </div>

      <div className="settings-row">
        <div className="settings-row-text">
          <VolumeX size={17} aria-hidden="true" />
          <div>
            <label className="settings-row-label" htmlFor="reminder-silent">{t(messages.silentMode)}</label>
            <p id="reminder-silent-hint">{t(messages.silentHint)}</p>
          </div>
        </div>
        <SettingsSwitch id="reminder-silent" label={t(messages.silentMode)} checked={reminders.silent}
          disabled={controlsDisabled} onChange={silent => changeReminders({ silent })} />
      </div>

      <div className="settings-permission">
        <div className="settings-permission-title">
          <h3>{t(messages.notifications)}</h3>
          {!isDemo && <span className="settings-permission-status" role="status">{t(permissionLabels[permission])}</span>}
        </div>
        <p>{t(messages.notificationLimits)}</p>
        {isDemo && <p>{t(messages.demoNotifications)}</p>}
        {permission === 'denied' && !isDemo && <p>{t(messages.changePermission)}</p>}
        {permission === 'default' && !isDemo && (
          <button type="button" className="button button--secondary" onClick={() => void requestPermission()} disabled={askingPermission}>
            {t(askingPermission ? messages.waitingPermission : messages.allowNotifications)}
          </button>
        )}
      </div>
      {notice && <p className="settings-error" role="alert">{t(messages[notice])}</p>}
    </section>
  )
}

export function Settings() {
  const { language, t } = useI18n()
  const { enterDemo, exitDemo, isDemo, ready, getPersonalBackup } = useLunaData()
  const theme = useThemePreference()?.preference
  const { preferences: weather } = useWeather()
  const [exportState, setExportState] = useState<'exporting' | 'exported' | 'exportError'>()

  async function exportData() {
    setExportState('exporting')
    try {
      const backup = await getPersonalBackup()
      downloadBackup({
        ...backup,
        preferences: backup.preferences ?? {
          language, theme, backgroundMode: weather.mode,
          city: weather.location?.type === 'city' ? weather.location : undefined,
        },
      })
      setExportState('exported')
    } catch {
      setExportState('exportError')
    }
  }
  const navigate = useNavigate()

  function previewDemo() {
    enterDemo()
    navigate('/insights')
  }

  return (
    <div className="settings-page">
      <header className="page-heading">
        <p className="eyebrow">{t(messages.preferences)}</p>
        <h1>{t(messages.title)}</h1>
        <p>{t(messages.intro)}</p>
      </header>

      <div className="settings-layout">
        <div className="settings-personalization">
          <AccountCard />
          <ThemeSettings />
          <WeatherSettings />
        </div>
        <div className="settings-main">
          <PlaybackSettings />
          <ReminderSettingsCard />
        </div>

        <div className="settings-aside">
          <PwaInstall />
          <AudioCacheSettings />
          <section className="surface settings-card settings-side-card" aria-labelledby="settings-demo">
            <span className="settings-card-icon"><FlaskConical size={21} aria-hidden="true" /></span>
            <h2 id="settings-demo">{t(messages.demoTitle)}</h2>
            <p>{t(isDemo ? messages.demoHint : messages.demoPersonalHint)}</p>
            {isDemo ? (
              <button type="button" className="button button--secondary" onClick={exitDemo}>{t(messages.returnPersonal)}</button>
            ) : (
              <button type="button" className="button button--secondary" onClick={previewDemo}>
                {t(messages.exploreDemo)} <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            )}
          </section>

          <section className="surface settings-card settings-side-card" aria-labelledby="settings-data">
            <span className="settings-card-icon settings-card-icon--warm"><LockKeyhole size={20} aria-hidden="true" /></span>
            <h2 id="settings-data">{t(messages.privacyTitle)}</h2>
            <p>{t(privacyMessages.exportIntro)}</p>
            <button type="button" className="button button--secondary" disabled={isDemo || !ready || exportState === 'exporting'}
              onClick={() => void exportData()}>
              {t(exportState === 'exporting' ? privacyMessages.exporting : privacyMessages.export)}
            </button>
            {exportState && exportState !== 'exporting' &&
              <p role={exportState === 'exportError' ? 'alert' : 'status'}>{t(privacyMessages[exportState])}</p>}
            <Link to="/privacy" className="settings-text-link">
              {t(messages.manageData)} <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </section>
          <AccountDeletionCard />
        </div>
      </div>
    </div>
  )
}

export default Settings
