import type { Word } from '../types'

export interface ImportResult {
  words: Word[]
  skipped: number
}

const HEADER_ALIASES: Record<string, string[]> = {
  word: ['word', 'term', 'vocabulary', 'name', '单词'],
  phonetic: ['phonetic', 'ipa', 'ipa_uk', 'ipa_us', 'usphone', 'ukphone', 'pronunciation', '音标'],
  meaning: ['meaning', 'definition', 'translation', 'chinese', 'zh', '释义', '中文'],
  pos: ['pos', 'part_of_speech', 'part of speech', 'partofspeech', '词性'],
  example: ['example', 'ex', 'sentence', 'example_sentence', 'example sentence', '例句'],
  exampleZh: ['example_translation', 'example_zh', 'examplezh', '例句翻译', '例句中文'],
}

function canonicalHeader(value: string): string | null {
  const normalized = value.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  for (const [canonical, aliases] of Object.entries(HEADER_ALIASES)) {
    if (aliases.some((alias) => alias.toLowerCase().replace(/[\s-]+/g, '_') === normalized)) {
      return canonical
    }
  }
  return null
}

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      row.push(cell)
      if (row.some((value) => value.trim())) rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }

  row.push(cell)
  if (row.some((value) => value.trim())) rows.push(row)
  return rows
}

function cleanString(value: unknown): string {
  if (typeof value === 'string') return value.replace(/\s+/g, ' ').trim()
  if (typeof value === 'number') return String(value)
  return ''
}

function fieldFromObject(record: Record<string, unknown>, canonical: string): string {
  const aliases = HEADER_ALIASES[canonical]
  if (canonical === 'exampleZh') {
    for (const [key, value] of Object.entries(record)) {
      const normalized = key.trim().toLowerCase().replace(/[\s-]+/g, '_')
      if (!HEADER_ALIASES.example.some((alias) => alias.toLowerCase().replace(/[\s-]+/g, '_') === normalized)) continue
      const first = Array.isArray(value) ? value[0] : value
      if (first && typeof first === 'object') {
        const object = first as Record<string, unknown>
        return cleanString(object.zh ?? object.translation ?? object.chinese)
      }
    }
  }
  for (const [key, value] of Object.entries(record)) {
    const normalized = key.trim().toLowerCase().replace(/[\s-]+/g, '_')
    if (!aliases.some((alias) => alias.toLowerCase().replace(/[\s-]+/g, '_') === normalized)) continue

    if (canonical === 'example' && Array.isArray(value)) {
      const first = value[0]
      if (typeof first === 'string') return cleanString(first)
      if (first && typeof first === 'object') {
        const object = first as Record<string, unknown>
        return cleanString(object.en ?? object.sentence ?? object.text ?? object.example)
      }
    }
    if (canonical === 'example' && value && typeof value === 'object') {
      const object = value as Record<string, unknown>
      return cleanString(object.en ?? object.sentence ?? object.text ?? object.example)
    }
    if (canonical === 'meaning' && Array.isArray(value)) return cleanString(value.join('；'))
    if (canonical === 'pos' && Array.isArray(value)) return cleanString(value.join(' / '))
    return cleanString(value)
  }
  return ''
}

function hashWord(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function toWord(
  values: { word: string; phonetic: string; meaning: string; pos: string; example: string; exampleZh?: string },
  index: number,
  seen: Set<string>,
): Word | null {
  const word = cleanString(values.word)
  const meaning = cleanString(values.meaning)
  const phonetic = cleanString(values.phonetic)
  const pos = cleanString(values.pos)
  const example = cleanString(values.example)
  if (!word || !meaning || !phonetic || !pos || !example) return null

  const fingerprint = `${word.toLowerCase()}-${meaning}`
  let id = `c-${word.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'word'}-${hashWord(fingerprint)}`
  if (seen.has(id)) id = `${id}-${index}`
  seen.add(id)

  return {
    id,
    word,
    phonetic: phonetic.replace(/^\/|\/$/g, ''),
    meaning,
    pos,
    example,
    exampleZh: cleanString(values.exampleZh) || undefined,
    decks: [],
  }
}

export function parseVocabularyFile(filename: string, text: string): ImportResult {
  const seen = new Set<string>()
  const words: Word[] = []
  let skipped = 0
  const isCsv = filename.toLowerCase().endsWith('.csv')

  if (isCsv) {
    const rows = parseCsvRows(text)
    if (!rows.length) return { words, skipped }
    const mapped = rows[0].map(canonicalHeader)
    const hasHeader = mapped.some(Boolean)
    const indexes: Record<string, number> = { word: 0, phonetic: 1, meaning: 2, pos: 3, example: 4, exampleZh: -1 }
    if (hasHeader) {
      for (const key of Object.keys(indexes)) indexes[key] = mapped.indexOf(key)
    }

    for (const [index, row] of rows.entries()) {
      if (hasHeader && index === 0) continue
      const word = toWord(
        {
          word: indexes.word >= 0 ? row[indexes.word] ?? '' : '',
          phonetic: indexes.phonetic >= 0 ? row[indexes.phonetic] ?? '' : '',
          meaning: indexes.meaning >= 0 ? row[indexes.meaning] ?? '' : '',
          pos: indexes.pos >= 0 ? row[indexes.pos] ?? '' : '',
          example: indexes.example >= 0 ? row[indexes.example] ?? '' : '',
          exampleZh: indexes.exampleZh >= 0 ? row[indexes.exampleZh] ?? '' : '',
        },
        index,
        seen,
      )
      if (word) words.push(word)
      else skipped += 1
    }
    return { words, skipped }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('这个文件不是有效的 JSON 格式。')
  }
  const candidates = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { words?: unknown }).words)
      ? (parsed as { words: unknown[] }).words
      : null
  if (!candidates) throw new Error('JSON 必须是单词数组，或者包含 "words" 数组的对象。')

  for (const [index, candidate] of candidates.entries()) {
    if (!candidate || typeof candidate !== 'object') {
      skipped += 1
      continue
    }
    const record = candidate as Record<string, unknown>
    const word = toWord(
      {
        word: fieldFromObject(record, 'word'),
        phonetic: fieldFromObject(record, 'phonetic'),
        meaning: fieldFromObject(record, 'meaning'),
        pos: fieldFromObject(record, 'pos'),
        example: fieldFromObject(record, 'example'),
        exampleZh: fieldFromObject(record, 'exampleZh'),
      },
      index,
      seen,
    )
    if (word) words.push(word)
    else skipped += 1
  }
  return { words, skipped }
}

export const CSV_TEMPLATE =
  'word,phonetic,meaning,part_of_speech,example,example_translation\r\nserendipity,/ˌserənˈdɪpəti/,意外发现珍奇事物的运气,n.,Finding the book was pure serendipity.,发现这本书纯属意外的好运。\r\n'

export const JSON_TEMPLATE = JSON.stringify(
  [
    {
      word: 'serendipity',
      phonetic: 'ˌserənˈdɪpəti',
      meaning: '意外发现珍奇事物的运气',
      part_of_speech: 'n.',
      example: 'Finding the book was pure serendipity.',
      example_translation: '发现这本书纯属意外的好运。',
    },
  ],
  null,
  2,
)
