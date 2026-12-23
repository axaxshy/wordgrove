import { afterEach, describe, expect, it, vi } from 'vitest'
import { speakWord, stopSpeech } from './speech'

class FakeUtterance {
  text: string
  lang = ''
  rate = 1
  pitch = 1
  volume = 1
  voice: SpeechSynthesisVoice | null = null
  onstart: (() => void) | null = null
  onend: (() => void) | null = null
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null

  constructor(text: string) {
    this.text = text
  }
}

function setupSpeech() {
  const speak = vi.fn()
  const cancel = vi.fn()
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    speak,
    cancel,
    resume: vi.fn(),
    getVoices: vi.fn(() => []),
  }
  vi.stubGlobal('window', { speechSynthesis: synth, setTimeout, clearTimeout })
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  return { synth, speak, cancel }
}

afterEach(() => {
  stopSpeech()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('speech playback', () => {
  it('speaks immediately without cancelling when the engine is idle', () => {
    const { synth, speak, cancel } = setupSpeech()
    expect(speakWord({ word: 'calm' })).toBe(true)
    expect(cancel).not.toHaveBeenCalled()
    expect(synth.resume).not.toHaveBeenCalled()
    expect(speak).toHaveBeenCalledTimes(1)
    const utterance = speak.mock.calls[0][0]
    expect(utterance.text).toBe('calm')
    expect(utterance.lang).toBe('en-US')
    expect(utterance.rate).toBe(0.82)
  })

  it('waits briefly after interrupting active speech instead of racing cancel()', () => {
    vi.useFakeTimers()
    const { synth, speak, cancel } = setupSpeech()
    synth.speaking = true

    expect(speakWord({ word: 'focus' })).toBe(true)
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(speak).not.toHaveBeenCalled()

    vi.advanceTimersByTime(79)
    expect(speak).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(speak).toHaveBeenCalledTimes(1)
    expect(speak.mock.calls[0][0].text).toBe('focus')
  })

  it('ignores interruption errors caused by replacing the previous utterance', () => {
    const { synth, speak } = setupSpeech()
    const onError = vi.fn()
    speakWord({ word: 'brave' }, { onError })
    const utterance = speak.mock.calls[0][0] as FakeUtterance
    utterance.onerror?.({ error: 'interrupted' } as SpeechSynthesisErrorEvent)
    expect(onError).not.toHaveBeenCalled()
    utterance.onerror?.({ error: 'synthesis-unavailable' } as SpeechSynthesisErrorEvent)
    expect(onError).toHaveBeenCalledWith('synthesis-unavailable')
    expect(synth.speaking).toBe(false)
  })
})
