import type {
  AppState,
  DayRecord,
  DeckId,
  JourneyProgress,
  PracticeMode,
  QueueItem,
  StudySession,
  Word,
  WordProgress,
} from '../types'
import { dateKey, endOfDay, startOfDay } from './date'
import { isDue, scheduleReview } from './scheduler'

export const MODE_LABELS: Record<PracticeMode, string> = {
  choice: '英译中',
  spell: '中译英',
  dictation: '听音拼写',
  flashcard: '闪卡自评',
}

export const MODE_DESCRIPTIONS: Record<PracticeMode, string> = {
  choice: '看英文，选中文释义',
  spell: '看中文，拼出英文单词',
  dictation: '听发音，拼写单词',
  flashcard: '先回忆，再翻面自评',
}

export const MODE_SHORT_LABELS: Record<PracticeMode, string> = {
  choice: 'Meaning',
  spell: 'Spell',
  dictation: 'Listen',
  flashcard: 'Flip',
}

export const LESSON_SIZE = 10

const MIXED_MODE_PATTERN: PracticeMode[] = [
  'choice',
  'spell',
  'choice',
  'dictation',
  'flashcard',
  'choice',
  'spell',
  'choice',
  'dictation',
  'flashcard',
]

export function wordsForDeck(words: Word[], state: AppState, deck = state.settings.activeDeck): Word[] {
  if (deck === 'custom') return state.customWords ?? []
  if (deck === 'all') return words
  return words.filter((word) => word.decks.includes(deck))
}

export function allAvailableWords(words: Word[], state: AppState): Word[] {
  return state.settings.activeDeck === 'custom' && state.customWords ? state.customWords : words
}

export function getOrCreateDay(
  state: AppState,
  now = Date.now(),
  goal = state.settings.dailyGoal,
): DayRecord {
  const key = dateKey(now)
  return (
    state.days[key] ?? {
      date: key,
      goal,
      studied: [],
      answers: 0,
      correct: 0,
      newWords: 0,
      xp: 0,
    }
  )
}

export function buildQueue(
  words: Word[],
  progress: Record<string, WordProgress>,
  newPerLesson: number,
  now = Date.now(),
): QueueItem[] {
  const due = words
    .filter((word) => isDue(progress[word.id], now))
    .sort(
      (a, b) =>
        (progress[a.id]?.dueAt ?? 0) - (progress[b.id]?.dueAt ?? 0) ||
        a.word.localeCompare(b.word),
    )

  // The daily goal is a target, never a ceiling. Each new session can take
  // another batch of unseen words, so an eager learner can keep clearing
  // lessons without changing the day's goal or streak accounting.
  const fresh = words.filter((word) => !progress[word.id]).slice(0, Math.max(0, newPerLesson))

  return [...due, ...fresh].map((word) => ({ wordId: word.id, isRetry: false }))
}

export function createSession(
  state: AppState,
  words: Word[],
  mode: PracticeMode | 'mixed',
  now = Date.now(),
  lessonNumber?: number,
): StudySession | null {
  const fullQueue = buildQueue(words, state.progress, state.settings.newPerDay, now)
  const queue = (mode === 'mixed' ? fullQueue.slice(0, LESSON_SIZE) : fullQueue).map((item, index) => ({
    ...item,
    promptMode: mode === 'mixed' ? MIXED_MODE_PATTERN[index % MIXED_MODE_PATTERN.length] : undefined,
  }))
  if (!queue.length) return null
  return {
    id: `session-${now}-${Math.random().toString(36).slice(2, 8)}`,
    mode,
    queue,
    initialCount: queue.length,
    answered: 0,
    correctFirstTry: 0,
    startedAt: now,
    deckAtStart: state.settings.activeDeck,
    lessonNumber,
    combo: 0,
    bestCombo: 0,
    bonusXp: 0,
  }
}

/** Grades the current card, persists SM-2 progress, and updates the live queue. */
export function answerCurrentWord(
  state: AppState,
  word: Word,
  quality: number,
  now = Date.now(),
): AppState {
  const session = state.session
  if (!session || session.queue[0]?.wordId !== word.id) return state

  const current = session.queue[0]
  const remembered = quality >= 3
  const result = scheduleReview(state.progress[word.id], quality, now)
  const previousDay = getOrCreateDay(state, now)
  const studiedToday = previousDay.studied.includes(word.id)
  const baseXp = remembered ? (studiedToday ? 5 : 10) : 0
  const nextCombo = remembered ? session.combo + 1 : 0
  const bestCombo = Math.max(session.bestCombo, nextCombo)

  let queue = session.queue.slice(1)
  if (!remembered) {
    // Bring a missed word back after two other cards (or at the end when the
    // queue is shorter), guaranteeing it is seen again in this session.
    const reinsertAt = Math.min(2, queue.length)
    queue = [...queue.slice(0, reinsertAt), { ...current, isRetry: true }, ...queue.slice(reinsertAt)]
  }

  const lessonFinished = queue.length === 0 && session.lessonNumber !== undefined
  const correctFirstTry = session.correctFirstTry + (remembered && !current.isRetry ? 1 : 0)
  const perfectLesson = lessonFinished && correctFirstTry === session.initialCount
  const bonusXp = perfectLesson ? 20 : 0
  const xpGain = baseXp + bonusXp
  const day: DayRecord = {
    ...previousDay,
    goal: state.settings.dailyGoal,
    studied: studiedToday ? previousDay.studied : [...previousDay.studied, word.id],
    answers: previousDay.answers + 1,
    correct: previousDay.correct + (remembered ? 1 : 0),
    newWords: previousDay.newWords + (result.isNew ? 1 : 0),
    xp: previousDay.xp + xpGain,
  }

  // Keep the completed session (with an empty queue) until the learner leaves
  // the completion screen, so a reload never skips the end-of-session summary.
  const nextSession: StudySession = {
    ...session,
    queue,
    answered: session.answered + 1,
    correctFirstTry,
    combo: nextCombo,
    bestCombo,
    bonusXp,
  }

  const journey = { ...state.journey }
  if (lessonFinished && session.lessonNumber !== undefined) {
    const key = session.deckAtStart
    const previousJourney = journey[key]
    journey[key] = {
      completedLessons: Math.max(previousJourney?.completedLessons ?? 0, session.lessonNumber),
      bestCombo: Math.max(previousJourney?.bestCombo ?? 0, bestCombo),
    }
  }

  return {
    ...state,
    progress: { ...state.progress, [word.id]: result.progress },
    days: { ...state.days, [day.date]: day },
    totalXp: state.totalXp + xpGain,
    session: nextSession,
    journey,
  }
}

export function journeyFor(state: AppState): JourneyProgress {
  return state.journey[state.settings.activeDeck] ?? { completedLessons: 0, bestCombo: 0 }
}

export function deckCounts(
  words: Word[],
  state: AppState,
  deck: DeckId,
  now = Date.now(),
): { total: number; studied: number; due: number } {
  const deckWords = wordsForDeck(words, { ...state, settings: { ...state.settings, activeDeck: deck } })
  let studied = 0
  let due = 0
  for (const word of deckWords) {
    const progress = state.progress[word.id]
    if (progress) studied += 1
    if (isDue(progress, now)) due += 1
  }
  return { total: deckWords.length, studied, due }
}

export function nextSessionPreview(
  words: Word[],
  state: AppState,
  now = Date.now(),
): { due: number; newWords: number; total: number } {
  const due = words.filter((word) => isDue(state.progress[word.id], now)).length
  const unseen = words.filter((word) => !state.progress[word.id]).length
  const newWords = Math.min(unseen, Math.max(0, state.settings.newPerDay))
  return { due, newWords, total: due + newWords }
}

export function startOfToday(now = Date.now()): number {
  return startOfDay(now)
}

export function dueTodayLimit(now = Date.now()): number {
  return endOfDay(now)
}
