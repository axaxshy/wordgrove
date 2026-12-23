import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const source = JSON.parse(readFileSync('work/source-words.json', 'utf8'))

const normalizeIpa = (value) =>
  value
    .trim()
    .split(';')[0]
    .replace(/^[/[]+|[/\]]+$/g, '')
    .replace(/['’]/g, 'ˈ')
    .replace(/:/g, 'ː')
    .replace(/["“]/g, 'ˌ')
    .replace(/^,/, 'ˌ')
    .replace(/\s+/g, ' ')

const posNames = {
  a: 'adj',
  int: 'interj',
  interjection: 'interj',
  neg: 'adv',
  'indefinite article': 'art',
  aux: 'aux',
}

const normalizePos = (value) =>
  value
    .split(/\s*&\s*|\s*\/\s*/)
    .map((part) => posNames[part.trim()] ?? part.trim())
    .join(' / ')

const cleanChinese = (value) =>
  value
    .replace(/\s*([，；、。！？（）])\s*/g, '$1')
    .replace(/([\u3400-\u9fff])\s+([\u3400-\u9fff])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim()

const words = source.words
  .filter(
    (entry) =>
      entry.libs?.some((lib) => lib === 'cet4' || lib === 'cet6') &&
      (entry.ipa_uk || entry.ipa_us) &&
      entry.senses?.some((sense) => /[\u3400-\u9fff]/.test(sense.zh ?? '') && sense.pos) &&
      entry.ex?.[0]?.en,
  )
  .map((entry) => {
    const sense = entry.senses.find((candidate) => /[\u3400-\u9fff]/.test(candidate.zh ?? ''))
    return {
      id: `w-${entry.id}`,
      word: entry.word.trim(),
      phonetic: normalizeIpa(entry.ipa_uk || entry.ipa_us),
      meaning: cleanChinese(sense.zh),
      pos: normalizePos(sense.pos),
      example: entry.ex[0].en.trim(),
      exampleZh: entry.ex[0].zh?.trim() || '',
      decks: ['cet4', 'cet6'].filter((lib) => entry.libs.includes(lib)),
      frequency: entry.frequency || 99999,
    }
  })
  .sort((a, b) => a.frequency - b.frequency || a.word.localeCompare(b.word))

const output = {
  name: 'Wordgrove CET Core',
  version: 1,
  count: words.length,
  license: 'CC BY 4.0; headwords, IPA, definitions and examples also BSD-3-Clause',
  attribution: 'CozyLingo Open contributors; Copyright (c) 2022–2026 KyleBing',
  source: 'https://github.com/litchixx-ob/cozylingo-open',
  words,
}

mkdirSync('public/data', { recursive: true })
writeFileSync('public/data/words.json', `${JSON.stringify(output)}\n`)
console.log(`Wrote ${words.length} words (${words.filter((w) => w.decks.includes('cet4')).length} CET-4, ${words.filter((w) => w.decks.includes('cet6')).length} CET-6)`)
