import type { DayRecord, MasteryLevel, WordProgress } from '../types'
import { addCalendarDays, endOfDay, startOfDay } from './date'

export interface ReviewResult {
  progress: WordProgress
  isNew: boolean
}

/**
 * SM-2 with a small, predictable adjustment for the four flashcard grades:
 * Again=2, Hard=3, Good=4, Easy=5. An unsuccessful grade resets the
 * repetition count and interval; the session layer puts that word back in
 * the current queue.
 */
export function scheduleReview(
  previous: WordProgress | undefined,
  quality: number,
  now = Date.now(),
): ReviewResult {
  const q = Math.min(5, Math.max(0, Math.round(quality)))
  const isNew = !previous
  const base: WordProgress = previous ?? {
    ease: 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: now,
    lastReviewedAt: now,
    firstSeenAt: now,
    correct: 0,
    wrong: 0,
  }

  const remembered = q >= 3
  const next: WordProgress = { ...base, lastReviewedAt: now }

  if (!remembered) {
    next.ease = Math.max(1.3, base.ease - 0.2)
    next.intervalDays = 0
    next.repetitions = 0
    next.lapses = base.lapses + 1
    next.dueAt = now
    next.wrong = base.wrong + 1
    return { progress: next, isNew }
  }

  next.ease = Math.max(1.3, base.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
  next.repetitions = base.repetitions + 1
  next.correct = base.correct + 1

  if (base.repetitions === 0) {
    next.intervalDays = q === 5 ? 2 : 1
  } else if (base.repetitions === 1) {
    next.intervalDays = q === 3 ? 3 : q === 5 ? 7 : 6
  } else {
    const modifier = q === 3 ? 0.8 : q === 5 ? 1.3 : 1
    next.intervalDays = Math.max(1, Math.round(base.intervalDays * next.ease * modifier))
  }

  next.dueAt = addCalendarDays(startOfDay(now), next.intervalDays)
  return { progress: next, isNew }
}

export function masteryLevel(progress: WordProgress | undefined): MasteryLevel {
  if (!progress) return 'new'
  if (progress.intervalDays >= 30 && progress.repetitions >= 3) return 'mastered'
  if (progress.intervalDays >= 7 && progress.repetitions >= 2) return 'familiar'
  return 'learning'
}

export function isDue(progress: WordProgress | undefined, now = Date.now()): boolean {
  return Boolean(progress && progress.dueAt <= endOfDay(now))
}

export function dayProgressPercent(record: DayRecord | undefined, goal: number): number {
  if (!record || goal <= 0) return 0
  return Math.min(100, Math.round((record.studied.length / goal) * 100))
}

export function calculateStreak(
  days: Record<string, DayRecord>,
  now = Date.now(),
): number {
  let cursor = startOfDay(now)
  let streak = 0

  // Today counts once its goal is reached. Before that, an intact streak
  // through yesterday is still shown.
  let today = days[toDateKey(cursor)]
  if (!today || today.studied.length < today.goal) {
    cursor = addCalendarDays(cursor, -1)
  }

  for (let i = 0; i < 10_000; i += 1) {
    const record = days[toDateKey(cursor)]
    if (!record || record.studied.length < record.goal) break
    streak += 1
    cursor = addCalendarDays(cursor, -1)
  }
  return streak
}

function toDateKey(value: number): string {
  const date = new Date(value)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
