import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowUpRight, CalendarDays, Clock3, Flame, MoonStar, Sparkles } from 'lucide-react'
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { localDate, parseDate, useLunaData } from '../data'
import { useI18n } from '../i18n'
import { insightsMessages as messages } from '../i18n/messages/insights'
import { buildInsights, clockTime, type InsightDay, type InsightRange, type InsightsSummary, type WindDownPoint } from '../insights/analytics'
import './Insights.css'

const ranges = [7, 14, 30] as const
const sleepColor = 'var(--insights-sleep)'
const focusColor = 'var(--insights-focus)'
const axisStyle = { fill: 'var(--muted)', fontSize: 11 }
const tooltipStyle = {
  backgroundColor: 'var(--raised-overlay)',
  border: '1px solid var(--line)',
  borderRadius: 12,
  color: 'var(--text)',
}
const chartCursor = { stroke: 'var(--muted)' }
const dateOptions = { month: 'short', day: 'numeric' } as const

function useInsightFormat() {
  const { t, formatDate, formatNumber, formatTime } = useI18n()

  function score(average: number | null) {
    return average === null ? '—' : formatNumber(average, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  }

  function duration(seconds: number) {
    return seconds < 60
      ? t(messages.underAMinute)
      : formatNumber(Math.round(seconds / 60), { style: 'unit', unit: 'minute', unitDisplay: 'short' })
  }

  function dateLabel(date: string, long = false) {
    return formatDate(parseDate(date), long ? { ...dateOptions, weekday: 'short' } : dateOptions)
  }

  function timeLabel(minutes: number) {
    return formatTime(clockTime(minutes), { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
  }

  return { t, score, duration, dateLabel, timeLabel, formatNumber }
}

function useLocalDay() {
  const [today, setToday] = useState(() => localDate())
  useEffect(() => {
    function update() {
      setToday(localDate())
    }
    const interval = window.setInterval(update, 60_000)
    window.addEventListener('focus', update)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', update)
    }
  }, [])
  return today
}

function WindDownTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: WindDownPoint }>
}) {
  const { t, dateLabel, duration, timeLabel } = useInsightFormat()
  const point = payload?.[0]?.payload
  if (!active || !point) return null

  return (
    <div className="insights-tooltip" style={tooltipStyle}>
      <span>{dateLabel(point.date, true)}</span>
      <strong>{t(messages.localStart, { time: timeLabel(point.clockMinutes) })}</strong>
      <span>{t(messages.sessionLength, { duration: duration(point.durationSeconds) })}</span>
    </div>
  )
}

function ScoreTooltip({ active, label, days }: { active?: boolean; label?: string | number; days: InsightDay[] }) {
  const { t, dateLabel, formatNumber } = useInsightFormat()
  const day = active && days.find(point => point.date === label)
  if (!day) return null
  const value = (score: number | null) => score === null ? t(messages.unrecorded) : formatNumber(score)
  return <div className="insights-tooltip" style={tooltipStyle}>
    <strong>{dateLabel(day.date, true)}</strong>
    <span>{t(messages.sleepQuality)} · {value(day.sleepQuality)}</span>
    <span>{t(messages.focus)} · {value(day.focus)}</span>
  </div>
}

function FocusDot({ cx, cy }: { cx?: number; cy?: number }) {
  if (cx === undefined || cy === undefined) return null
  const points = [[cx, cy - 4], [cx + 4, cy], [cx, cy + 4], [cx - 4, cy]]
  return <polygon points={points.map(point => point.join(',')).join(' ')} fill={focusColor} />
}

function ScoreTrend({ summary }: { summary: InsightsSummary }) {
  const { t, dateLabel, formatNumber } = useInsightFormat()
  const gradient = useId()

  return (
    <section className="surface insights-chart-card" aria-labelledby="score-trend">
      <div className="insights-card-heading">
        <div>
          <h2 id="score-trend">{t(messages.scoresTitle)}</h2>
          <p>{t(messages.scoresIntro)}</p>
        </div>
        <ul className="insights-legend" aria-label={t(messages.legend)}>
          <li><i className="insights-sleep-key" aria-hidden="true" /> {t(messages.sleepQuality)}</li>
          <li><i className="insights-focus-key" aria-hidden="true" /> {t(messages.focus)}</li>
        </ul>
      </div>
      {summary.scoreDays > 0 ? (
        <>
          <div className="insights-chart">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart
                data={summary.days}
                accessibilityLayer
                title={t(messages.scoresChart)}
                margin={{ top: 12, right: 15, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={sleepColor} stopOpacity={.15} />
                    <stop offset="100%" stopColor={sleepColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--insights-grid)" strokeOpacity={.55} strokeDasharray="4 5" vertical={false} />
                <XAxis
                  dataKey="date"
                  name={t(messages.date)}
                  tickFormatter={(value: string) => dateLabel(value)}
                  tick={axisStyle}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={12}
                  minTickGap={18}
                />
                <YAxis
                  width={28}
                  domain={[1, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tickFormatter={(value: number) => formatNumber(value)}
                  tick={axisStyle}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  content={({ active, label }) => <ScoreTooltip active={active} label={label} days={summary.days} />}
                  cursor={chartCursor}
                  wrapperStyle={{ pointerEvents: 'none' }}
                />
                <Area dataKey="sleepQuality" fill={'url(#' + gradient + ')'} baseValue={1}
                  stroke="none" tooltipType="none" isAnimationActive={false} />
                <Line
                  name={t(messages.sleepQuality)}
                  dataKey="sleepQuality"
                  stroke={sleepColor}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  dot={{ r: 3.5, fill: sleepColor, strokeWidth: 0 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  name={t(messages.focus)}
                  dataKey="focus"
                  stroke={focusColor}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeDasharray="5 4"
                  dot={<FocusDot />}
                  activeDot={<FocusDot />}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <details className="insights-data">
            <summary>{t(messages.viewScores)}</summary>
            <table aria-label={t(messages.recordedScores)}>
              <thead><tr><th scope="col">{t(messages.date)}</th><th scope="col">{t(messages.sleepQuality)}</th><th scope="col">{t(messages.focus)}</th></tr></thead>
              <tbody>
                {summary.days.filter(day => day.sleepQuality !== null || day.focus !== null).map(day => (
                  <tr key={day.date}>
                    <th scope="row">{dateLabel(day.date, true)}</th>
                    <td>{day.sleepQuality === null ? '—' : formatNumber(day.sleepQuality)}</td>
                    <td>{day.focus === null ? '—' : formatNumber(day.focus)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : (
        <div className="insights-empty">
          <div className="insights-empty-icon"><Activity size={22} aria-hidden="true" /></div>
          <h3>{t(messages.emptyScores)}</h3>
          <p>{t(messages.emptyScoresHint)}</p>
          <Link to="/journal" className="button button--secondary">
            {t(messages.openJournal)} <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  )
}

function WindDownTimeline({ summary }: { summary: InsightsSummary }) {
  const { t, dateLabel, duration, timeLabel } = useInsightFormat()
  const compactTicks = summary.days
    .map((_, index) => index)
    .filter(index => index % Math.ceil(summary.days.length / 5) === 0 || index === summary.days.length - 1)
  const earliest = summary.windDown.reduce((minute, point) => Math.min(minute, point.clockMinutes), 18 * 60)
  const latest = summary.windDown.reduce((minute, point) => Math.max(minute, point.clockMinutes), 26 * 60)
  const clockStep = latest - earliest > 10 * 60 ? 4 * 60 : 2 * 60
  const firstClockTick = Math.floor(earliest / clockStep) * clockStep
  const lastClockTick = Math.ceil(latest / clockStep) * clockStep
  const clockTicks = Array.from(
    { length: 1 + (lastClockTick - firstClockTick) / clockStep },
    (_, index) => firstClockTick + index * clockStep,
  )

  return (
    <section className="surface insights-chart-card" aria-labelledby="wind-down-chart">
      <div className="insights-card-heading">
        <div>
          <h2 id="wind-down-chart">{t(messages.timeline)}</h2>
          <p>{t(messages.timelineIntro)}</p>
        </div>
      </div>
      {summary.windDown.length > 0 ? (
        <>
          <div className="insights-chart insights-chart--timeline">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ScatterChart
                accessibilityLayer
                title={t(messages.timelineChart)}
                margin={{ top: 10, right: 18, left: 2, bottom: 0 }}
              >
                <CartesianGrid stroke="var(--insights-grid)" strokeOpacity={.55} strokeDasharray="4 5" vertical={false} />
                <XAxis
                  type="number"
                  name={t(messages.reflectionDate)}
                  dataKey="dayIndex"
                  domain={[0, summary.days.length - 1]}
                  ticks={compactTicks}
                  tickFormatter={(index: number) => {
                    const day = summary.days[index]
                    return day ? dateLabel(day.date) : ''
                  }}
                  tick={axisStyle}
                  tickMargin={12}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={15}
                />
                <YAxis
                  type="number"
                  name={t(messages.startTime)}
                  dataKey="clockMinutes"
                  domain={[firstClockTick, lastClockTick]}
                  ticks={clockTicks}
                  tickFormatter={timeLabel}
                  tick={axisStyle}
                  tickLine={false}
                  axisLine={false}
                  width={68}
                />
                <Tooltip content={<WindDownTooltip />} cursor={chartCursor} />
                <Scatter
                  name={t(messages.windDownStart)}
                  data={summary.windDown}
                  fill={sleepColor}
                  isAnimationActive={false}
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <details className="insights-data">
            <summary>{t(messages.viewWindDown)}</summary>
            <table aria-label={t(messages.recordedWindDown)}>
              <thead><tr><th scope="col">{t(messages.reflectionDate)}</th><th scope="col">{t(messages.start)}</th><th scope="col">{t(messages.duration)}</th></tr></thead>
              <tbody>
                {summary.windDown.map(point => (
                  <tr key={point.id}>
                    <th scope="row">{dateLabel(point.date, true)}</th>
                    <td>{timeLabel(point.clockMinutes)}</td>
                    <td>{duration(point.durationSeconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : (
        <div className="insights-empty insights-empty--short">
          <div className="insights-empty-icon"><MoonStar size={21} aria-hidden="true" /></div>
          <h3>{t(messages.emptyTimeline)}</h3>
          <p>{t(messages.emptyTimelineHint)}</p>
          <Link to="/relax" className="button button--secondary">
            {t(messages.startRelaxing)} <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  )
}

function PersonalInsights({ summary }: { summary: InsightsSummary }) {
  const { t, score, duration, formatNumber } = useInsightFormat()
  const { recordedDays, higherSleepDays, averageFocusAfterHigherSleep, averageFocusAfterLowerSleep,
    windDown, averageWindDownDuration } = summary

  return (
    <section className="surface insights-personal" aria-labelledby="personal-insights">
      <div className="insights-personal-header">
        <span className="insights-personal-icon"><Sparkles size={22} aria-hidden="true" /></span>
        <h2 id="personal-insights">{t(messages.personal)}</h2>
      </div>
      <div className="insights-personal-observations">
        {recordedDays === 0 && windDown.length === 0 && <p>{t(messages.emptyPersonal)}</p>}
        {recordedDays > 0 && (
          <p>{t(messages.sleepScoresSummary, {
            higher: formatNumber(higherSleepDays),
            total: formatNumber(recordedDays),
          })}</p>
        )}
        {averageFocusAfterHigherSleep !== null && averageFocusAfterLowerSleep !== null && (
          <p>{t(messages.focusScoresSummary, {
            higher: score(averageFocusAfterHigherSleep),
            lower: score(averageFocusAfterLowerSleep),
          })}</p>
        )}
        {averageWindDownDuration !== null && (
          <p>{t(windDown.length === 1 ? messages.oneSession : messages.averageSession, {
            duration: duration(averageWindDownDuration),
          })}</p>
        )}
      </div>
      <Link to="/journal" className="insights-personal-link">{t(messages.goToJournal)} <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </section>
  )
}

export function Insights() {
  const { t, score, timeLabel, formatNumber } = useInsightFormat()
  const [range, setRange] = useState<InsightRange>(14)
  const { reflections, sessions, ready, dataError } = useLunaData()
  const today = useLocalDay()
  const summary = useMemo(
    () => buildInsights(reflections, sessions, today, range),
    [reflections, sessions, today, range],
  )
  function daysLabel(days: number) {
    return formatNumber(days, { style: 'unit', unit: 'day', unitDisplay: 'long' })
  }
  const maxScore = `/ ${formatNumber(5)}`
  const metrics = [
    { id: 'recordedDays', icon: CalendarDays, label: messages.recordedDays, value: formatNumber(summary.recordedDays), detail: t(messages.outOfDays, { days: daysLabel(range) }), color: 'lavender' },
    { id: 'averageSleep', icon: MoonStar, label: messages.averageSleep, value: score(summary.averageSleep), detail: maxScore, color: 'indigo' },
    { id: 'averageFocus', icon: Activity, label: messages.averageFocus, value: score(summary.averageFocus), detail: maxScore, color: 'blue' },
    {
      id: 'averageWindDownStart',
      icon: Clock3,
      label: messages.averageWindDownStart,
      value: summary.averageWindDown === null ? '—' : timeLabel(summary.averageWindDown),
      detail: t(messages.localTime),
      color: 'indigo',
    },
  ]

  return (
    <div className="insights-page">
      <header className="page-heading insights-heading">
        <h1>{t(messages.title)}</h1>
      </header>
      <div className="insights-toolbar">
        <div className="insights-range" role="group" aria-label={t(messages.dateRange)}>
          {ranges.map(days => (
            <button type="button" key={days} onClick={() => setRange(days)} aria-pressed={range === days} disabled={!ready}>
              {daysLabel(days)}
            </button>
          ))}
        </div>
        {ready && (
          <p className="insights-streak">
            <Flame size={17} aria-hidden="true" />
            <span className="insights-streak-copy">
              <span>{t(messages.streak)}</span>
              <strong>{daysLabel(summary.streak)}</strong>
            </span>
          </p>
        )}
      </div>
      {!ready ? (
        !dataError && <p className="muted" role="status">{t(messages.loading)}</p>
      ) : (
        <>
          <dl className="insights-metrics" aria-label={t(messages.summary)}>
            {metrics.map(({ id, icon: Icon, label, value, detail, color }) => (
              <div className="surface insights-metric" key={id}>
                <dt>
                  <span className={`insights-metric-icon insights-metric-icon--${color}`}><Icon size={16} aria-hidden="true" /></span>
                  {t(label)}
                </dt>
                <dd>{value} {detail && <small>{detail}</small>}</dd>
              </div>
            ))}
          </dl>
          <div className="insights-chart-layout">
            <ScoreTrend summary={summary} />
            <WindDownTimeline summary={summary} />
            <PersonalInsights summary={summary} />
          </div>
        </>
      )}
    </div>
  )
}

export default Insights
