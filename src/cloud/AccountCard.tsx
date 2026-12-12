import { Cloud, Download, LogOut, RefreshCw } from 'lucide-react'
import { useEffect, useId, useState, type FormEvent } from 'react'
import { useLunaData } from '../data'
import { downloadBackup } from '../data/backupDownload'
import { useI18n } from '../i18n'
import { accountMenuMessages as menu, accountMessages as messages, authFlowMessages as auth } from '../i18n/messages/account'
import { useCloudAccount } from './index'
import './account.css'

export function AccountCard({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const account = useCloudAccount()
  const { isDemo, ready, getPersonalBackup } = useLunaData()
  const { t, formatDate, formatNumber } = useI18n()
  const titleId = useId()
  const codeHintId = useId()
  const [showForm, setShowForm] = useState(initiallyOpen)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [actionFailed, setActionFailed] = useState(false)
  const [retryEmail, setRetryEmail] = useState('')
  const [clock, setClock] = useState(Date.now)

  const awaitingCode = account.authPrompt === 'otp' || account.authPrompt === 'otp-error'
  const state = account.status === 'disabled' ? messages.guest : messages[account.status]
  const isOffline = !navigator.onLine || account.status === 'offline'
  const resendAt = account.resendAt ?? 0
  const countdown = Math.max(0, Math.ceil((resendAt - clock) / 1000))

  useEffect(() => {
    if (!resendAt) return
    setClock(Date.now())
    const timer = window.setInterval(() => {
      const now = Date.now()
      setClock(now)
      if (now >= resendAt) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendAt])

  useEffect(() => {
    if (!retryEmail || account.isBusy) return
    setRetryEmail('')
    void account.logIn(retryEmail).catch(() => setActionFailed(true))
  }, [account.isBusy, account.logIn, retryEmail])

  async function perform(action: () => void | Promise<unknown>) {
    setActionFailed(false)
    try {
      await action()
    } catch {
      setActionFailed(true)
    }
  }

  function cancel() {
    account.cancelSignIn()
    setShowForm(false)
    setCode('')
    setRetryEmail('')
    setActionFailed(false)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (awaitingCode) {
      void perform(() => account.submitCode(code.trim()))
      setCode('')
    } else {
      void perform(() => account.logIn(email.trim()))
    }
  }

  return (
    <section className="surface settings-card account-card" aria-labelledby={titleId}>
      <div className="settings-card-title">
        <span className="settings-card-icon"><Cloud size={21} aria-hidden="true" /></span>
        <h2 id={titleId}>{t(messages.title)}</h2>
      </div>
      <p className="account-card__status" role="status">{t(state)}</p>
      {isDemo ? <p className="muted">{t(messages.demoUnavailable)}</p> : account.accountEmail ? (
        <>
          <p className="account-card__email">{t(auth.signedIn)} · {account.accountEmail}</p>
          {account.guestMerged && <p role="status">{t(auth.guestMerged)}</p>}
          <dl className="account-card__details">
            <div><dt>{t(messages.device)}</dt><dd>{t(messages.thisBrowser)}</dd></div>
            <div><dt>{t(messages.lastSync)}</dt><dd>{account.lastSyncedAt
              ? formatDate(account.lastSyncedAt, { dateStyle: 'short', timeStyle: 'short' })
              : t(messages.neverSynced)}</dd></div>
          </dl>
          <div className="account-card__actions">
            <button className="button button--secondary" type="button" disabled={account.isBusy || account.syncing || account.status === 'offline'}
              onClick={() => void perform(account.syncNow)}><RefreshCw size={16} aria-hidden="true" />{t(messages.syncNow)}</button>
            <button className="button button--quiet" type="button" disabled={!ready}
              onClick={() => void perform(async () => downloadBackup(await getPersonalBackup()))}><Download size={16} aria-hidden="true" />{t(messages.exportData)}</button>
            <button className="button button--quiet" type="button" disabled={account.isBusy}
              onClick={() => { setShowForm(false); setEmail(''); void perform(account.signOut) }}><LogOut size={16} aria-hidden="true" />{t(messages.signOut)}</button>
          </div>

        </>
      ) : (
        <>
          <p className="muted">{t(messages.guestDetails)}</p>
          {!account.configured ? <p className="muted">{t(messages.configPending)}</p> : showForm || awaitingCode ? (
            <form className="account-card__form" onSubmit={submit}>
              {awaitingCode ? (
                <>
                  <label className="field">
                    <span>{t(messages.code)}</span>
                    <input type="text" autoComplete="one-time-code" inputMode="numeric" maxLength={32}
                      aria-describedby={codeHintId} required value={code} onChange={(event) => setCode(event.target.value)} />
                  </label>
                  <p className="muted" id={codeHintId}>{t(messages.codeHint)}</p>
                  <button className="button button--quiet" type="button" disabled={Boolean(countdown) || isOffline}
                    onClick={() => {
                      setRetryEmail(account.authEmail ?? email.trim())
                      setCode('')
                      account.cancelSignIn()
                    }}>{t(countdown ? auth.countdown : auth.resend, { seconds: formatNumber(countdown) })}</button>
                </>
              ) : (
                <>
                  <label className="field">
                    <span>{t(messages.email)}</span>
                    <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
                  </label>
                  <p className="muted">{t(messages.guestCopy)}</p>
                </>
              )}
              <div className="account-card__actions">
                <button className="button button--primary" type="submit" disabled={isOffline || (!awaitingCode && (account.isBusy || countdown > 0))}>
                  {t(awaitingCode ? messages.verifyCode : account.isBusy ? auth.sending : countdown ? auth.countdown : messages.sendCode,
                    { seconds: formatNumber(countdown) })}
                </button>
                <button className="button button--quiet" type="button" onClick={cancel}>{t(messages.cancel)}</button>
              </div>
            </form>
          ) : <button className="button button--secondary" type="button" onClick={() => setShowForm(true)}>{t(messages.signIn)}</button>}
        </>
      )}
      {isOffline && !isDemo && !account.accountEmail && account.configured && <p role="status">{t(auth.offline)}</p>}
      {account.sessionExpired && !isDemo && <p role="status">{t(menu.sessionExpired)}</p>}
      {(actionFailed || account.error || account.authPrompt === 'otp-error') && (
        <p className="settings-error" role="alert">{t(account.authPrompt === 'otp-error' ? auth.invalidCode
          : account.authFailure === 'email' ? auth.invalidEmail
          : account.authFailure === 'rate' ? auth.rateLimited : messages.actionFailed)}</p>
      )}
    </section>
  )
}
