import { Download, RefreshCw } from 'lucide-react'
import { useI18n } from '../i18n'
import { pwaMessages } from '../i18n/messages/pwa'
import { usePwa } from './PwaProvider'
import './pwa.css'

function isAppleMobile() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

export function PwaInstall() {
  const { t } = useI18n()
  const { canInstall, installed, installing, installFailed, install } = usePwa()
  if (installed) return null

  let instructions = pwaMessages.installFallback
  if (canInstall) instructions = pwaMessages.installReady
  else if (!window.isSecureContext || !import.meta.env.PROD) instructions = pwaMessages.installSecure
  else if (isAppleMobile()) instructions = pwaMessages.installIos

  return (
    <section className="surface settings-card settings-side-card pwa-install-card" aria-labelledby="pwa-install-heading">
      <span className="settings-card-icon"><Download size={19} aria-hidden="true" /></span>
      <h2 id="pwa-install-heading">{t(pwaMessages.installTitle)}</h2>
      <p>{t(instructions)}</p>
      {canInstall && (
        <button type="button" className="button button--secondary" disabled={installing} onClick={() => void install()}>
          {t(installing ? pwaMessages.installOpening : pwaMessages.installTitle)}
        </button>
      )}
      {installFailed && <p role="alert">{t(pwaMessages.installError)}</p>}
    </section>
  )
}

export function PwaUpdateNotice() {
  const { t } = useI18n()
  const { updateVisible, updating, updateFailed, updateBlocked, applyUpdate, dismissUpdate } = usePwa()
  if (!updateVisible) return null

  return (
    <aside className="surface pwa-update" aria-labelledby="pwa-update-heading">
      <div role="status">
        <h2 id="pwa-update-heading"><RefreshCw size={18} aria-hidden="true" />{t(pwaMessages.updateTitle)}</h2>
        <p>{t(updateBlocked ? pwaMessages.updateBlocked : pwaMessages.updateBody)}</p>
      </div>
      {updateFailed && <p role="alert">{t(pwaMessages.updateError)}</p>}
      <div className="pwa-update__actions">
        <button type="button" className="button button--primary" disabled={updating || updateBlocked} onClick={applyUpdate}>
          {t(updating ? pwaMessages.updateApplying : pwaMessages.updateAction)}
        </button>
        <button type="button" className="button button--quiet" disabled={updating} onClick={dismissUpdate}>
          {t(pwaMessages.updateLater)}
        </button>
      </div>
    </aside>
  )
}
