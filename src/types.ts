export type BuiltInDeck = 'cet4' | 'cet6'
export type DeckId = 'all' | BuiltInDeck | 'custom'
export type PracticeMode = 'choice' | 'spell' | 'dictation' | 'flashcard'
export type PromptMode = PracticeMode | 'intro' | 'cloze' | 'sentence'
export type MasteryLevel = 'new' | 'learning' | 'familiar' | 'mastered'

export interface Word {
  id: string
  word: string
  phonetic: string
  meaning: string
  pos: string
  example: string
  exampleZh?: string
  decks: BuiltInDeck[]
  frequency?: number
}

export interface WordProgress {
  ease: number
  intervalDays: number
  repetitions: number
  lapses: number
  dueAt: number
  lastReviewedAt: number
  firstSeenAt: number
  correct: number
  wrong: number
}

export interface DayRecord {
  date: string
  goal: number
  studied: string[]
  answers: number
  correct: number
  newWords: number
  xp: number
}

export interface QueueItem {
  wordId: string
  isRetry: boolean
  promptMode?: PromptMode
  optional?: boolean
}

export interface StudySession {
  id: string
  mode: PracticeMode | 'mixed'
  queue: QueueItem[]
  initialCount: number
  gradedCount: number
  taskTotal: number
  answered: number
  correctFirstTry: number
  startedAt: number
  deckAtStart: DeckId
  lessonNumber?: number
  introCount: number
  combo: number
  bestCombo: number
  bonusXp: number
}

export interface JourneyProgress {
  completedLessons: number
  bestCombo: number
}

export interface ResponseStat {
  attempts: number
  correct: number
}

export interface Settings {
  dailyGoal: number
  newPerDay: number
  defaultMode: PracticeMode
  autoSpeak: boolean
  activeDeck: DeckId
}

export interface AppState {
  version: 1
  settings: Settings
  progress: Record<string, WordProgress>
  days: Record<string, DayRecord>
  totalXp: number
  customWords: Word[] | null
  customName: string
  session: StudySession | null
  journey: Record<string, JourneyProgress>
  responseStats: Partial<Record<PromptMode, ResponseStat>>
  createdAt: number
}

export const DEFAULT_SETTINGS: Settings = {
  dailyGoal: 20,
  newPerDay: 5,
  defaultMode: 'choice',
  autoSpeak: true,
  activeDeck: 'all',
}

export const DEFAULT_STATE: AppState = {
  version: 1,
  settings: DEFAULT_SETTINGS,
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
