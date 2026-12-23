import { DEFAULT_SETTINGS, type AppState } from '../types'

export const STORAGE_KEY = 'wordgrove.state.v1'

function freshState(): AppState {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    progress: {},
    days: {},
    totalXp: 0,
    customWords: null,
    customName: '',
    session: null,
    journey: {},
    responseStats: {},
    createdAt: Date.now(),
  }
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return freshState()
    const parsed = JSON.parse(raw) as Partial<AppState>
    if (!parsed || parsed.version !== 1) return freshState()
    const next: AppState = {
      ...freshState(),
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      progress: parsed.progress ?? {},
      days: parsed.days ?? {},
      customWords: Array.isArray(parsed.customWords) ? parsed.customWords : null,
      customName: typeof parsed.customName === 'string' ? parsed.customName : '',
      session: parsed.session
        ? {
            ...parsed.session,
            introCount: parsed.session.introCount ?? 0,
            gradedCount: parsed.session.gradedCount ?? parsed.session.initialCount,
            taskTotal:
              parsed.session.taskTotal ??
              parsed.session.initialCount + (parsed.session.gradedCount ?? parsed.session.initialCount),
            combo: parsed.session.combo ?? 0,
            bestCombo: parsed.session.bestCombo ?? 0,
            bonusXp: parsed.session.bonusXp ?? 0,
          }
        : null,
      journey: parsed.journey ?? {},
      responseStats: parsed.responseStats ?? {},
    }
    if (next.settings.activeDeck === 'custom' && !next.customWords?.length) {
      next.settings.activeDeck = 'all'
    }
    // newPerDay is kept as the storage key for backward compatibility, but
    // now means the new-word batch size for one lesson rather than a daily cap.
    next.settings.newPerDay = Math.min(5, Math.max(1, Number(next.settings.newPerDay) || 5))
    return next
  } catch {
    return freshState()
  }
}

export function saveState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    return true
  } catch {
    return false
  }
}

export function resetStoredState(): AppState {
  const state = freshState()
  saveState(state)
  return state
}

export function exportState(state: AppState): string {
  return JSON.stringify(
    {
      app: 'Wordgrove',
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  )
}
