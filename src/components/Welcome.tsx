import { ArrowRight, FlaskConical, Mail, MoonStar } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { useCloudAccount } from '../cloud'
import { AccountCard } from '../cloud/AccountCard'
import { useI18n } from '../i18n'
import { accountMessages } from '../i18n/messages/account'
import { onboardingMessages as messages, welcomeCopy as copy } from '../i18n/messages/onboarding'
import './welcome.css'

export function Welcome({ controls, onDemo, onPersonal }: {
  controls: ReactNode
  onDemo: () => void
  onPersonal: () => void
}) {
  const { t } = useI18n()
  const account = useCloudAccount()
  const [showAccount, setShowAccount] = useState(false)
  const demoDialog = useRef<HTMLDialogElement>(null)

  return (
    <div className="welcome">
      <img className="welcome__art" src={`${import.meta.env.BASE_URL}art/hero.webp`} alt="" fetchPriority="high" />
      <header className="welcome__toolbar">{controls}</header>
      <main className="welcome__main" aria-label={t(messages.title)}>
        {showAccount ? (
          <section className="welcome__panel surface welcome__account">
            <button type="button" className="button button--quiet" onClick={() => {
              account.cancelSignIn()
              setShowAccount(false)
            }}>{t(copy.back)}</button>
            <AccountCard initiallyOpen />
            <button type="button" className="button button--secondary" onClick={onPersonal}>{t(messages.personal)}</button>
          </section>
        ) : <section className="welcome__panel surface" aria-labelledby="welcome-title">
          <span className="brand-icon"><MoonStar size={24} strokeWidth={1.65} aria-hidden="true" /></span>
          <h1 id="welcome-title">{t(messages.title)}</h1>
          <p className="welcome__description">{t(messages.description)}</p>
          <p className="welcome__details">{t(copy.about)}</p>
          <div className="welcome__actions">
            <button className="button button--primary" type="button" onClick={() => setShowAccount(true)}>
              <Mail size={18} aria-hidden="true" /> {t(accountMessages.signIn)}
            </button>
            <button className="button button--secondary" type="button" onClick={onPersonal}>
              {t(messages.personal)} <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button className="button button--secondary" type="button" onClick={() => demoDialog.current?.showModal()}>
              <FlaskConical size={18} aria-hidden="true" /> {t(messages.demo)}
            </button>
          </div>
          <p className="welcome__guest">{t(copy.fullAccess)}</p>
          <div className="welcome__about">
            <p>{t(copy.listen)}</p>
            <p>{t(copy.purpose)}</p>
            <p className="welcome__closing">{t(copy.closing)}</p>
          </div>
        </section>}
      </main>
      <dialog className="surface welcome__dialog" ref={demoDialog} aria-labelledby="demo-explainer-title">
        <h2 id="demo-explainer-title">{t(copy.demoTitle)}</h2>
        <p>{t(copy.demoIntro)}</p>
        <ul><li>{t(copy.demoSounds)}</li><li>{t(copy.demoJournal)}</li><li>{t(copy.demoInsights)}</li></ul>
        <p>{t(copy.demoIsolation)}</p>
        <form method="dialog" className="welcome__dialog-actions">
          <button className="button button--secondary" type="submit" autoFocus>{t(accountMessages.cancel)}</button>
          <button className="button button--primary" type="button" onClick={() => {
            demoDialog.current?.close()
            onDemo()
          }}>{t(copy.demoStart)}</button>
        </form>
      </dialog>
    </div>
  )
}
