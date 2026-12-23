import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  Eye,
  Headphones,
  Lightbulb,
  PenLine,
  RotateCw,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react'
import type { AppState, PracticeMode, Word } from '../types'
import { MODE_LABELS, allAvailableWords, getOrCreateDay } from '../lib/study'
import { calculateStreak, dayProgressPercent } from '../lib/scheduler'
import { speakWord, speechAvailable } from '../lib/speech'
import { ProgressRing } from './ui'

type Notify = (message: string, tone?: 'default' | 'success' | 'error') => void

interface SessionViewProps {
  state: AppState
  words: Word[]
  onGrade: (quality: number) => void
  onExit: () => void
  notify: Notify
}

function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ')
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[swap]] = [copy[swap], copy[index]]
  }
  return copy
}

function ModeIcon({ mode, size = 18 }: { mode: PracticeMode; size?: number }) {
  if (mode === 'choice') return <BookOpen size={size} />
  if (mode === 'spell') return <PenLine size={size} />
  if (mode === 'dictation') return <Headphones size={size} />
  return <RotateCw size={size} />
}

function AudioButton({
  word,
  notify,
  large = false,
  label = 'Hear pronunciation',
}: {
  word: Word
  notify: Notify
  large?: boolean
  label?: string
}) {
  const play = () => {
    if (!speakWord(word)) {
      notify('Pronunciation is not available in this browser.', 'default')
    }
  }
  return (
    <button
      type="button"
      onClick={play}
      aria-label={label}
      className={
        large
          ? 'grid h-24 w-24 place-items-center rounded-full bg-forest text-white shadow-[0_14px_34px_rgba(31,111,98,.3)] transition hover:scale-[1.03] hover:bg-forest-dark active:scale-95'
          : 'grid h-10 w-10 place-items-center rounded-full bg-forest-soft text-forest transition hover:bg-[#d4e8e1] active:scale-95'
      }
    >
      <Volume2 size={large ? 34 : 18} strokeWidth={2.1} />
    </button>
  )
}

function FeedbackPanel({
  correct,
  word,
  onContinue,
}: {
  correct: boolean
  word: Word
  onContinue: () => void
}) {
  return (
    <div
      className={`mt-6 rounded-2xl border p-4 sm:p-5 ${correct ? 'border-[#c7dfd5] bg-[#f0f8f5]' : 'border-[#edcec8] bg-[#fff6f3]'} animate-fade-up`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${correct ? 'bg-forest text-white' : 'bg-coral text-white'}`}>
          {correct ? <Check size={17} strokeWidth={3} /> : <X size={17} strokeWidth={3} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`font-bold ${correct ? 'text-forest-dark' : 'text-[#9d4438]'}`}>
            {correct ? 'That’s right.' : 'Not quite — it’ll come back this session.'}
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="display-word text-xl font-semibold text-ink">{word.word}</span>
            <span className="text-sm text-muted">/{word.phonetic}/</span>
            <span className="rounded-md bg-black/[0.045] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">{word.pos}</span>
          </div>
          <p className="mt-1.5 text-sm font-medium text-ink">{word.meaning}</p>
          <div className="mt-3 border-l-2 border-black/10 pl-3 text-sm italic leading-relaxed text-muted">
            “{word.example}”
          </div>
        </div>
      </div>
      <button
        onClick={onContinue}
        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 text-sm font-bold text-white transition hover:bg-[#24453e] active:scale-[.99] sm:ml-11 sm:w-auto"
      >
        Continue
        <ArrowRight size={16} />
      </button>
    </div>
  )
}

function ChoiceCard({
  word,
  pool,
  onGrade,
  notify,
}: {
  word: Word
  pool: Word[]
  onGrade: (quality: number) => void
  notify: Notify
}) {
  const [selected, setSelected] = useState<number | null>(null)
  const [correct, setCorrect] = useState<boolean | null>(null)
  const options = useMemo(() => {
    const seenMeanings = new Set([word.meaning])
    const distractors: Word[] = []
    const candidates = shuffle(pool.filter((item) => item.id !== word.id))
    for (const candidate of candidates) {
      if (seenMeanings.has(candidate.meaning)) continue
      seenMeanings.add(candidate.meaning)
      distractors.push(candidate)
      if (distractors.length === 3) break
    }
    return shuffle([word, ...distractors])
  }, [pool, word])

  const choose = (index: number) => {
    if (correct !== null) return
    const isRight = options[index].id === word.id
    setSelected(index)
    setCorrect(isRight)
  }

  return (
    <div>
      <div className="text-center">
        <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Choose the closest meaning</p>
        <div className="flex items-center justify-center gap-3">
          <h2 className="display-word text-balance text-[3.35rem] font-semibold leading-none text-ink sm:text-[4.5rem]">{word.word}</h2>
          <AudioButton word={word} notify={notify} />
        </div>
        <div className="mt-3 flex items-center justify-center gap-2 text-sm text-muted">
          <span>/{word.phonetic}/</span>
          <span className="text-line">•</span>
          <span className="rounded-md bg-black/[0.045] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">{word.pos}</span>
        </div>
      </div>

      <div className="mt-7 grid gap-2.5 sm:grid-cols-2">
        {options.map((option, index) => {
          const isSelected = selected === index
          const isAnswer = option.id === word.id
          const showRight = correct !== null && isAnswer
          const showWrong = correct === false && isSelected
          return (
            <button
              key={option.id}
              type="button"
              disabled={correct !== null}
              onClick={() => choose(index)}
              className={`group flex min-h-[76px] items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition duration-150 ${
                showRight
                  ? 'border-forest bg-forest-soft'
                  : showWrong
                    ? 'border-coral bg-coral-soft'
                    : 'border-line bg-[#fbfbf7] enabled:hover:border-sage enabled:hover:bg-white enabled:active:scale-[.99]'
              }`}
            >
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl text-xs font-bold ${
                showRight ? 'bg-forest text-white' : showWrong ? 'bg-coral text-white' : 'bg-white text-muted shadow-sm ring-1 ring-line'
              }`}>
                {showRight ? <Check size={15} strokeWidth={3} /> : showWrong ? <X size={15} strokeWidth={3} /> : String.fromCharCode(65 + index)}
              </span>
              <span className="text-sm font-semibold leading-snug text-ink">{option.meaning}</span>
            </button>
          )
        })}
      </div>

      {correct !== null && (
        <FeedbackPanel correct={correct} word={word} onContinue={() => onGrade(correct ? 4 : 2)} />
      )}
    </div>
  )
}

function SpellingCard({
  word,
  mode,
  autoSpeak,
  onGrade,
  notify,
}: {
  word: Word
  mode: 'spell' | 'dictation'
  autoSpeak: boolean
  onGrade: (quality: number) => void
  notify: Notify
}) {
  const [answer, setAnswer] = useState('')
  const [correct, setCorrect] = useState<boolean | null>(null)
  const [speechUnsupported, setSpeechUnsupported] = useState(!speechAvailable())
  const isDictation = mode === 'dictation'

  useEffect(() => {
    if (isDictation && autoSpeak) {
      if (!speakWord(word)) setSpeechUnsupported(true)
    }
    // The card is remounted for every word, so this intentionally runs once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (correct !== null || !answer.trim()) return
    setCorrect(normalizeAnswer(answer) === normalizeAnswer(word.word))
  }

  const maskedExample = word.example.replace(new RegExp(escapeRegExp(word.word), 'gi'), '_____')

  return (
    <div>
      {isDictation ? (
        <div className="text-center">
          <p className="mb-5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Listen and spell what you hear</p>
          {!speechUnsupported ? (
            <>
              <div className="relative mx-auto grid h-28 w-28 place-items-center">
                <span className="absolute inset-2 rounded-full bg-forest/10 animate-pulse-soft" />
                <div className="relative"><AudioButton word={word} notify={notify} large label="Play word" /></div>
              </div>
              <p className="mt-3 text-sm font-medium text-muted">Tap to hear it again</p>
            </>
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl bg-sun-soft px-5 py-4 text-left">
              <div className="flex items-start gap-3">
                <Lightbulb size={19} className="mt-0.5 shrink-0 text-[#a66b18]" />
                <div>
                  <p className="text-sm font-bold text-[#76501c]">Audio isn’t available here, so use this clue</p>
                  <p className="mt-2 text-sm font-medium text-ink">{word.meaning}</p>
                  <p className="mt-1 text-sm italic text-muted">“{maskedExample}”</p>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center">
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Spell the English word</p>
          <span className="inline-block rounded-lg bg-black/[0.045] px-2 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">{word.pos}</span>
          <h2 className="display-word mx-auto mt-3 max-w-2xl text-balance text-[2.25rem] font-semibold leading-[1.16] text-ink sm:text-[3.1rem]">{word.meaning}</h2>
        </div>
      )}

      <form onSubmit={submit} className={`${isDictation ? 'mt-7' : 'mt-8'} mx-auto max-w-xl`}>
        <label htmlFor={`answer-${word.id}`} className="sr-only">Your answer</label>
        <div className="relative">
          <input
            id={`answer-${word.id}`}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            disabled={correct !== null}
            autoFocus={!isDictation || speechUnsupported}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            placeholder="Type the word…"
            className={`display-word h-[64px] w-full rounded-2xl border-2 bg-[#fbfbf7] px-5 pr-14 text-center text-2xl font-semibold text-ink placeholder:text-[#a8b3af] transition focus:bg-white focus:outline-none sm:text-[1.75rem] ${
              correct === true
                ? 'border-forest bg-forest-soft'
                : correct === false
                  ? 'border-coral bg-coral-soft animate-shake'
                  : 'border-line focus:border-forest'
            }`}
          />
          {correct === true && <CheckCircle2 size={24} className="absolute right-5 top-1/2 -translate-y-1/2 text-forest" />}
          {correct === false && <XCircle size={24} className="absolute right-5 top-1/2 -translate-y-1/2 text-coral" />}
        </div>
        {correct === null && (
          <button
            type="submit"
            disabled={!answer.trim()}
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-forest px-6 text-sm font-bold text-white shadow-[0_8px_20px_rgba(31,111,98,.2)] transition hover:bg-forest-dark active:scale-[.99] disabled:cursor-not-allowed disabled:bg-[#b9c8c3] disabled:shadow-none"
          >
            Check answer
            <ArrowRight size={17} />
          </button>
        )}
      </form>

      {correct !== null && (
        <FeedbackPanel correct={correct} word={word} onContinue={() => onGrade(correct ? 4 : 2)} />
      )}
    </div>
  )
}

function Flashcard({
  word,
  autoSpeak,
  onGrade,
  notify,
}: {
  word: Word
  autoSpeak: boolean
  onGrade: (quality: number) => void
  notify: Notify
}) {
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    if (autoSpeak) speakWord(word)
    // This card remounts for each new word.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div>
      <div className="text-center">
        <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Recall the meaning, then check</p>
        <div className="flex items-center justify-center gap-3">
          <h2 className="display-word text-balance text-[3.4rem] font-semibold leading-none text-ink sm:text-[4.7rem]">{word.word}</h2>
          <AudioButton word={word} notify={notify} />
        </div>
        <div className="mt-3 text-sm text-muted">/{word.phonetic}/</div>
      </div>

      {!revealed ? (
        <div className="mt-9 text-center">
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-forest px-7 text-sm font-bold text-white shadow-[0_8px_20px_rgba(31,111,98,.2)] transition hover:bg-forest-dark active:scale-[.98]"
          >
            <Eye size={18} />
            Show meaning
          </button>
          <p className="mt-3 text-xs text-muted">Take a breath. Try to recall it first.</p>
        </div>
      ) : (
        <div className="animate-fade-up">
          <div className="mx-auto mt-7 max-w-2xl rounded-2xl bg-[#f7f7f1] px-5 py-5 text-center">
            <span className="inline-block rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">{word.pos}</span>
            <p className="mt-2.5 text-xl font-bold leading-snug text-ink sm:text-2xl">{word.meaning}</p>
            <div className="mx-auto mt-4 max-w-xl border-t border-line pt-4 text-sm italic leading-relaxed text-muted">
              “{word.example}”
            </div>
          </div>

          <div className="mt-6">
            <p className="mb-3 text-center text-xs font-bold uppercase tracking-[0.14em] text-muted">How well did you remember?</p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { quality: 2, label: 'Again', detail: 'Reset', className: 'bg-coral-soft text-[#9d4438] hover:bg-[#f5d8d2]' },
                { quality: 3, label: 'Hard', detail: 'Shorter', className: 'bg-sun-soft text-[#895917] hover:bg-[#fbe4bb]' },
                { quality: 4, label: 'Good', detail: 'On track', className: 'bg-forest text-white hover:bg-forest-dark' },
                { quality: 5, label: 'Easy', detail: 'Longer', className: 'bg-lilac-soft text-[#544e85] hover:bg-[#dedaf0]' },
              ].map((grade) => (
                <button
                  key={grade.quality}
                  type="button"
                  onClick={() => onGrade(grade.quality)}
                  className={`min-h-[66px] rounded-2xl px-2 py-3 text-center transition active:scale-[.97] ${grade.className}`}
                >
                  <span className="block text-sm font-bold">{grade.label}</span>
                  <span className="mt-0.5 block text-[10px] font-semibold opacity-68">{grade.detail}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function CompletionScreen({ state, onExit }: { state: AppState; onExit: () => void }) {
  const session = state.session
  if (!session) return null
  const day = getOrCreateDay(state)
  const accuracy = session.initialCount ? Math.round((session.correctFirstTry / session.initialCount) * 100) : 0
  const goalPercent = dayProgressPercent(day, state.settings.dailyGoal)
  const streak = calculateStreak(state.days)

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-2xl items-center justify-center py-4 animate-fade-up">
      <section className="paper-card relative w-full overflow-hidden p-6 text-center sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-sun-soft/70" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-forest-soft/70" />
        <div className="relative">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-[1.7rem] bg-forest text-white shadow-[0_14px_32px_rgba(31,111,98,.27)]">
            <Sparkles size={34} />
          </div>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-forest">Session complete</p>
          <h1 className="display-word mt-2 text-balance text-[2.5rem] font-semibold leading-[1.06] text-ink sm:text-[3.1rem]">A little wiser than a minute ago.</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
            You worked through {session.initialCount} {session.initialCount === 1 ? 'word' : 'words'}. Every missed word came back before the session ended.
          </p>

          <div className="mt-8 grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-white/70 py-5">
            <div className="px-2">
              <p className="display-word text-3xl font-semibold text-ink">{accuracy}%</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">first-try</p>
            </div>
            <div className="px-2">
              <p className="display-word text-3xl font-semibold text-ink">+{day.xp}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">XP today</p>
            </div>
            <div className="px-2">
              <p className="display-word text-3xl font-semibold text-ink">{streak}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">day streak</p>
            </div>
          </div>

          <div className="mt-7 flex flex-col items-center justify-center gap-5 sm:flex-row">
            <ProgressRing value={goalPercent} size={92} stroke={8} label={`${goalPercent}%`} sublabel="goal" />
            <div className="text-center sm:text-left">
              <p className="font-bold text-ink">
                {day.studied.length >= state.settings.dailyGoal ? 'Daily goal reached!' : `${Math.max(0, state.settings.dailyGoal - day.studied.length)} words left to today’s goal`}
              </p>
              <p className="mt-1 text-sm text-muted">{day.studied.length} of {state.settings.dailyGoal} studied today</p>
            </div>
          </div>

          <button
            onClick={onExit}
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-forest px-7 text-sm font-bold text-white shadow-[0_8px_20px_rgba(31,111,98,.2)] transition hover:bg-forest-dark active:scale-[.98]"
          >
            Back to overview
            <ArrowRight size={17} />
          </button>
        </div>
      </section>
    </div>
  )
}

export function SessionView({ state, words, onGrade, onExit, notify }: SessionViewProps) {
  const session = state.session
  if (!session) return null
  if (!session.queue.length) return <CompletionScreen state={state} onExit={onExit} />

  const pool = allAvailableWords(words, state)
  const map = new Map(pool.map((word) => [word.id, word]))
  // The active deck at session start can differ only if custom data changed;
  // fall back to the complete pool so an in-progress review can still finish.
  const current = map.get(session.queue[0].wordId) ?? new Map(words.map((word) => [word.id, word])).get(session.queue[0].wordId)
  if (!current) {
    return (
      <div className="paper-card mx-auto mt-10 max-w-lg p-8 text-center">
        <p className="font-bold text-ink">This word is no longer in the active vocabulary file.</p>
        <button onClick={onExit} className="mt-4 rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white">Return to study</button>
      </div>
    )
  }

  const totalSteps = session.answered + session.queue.length
  const percent = totalSteps ? Math.round((session.answered / totalSteps) * 100) : 0
  const currentItem = session.queue[0]
  const cardKey = `${current.id}-${session.answered}-${session.queue.length}`

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-up">
      <header className="mb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Leave this session? Your completed answers are saved, and unfinished cards will return next time.')) onExit()
            }}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line bg-paper/85 text-ink transition hover:border-sage hover:bg-white"
            aria-label="Leave session"
          >
            <ChevronLeft size={21} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-forest-soft text-forest"><ModeIcon mode={session.mode} size={15} /></span>
                <span className="truncate text-sm font-bold text-ink">{MODE_LABELS[session.mode]}</span>
                {currentItem.isRetry && <span className="rounded-full bg-coral-soft px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-coral">Retry</span>}
              </div>
              <span className="shrink-0 text-xs font-semibold text-muted">{session.queue.length} to go</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#dfe6e1]">
              <div className="h-full rounded-full bg-forest transition-[width] duration-500" style={{ width: `${percent}%` }} />
            </div>
          </div>
        </div>
      </header>

      <section className="paper-card relative overflow-hidden p-5 sm:p-8 md:p-10">
        <div className="pointer-events-none absolute right-0 top-0 h-36 w-36 rounded-bl-[5rem] bg-[#f3f3eb]/70" />
        <div className="relative">
          {session.mode === 'choice' && (
            <ChoiceCard key={cardKey} word={current} pool={pool} onGrade={onGrade} notify={notify} />
          )}
          {(session.mode === 'spell' || session.mode === 'dictation') && (
            <SpellingCard key={cardKey} word={current} mode={session.mode} autoSpeak={state.settings.autoSpeak} onGrade={onGrade} notify={notify} />
          )}
          {session.mode === 'flashcard' && (
            <Flashcard key={cardKey} word={current} autoSpeak={state.settings.autoSpeak} onGrade={onGrade} notify={notify} />
          )}
        </div>
      </section>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
        <span className="font-bold text-forest">Remembered</span> cards move further apart. <span className="font-bold text-coral">Missed</span> cards reset and return before you finish.
      </p>
    </div>
  )
}
