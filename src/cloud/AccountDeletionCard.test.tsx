import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { AccountDeletionCard } from './AccountDeletionCard'
import type { DeletionResult } from './accountDeletion'

const state = vi.hoisted(() => ({
  accountEmail: 'test@example.test' as string | undefined,
  isDemo: false,
  deleteAccount: vi.fn<() => Promise<DeletionResult>>(),
}))
vi.mock('./CloudAccountProvider', () => ({
  useCloudAccount: () => ({ ...state, vault: state.accountEmail ? {} : undefined }),
}))
vi.mock('../data', () => ({ useLunaData: () => ({ ready: true, isDemo: state.isDemo }) }))

const action = 'Permanently delete account'
function openCard() {
  render(<I18nProvider initialLanguage="en"><AccountDeletionCard /></I18nProvider>)
}

function openConfirmation() {
  const trigger = screen.getByRole('button', { name: action })
  const dialog = document.querySelector('dialog')!
  dialog.showModal = () => dialog.setAttribute('open', '')
  dialog.close = () => dialog.removeAttribute('open')
  fireEvent.click(trigger)
  return within(screen.getByRole('dialog', { name: 'Permanently delete your account?' }))
}

describe('account deletion confirmation', () => {
  beforeEach(() => {
    state.deleteAccount.mockReset()
    state.accountEmail = 'test@example.test'
    state.isDemo = false
  })

  it('hides the action from guests and Demo', () => {
    state.accountEmail = undefined
    const view = render(<I18nProvider initialLanguage="en"><AccountDeletionCard /></I18nProvider>)
    expect(screen.queryByRole('button', { name: action })).not.toBeInTheDocument()
    state.accountEmail = 'test@example.test'
    state.isDemo = true
    view.rerender(<I18nProvider initialLanguage="en"><AccountDeletionCard /></I18nProvider>)
    expect(screen.queryByRole('button', { name: action })).not.toBeInTheDocument()
  })

  it('cancels without requesting deletion', () => {
    openCard()
    const confirm = openConfirmation()
    fireEvent.click(confirm.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(state.deleteAccount).not.toHaveBeenCalled()
  })

  it('blocks offline and duplicate submissions and keeps the confirmation open on uncertainty', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    try {
      openCard()
      const confirm = openConfirmation()
      const button = confirm.getByRole('button', { name: action })
      expect(button).toBeDisabled()
      fireEvent.click(button)
      expect(state.deleteAccount).not.toHaveBeenCalled()

      online.mockReturnValue(true)
      fireEvent(window, new Event('online'))
      let finish!: (result: DeletionResult) => void
      state.deleteAccount.mockReturnValue(new Promise(resolve => { finish = resolve }))
      fireEvent.click(button)
      expect(confirm.getByRole('button', { name: 'Deleting…' })).toBeDisabled()
      fireEvent.click(button)
      expect(state.deleteAccount).toHaveBeenCalledTimes(1)
      await act(async () => finish('unconfirmed'))
      expect(confirm.getByRole('alert')).toHaveTextContent('The server has not confirmed deletion')
      expect(button).toBeEnabled()
    } finally {
      online.mockRestore()
    }
  })
})
