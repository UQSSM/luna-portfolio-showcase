import { BookOpen, CalendarDays, ChevronRight, Focus, Moon, Pencil, Sun } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { isDateKey, localDate, newId, useLunaData, type DailyReflection } from '../data'
import { useI18n } from '../i18n'
import { journalMessages as messages } from '../i18n/messages/journal'
import { usePwaUpdateBlock } from '../pwa/PwaProvider'
import './journal.css'

const scores = [1, 2, 3, 4, 5]
// Store the original mood values so existing backups and records remain editable.
const moods = new Map([
  ['Rested', messages.rested],
  ['Steady', messages.steady],
  ['Low energy', messages.lowEnergy],
  ['Tense', messages.tense],
  ['Hopeful', messages.hopeful],
])
const stressLevels = [messages.veryLow, messages.low, messages.moderate, messages.high, messages.veryHigh]

function ScoreGroup({
  name,
  label,
  value,
  onChange,
  low,
  high,
}: {
  name: string
  label: string
  value?: number
  onChange: (value: number | undefined) => void
  low: string
  high: string
}) {
  const { t, formatNumber } = useI18n()
  const scaleDescription = useId()
  return (
    <fieldset className="journal-rating" aria-describedby={scaleDescription}>
      <legend>{label}</legend>
      <div className="journal-rating__options">
        {scores.map((score) => (
          <label className="journal-rating__option" key={score}>
            <input
              name={name}
              type="radio"
              value={score}
              checked={value === score}
              onChange={() => onChange(score)}
            />
            <span>{formatNumber(score)}</span>
          </label>
        ))}
      </div>
      <div className="journal-rating__scale" id={scaleDescription}>
        <span>{low}</span>
        <span>{high}</span>
      </div>
      {value !== undefined && <button type="button" className="journal-rating__clear"
        aria-label={label + ' · ' + t(messages.clearScore)} onClick={() => onChange(undefined)}>{t(messages.clearScore)}</button>}
    </fieldset>
  )
}

function ReflectionForm({
  date,
  record,
  onSave,
  onCancel,
}: {
  date: string
  record?: DailyReflection
  onSave: (record: DailyReflection) => Promise<void>
  onCancel?: () => void
}) {
  const { t, formatNumber } = useI18n()
  const [sleepQuality, setSleepQuality] = useState<number | undefined>(record?.sleepQuality)
  const [focus, setFocus] = useState<number | undefined>(record?.focus)
  const [sleepHours, setSleepHours] = useState(record?.sleepHours?.toString() ?? '')
  const [mood, setMood] = useState(record?.mood ?? '')
  const [stress, setStress] = useState(record?.stress?.toString() ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)

  usePwaUpdateBlock(saving || sleepQuality !== record?.sleepQuality || focus !== record?.focus
    || sleepHours !== (record?.sleepHours?.toString() ?? '') || mood !== (record?.mood ?? '')
    || stress !== (record?.stress?.toString() ?? ''))

  const hasEntry = sleepQuality !== undefined || focus !== undefined || sleepHours !== '' || mood !== '' || stress !== '' || Boolean(record?.notes?.trim())

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!hasEntry || saving) return
    setSaving(true)
    setError(false)
    try {
      await onSave({
        id: record?.id ?? newId(),
        date,
        sleepQuality,
        focus,
        sleepHours: sleepHours === '' ? undefined : Number(sleepHours),
        mood: mood || undefined,
        stress: stress ? Number(stress) : undefined,
      })
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="journal-form" onSubmit={(event) => void submit(event)}>
      <ScoreGroup
        name="sleep-quality"
        label={t(messages.sleep)}
        value={sleepQuality}
        onChange={setSleepQuality}
        low={t(messages.poor)}
        high={t(messages.excellent)}
      />
      <ScoreGroup
        name="daily-focus"
        label={t(messages.focus)}
        value={focus}
        onChange={setFocus}
        low={t(messages.hardFocus)}
        high={t(messages.strongFocus)}
      />

      <div className="journal-form__optional">
        <label className="field">
          <span>{t(messages.durationInput)} <small aria-hidden="true">{t(messages.optional)}</small></span>
          <input
            type="number"
            min={0}
            max={24}
            step="any"
            value={sleepHours}
            inputMode="decimal"
            placeholder={formatNumber(7.5)}
            onChange={(event) => setSleepHours(event.target.value)}
          />
        </label>
        <label className="field">
          <span>{t(messages.mood)} <small aria-hidden="true">{t(messages.optional)}</small></span>
          <select value={mood} onChange={(event) => setMood(event.target.value)}>
            <option value="">{t(messages.chooseMood)}</option>
            {mood && !moods.has(mood) && <option value={mood}>{mood}</option>}
            {Array.from(moods, ([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
          </select>
        </label>
        <label className="field">
          <span>{t(messages.stress)} <small aria-hidden="true">{t(messages.optional)}</small></span>
          <select value={stress} onChange={(event) => setStress(event.target.value)}>
            <option value="">{t(messages.chooseLevel)}</option>
            {stressLevels.map((level, index) => (
              <option value={index + 1} key={index}>{formatNumber(index + 1)} · {t(level)}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="journal-form__actions">
        <button type="submit" className="button button--primary" disabled={saving || !hasEntry}>
          {t(saving ? messages.saving : messages.save)}
        </button>
        {onCancel && <button type="button" className="button button--quiet" onClick={onCancel}>{t(messages.cancel)}</button>}
      </div>
      {error && <p className="journal-error" role="alert">{t(messages.saveError)}</p>}
    </form>
  )
}

function ReflectionSummary({ record }: { record: DailyReflection }) {
  const { t, formatNumber } = useI18n()
  const mood = record.mood && moods.get(record.mood)
  const maxScore = formatNumber(5)
  return (
    <dl className="journal-summary">
      <div><dt><Moon size={16} aria-hidden="true" /> {t(messages.sleep)}</dt><dd>{record.sleepQuality === undefined ? '—' : <>{formatNumber(record.sleepQuality)}<span>/{maxScore}</span></>}</dd></div>
      <div><dt><Focus size={16} aria-hidden="true" /> {t(messages.focus)}</dt><dd>{record.focus === undefined ? '—' : <>{formatNumber(record.focus)}<span>/{maxScore}</span></>}</dd></div>
      {record.sleepHours !== undefined && <div><dt>{t(messages.duration)}</dt><dd>{t(messages.durationValue, { value: record.sleepHours })}</dd></div>}
      {record.mood !== undefined && <div><dt>{t(messages.mood)}</dt><dd>{mood ? t(mood) : record.mood}</dd></div>}
      {record.stress !== undefined && <div><dt>{t(messages.stress)}</dt><dd>{formatNumber(record.stress)}<span>/{maxScore}</span></dd></div>}
    </dl>
  )
}

function JournalEntries() {
  const { language, t, formatDate, formatNumber } = useI18n()
  const { dataError, ready, reflections, saveReflection } = useLunaData()
  const [today] = useState(() => localDate())
  const [date, setDate] = useState(today)
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const formHeading = useRef<HTMLHeadingElement>(null)
  const entry = reflections.find((record) => record.date === date)
  const pastEntries = reflections.filter((record) => record.date !== today)

  async function save(record: DailyReflection) {
    await saveReflection(record)
    setSaved(true)
    setEditing(false)
  }

  function edit(editDate: string) {
    setDate(editDate)
    setEditing(true)
    setSaved(false)
    formHeading.current?.focus()
  }

  function selectDate(value: string) {
    if (!isDateKey(value) || value > today) return
    setDate(value)
    setEditing(false)
    setSaved(false)
  }

  const dateLabel = t(messages.dateLabel)
  const checkInTitle = editing ? messages.edit : date === today ? messages.morning : messages.reflectDate
  const formatScore = (value?: number) => value === undefined ? '—' : `${formatNumber(value)}/${formatNumber(5)}`

  return (
    <div className="journal-layout">
      <section className="surface journal-card" aria-labelledby="check-in-title">
        <div className="journal-card__header">
          <div className="journal-card__icon"><Sun size={23} strokeWidth={1.65} aria-hidden="true" /></div>
          <div>
            <h2 id="check-in-title" tabIndex={-1} ref={formHeading}>
              {t(checkInTitle)}
            </h2>
            <p><CalendarDays size={14} aria-hidden="true" /> <time dateTime={date}>{formatDate(date)}</time></p>
          </div>
        </div>

        {dataError && !ready && <p role="alert" className="journal-error">{t(messages.storageError)}</p>}
        {!ready && !dataError && <p className="muted" role="status">{t(messages.loading)}</p>}
        {ready && (
          entry && !editing
            ? <>
                <ReflectionSummary record={entry} />
                <button type="button" className="button button--secondary" onClick={() => edit(entry.date)}>
                  <Pencil size={16} aria-hidden="true" /> {t(messages.editReflection)}
                </button>
              </>
            : <ReflectionForm
                key={`${date}-${entry?.id ?? 'new'}`}
                date={date}
                record={entry}
                onSave={save}
                onCancel={editing ? () => setEditing(false) : undefined}
              />
        )}
        <p className="journal-status" role="status">{saved ? t(messages.saved) : ''}</p>
      </section>

      <section className="surface journal-card journal-history" aria-labelledby="journal-history-title">
        <h2 id="journal-history-title">{t(messages.history)}</h2>
        <label className="field journal-history__date">
          <span>{dateLabel}</span>
          <input type="date" lang={language} max={today} value={date} onChange={(event) => selectDate(event.target.value)} />
        </label>
        {pastEntries.length ? (
          <ul className="journal-history__list">
            {pastEntries.map((record) => (
              <li key={record.id}>
                <button
                  type="button"
                  aria-label={t(messages.editDated, { date: formatDate(record.date) })}
                  onClick={() => edit(record.date)}
                >
                  <span>
                    <time dateTime={record.date}>{formatDate(record.date)}</time>
                    <span className="journal-history__scores">
                      {t(messages.scoreLine, { sleep: formatScore(record.sleepQuality), focus: formatScore(record.focus) })}
                    </span>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="journal-history__empty">
            <BookOpen size={26} strokeWidth={1.5} aria-hidden="true" />
            <h3>{t(messages.empty)}</h3>
            <p>{t(messages.emptyBody)}</p>
          </div>
        )}
      </section>
    </div>
  )
}

export function Journal() {
  const { t } = useI18n()
  const { isDemo } = useLunaData()

  return (
    <div className="journal-page">
      <header className="page-heading">
        <h1>{t(messages.title)}</h1>
        <p>{t(messages.intro)}</p>
      </header>
      <JournalEntries key={isDemo ? 'demo' : 'personal'} />
    </div>
  )
}

export default Journal
