import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { LunaDataProvider, localDate, newId, shiftDate } from '../data'
import { LunaDatabase } from '../data/database'
import { I18nProvider } from '../i18n'
import Journal from './Journal'

it('saves a check-in and edits the same reflection with optional fields', async () => {
  const db = new LunaDatabase(`luna-journal-test-${newId()}`)
  const user = userEvent.setup({ delay: null })
  const app = render(<I18nProvider initialLanguage="en"><LunaDataProvider db={db}><Journal /></LunaDataProvider></I18nProvider>)

  try {
    const rate = async (name: string, rating: string) => {
      const group = await screen.findByRole('group', { name })
      await user.click(within(group).getByRole('radio', { name: rating }))
    }
    await rate('Sleep quality', '4')
    await rate('Daily focus', '3')
    await user.type(screen.getByRole('spinbutton', { name: 'Sleep duration (hours)' }), '7.25')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Mood' }), 'Rested')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stress' }), '2')
    await user.click(screen.getByRole('button', { name: 'Save reflection' }))
    await user.click(await screen.findByRole('button', { name: 'Edit reflection' }))

    expect(screen.getByRole('spinbutton', { name: 'Sleep duration (hours)' })).toHaveValue(7.25)
    await rate('Daily focus', '5')
    await user.clear(screen.getByRole('spinbutton', { name: 'Sleep duration (hours)' }))
    await user.click(screen.getByRole('button', { name: 'Save reflection' }))
    await screen.findByRole('button', { name: 'Edit reflection' })

    expect(await db.dailyReflections.toArray()).toEqual([expect.objectContaining({
      date: localDate(),
      sleepQuality: 4,
      focus: 5,
      mood: 'Rested',
      stress: 2,
      sleepHours: undefined,
    })])
  } finally {
    app.unmount()
    await db.delete()
  }
}, 15_000)

it('offers the historical date field and rating labels in the selected language', async () => {
  const db = new LunaDatabase(`luna-journal-test-${newId()}`)
  const yesterday = shiftDate(localDate(), -1)
  await db.dailyReflections.put({ id: newId(), date: yesterday, sleepQuality: 4, focus: 2 })
  const app = render(<I18nProvider initialLanguage="de"><LunaDataProvider db={db}><Journal /></LunaDataProvider></I18nProvider>)

  try {
    const datePicker = await screen.findByLabelText('Datum des Eintrags')
    fireEvent.change(datePicker, { target: { value: yesterday } })
    expect(screen.getByRole('heading', { name: 'Tageseintrag' })).toBeInTheDocument()
    const user = userEvent.setup({ delay: null })
    await user.click(await screen.findByRole('button', { name: 'Eintrag bearbeiten' }))
    const group = screen.getByRole('group', { name: 'Schlafqualität' })
    expect(within(group).getByRole('radio', { name: '4' })).toBeChecked()
  } finally {
    app.unmount()
    await db.delete()
  }
}, 15_000)
