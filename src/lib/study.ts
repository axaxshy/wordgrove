import type {
  AppState,
  DayRecord,
  DeckId,
  JourneyProgress,
  PracticeMode,
  PromptMode,
  QueueItem,
  StudySession,
  Word,
  WordProgress,
} from '../types'
import { dateKey, endOfDay, startOfDay } from './date'
import { isDue, scheduleReview } from './scheduler'
import { buildClozeTask, sentenceReadiness } from './sentences'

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

export const LESSON_SIZE = 5

/**
 * Gradually move a word from recognition to recall and then dictation.
 * Nothing unseen is ever sent straight to spelling.
 */
function stagedPromptMode(
  progress: WordProgress | undefined,
  position: number,
  sentenceIsReady: boolean,
): PromptMode {
  if (!progress) return 'intro'
  if (progress.repetitions === 0 || progress.correct === 0) return 'choice'

  if (progress.repetitions >= 2 && progress.correct >= 3) {
    const production: PromptMode[] = sentenceIsReady
      ? ['sentence', 'dictation', 'cloze', 'spell']
      : ['spell', 'cloze', 'dictation', 'flashcard']
    return production[position % production.length]
  }
  if (progress.repetitions >= 1 && progress.correct >= 2) {
    const recall: PromptMode[] = ['cloze', 'spell', 'flashcard', 'choice']
    return recall[position % recall.length]
  }

  const recognition: PromptMode[] = ['choice', 'flashcard', 'choice', 'choice']
  return recognition[position % recognition.length]
}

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
  const wordMap = new Map(words.map((word) => [word.id, word]))
  const queue = (mode === 'mixed' ? fullQueue.slice(0, LESSON_SIZE) : fullQueue).map((item, index) => {
    const progress = state.progress[item.wordId]
    const word = wordMap.get(item.wordId)
    const sentenceIsReady = word
      ? sentenceReadiness(word, words, state.progress).ready
      : false
    const promptMode: PromptMode =
      mode === 'mixed'
        ? stagedPromptMode(progress, index, sentenceIsReady)
        : !progress
          ? 'intro'
          : progress.repetitions === 0 || progress.correct === 0
            ? 'choice'
            : mode
    // Keep the lookup explicit so a future queue format cannot silently map
    // an unknown id to an intro card.
    if (!wordMap.has(item.wordId)) return { ...item, promptMode: 'choice' as PromptMode }
    return { ...item, promptMode, optional: mode === 'mixed' && promptMode === 'sentence' }
  })
  if (!queue.length) return null
  return {
    id: `session-${now}-${Math.random().toString(36).slice(2, 8)}`,
    mode,
    queue,
    initialCount: queue.length,
    gradedCount: queue.reduce(
      (total, item) => total + (item.optional ? 0 : 1),
      0,
    ),
    taskTotal: queue.reduce(
      (total, item) => total + (item.promptMode === 'intro' ? 2 : 1),
      0,
    ),
    answered: 0,
    correctFirstTry: 0,
    startedAt: now,
    deckAtStart: state.settings.activeDeck,
    lessonNumber,
    introCount: 0,
    combo: 0,
    bestCombo: 0,
    bonusXp: 0,
  }
}

/**
 * Presents an unseen word once, then schedules a recognition check later in
 * the same session. No spelling or self-grading happens on first contact.
 */
export function exposeCurrentWord(state: AppState, word: Word, now = Date.now()): AppState {
  const session = state.session
  const current = session?.queue[0]
  if (!session || current?.wordId !== word.id || current.promptMode !== 'intro') return state

  const previousProgress = state.progress[word.id]
  const progress: WordProgress = previousProgress ?? {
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
  const previousDay = getOrCreateDay(state, now)
  const day: DayRecord = {
    ...previousDay,
    goal: state.settings.dailyGoal,
    newWords: previousDay.newWords + (previousProgress ? 0 : 1),
  }

  let queue = session.queue.slice(1)
  const followUp: QueueItem = { wordId: word.id, isRetry: false, promptMode: 'choice' }
  const insertAt = Math.min(2, queue.length)
  queue = [...queue.slice(0, insertAt), followUp, ...queue.slice(insertAt)]

  return {
    ...state,
    progress: { ...state.progress, [word.id]: progress },
    days: { ...state.days, [day.date]: day },
    session: {
      ...session,
      queue,
      answered: session.answered + 1,
      introCount: session.introCount + 1,
    },
  }
}

function downgradePromptMode(word: Word, mode: PromptMode | undefined): PromptMode {
  if (mode === 'sentence') return buildClozeTask(word) ? 'cloze' : 'choice'
  if (mode === 'cloze' || mode === 'dictation' || mode === 'spell') return 'choice'
  return mode ?? 'choice'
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
  const promptMode = current.promptMode ?? (session.mode === 'mixed' ? 'choice' : session.mode)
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
    const easierMode = downgradePromptMode(word, promptMode)
    const repairItem: QueueItem = {
      ...current,
      isRetry: true,
      optional: false,
      promptMode: easierMode,
    }
    queue = [...queue.slice(0, reinsertAt), repairItem, ...queue.slice(reinsertAt)]
  }

  const lessonFinished = queue.length === 0 && session.lessonNumber !== undefined
  const correctFirstTry =
    session.correctFirstTry + (remembered && !current.isRetry && !current.optional ? 1 : 0)
  const perfectLesson =
    lessonFinished && session.gradedCount > 0 && correctFirstTry === session.gradedCount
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

  const previousModeStats = state.responseStats[promptMode] ?? { attempts: 0, correct: 0 }
  const responseStats = {
    ...state.responseStats,
    [promptMode]: {
      attempts: previousModeStats.attempts + 1,
      correct: previousModeStats.correct + (remembered ? 1 : 0),
    },
  }

  return {
    ...state,
    progress: { ...state.progress, [word.id]: result.progress },
    days: { ...state.days, [day.date]: day },
    totalXp: state.totalXp + xpGain,
    session: nextSession,
    journey,
    responseStats,
  }
}

/** Skips an optional challenge without affecting accuracy, combo, or progress. */
export function skipOptionalCurrent(state: AppState, now = Date.now()): AppState {
  const session = state.session
  const current = session?.queue[0]
  if (!session || !current?.optional) return state

  let queue = session.queue.slice(1)
  let nextSession: StudySession = {
    ...session,
    queue,
    answered: session.answered + 1,
  }
  let journey = state.journey
  let day = getOrCreateDay(state, now)
  let totalXp = state.totalXp
  const lessonFinished = queue.length === 0 && session.lessonNumber !== undefined
  if (lessonFinished && session.lessonNumber !== undefined) {
    const perfect =
      session.gradedCount > 0 && session.correctFirstTry === session.gradedCount
    const bonusXp = perfect ? 20 : 0
    nextSession = { ...nextSession, bonusXp }
    if (bonusXp > 0) {
      totalXp += bonusXp
      day = { ...day, xp: day.xp + bonusXp }
    }
    journey = { ...state.journey }
    const previousJourney = journey[session.deckAtStart]
    journey[session.deckAtStart] = {
      completedLessons: Math.max(previousJourney?.completedLessons ?? 0, session.lessonNumber),
      bestCombo: Math.max(previousJourney?.bestCombo ?? 0, session.bestCombo),
    }
  }

  return {
    ...state,
    session: nextSession,
    journey,
    totalXp,
    days: lessonFinished ? { ...state.days, [day.date]: day } : state.days,
  }
}

function modeAccuracy(
  state: AppState,
  mode: PromptMode,
  fallback: number,
): number {
  const stats = state.responseStats[mode]
  if (!stats || stats.attempts < 3) return fallback
  return stats.correct / stats.attempts
}

/**
 * After several correct answers in a row, turn one upcoming recognition item
 * into an optional challenge—only when local performance and readiness say
 * the learner is likely to succeed. A poor history selects a gentler upgrade.
 */
export function adaptUpcomingChallenge(state: AppState, words: Word[]): AppState {
  const session = state.session
  if (!session || session.mode !== 'mixed' || session.combo < 4 || !session.queue.length) return state
  if (session.queue.some((item) => item.optional)) return state

  const wordMap = new Map(words.map((word) => [word.id, word]))
  for (let index = session.queue.length - 1; index >= 0; index -= 1) {
    const item = session.queue[index]
    if (item.isRetry || item.promptMode === 'intro' || item.promptMode === 'sentence' || item.promptMode === 'cloze') continue
    const word = wordMap.get(item.wordId)
    const progress = state.progress[item.wordId]
    if (!word || !progress || progress.correct < 2 || progress.repetitions < 1) continue

    const sentenceReady = sentenceReadiness(word, words, state.progress).ready
    let challengeMode: PromptMode = 'flashcard'
    if (sentenceReady && modeAccuracy(state, 'sentence', 0.75) >= 0.65) {
      challengeMode = 'sentence'
    } else if (buildClozeTask(word) && modeAccuracy(state, 'cloze', 0.75) >= 0.6) {
      challengeMode = 'cloze'
    }
    if (challengeMode === 'flashcard' && item.promptMode === 'flashcard') continue

    const queue = session.queue.slice()
    queue[index] = { ...item, promptMode: challengeMode, optional: true }
    return {
      ...state,
      session: {
        ...session,
        queue,
        gradedCount: Math.max(0, session.gradedCount - 1),
      },
    }
  }
  return state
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
