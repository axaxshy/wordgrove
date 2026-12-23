import type { Word } from '../types'

export interface SpeechHandlers {
  onStart?: () => void
  onEnd?: () => void
  onError?: (reason: string) => void
}

let queuedSpeech: number | undefined
let activeUtterance: SpeechSynthesisUtterance | null = null

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function stopSpeech(): void {
  if (!speechAvailable()) return
  if (queuedSpeech !== undefined) {
    window.clearTimeout(queuedSpeech)
    queuedSpeech = undefined
  }
  activeUtterance = null
  const synth = window.speechSynthesis
  if (synth.speaking || synth.pending || synth.paused) synth.cancel()
}

/**
 * Speak with a real user gesture whenever possible.
 *
 * Do not call cancel() unconditionally before speak(): Chrome and iOS Safari
 * may apply that cancellation asynchronously and swallow the utterance that
 * was queued immediately afterwards. If audio is already active, stop it,
 * leave a short gap, and then start the new utterance.
 */
export function speakWord(word: Pick<Word, 'word'>, handlers: SpeechHandlers = {}): boolean {
  if (!speechAvailable()) return false
  const synth = window.speechSynthesis

  if (queuedSpeech !== undefined) {
    window.clearTimeout(queuedSpeech)
    queuedSpeech = undefined
  }

  const start = () => {
    queuedSpeech = undefined
    if (synth.paused) synth.resume()

    const utterance = new SpeechSynthesisUtterance(word.word)
    const voices = synth.getVoices()
    const englishVoice =
      voices.find((voice) => voice.lang === 'en-US' && /Samantha|Alex|Google US English/.test(voice.name)) ??
      voices.find((voice) => voice.lang === 'en-US') ??
      voices.find((voice) => voice.lang.startsWith('en'))
    if (englishVoice) utterance.voice = englishVoice
    utterance.lang = englishVoice?.lang ?? 'en-US'
    utterance.rate = 0.82
    utterance.pitch = 1
    utterance.volume = 1
    utterance.onstart = () => handlers.onStart?.()
    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = null
      handlers.onEnd?.()
    }
    utterance.onerror = (event) => {
      if (activeUtterance === utterance) activeUtterance = null
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        handlers.onError?.(event.error || 'speech-error')
      }
    }

    // Keep a module-level reference. Some Chromium versions drop events and
    // cut off speech when the only utterance reference is a local variable.
    activeUtterance = utterance
    synth.speak(utterance)
  }

  const wasBusy = synth.speaking || synth.pending
  if (wasBusy) {
    synth.cancel()
    queuedSpeech = window.setTimeout(start, 80)
  } else {
    start()
  }
  return true
}
