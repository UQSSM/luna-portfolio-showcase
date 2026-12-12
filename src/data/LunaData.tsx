import { liveQuery } from 'dexie'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  applySettingsUpdate,
  clearData,
  database,
  exportBackup,
  importBackup,
  LunaDataError,
  prepareMix,
  readRecords,
  recentMixUpdate,
  reserveReminder,
  resolveReflection,
  toggleSavedMixFavorite,
  writeReflection,
  writeMix,
  writeSession,
  writeSettings,
  type ImportResult,
  type LunaDatabase,
  type SettingsUpdate,
} from './database'
import { createDemoData } from './demo'
import { readExperience, saveExperience, type ExperienceMode } from './experience'
import {
  dailyReflectionSchema,
  DEFAULT_SETTINGS,
  newId,
  PERSONAL_DATA_CLEARED_EVENT,
  SLEEP_TIMER_STORAGE_KEY,
  orderMixes,
  orderReflections,
  orderSessions,
  sessionSchema,
  type Backup,
  type DailyReflection,
  type RecentMixInput,
  type RecordsSnapshot,
  type ReminderSettings,
  type SavedMix,
  type SavedMixInput,
  type Session,
} from './models'

type DemoSnapshot = RecordsSnapshot & { id: number }

type LunaData = RecordsSnapshot & {
  ready: boolean
  dataError: string | null
  onboardingComplete: boolean
  isDemo: boolean
  chooseExperience: (mode: ExperienceMode) => void
  enterDemo: () => void
  exitDemo: () => void
  saveSession: (record: Session) => Promise<void>
  saveReflection: (record: DailyReflection) => Promise<void>
  updateSettings: (update: SettingsUpdate) => Promise<void>
  saveMix: (mix: SavedMixInput) => Promise<SavedMix>
  deleteMix: (id: string) => Promise<void>
  toggleMixFavorite: (id: string) => Promise<void>
  rememberMix: (mix: RecentMixInput) => Promise<void>
  claimReminder: (date: string, expected: ReminderSettings) => Promise<boolean>
  getPersonalBackup: () => Promise<Backup>
  importPersonalBackup: (input: unknown) => Promise<ImportResult>
  clearPersonalData: () => Promise<void>
}

const emptyRecords: RecordsSnapshot = { sessions: [], reflections: [], savedMixes: [], settings: DEFAULT_SETTINGS }
const LunaContext = createContext<LunaData | null>(null)

export function LunaDataProvider({
  children,
  db = database,
  signedIn = false,
  showWelcome = false,
}: {
  children: ReactNode
  db?: LunaDatabase
  signedIn?: boolean
  showWelcome?: boolean
}) {
  const [personal, setPersonal] = useState<RecordsSnapshot | null>(null)
  const [dataError, setDataError] = useState<string | null>(null)
  const [experience, setExperience] = useState(() => showWelcome ? null : readExperience())
  const [demo, setDemo] = useState<DemoSnapshot | null>(() =>
    experience?.mode === 'demo' ? { ...createDemoData(), id: 1 } : null,
  )
  const firstChoice = useRef(experience?.choice)
  const currentDemo = useRef(demo)
  const demoCount = useRef(demo?.id ?? 0)
  const demoId = demo?.id
  const isDemo = demoId !== undefined

  useEffect(() => {
    const subscription = liveQuery(() => readRecords(db)).subscribe({
      next: setPersonal,
      error: () => setDataError('Luna could not open storage in this browser.'),
    })
    return () => subscription.unsubscribe()
  }, [db])

  const chooseExperience = useCallback((mode: ExperienceMode) => {
    if (mode === 'demo') {
      if (!currentDemo.current) {
        const sample = { ...createDemoData(), id: ++demoCount.current }
        currentDemo.current = sample
        setDemo(sample)
      }
    } else if (currentDemo.current) {
      currentDemo.current = null
      setDemo(null)
    }

    firstChoice.current ??= mode
    const next = { choice: firstChoice.current, mode }
    saveExperience(next)
    setExperience(next)
  }, [])

  const enterDemo = useCallback(() => chooseExperience('demo'), [chooseExperience])
  const exitDemo = useCallback(() => chooseExperience('personal'), [chooseExperience])
  const existingPersonal = signedIn || Boolean(personal && (
    personal.sessions.length || personal.reflections.length || personal.savedMixes.length || personal.settings !== DEFAULT_SETTINGS
  ))

  useEffect(() => {
    if (!firstChoice.current && existingPersonal) chooseExperience('personal')
  }, [chooseExperience, existingPersonal])

  const updateDemo = useCallback((id: number, update: (snapshot: DemoSnapshot) => DemoSnapshot) => {
    const active = currentDemo.current
    if (active?.id !== id) return
    const updated = update(active)
    currentDemo.current = updated
    setDemo(updated)
  }, [])

  const saveSession = useCallback(async (record: Session) => {
    if (demoId === undefined) return writeSession(record, db)

    const parsed = sessionSchema.parse(record)
    updateDemo(demoId, (current) => ({
      ...current,
      sessions: orderSessions([parsed, ...current.sessions.filter(({ id }) => id !== parsed.id)]),
    }))
  }, [db, demoId, updateDemo])

  const saveReflection = useCallback(async (record: DailyReflection) => {
    if (demoId === undefined) return writeReflection(record, db)

    const parsed = dailyReflectionSchema.parse(record)
    updateDemo(demoId, (current) => {
      const existingDate = current.reflections.find(({ date }) => date === parsed.date)
      const existingId = current.reflections.find(({ id }) => id === parsed.id)
      const reflection = resolveReflection(parsed, existingDate, existingId)
      return {
        ...current,
        reflections: orderReflections([
          reflection,
          ...current.reflections.filter(({ date }) => date !== reflection.date),
        ]),
      }
    })
  }, [db, demoId, updateDemo])

  const updateSettings = useCallback(async (update: SettingsUpdate) => {
    if (demoId === undefined) return writeSettings(update, db)

    updateDemo(demoId, (current) => ({
      ...current,
      settings: applySettingsUpdate(current.settings, update),
    }))
  }, [db, demoId, updateDemo])

  const saveMix = useCallback(async (input: SavedMixInput) => {
    if (demoId === undefined) return writeMix(input, db)

    const active = currentDemo.current
    if (active?.id !== demoId) throw new Error('Demo has ended.')
    const mix = prepareMix(input, active.savedMixes.length, active.savedMixes.find(({ id }) => id === input.id))
    updateDemo(demoId, (current) => ({
      ...current,
      savedMixes: orderMixes([mix, ...current.savedMixes.filter(({ id }) => id !== mix.id)]),
    }))
    return mix
  }, [db, demoId, updateDemo])

  const deleteMix = useCallback(async (id: string) => {
    if (demoId === undefined) return db.soundMixes.delete(id)

    updateDemo(demoId, (current) => ({
      ...current,
      savedMixes: current.savedMixes.filter((mix) => mix.id !== id),
    }))
  }, [db, demoId, updateDemo])

  const toggleMixFavorite = useCallback(async (id: string) => {
    if (demoId === undefined) return toggleSavedMixFavorite(id, db)

    updateDemo(demoId, (current) => {
      const mix = current.savedMixes.find((candidate) => candidate.id === id)
      if (!mix) throw new LunaDataError('mix-missing', 'This mix no longer exists.')
      return {
        ...current,
        savedMixes: current.savedMixes.map((candidate) => candidate === mix
          ? { ...mix, favorite: !mix.favorite }
          : candidate),
      }
    })
  }, [db, demoId, updateDemo])

  const rememberMix = useCallback(async (input: RecentMixInput) => {
    return updateSettings(recentMixUpdate(input))
  }, [updateSettings])

  const requirePersonalView = useCallback(() => {
    if (currentDemo.current) throw new Error('Exit Demo Mode to manage personal data.')
  }, [])

  const getPersonalBackup = useCallback(async () => {
    requirePersonalView()
    return exportBackup(db)
  }, [db, requirePersonalView])

  const importPersonalBackup = useCallback(async (input: unknown) => {
    requirePersonalView()
    return importBackup(input, db)
  }, [db, requirePersonalView])

  const clearPersonalData = useCallback(async () => {
    requirePersonalView()
    await clearData(db)
    try {
      window.localStorage.removeItem(SLEEP_TIMER_STORAGE_KEY)
      window.localStorage.setItem(PERSONAL_DATA_CLEARED_EVENT, newId())
    } catch {
      // The browser may disable auxiliary storage independently of IndexedDB.
    }
    window.dispatchEvent(new Event(PERSONAL_DATA_CLEARED_EVENT))
  }, [db, requirePersonalView])

  const claimReminder = useCallback(async (date: string, expected: ReminderSettings) => {
    if (currentDemo.current) return false
    const reserved = await reserveReminder(date, expected, db)
    return reserved && !currentDemo.current
  }, [db])

  return (
    <LunaContext.Provider value={{
      ...(demo ?? personal ?? emptyRecords),
      ready: isDemo || personal !== null,
      dataError,
      onboardingComplete: experience !== null || existingPersonal,
      isDemo,
      chooseExperience,
      enterDemo,
      exitDemo,
      saveSession,
      saveReflection,
      updateSettings,
      saveMix,
      deleteMix,
      toggleMixFavorite,
      rememberMix,
      claimReminder,
      getPersonalBackup,
      importPersonalBackup,
      clearPersonalData,
    }}>
      {children}
    </LunaContext.Provider>
  )
}

export function useLunaData() {
  const context = useContext(LunaContext)
  if (!context) throw new Error('useLunaData must be used inside LunaDataProvider.')
  return context
}
