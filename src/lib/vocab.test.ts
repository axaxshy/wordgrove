import { describe, expect, it } from 'vitest'
import type { Word } from '../types'
import vocabulary from '../../public/data/words.json'

const file = vocabulary as {
  count: number
  words: Word[]
}

describe('bundled vocabulary', () => {
  it('contains a curated 4,000–6,000 word CET deck', () => {
    expect(file.words.length).toBeGreaterThanOrEqual(4000)
    expect(file.words.length).toBeLessThanOrEqual(6000)
    expect(file.count).toBe(file.words.length)
    expect(file.words.filter((word) => word.decks.includes('cet4')).length).toBeGreaterThan(3000)
    expect(file.words.filter((word) => word.decks.includes('cet6')).length).toBeGreaterThan(3500)
  })

  it('gives every entry all required learning fields and a unique id', () => {
    for (const word of file.words) {
      expect(word.id).toMatch(/^w-/)
      expect(word.word.trim()).not.toBe('')
      expect(word.phonetic.trim()).not.toBe('')
      expect(word.meaning).toMatch(/[\u3400-\u9fff]/)
      expect(word.pos.trim()).not.toBe('')
      expect(word.example.trim()).not.toBe('')
      expect(word.decks.length).toBeGreaterThan(0)
    }
    expect(new Set(file.words.map((word) => word.id)).size).toBe(file.words.length)
    expect(new Set(file.words.map((word) => word.word.toLowerCase())).size).toBe(file.words.length)
  })
})
