import { describe, expect, it } from 'vitest'
import { parseCsvRows, parseVocabularyFile } from './importer'

describe('custom deck importer', () => {
  it('parses quoted CSV cells, escaped quotes, commas, and newlines', () => {
    const rows = parseCsvRows('word,example\r\nalcove,"A small, ""quiet"" space."\r\n')
    expect(rows[0]).toEqual(['word', 'example'])
    expect(rows[1][0]).toBe('alcove')
    expect(rows[1][1]).toBe('A small, "quiet" space.')
  })

  it('imports CSV using standard or aliased headers and skips incomplete rows', () => {
    const csv = [
      'term,ipa,translation,part of speech,sentence',
      'lucid,/ˈluːsɪd/,清晰易懂的,adj.,She gave a lucid explanation.',
      'missing,phonetic,,n.,No meaning here.',
      'serene,/səˈriːn/,宁静的,adj.,"The lake was calm, serene, and still."',
    ].join('\n')
    const result = parseVocabularyFile('my-deck.csv', csv)
    expect(result.words).toHaveLength(2)
    expect(result.skipped).toBe(1)
    expect(result.words[0]).toMatchObject({
      word: 'lucid',
      phonetic: 'ˈluːsɪd',
      meaning: '清晰易懂的',
      pos: 'adj.',
      example: 'She gave a lucid explanation.',
      decks: [],
    })
    expect(result.words[1].example).toContain('calm, serene')
  })

  it('accepts a top-level word array and common JSON aliases', () => {
    const json = JSON.stringify([
      {
        name: 'meticulous',
        usphone: 'məˈtɪkjələs',
        definition: '一丝不苟的',
        part_of_speech: 'adj.',
        ex: [{ en: 'He kept meticulous records.', zh: '他保存了详细的记录。' }],
      },
    ])
    const result = parseVocabularyFile('deck.json', json)
    expect(result.words).toHaveLength(1)
    expect(result.words[0]).toMatchObject({
      word: 'meticulous',
      example: 'He kept meticulous records.',
      exampleZh: '他保存了详细的记录。',
    })
  })

  it('accepts the { words: [...] } wrapper and Chinese aliases', () => {
    const json = JSON.stringify({
      words: [{ 单词: 'glimmer', 音标: 'ˈɡlɪmə', 释义: '微光', 词性: 'n.', 例句: 'A glimmer of light appeared.' }],
    })
    expect(parseVocabularyFile('deck.json', json).words[0].meaning).toBe('微光')
  })

  it('rejects malformed JSON with a useful error', () => {
    expect(() => parseVocabularyFile('deck.json', '{nope')).toThrow('不是有效的 JSON')
    expect(() => parseVocabularyFile('deck.json', '{"foo": 1}')).toThrow('单词数组')
  })
})
