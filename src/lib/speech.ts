import type { Word } from '../types'

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function speakWord(word: Pick<Word, 'word'>): boolean {
  if (!speechAvailable()) return false
  const synth = window.speechSynthesis
  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(word.word)
  const voices = synth.getVoices()
  const englishVoice =
    voices.find((voice) => voice.lang === 'en-US' && /Samantha|Alex|Google US English/.test(voice.name)) ??
    voices.find((voice) => voice.lang === 'en-US') ??
    voices.find((voice) => voice.lang.startsWith('en'))
  if (englishVoice) utterance.voice = englishVoice
  utterance.lang = englishVoice?.lang ?? 'en-US'
  utterance.rate = 0.82
  synth.speak(utterance)
  return true
}
