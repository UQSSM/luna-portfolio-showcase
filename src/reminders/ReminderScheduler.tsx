import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, X } from 'lucide-react'
import { localDate, useLunaData } from '../data'
import { useI18n } from '../i18n'
import { reminderMessages as messages } from '../i18n/messages/reminders'
import { dueReminderDate, showBrowserReminder } from './schedule'
import './ReminderScheduler.css'

export function ReminderScheduler() {
  const { language, t } = useI18n()
  const { ready, isDemo, settings, claimReminder } = useLunaData()
  const { reminders } = settings
  const { enabled, paused, time, weekdays, weekends, silent } = reminders
  const pending = useRef(false)
  const active = useRef(false)
  const [messageDate, setMessageDate] = useState<string | null>(null)

  const showReminder = useEffectEvent((date: string, quiet: boolean) => {
    if (!active.current || isDemo || localDate() !== date) return
    if (!quiet && showBrowserReminder(date, {
      title: t(messages.title),
      body: t(messages.body),
      language,
    })) return
    setMessageDate(date)
  })

  const checkReminder = useEffectEvent(async () => {
    if (!ready || isDemo || pending.current) return

    const date = dueReminderDate(reminders, new Date())
    if (!date) return

    pending.current = true
    try {
      if (await claimReminder(date, reminders)) showReminder(date, reminders.silent)
    } catch {
      // A temporary IndexedDB failure leaves this date available for the next check.
    } finally {
      pending.current = false
    }
  })

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  useEffect(() => {
    if (!ready || isDemo || !enabled || paused) return

    let activeCheck = true
    function check() {
      if (activeCheck) void checkReminder()
    }

    queueMicrotask(check)
    const timer = window.setInterval(check, 15_000)
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)

    return () => {
      activeCheck = false
      window.clearInterval(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [ready, enabled, paused, isDemo, time, weekdays, weekends, silent])

  if (!messageDate || isDemo || !enabled || paused || messageDate !== localDate()) return null

  return (
    <div className="reminder-toast" role="region" aria-label={t(messages.region)}>
      <Bell className="reminder-toast-icon" size={21} aria-hidden="true" />
      <div className="reminder-toast-copy">
        <div role="status">
          <strong>{t(messages.title)}</strong>
          <p>{t(messages.body)}</p>
        </div>
        <Link to="/relax" onClick={() => setMessageDate(null)}>{t(messages.start)}</Link>
      </div>
      <button type="button" className="icon-button" aria-label={t(messages.dismiss)} onClick={() => setMessageDate(null)}>
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  )
}
