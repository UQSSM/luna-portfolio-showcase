export type TimerState =
  | { status: 'idle' }
  | { status: 'running'; deadline: number }
  | { status: 'paused'; remainingMs: number }
  | { status: 'fading'; start: number; deadline: number }

export interface SleepTimerSnapshot {
  status: TimerState['status']
  deadline: number | null
  remainingMs: number
}

export const IDLE_TIMER: TimerState = { status: 'idle' }
export const SLEEP_TIMER_PRESETS = [15, 30, 45, 60, 90] as const
export const MIN_SLEEP_MINUTES = 1
export const MAX_SLEEP_MINUTES = 180
export const MINUTE_MS = 60_000

export function readTimer(state: TimerState, now: number): SleepTimerSnapshot {
  if (state.status === 'paused') {
    return { status: state.status, deadline: null, remainingMs: state.remainingMs }
  }
  if (state.status === 'idle') return { status: 'idle', deadline: null, remainingMs: 0 }

  return { status: state.status, deadline: state.deadline, remainingMs: Math.max(0, state.deadline - now) }
}

export function parseTimer(value: string | null, now: number): TimerState {
  if (!value) return IDLE_TIMER

  try {
    const state: unknown = JSON.parse(value)
    if (!state || typeof state !== 'object') return IDLE_TIMER

    if ('status' in state && state.status === 'running' && 'deadline' in state
      && typeof state.deadline === 'number' && Number.isFinite(state.deadline)
      && state.deadline > now && state.deadline - now <= MAX_SLEEP_MINUTES * MINUTE_MS) {
      return { status: 'running', deadline: state.deadline }
    }

    if ('status' in state && state.status === 'paused' && 'remainingMs' in state
      && typeof state.remainingMs === 'number' && Number.isFinite(state.remainingMs)
      && state.remainingMs > 0 && state.remainingMs <= MAX_SLEEP_MINUTES * MINUTE_MS) {
      return { status: 'paused', remainingMs: state.remainingMs }
    }
  } catch {
    return IDLE_TIMER
  }

  return IDLE_TIMER
}
