import { useEffect, useId, useRef, useState } from 'react'
import { useLunaData } from '../data'
import { downloadBackup } from '../data/backupDownload'
import { useI18n } from '../i18n'
import { deletionMessages as m } from '../i18n/messages/accountDeletion'
import { privacyMessages } from '../i18n/messages/privacy'
import { useCloudAccount } from './CloudAccountProvider'

export function AccountDeletionCard() {
  const account = useCloudAccount()
  const { isDemo, getPersonalBackup, ready } = useLunaData()
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const confirmation = useId()
  const [online, setOnline] = useState(() => navigator.onLine)
  const [working, setWorking] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)
  const [error, setError] = useState<'offline' | 'expired' | 'rate' | 'failed' | 'unconfirmed'>()

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  if (!account.accountEmail || !account.vault || isDemo) return null

  async function erase() {
    if (working || account.isBusy || !online) return
    setWorking(true)
    setError(undefined)
    try {
      const result = await account.deleteAccount()
      if (result === 'deleted') dialog.current?.close()
      else setError(result === 'forbidden' || result === 'notFound' ? 'failed' : result)
    } catch {
      setError('failed')
    } finally {
      setWorking(false)
    }
  }

  async function exportData() {
    setExporting(true)
    setExportError(false)
    try { downloadBackup(await getPersonalBackup()) }
    catch { setExportError(true) }
    finally { setExporting(false) }
  }

  return (
    <section className="surface settings-card settings-side-card" aria-labelledby={heading}>
      <h2 id={heading}>{t(m.heading)}</h2>
      <p className="account-card__email">{account.accountEmail}</p>
      {account.deletionPending && <p role="status">{t(m.unconfirmed)}</p>}
      {!online && <p>{t(m.offline)}</p>}
      <button className="button button--quiet account-delete__action" type="button" aria-haspopup="dialog"
        onClick={() => { setError(undefined); dialog.current?.showModal() }}>{t(m.action)}</button>
      <dialog ref={dialog} className="surface account-delete__dialog" aria-labelledby={confirmation}
        onCancel={event => { if (working) event.preventDefault() }}>
        <h2 id={confirmation}>{t(m.title)}</h2>
        <p>{t(m.body)}</p>
        <p>{t(m.backup)}</p>
        {!online && <p role="status">{t(m.offline)}</p>}
        {error && <p role="alert">{t(m[error])}</p>}
        {exportError && <p role="alert">{t(privacyMessages.exportError)}</p>}
        <div className="account-card__actions">
          <button type="button" className="button button--secondary" disabled={!ready || exporting || working}
            onClick={() => void exportData()}>{t(privacyMessages.exportTitle)}</button>
          <button type="button" className="button button--quiet" autoFocus disabled={working}
            onClick={() => dialog.current?.close()}>{t(m.cancel)}</button>
          <button type="button" className="button account-delete__action" disabled={!online || working || exporting || account.isBusy}
            onClick={() => void erase()}>{t(working ? m.working : m.action)}</button>
        </div>
      </dialog>
    </section>
  )
}
