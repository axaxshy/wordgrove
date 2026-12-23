import type { Word } from '../types'

export interface ClozeTask {
  before: string
  after: string
  answer: string
  translation: string
}

export interface SentenceTile {
  id: string
  text: string
  distractor: boolean
}

export interface SentenceTask {
  translation: string
  answer: string[]
  tiles: SentenceTile[]
}

export interface SentenceReadiness {
  known: number
  total: number
  ratio: number
  ready: boolean
}

const ENGLISH_WORD = /[A-Za-z]+(?:[’'][A-Za-z]+)?/g

function normalize(value: string): string {
  return value.toLowerCase().replace(/[’]/g, "'")
}

function primaryPos(pos: string): string {
  return pos.toLowerCase().split(/[&/\s]+/).filter(Boolean)[0] ?? 'other'
}

function targetMatchScore(token: string, target: string): number {
  const word = normalize(token)
  const wanted = normalize(target)
  if (word === wanted) return 100
  if (wanted.length < 3) return 0
  if (word.startsWith(wanted) && word.length - wanted.length <= 4) return 80

  // Lightweight inflection matching for make/making, stop/stopped,
  // study/studies, and similar forms. Irregular forms deliberately fall back
  // to sentence assembly instead of producing a misleading blank.
  if (wanted.length >= 4) {
    const stem = wanted.endsWith('y') ? wanted.slice(0, -1) : wanted.replace(/e$/, '')
    if (stem.length >= 3 && word.startsWith(stem) && word.length - stem.length <= 4) return 60
  }
  return 0
}

export function buildClozeTask(word: Word): ClozeTask | null {
  let best: { token: string; start: number; end: number; score: number } | null = null
  for (const match of word.example.matchAll(ENGLISH_WORD)) {
    const score = targetMatchScore(match[0], word.word)
    if (score > (best?.score ?? 0)) {
      best = { token: match[0], start: match.index, end: match.index + match[0].length, score }
    }
  }
  if (!best) return null

  const blankAtStart = word.example.slice(0, best.start).trim() === ''
  const answer = blankAtStart
    ? `${best.token[0].toUpperCase()}${best.token.slice(1)}`
    : best.token
  return {
    before: word.example.slice(0, best.start),
    after: word.example.slice(best.end),
    answer,
    translation: word.exampleZh || word.meaning,
  }
}

export function sentenceDistractors(word: Word, pool: Word[], count = 2): string[] {
  const sentenceWords = new Set(
    (word.example.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? []).map((token) => token),
  )
  const pos = primaryPos(word.pos)
  const samePos = pool.filter(
    (candidate) =>
      candidate.id !== word.id &&
      primaryPos(candidate.pos) === pos &&
      !sentenceWords.has(candidate.word.toLowerCase()) &&
      candidate.word.length >= 3 &&
      candidate.word.length <= 10,
  )
  const fallback = pool.filter(
    (candidate) =>
      candidate.id !== word.id &&
      !sentenceWords.has(candidate.word.toLowerCase()) &&
      candidate.word.length >= 3 &&
      candidate.word.length <= 10,
  )
  const result: string[] = []
  const seen = new Set<string>()
  for (const candidate of [...samePos, ...fallback]) {
    const text = candidate.word.toLowerCase()
    if (seen.has(text)) continue
    seen.add(text)
    result.push(text)
    if (result.length === count) break
  }
  return result
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}

export function buildSentenceTask(word: Word, pool: Word[]): SentenceTask {
  const answer = word.example.trim().split(/\s+/)
  const distractors = sentenceDistractors(word, pool)
  const realTiles: SentenceTile[] = answer.map((text, index) => ({
    id: `real-${index}`,
    text,
    distractor: false,
  }))
  const extraTiles: SentenceTile[] = distractors.map((text, index) => ({
    id: `extra-${index}`,
    text,
    distractor: true,
  }))
  return {
    translation: word.exampleZh || word.meaning,
    answer,
    tiles: shuffle([...realTiles, ...extraTiles]),
  }
}

export function sentenceMatches(answer: string[], selected: string[]): boolean {
  const clean = (tokens: string[]) =>
    normalize(tokens.join(' '))
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, ' ')
      .trim()
  return clean(answer) === clean(selected)
}

/**
 * Sentence assembly is only appropriate when the example is mostly made of
 * words the learner has already met. A word can be remembered well while its
 * example still contains five unknown content words; in that case we keep
 * practising the word in isolation and unlock the sentence later.
 */
export function sentenceReadiness(
  word: Word,
  deckWords: Word[],
  progress: Record<string, { correct: number; repetitions: number }>,
  threshold = 0.8,
): SentenceReadiness {
  const matches = [...word.example.matchAll(ENGLISH_WORD)]
  const content: string[] = []
  for (const [index, match] of matches.entries()) {
    const token = match[0]
    // Proper names in the middle of a sentence are not vocabulary to learn.
    if (index > 0 && /^[A-Z]/.test(token)) continue
    // Target-word forms are what this exercise is meant to practise.
    if (targetMatchScore(token, word.word) > 0) continue
    content.push(token)
  }

  let known = 0
  for (const token of content) {
    let best: { id: string; score: number } | null = null
    for (const candidate of deckWords) {
      const score = targetMatchScore(token, candidate.word)
      if (score > (best?.score ?? 0)) best = { id: candidate.id, score }
    }
    const state = best ? progress[best.id] : undefined
    if (state && state.correct >= 1 && state.repetitions >= 1) known += 1
  }

  const total = content.length
  const ratio = total === 0 ? 1 : known / total
  return { known, total, ratio, ready: ratio >= threshold }
}
