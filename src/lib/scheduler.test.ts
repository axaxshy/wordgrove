import { describe, expect, it } from 'vitest'
import type { DayRecord } from '../types'
import { addCalendarDays, startOfDay } from './date'
import { calculateStreak, isDue, masteryLevel, scheduleReview } from './scheduler'

const NOW = new Date(2026, 11, 23, 15, 30).getTime()

describe('SM-2 scheduler', () => {
  it('moves a new remembered word to tomorrow', () => {
    const { progress, isNew } = scheduleReview(undefined, 4, NOW)
    expect(isNew).toBe(true)
    expect(progress.repetitions).toBe(1)
    expect(progress.intervalDays).toBe(1)
    expect(progress.dueAt).toBe(addCalendarDays(startOfDay(NOW), 1))
    expect(progress.correct).toBe(1)
    expect(isDue(progress, NOW)).toBe(false)
    expect(isDue(progress, addCalendarDays(NOW, 1))).toBe(true)
  })

  it('uses 1, 6, then ease-based expanding intervals for Good answers', () => {
    const first = scheduleReview(undefined, 4, NOW).progress
    const second = scheduleReview(first, 4, addCalendarDays(NOW, 1)).progress
    const third = scheduleReview(second, 4, addCalendarDays(NOW, 7)).progress
    expect(first.intervalDays).toBe(1)
    expect(second.intervalDays).toBe(6)
    expect(third.intervalDays).toBe(15)
    expect(third.intervalDays).toBeGreaterThan(second.intervalDays)
  })

  it('gives Easy answers a longer first step and Hard answers a shorter one', () => {
    expect(scheduleReview(undefined, 5, NOW).progress.intervalDays).toBe(2)
    const first = scheduleReview(undefined, 4, NOW).progress
    const second = scheduleReview(first, 3, NOW).progress
    expect(second.intervalDays).toBe(3)
  })

  it('resets the interval and makes the word due immediately after a miss', () => {
    const learned = scheduleReview(undefined, 5, NOW).progress
    const again = scheduleReview(learned, 5, NOW + 2 * 86_400_000).progress
    const missed = scheduleReview(again, 2, NOW + 9 * 86_400_000).progress
    expect(missed.repetitions).toBe(0)
    expect(missed.intervalDays).toBe(0)
    expect(missed.dueAt).toBe(NOW + 9 * 86_400_000)
    expect(missed.lapses).toBe(1)
    expect(missed.wrong).toBe(1)
    expect(missed.ease).toBeLessThan(again.ease)
    expect(isDue(missed, NOW + 9 * 86_400_000)).toBe(true)
  })

  it('classifies mastery from repetitions and interval length', () => {
    expect(masteryLevel(undefined)).toBe('new')
    expect(masteryLevel(scheduleReview(undefined, 4, NOW).progress)).toBe('learning')
    const week = { ...scheduleReview(undefined, 4, NOW).progress, intervalDays: 8, repetitions: 2 }
    expect(masteryLevel(week)).toBe('familiar')
    expect(masteryLevel({ ...week, intervalDays: 30, repetitions: 3 })).toBe('mastered')
  })
})

describe('streak calculation', () => {
  const record = (date: string, goal: number, studied: number): DayRecord => ({
    date,
    goal,
    studied: Array.from({ length: studied }, (_, index) => `${date}-${index}`),
    answers: studied,
    correct: studied,
    newWords: studied,
    xp: studied * 10,
  })

  it('keeps a streak alive through yesterday before today is complete', () => {
    const days = {
      '2026-12-21': record('2026-12-21', 2, 2),
      '2026-12-22': record('2026-12-22', 2, 2),
      '2026-12-23': record('2026-12-23', 2, 1),
    }
    expect(calculateStreak(days, NOW)).toBe(2)
  })

  it('includes today once its stored goal is reached', () => {
    const days = {
      '2026-12-22': record('2026-12-22', 2, 2),
      '2026-12-23': record('2026-12-23', 2, 2),
    }
    expect(calculateStreak(days, NOW)).toBe(2)
  })

  it('stops at the first missed day', () => {
    const days = {
      '2026-12-20': record('2026-12-20', 2, 2),
      '2026-12-21': record('2026-12-21', 2, 1),
      '2026-12-22': record('2026-12-22', 2, 2),
      '2026-12-23': record('2026-12-23', 2, 2),
    }
    expect(calculateStreak(days, NOW)).toBe(2)
  })
})
