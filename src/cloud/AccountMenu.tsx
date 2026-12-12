import { UserRound, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useLunaData } from '../data'
import { useI18n } from '../i18n'
import { accountMessages as messages, accountMenuMessages as menu } from '../i18n/messages/account'
import { AccountCard } from './AccountCard'
import { useCloudAccount } from './index'

export function AccountMenu() {
  const dialog = useRef<HTMLDialogElement>(null)
  const { accountEmail, cancelSignIn } = useCloudAccount()
  const { isDemo } = useLunaData()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const label = t(accountEmail && !isDemo ? menu.account : menu.signIn)

  function close() { dialog.current?.close() }

  return (
    <>
      <button type="button" className="icon-button account-menu__trigger" aria-label={label} title={label}
        aria-haspopup="dialog" aria-expanded={open} onClick={() => {
          dialog.current?.showModal()
          setOpen(true)
        }}>
        <UserRound size={18} aria-hidden="true" />
      </button>
      <dialog ref={dialog} className="surface account-menu" aria-label={t(messages.title)}
        onClick={event => { if (event.target === event.currentTarget) close() }} onClose={() => {
        cancelSignIn()
        setOpen(false)
      }}>
        <button className="icon-button account-menu__close" type="button" aria-label={t(menu.close)} onClick={close}>
          <X size={18} aria-hidden="true" />
        </button>
        {open && <AccountCard initiallyOpen />}
        {!accountEmail && !isDemo && <button className="button button--quiet account-menu__guest" type="button" onClick={close}>
          {t(menu.guest)}
        </button>}
      </dialog>
    </>
  )
}
