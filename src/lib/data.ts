import type { Word } from '../types'

interface WordFile {
  words?: unknown
}

function isWord(value: unknown): value is Word {
  if (!value || typeof value !== 'object') return false
  const word = value as Partial<Word>
  return Boolean(
    typeof word.id === 'string' &&
      typeof word.word === 'string' &&
      typeof word.phonetic === 'string' &&
      typeof word.meaning === 'string' &&
      typeof word.pos === 'string' &&
      typeof word.example === 'string' &&
      Array.isArray(word.decks),
  )
}

export async function loadBuiltInWords(): Promise<Word[]> {
  const url = new URL('data/words.json', document.baseURI)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`单词文件请求失败（状态码 ${response.status}）。`)
  const data = (await response.json()) as WordFile
  if (!Array.isArray(data.words) || !data.words.every(isWord)) {
    throw new Error('本地单词文件格式不正确。')
  }
  return data.words
}
