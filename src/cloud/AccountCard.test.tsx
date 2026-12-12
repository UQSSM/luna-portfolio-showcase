import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import { AccountCard } from './AccountCard'
import { cloudDefaults, type CloudAccountSnapshot } from './controller'

const actions = vi.hoisted(() => ({
  logIn: vi.fn(), submitCode: vi.fn(), cancelSignIn: vi.fn(),
  syncNow: vi.fn(), signOut: vi.fn(), getPersonalBackup: vi.fn(),
}))
let snapshot: CloudAccountSnapshot
let demo: boolean

vi.mock('./index', () => ({ useCloudAccount: () => ({ ...snapshot, ...actions }) }))
vi.mock('../data', () => ({
  useLunaData: () => ({ isDemo: demo, ready: true, getPersonalBackup: actions.getPersonalBackup }),
}))

function card() {
  return <I18nProvider initialLanguage="en"><AccountCard /></I18nProvider>
}

beforeEach(() => {
  vi.resetAllMocks()
  snapshot = cloudDefaults(false)
  demo = false
})

describe('account settings', () => {
  it('keeps guest access available when cloud setup is absent', () => {
    render(card())
    expect(screen.getByRole('status')).toHaveTextContent('Guest mode')
    expect(screen.getByText(/Cloud sync needs setup/)).toBeVisible()
    expect(screen.queryByRole('button', { name: /sign in/i })).toBeNull()
  })

  it('routes email and one-time-code submissions and clears an abandoned code', async () => {
    snapshot = { ...cloudDefaults(true), status: 'guest' }
    const user = userEvent.setup({ delay: null })
    const { rerender } = render(card())
    await user.click(screen.getByRole('button', { name: 'Sign in or create an account' }))
    expect(screen.getByText(/copy of guest records/)).toBeVisible()
    await user.type(screen.getByLabelText('Email address'), 'guest@example.test')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    expect(actions.logIn).toHaveBeenCalledWith('guest@example.test')

    snapshot = { ...snapshot, authPrompt: 'otp' }
    rerender(card())
    await user.type(screen.getByLabelText('Verification code'), '123456')
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }))
    expect(actions.submitCode).toHaveBeenCalledWith('123456')
    expect(screen.getByLabelText('Verification code')).toHaveValue('')

    snapshot = { ...snapshot, authPrompt: 'otp-error' }
    rerender(card())
    expect(screen.getByRole('alert')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(actions.cancelSignIn).toHaveBeenCalledTimes(1)
  })

  it('allows safety actions offline and hides account controls in Demo Mode', async () => {
    snapshot = { ...cloudDefaults(true), status: 'offline', accountEmail: 'member@example.test' }
    const user = userEvent.setup({ delay: null })
    const { rerender } = render(card())
    expect(screen.getByRole('button', { name: 'Sync now' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Export data' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(actions.signOut).toHaveBeenCalledTimes(1)

    demo = true
    rerender(card())
    expect(screen.getByText('Exit Demo mode to manage your account.')).toBeVisible()
    expect(screen.queryByText(/member@example\.test/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull()
  })

  it('waits to resend and starts a fresh SDK request after cancelling the previous challenge', async () => {
    snapshot = { ...cloudDefaults(true), status: 'guest' }
    actions.logIn.mockResolvedValue(undefined)
    const user = userEvent.setup({ delay: null })
    const { rerender } = render(card())
    await user.click(screen.getByRole('button', { name: 'Sign in or create an account' }))
    await user.type(screen.getByLabelText('Email address'), 'guest@example.test')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    vi.useFakeTimers()
    try {
      snapshot = { ...snapshot, authPrompt: 'otp', authEmail: 'guest@example.test', isBusy: true, resendAt: Date.now() + 30_000 }
      rerender(card())
      expect(screen.getByRole('button', { name: /resend in/i })).toBeDisabled()
      act(() => vi.advanceTimersByTime(31_000))
      act(() => screen.getByRole('button', { name: 'Resend code' }).click())
      expect(actions.cancelSignIn).toHaveBeenCalledOnce()
      expect(actions.logIn).toHaveBeenCalledOnce()
      snapshot = { ...snapshot, authPrompt: undefined, isBusy: false }
      rerender(card())
      expect(actions.logIn).toHaveBeenCalledTimes(2)
      expect(actions.logIn).toHaveBeenLastCalledWith('guest@example.test')
    } finally {
      vi.useRealTimers()
    }
  })
})
