import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type AppState, type PromptMode, type Word, type WordProgress } from '../types'
import { dateKey } from './date'
import { answerCurrentWord, buildQueue, createSession, exposeCurrentWord } from './study'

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

const seenOnly = (dueAt = NOW - 1000): WordProgress => ({
  ease: 2.5,
  intervalDays: 0,
  repetitions: 0,
  lapses: 0,
  dueAt,
  lastReviewedAt: dueAt,
  firstSeenAt: dueAt,
  correct: 0,
  wrong: 0,
})

function finishMixedLesson(
  initial: AppState,
  words: Word[],
  options: { missOnce?: Set<string>; seenModes?: PromptMode[] } = {},
): AppState {
  let current = initial
  let step = 0
  const byId = new Map(words.map((word) => [word.id, word]))
  const missOnce = new Set(options.missOnce ?? [])
  while (current.session?.queue.length) {
    step += 1
    const item = current.session.queue[0]
    options.seenModes?.push(item.promptMode ?? 'choice')
    const word = byId.get(item.wordId)
    if (!word) throw new Error(`Missing test word ${item.wordId}`)
    const now = NOW + step * 1000
    if (item.promptMode === 'intro') {
      current = exposeCurrentWord(current, word, now)
    } else {
      const quality = missOnce.delete(`${item.wordId}:${item.isRetry ? 'retry' : 'first'}`) ? 2 : 4
      current = answerCurrentWord(current, word, quality, now)
    }
  }
  return current
}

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
    current = finishMixedLesson(current, words)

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
    let current = state({
      progress: { 'w-0': seenOnly(), 'w-1': seenOnly() },
      settings: { ...DEFAULT_SETTINGS, newPerDay: 0 },
    })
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
    expect(day.newWords).toBe(0)
  })

  it('re-inserts a miss after two other cards when the queue is long enough', () => {
    const words = [0, 1, 2, 3].map(makeWord)
    let current = state({
      settings: { ...DEFAULT_SETTINGS, newPerDay: 4 },
      progress: Object.fromEntries(words.map((word) => [word.id, seenOnly()])),
    })
    current.session = createSession(current, words, 'choice', NOW)
    current = answerCurrentWord(current, words[0], 2, NOW + 1000)
    expect(current.session?.queue.map((item) => item.wordId)).toEqual(['w-1', 'w-2', 'w-0', 'w-3'])
  })

  it('ignores a grade that does not match the card at the head of the queue', () => {
    const words = [0, 1].map(makeWord)
    const current = state({ progress: { 'w-0': seenOnly(), 'w-1': seenOnly() } })
    current.session = createSession(current, words, 'choice', NOW)
    expect(answerCurrentWord(current, words[1], 4, NOW)).toBe(current)
  })

  it('introduces every unseen word before asking a recognition question', () => {
    const words = [0, 1, 2].map(makeWord)
    let current = state({ settings: { ...DEFAULT_SETTINGS, newPerDay: 3 } })
    current.session = createSession(current, words, 'spell', NOW)
    expect(current.session?.queue.map((item) => item.promptMode)).toEqual(['intro', 'intro', 'intro'])

    current = exposeCurrentWord(current, words[0], NOW + 1000)
    expect(current.session?.queue.map((item) => item.promptMode)).toEqual([
      'intro',
      'intro',
      'choice',
    ])
    expect(current.progress['w-0']).toMatchObject({ repetitions: 0, correct: 0 })
    expect(current.days[dateKey(NOW)].newWords).toBe(1)
    expect(current.days[dateKey(NOW)].answers).toBe(0)
  })

  it('stages prompts from recognition to recall and only then dictation', () => {
    const word: Word = { ...makeWord(0), word: 'focus', example: 'focus.' }
    const at = (overrides: Partial<WordProgress>): WordProgress => ({ ...seenOnly(), ...overrides })
    const modeFor = (value: WordProgress) => {
      const current = state({ progress: { 'w-0': value }, settings: { ...DEFAULT_SETTINGS, newPerDay: 1 } })
      return createSession(current, [word], 'mixed', NOW)?.queue[0].promptMode
    }
    expect(modeFor(at({ repetitions: 1, correct: 1 }))).toBe('choice')
    expect(modeFor(at({ repetitions: 1, correct: 2 }))).toBe('cloze')
    expect(modeFor(at({ repetitions: 2, correct: 3 }))).toBe('sentence')
    expect(modeFor(at({ repetitions: 0, correct: 3 }))).toBe('choice')
  })

  it('builds a gentle mixed lesson and awards a perfect-clear bonus exactly once', () => {
    const words = [0, 1, 2].map(makeWord)
    let current = state({ settings: { ...DEFAULT_SETTINGS, newPerDay: 3 } })
    const lesson = createSession(current, words, 'mixed', NOW, 1)
    expect(lesson).not.toBeNull()
    expect(lesson?.queue.map((item) => item.promptMode)).toEqual(['intro', 'intro', 'intro'])
    current.session = lesson
    const firstLessonModes: PromptMode[] = []
    current = finishMixedLesson(current, words, { seenModes: firstLessonModes })

    expect(current.session?.queue).toEqual([])
    expect(current.session?.bonusXp).toBe(20)
    expect(current.session?.bestCombo).toBe(3)
    expect(current.session?.gradedCount).toBe(3)
    expect(current.session?.introCount).toBe(3)
    expect(new Set(firstLessonModes)).toEqual(new Set(['intro', 'choice']))
    expect(current.totalXp).toBe(50)
    expect(current.journey.all).toEqual({ completedLessons: 1, bestCombo: 3 })
    expect(current.days[dateKey(NOW)].xp).toBe(50)
  })

  it('clears the perfect bonus after a miss but still completes the lesson after the retry', () => {
    const words = [0, 1].map(makeWord)
    let current = state({ settings: { ...DEFAULT_SETTINGS, newPerDay: 2 } })
    current.session = createSession(current, words, 'mixed', NOW, 4)
    current = finishMixedLesson(current, words, { missOnce: new Set(['w-0:first']) })

    expect(current.session?.bonusXp).toBe(0)
    expect(current.session?.correctFirstTry).toBe(1)
    expect(current.totalXp).toBe(15)
    expect(current.journey.all.completedLessons).toBe(4)
  })
})
