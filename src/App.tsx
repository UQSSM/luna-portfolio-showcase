import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AudioLines, BookOpen, ChartNoAxesCombined, ChevronDown, ChevronRight, Globe2,
  House, LockKeyhole, MoonStar, Settings2, Shield, Waves, X,
} from 'lucide-react'
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AudioProvider } from './audio'
import { CloudAccountProvider, useCloudAccount } from './cloud'
import { AccountMenu } from './cloud/AccountMenu'
import { redirectAccountPreferences } from './cloud/devicePreferences'
import { MiniPlayer } from './components/MiniPlayer'
import { MixerOverlayProvider } from './components/MixerOverlay'
import { Welcome } from './components/Welcome'
import { LunaDataProvider, useLunaData } from './data'
import { isLanguage, LANGUAGES, readLanguage, useI18n, type Message } from './i18n'
import { accountMenuMessages, accountMessages } from './i18n/messages/account'
import { onboardingMessages } from './i18n/messages/onboarding'
import { shell } from './i18n/messages/shell'
import Home from './pages/Home'
import { PwaProvider, PwaUpdateNotice } from './pwa'
import { readThemePreference, ThemeSelect, useThemePreference } from './theme'
import { useWeather } from './weather'

const Relax = lazy(() => import('./pages/Relax'))
const Sounds = lazy(() => import('./pages/Sounds'))
const Journal = lazy(() => import('./pages/Journal'))
const Insights = lazy(() => import('./pages/Insights'))
const Settings = lazy(() => import('./pages/Settings'))
const Privacy = lazy(() => import('./pages/Privacy'))
const ReminderScheduler = lazy(() => import('./reminders/ReminderScheduler').then(({ ReminderScheduler }) => ({ default: ReminderScheduler })))

const mainLinks = [
  { path: '/', label: shell.home, icon: House },
  { path: '/relax', label: shell.relax, icon: Waves },
  { path: '/sounds', label: shell.sounds, icon: AudioLines },
  { path: '/journal', label: shell.journal, icon: BookOpen },
  { path: '/insights', label: shell.insights, icon: ChartNoAxesCombined },
]

const utilityLinks = [
  { path: '/settings', label: shell.settings, icon: Settings2 },
  { path: '/privacy', label: shell.privacy, icon: Shield },
]

const pageTitles = new Map([...mainLinks, ...utilityLinks].map(({ path, label }) => [path, label]))

function Brand() {
  const { t } = useI18n()
  return (
    <Link to="/" className="brand" aria-label={t(shell.brandHome)}>
      <span className="brand-icon"><MoonStar size={23} strokeWidth={1.65} aria-hidden="true" /></span>
      <span>
        <span className="brand-name">Luna <span>2.9.2</span></span>
        <span className="brand-subtitle">{t(shell.brand)}</span>
      </span>
    </Link>
  )
}

function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n()
  return (
    <div className="language-switch">
      <Globe2 className="language-switch__globe" size={18} strokeWidth={1.75} aria-hidden="true" />
      <select
        value={language}
        aria-label={t(shell.language)}
        onChange={(event) => {
          if (isLanguage(event.target.value)) setLanguage(event.target.value)
        }}
      >
        {Object.entries(LANGUAGES).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
      </select>
      <ChevronDown className="language-switch__chevron" size={15} aria-hidden="true" />
    </div>
  )
}

function HeaderSettings() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const { t } = useI18n()
  const close = () => dialog.current?.close()

  return (
    <>
      <button className="icon-button" type="button" aria-label={t(shell.settings)} title={t(shell.settings)}
        aria-haspopup="dialog" aria-expanded={open} onClick={() => {
          dialog.current?.showModal()
          setOpen(true)
        }}>
        <Settings2 size={21} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="surface account-menu header-settings" aria-labelledby="header-settings-title"
        onClose={() => setOpen(false)}
        onClick={event => { if (event.target === event.currentTarget) close() }}>
        <div className="header-settings__content">
          <h2 id="header-settings-title">{t(shell.settings)}</h2>
          <button className="icon-button account-menu__close" type="button" aria-label={t(accountMenuMessages.close)} onClick={close}>
            <X size={18} aria-hidden="true" />
          </button>
          <div className="header-settings__preferences">
            <LanguageSwitcher />
            <ThemeSelect />
          </div>
          {utilityLinks.map(({ path, label, icon: Icon }) => (
            <Link key={path} className="nav-link" to={path} onClick={close}>
              <Icon size={18} aria-hidden="true" />{t(path === '/settings' ? shell.preferences : label)}
            </Link>
          ))}
        </div>
      </dialog>
    </>
  )
}

function Navigation({ links, className, label }: { links: typeof mainLinks; className: string; label: Message }) {
  const { t } = useI18n()
  return (
    <nav className={className} aria-label={t(label)}>
      {links.map(({ path, label: name, icon: Icon }) => (
        <NavLink
          className={({ isActive }) => isActive ? 'nav-link nav-link--active' : 'nav-link'}
          end={path === '/'}
          key={path}
          to={path}
        >
          <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
          <span>{t(name)}</span>
        </NavLink>
      ))}
    </nav>
  )
}

function SideBar() {
  const { t } = useI18n()
  return (
    <aside className="sidebar">
      <Brand />
      <Navigation className="sidebar-nav" links={mainLinks} label={shell.mainNav} />
      <div className="sidebar-bottom">
        <Navigation className="sidebar-nav" links={utilityLinks} label={shell.preferences} />
        <Link to="/privacy" className="sidebar-privacy">
          <LockKeyhole size={15} strokeWidth={1.7} aria-hidden="true" />
          {t(shell.onDevice)}
          <ChevronRight size={15} strokeWidth={1.65} aria-hidden="true" />
        </Link>
      </div>
    </aside>
  )
}

function DemoBanner() {
  const { isDemo, exitDemo } = useLunaData()
  const { t } = useI18n()
  if (!isDemo) return null

  return (
    <div className="demo-banner">
      <div role="status">
        <strong>{t(shell.demo)}</strong>
        <span>{t(shell.demoDetails)}</span>
      </div>
      <button type="button" className="button button--quiet" onClick={exitDemo}>{t(shell.exitDemo)}</button>
    </div>
  )
}

function AppShell() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { dataError, isDemo, onboardingComplete, chooseExperience, ready } = useLunaData()
  const { t } = useI18n()
  const enteringFromWelcome = useRef(!onboardingComplete)
  const main = useRef<HTMLElement>(null)

  useEffect(() => {
    const title = onboardingComplete ? pageTitles.get(pathname) ?? shell.missing : onboardingMessages.title
    document.title = `${t(title)} · Luna 2.9.2`
  }, [onboardingComplete, pathname, t])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [onboardingComplete, pathname])

  useEffect(() => {
    if (onboardingComplete && enteringFromWelcome.current) {
      enteringFromWelcome.current = false
      main.current?.focus({ preventScroll: true })
    }
  }, [onboardingComplete])

  if (!onboardingComplete && !ready && !dataError) return <main className="route-loading" role="status">{t(shell.loading)}</main>

  if (!onboardingComplete) {
    return (
      <Welcome
        controls={<><ThemeSelect compact /><LanguageSwitcher /></>}
        onPersonal={() => chooseExperience('personal')}
        onDemo={() => {
          chooseExperience('demo')
          navigate('/insights', { replace: true })
        }}
      />
    )
  }

  return (
    <div className="app-shell isolate">
      <a className="skip-link" href="#main-content">{t(shell.skip)}</a>
      <SideBar />
      <header className="top-bar">
        <div className="mobile-header-brand"><Brand /></div>
        <div className="top-bar-tools">
          <HeaderSettings />
          <AccountMenu />
        </div>
      </header>
      <Navigation className="mobile-nav" links={mainLinks} label={shell.mobileNav} />
      <main id="main-content" className="main-content" tabIndex={-1} ref={main}>
        <DemoBanner />
        {dataError && !isDemo && <p className="storage-alert" role="alert">{t(shell.storageError)}</p>}
        <Suspense fallback={<p className="route-loading" role="status">{t(shell.loading)}</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/relax" element={<Relax />} />
            <Route path="/sounds" element={<Sounds />} />
            <Route path="/journal" element={<Journal />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="*" element={<MissingPage />} />
          </Routes>
        </Suspense>
      </main>
      <MiniPlayer />
      <PwaUpdateNotice />
      <Suspense fallback={null}><ReminderScheduler /></Suspense>
    </div>
  )
}

function MissingPage() {
  const { t } = useI18n()
  return (
    <div className="page-heading">
      <h1>{t(shell.missing)}</h1>
      <p>{t(shell.missingDetails)}</p>
      <Link className="button button--primary" to="/">{t(shell.goHome)}</Link>
    </div>
  )
}

function AccountPreferences() {
  const { isDemo } = useLunaData()
  const { preferences, setPreference, vault } = useCloudAccount()
  const { setLanguage } = useI18n()
  const chooseTheme = useThemePreference()?.chooseTheme
  const { setAccountWeather, restoreDeviceWeather } = useWeather()
  const active = Boolean(vault) && !isDemo
  const { language, theme, backgroundMode, city } = preferences

  useLayoutEffect(() => {
    if (!active) return
    const restoreWriter = redirectAccountPreferences((key, value) => {
      setPreference(key, value)
      return true
    })
    return () => {
      restoreWriter()
      setLanguage(readLanguage(), false)
      chooseTheme?.(readThemePreference(), false)
      restoreDeviceWeather()
    }
  }, [active, chooseTheme, setLanguage, restoreDeviceWeather, setPreference])

  useLayoutEffect(() => {
    if (!active) return
    setLanguage(language ?? readLanguage(), false)
    chooseTheme?.(theme ?? readThemePreference(), false)
    setAccountWeather(backgroundMode ?? 'time', city ?? null)
  }, [active, backgroundMode, chooseTheme, city, language, setLanguage, setAccountWeather, theme])

  return null
}

function AccountLoading() {
  const { status, syncing, isBusy, syncNow, signOut } = useCloudAccount()
  const { t } = useI18n()
  return (
    <main className="welcome__main" aria-labelledby="account-loading-title">
      <section className="welcome__panel surface">
        <h1 id="account-loading-title">{t(accountMessages.title)}</h1>
        <p role="status">{t(accountMessages[status === 'disabled' ? 'guest' : status])}</p>
        <div className="welcome__actions">
          <button className="button button--primary" type="button" disabled={syncing || isBusy || status === 'offline'}
            onClick={() => void syncNow()}>{t(accountMessages.retry)}</button>
          <button className="button button--quiet" type="button" disabled={isBusy}
            onClick={() => void signOut()}>{t(accountMessages.signOut)}</button>
        </div>
      </section>
    </main>
  )
}

function AccountDataScope() {
  const { accountEmail, vault, deletionComplete } = useCloudAccount()
  if (accountEmail && !vault) return <AccountLoading />

  return (
    <LunaDataProvider key={vault?.name ?? (deletionComplete ? 'after-deletion' : 'guest')} db={vault}
      signedIn={Boolean(vault)} showWelcome={deletionComplete}>
      {vault && <AccountPreferences />}
      <AudioProvider timerStorageScope={vault?.name}>
        <MixerOverlayProvider>
          <AppShell />
        </MixerOverlayProvider>
      </AudioProvider>
    </LunaDataProvider>
  )
}

export function App() {
  return (
    <PwaProvider>
      <CloudAccountProvider>
        <AccountDataScope />
      </CloudAccountProvider>
    </PwaProvider>
  )
}
