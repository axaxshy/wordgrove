import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type AppState, type Word, type WordProgress } from '../types'
import { dateKey } from './date'
import { answerCurrentWord, buildQueue, createSession } from './study'

const NOW = new Date(2026, 11, 23, 10).getTime()

const makeWord = (index: number): Word => ({
  id: `w-${index}`,
  word: `word${index}`,
  phonetic: `wɜːd${index}`,
  meaning: `词${index}`,
  pos: 'n',
  example: `Example ${index}.`,
  decks: ['cet4'],
})

const state = (overrides: Partial<AppState> = {}): AppState => ({
  version: 1,
  settings: { ...DEFAULT_SETTINGS, newPerDay: 2 },
  progress: {},
  days: {},
  totalXp: 0,
  customWords: null,
  customName: '',
  session: null,
  journey: {},
  createdAt: NOW,
  ...overrides,
})

const progress = (dueAt: number, intervalDays: number): WordProgress => ({
  ease: 2.5,
  intervalDays,
  repetitions: 2,
  lapses: 0,
  dueAt,
  lastReviewedAt: dueAt - 86_400_000,
  firstSeenAt: dueAt - 3 * 86_400_000,
  correct: 2,
  wrong: 0,
})

describe('daily queue', () => {
  it('puts due reviews first, then up to the per-lesson batch of new words', () => {
    const words = [0, 1, 2, 3, 4].map(makeWord)
    const existing = {
      'w-3': progress(NOW - 10_000, 6),
      'w-4': progress(NOW - 20_000, 1),
      'w-2': progress(NOW + 5 * 86_400_000, 12),
    }
    const queue = buildQueue(words, existing, 2, NOW)
    expect(queue.map((item) => item.wordId)).toEqual(['w-4', 'w-3', 'w-0', 'w-1'])
  })

  it('allows another lesson after today’s goal and word batch are already complete', () => {
    const words = [0, 1, 2, 3].map(makeWord)
    let current = state({ settings: { ...DEFAULT_SETTINGS, newPerDay: 2, dailyGoal: 2 } })
    current.session = createSession(current, words, 'mixed', NOW, 1)
    current = answerCurrentWord(current, words[0], 4, NOW + 1000)
    current = answerCurrentWord(current, words[1], 4, NOW + 2000)

    expect(current.days[dateKey(NOW)].studied).toHaveLength(2)
    expect(current.days[dateKey(NOW)].newWords).toBe(2)
    expect(current.journey.all.completedLessons).toBe(1)

    const nextLesson = createSession(current, words, 'mixed', NOW + 3000, 2)
    expect(nextLesson?.queue.map((item) => item.wordId)).toEqual(['w-2', 'w-3'])
  })

  it('returns no queue when nothing is due and no new allowance remains', () => {
    const words = [0, 1].map(makeWord)
    const existing = {
      'w-0': progress(NOW + 86_400_000, 3),
      'w-1': progress(NOW + 86_400_000, 3),
    }
    expect(buildQueue(words, existing, 2, NOW)).toEqual([])
  })
})

describe('answering the current card', () => {
  it('requeues a missed word later in the session, then completes after a correct retry', () => {
    const words = [0, 1, 2].map(makeWord)
    let current = state()
    current.session = createSession(current, words, 'spell', NOW)
    expect(current.session?.queue.map((item) => item.wordId)).toEqual(['w-0', 'w-1'])

    current = answerCurrentWord(current, words[0], 2, NOW + 1000)
    expect(current.session?.queue.map((item) => item.wordId)).toEqual(['w-1', 'w-0'])
    expect(current.session?.queue[1].isRetry).toBe(true)
    expect(current.progress['w-0'].repetitions).toBe(0)
    expect(current.progress['w-0'].intervalDays).toBe(0)
    expect(current.totalXp).toBe(0)

    current = answerCurrentWord(current, words[1], 4, NOW + 2000)
    expect(current.session?.queue.map((item) => item.wordId)).toEqual(['w-0'])
    expect(current.totalXp).toBe(10)

    current = answerCurrentWord(current, words[0], 4, NOW + 3000)
    expect(current.session?.queue).toEqual([])
    expect(current.session?.correctFirstTry).toBe(1)
    expect(current.totalXp).toBe(15)
    expect(current.progress['w-0'].repetitions).toBe(1)
    expect(current.progress['w-0'].intervalDays).toBe(1)

    const day = current.days[dateKey(NOW)]
    expect(day.studied).toEqual(['w-0', 'w-1'])
    expect(day.answers).toBe(3)
    expect(day.correct).toBe(2)
    expect(day.newWords).toBe(2)
  })

  it('re-inserts a miss after two other cards when the queue is long enough', () => {
    const words = [0, 1, 2, 3].map(makeWord)
    let current = state({ settings: { ...DEFAULT_SETTINGS, newPerDay: 4 } })
    current.session = createSession(current, words, 'choice', NOW)
    current = answerCurrentWord(current, words[0], 2, NOW + 1000)
    expect(current.session?.queue.map((item) => item.wordId)).toEqual(['w-1', 'w-2', 'w-0', 'w-3'])
  })

  it('ignores a grade that does not match the card at the head of the queue', () => {
    const words = [0, 1].map(makeWord)
    const current = state()
    current.session = createSession(current, words, 'choice', NOW)
    expect(answerCurrentWord(current, words[1], 4, NOW)).toBe(current)
  })

  it('builds a mixed lesson and awards a perfect-clear bonus exactly once', () => {
    const words = [0, 1, 2].map(makeWord)
    let current = state({ settings: { ...DEFAULT_SETTINGS, newPerDay: 3 } })
    const lesson = createSession(current, words, 'mixed', NOW, 1)
    expect(lesson).not.toBeNull()
    expect(lesson?.queue.map((item) => item.promptMode)).toEqual(['choice', 'spell', 'choice'])
    current.session = lesson

    current = answerCurrentWord(current, words[0], 4, NOW + 1000)
    current = answerCurrentWord(current, words[1], 4, NOW + 2000)
    expect(current.journey.all).toBeUndefined()
    current = answerCurrentWord(current, words[2], 4, NOW + 3000)

    expect(current.session?.queue).toEqual([])
    expect(current.session?.bonusXp).toBe(20)
    expect(current.session?.bestCombo).toBe(3)
    expect(current.totalXp).toBe(50)
    expect(current.journey.all).toEqual({ completedLessons: 1, bestCombo: 3 })
    expect(current.days[dateKey(NOW)].xp).toBe(50)
  })

  it('clears the perfect bonus after a miss but still completes the lesson after the retry', () => {
    const words = [0, 1].map(makeWord)
    let current = state({ settings: { ...DEFAULT_SETTINGS, newPerDay: 2 } })
    current.session = createSession(current, words, 'mixed', NOW, 4)

    current = answerCurrentWord(current, words[0], 2, NOW + 1000)
    current = answerCurrentWord(current, words[1], 4, NOW + 2000)
    current = answerCurrentWord(current, words[0], 4, NOW + 3000)

    expect(current.session?.bonusXp).toBe(0)
    expect(current.session?.correctFirstTry).toBe(1)
    expect(current.totalXp).toBe(15)
    expect(current.journey.all.completedLessons).toBe(4)
  })
})
