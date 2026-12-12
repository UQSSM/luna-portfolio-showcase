import { Download, FileUp, LockKeyhole, ShieldCheck, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useCloudAccount } from '../cloud'
import {
  LunaDataError, MAX_SAVED_MIXES, useLunaData, type ImportResult,
} from '../data'
import { downloadBackup } from '../data/backupDownload'
import { weatherMessages } from '../i18n/messages/weather'
import { deletionMessages } from '../i18n/messages/accountDeletion'
import { useI18n } from '../i18n'
import { privacyMessages as messages } from '../i18n/messages/privacy'
import './privacy.css'

type Action = 'export' | 'import' | 'delete'
type Notice = { action: Action; error?: keyof typeof messages; importResult?: ImportResult }

const failureMessages = { export: 'exportError', import: 'importError', delete: 'deleteError' } as const

function PrivacyNotice({ notice }: { notice?: Notice | null }) {
  const { t, formatNumber } = useI18n()
  const error = notice?.error
  const result = notice?.importResult
  let content = ''

  if (error) {
    content = t(messages[error], { count: formatNumber(MAX_SAVED_MIXES) })
  } else if (result) {
    content = t(messages.imported, {
      sessions: formatNumber(result.sessions),
      reflections: formatNumber(result.reflections),
      mixes: formatNumber(result.mixes),
    })
    if (result.duplicates > 0) content += ` ${t(messages.duplicates, { count: formatNumber(result.duplicates) })}`
  } else if (notice?.action === 'export') {
    content = t(messages.exported)
  } else if (notice?.action === 'delete') {
    content = t(messages.deleted)
  }

  return (
    <p className={error ? 'privacy-notice privacy-notice--error' : 'privacy-notice'} role={error ? 'alert' : 'status'}>
      {content}
    </p>
  )
}

function PrivacyCard({
  id,
  icon,
  title,
  description,
  notice,
  children,
}: {
  id: string
  icon: ReactNode
  title: string
  description: string
  notice?: Notice | null
  children: ReactNode
}) {
  return (
    <section className="surface privacy-card" aria-labelledby={id}>
      <div className="privacy-card__header">
        <div className="privacy-card__icon">{icon}</div>
        <h2 id={id}>{title}</h2>
      </div>
      <p>{description}</p>
      {children}
      <PrivacyNotice notice={notice} />
    </section>
  )
}

function PrivacyControls() {
  const { t } = useI18n()
  const { accountEmail } = useCloudAccount()
  const {
    clearPersonalData, getPersonalBackup, importPersonalBackup, isDemo, ready, dataError,
  } = useLunaData()
  const [pending, setPending] = useState<Action | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const deleteButton = useRef<HTMLButtonElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const disabled = isDemo || pending !== null || !ready

  useEffect(() => {
    if (confirmClear) cancelButton.current?.focus()
  }, [confirmClear])

  async function perform(action: Action, work: () => Promise<ImportResult | void>) {
    if (disabled) return
    setPending(action)
    setNotice(null)
    try {
      const importResult = await work()
      setNotice({ action, importResult: importResult ?? undefined })
    } catch (error) {
      let message: keyof typeof messages = failureMessages[action]
      if (error instanceof LunaDataError) {
        if (error.code === 'backup-json') message = 'badJson'
        if (error.code === 'backup-shape') message = 'badBackup'
        if (error.code === 'mix-limit') message = 'mixLimit'
      }
      setNotice({ action, error: message })
    } finally {
      setPending(null)
    }
  }

  function exportData() {
    void perform('export', async () => downloadBackup(await getPersonalBackup()))
  }

  function importData() {
    if (!file) return
    void perform('import', async () => {
      const result = await importPersonalBackup(await file.text())
      setFile(null)
      if (fileInput.current) fileInput.current.value = ''
      return result
    })
  }

  function deleteData() {
    if (accountEmail) return
    void perform('delete', async () => {
      await clearPersonalData()
      closeConfirmation()
    })
  }

  function closeConfirmation() {
    setConfirmClear(false)
    window.requestAnimationFrame(() => deleteButton.current?.focus())
  }

  return (
    <>
      {dataError && !ready && !isDemo && <p role="alert" className="privacy-notice privacy-notice--error">{t(messages.storageError)}</p>}
      {!ready && !dataError && <p role="status" className="muted">{t(messages.loading)}</p>}
      {isDemo && <p className="privacy-demo-note"><LockKeyhole size={16} aria-hidden="true" /> {t(messages.demo)}</p>}

      <div className="privacy-grid">
        <PrivacyCard
          id="privacy-export"
          icon={<Download size={21} strokeWidth={1.7} aria-hidden="true" />}
          title={t(messages.exportTitle)}
          description={t(messages.exportIntro)}
          notice={notice?.action === 'export' ? notice : undefined}
        >
          <button type="button" className="button button--secondary" onClick={exportData} disabled={disabled}>
            {t(pending === 'export' ? messages.exporting : messages.export)}
          </button>
        </PrivacyCard>

        <PrivacyCard
          id="privacy-import"
          icon={<FileUp size={21} strokeWidth={1.7} aria-hidden="true" />}
          title={t(messages.importTitle)}
          description={t(messages.importIntro)}
          notice={notice?.action === 'import' ? notice : undefined}
        >
          <form className="privacy-import-form" onSubmit={(event) => {
            event.preventDefault()
            importData()
          }}>
            <label className="privacy-file-picker">
              <span className="button button--secondary" aria-hidden="true">{t(messages.pickFile)}</span>
              <span className="privacy-file-name">{file?.name ?? t(messages.fileEmpty)}</span>
              <input
                type="file"
                aria-label={t(messages.pickFile)}
                accept=".json,application/json"
                disabled={disabled}
                ref={fileInput}
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
            </label>
            <button type="submit" className="button button--secondary" disabled={disabled || !file}>
              {t(pending === 'import' ? messages.importing : messages.import)}
            </button>
          </form>
        </PrivacyCard>

        <PrivacyCard
          id="privacy-delete"
          icon={<Trash2 size={21} strokeWidth={1.7} aria-hidden="true" />}
          title={t(messages.deleteTitle)}
          description={t(accountEmail ? messages.guestDeleteInfo : messages.deleteIntro)}
          notice={notice?.action === 'delete' ? notice : undefined}
        >
          {accountEmail ? null : confirmClear ? (
            <div className="privacy-confirm" role="group" aria-label={t(messages.confirmTitle)}>
              <p>{t(messages.confirmBody)}</p>
              <div className="privacy-confirm__actions">
                <button type="button" className="button privacy-button--danger" disabled={disabled} onClick={deleteData}>
                  {t(pending === 'delete' ? messages.deleting : messages.delete)}
                </button>
                <button type="button" className="button button--quiet" disabled={disabled}
                  ref={cancelButton} onClick={closeConfirmation}>
                  {t(messages.cancel)}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="button button--secondary privacy-button--outline" ref={deleteButton}
              aria-expanded={false} onClick={() => {
                setNotice(null)
                setConfirmClear(true)
              }} disabled={disabled}>
              {t(messages.deleteTitle)}
            </button>
          )}
        </PrivacyCard>
      </div>
    </>
  )
}

export function Privacy() {
  const { t } = useI18n()
  const { isDemo } = useLunaData()
  const { accountEmail } = useCloudAccount()

  return (
    <div className="privacy-page">
      <header className="page-heading">
        <h1>{t(messages.title)}</h1>
        <p>{t(messages.intro)}</p>
      </header>
      <section className="surface privacy-local" aria-labelledby="privacy-local-title">
        <div className="privacy-local__icon"><ShieldCheck size={24} strokeWidth={1.6} aria-hidden="true" /></div>
        <div>
          <h2 id="privacy-local-title">{t(accountEmail ? messages.account : messages.local)}</h2>
          <p>{t(accountEmail ? messages.accountBody : messages.localBody)}</p>
          <p>{t(deletionMessages.privacy)}</p>
          <p>{t(weatherMessages.disclosure)} {t(weatherMessages.reverseDisclosure)}</p>
          <p>{t(weatherMessages.photoPrivacy)}</p>
        </div>
      </section>
      <PrivacyControls key={isDemo ? 'demo' : 'personal'} />
    </div>
  )
}

export default Privacy
