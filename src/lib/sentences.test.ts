import { describe, expect, it } from 'vitest'
import type { Word } from '../types'
import vocabulary from '../../public/data/words.json'
import { buildClozeTask, buildSentenceTask, sentenceMatches, sentenceReadiness } from './sentences'

const word = (overrides: Partial<Word> = {}): Word => ({
  id: 'w-make',
  word: 'make',
  phonetic: 'meɪk',
  meaning: '制作；做出',
  pos: 'v',
  example: 'She likes to make bread at home.',
  exampleZh: '她喜欢在家做面包。',
  decks: ['cet4'],
  ...overrides,
})

describe('sentence-based exercises', () => {
  it('turns an exact word into a contextual cloze', () => {
    expect(buildClozeTask(word())).toEqual({
      before: 'She likes to ',
      after: ' bread at home.',
      answer: 'make',
      translation: '她喜欢在家做面包。',
    })
  })

  it('matches common inflected forms and falls back when no form occurs', () => {
    expect(buildClozeTask(word({ example: 'She is making bread at home.' }))?.answer).toBe('making')
    expect(buildClozeTask(word({ word: 'go', example: 'She went home.' }))).toBeNull()
  })

  it('builds shuffled word tiles with distractors and checks order exactly', () => {
    const pool = [
      word(),
      word({ id: 'w-take', word: 'take', example: 'Take a seat.' }),
      word({ id: 'w-make2', word: 'create', example: 'Create something.' }),
      word({ id: 'w-do', word: 'build', example: 'Build a house.' }),
    ]
    const task = buildSentenceTask(pool[0], pool)
    expect(task.tiles.filter((tile) => !tile.distractor).map((tile) => tile.text)).toEqual(
      expect.arrayContaining(task.answer),
    )
    expect(task.tiles).toHaveLength(task.answer.length + 2)
    expect(sentenceMatches(task.answer, task.answer)).toBe(true)
    expect(sentenceMatches(task.answer, [...task.answer].reverse())).toBe(false)
  })

  it('normalizes curly apostrophes during sentence checking', () => {
    expect(sentenceMatches(["Don't", 'stop.'], ['Don’t', 'stop.'])).toBe(true)
  })

  it('supports contextual exercises across the full bundled CET deck', () => {
    const allWords = vocabulary.words as Word[]
    const clozeReady = allWords.filter((entry) => buildClozeTask(entry) !== null)
    const sentenceFallback = allWords.filter((entry) => buildClozeTask(entry) === null)

    expect(allWords).toHaveLength(5481)
    expect(clozeReady.length).toBeGreaterThan(5300)
    for (const entry of sentenceFallback) {
      expect(entry.example.trim().length).toBeGreaterThan(0)
      expect(entry.exampleZh?.trim().length).toBeGreaterThan(0)
    }
  })

  it('unlocks sentence assembly only when the surrounding words are already known', () => {
    const target = word()
    const surroundings = ['she', 'like', 'to', 'bread', 'at', 'home'].map((text, index) =>
      word({ id: `support-${index}`, word: text, example: `${text}.`, pos: 'other' }),
    )
    const deck = [target, ...surroundings]
    const learned = (id: string) => ({ [id]: { correct: 2, repetitions: 1 } })

    expect(sentenceReadiness(target, deck, {}).ready).toBe(false)
    expect(
      sentenceReadiness(target, deck, {
        ...learned(target.id),
        ...learned('support-0'),
        ...learned('support-1'),
        ...learned('support-2'),
        ...learned('support-3'),
        ...learned('support-4'),
      }).ratio,
    ).toBeCloseTo(5 / 6)
    expect(
      sentenceReadiness(target, deck, {
        ...learned('support-0'),
        ...learned('support-1'),
        ...learned('support-2'),
        ...learned('support-3'),
        ...learned('support-4'),
      }).ready,
    ).toBe(true)
  })
})
