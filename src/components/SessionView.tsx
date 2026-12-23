import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  Eye,
  Flame,
  Headphones,
  Lightbulb,
  PenLine,
  RotateCw,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react'
import type { AppState, PromptMode, Word } from '../types'
import { MODE_LABELS, allAvailableWords, getOrCreateDay } from '../lib/study'
import { calculateStreak, dayProgressPercent } from '../lib/scheduler'
import { buildClozeTask, buildSentenceTask, sentenceMatches, type SentenceTile } from '../lib/sentences'
import { speakWord, speechAvailable } from '../lib/speech'
import { ProgressRing } from './ui'

type Notify = (message: string, tone?: 'default' | 'success' | 'error') => void

interface SessionViewProps {
  state: AppState
  words: Word[]
  onGrade: (quality: number) => void
  onExit: () => void
  onIntro: () => void
  onSkipChallenge: () => void
  onNextLesson: () => void
  canContinueLesson: boolean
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

function ModeIcon({ mode, size = 18 }: { mode: PromptMode; size?: number }) {
  if (mode === 'intro') return <Sparkles size={size} />
  if (mode === 'cloze') return <Eye size={size} />
  if (mode === 'sentence') return <PenLine size={size} />
  if (mode === 'choice') return <BookOpen size={size} />
  if (mode === 'spell') return <PenLine size={size} />
  if (mode === 'dictation') return <Headphones size={size} />
  return <RotateCw size={size} />
}

function primaryPos(pos: string): string {
  return pos.toLowerCase().split(/[&/\s]+/).filter(Boolean)[0] ?? 'other'
}

function ClozeCard({
  word,
  pool,
  optional,
  onSkip,
  onGrade,
}: {
  word: Word
  pool: Word[]
  optional: boolean
  onSkip: () => void
  onGrade: (quality: number) => void
}) {
  const task = useMemo(() => buildClozeTask(word), [word])
  const [selected, setSelected] = useState<number | null>(null)
  const [correct, setCorrect] = useState<boolean | null>(null)
  const options = useMemo(() => {
    if (!task) return []
    const answer = task.answer.toLowerCase()
    const used = new Set([normalizeAnswer(answer)])
    const samePos = shuffle(
      pool.filter(
        (candidate) =>
          candidate.id !== word.id &&
          primaryPos(candidate.pos) === primaryPos(word.pos) &&
          !used.has(normalizeAnswer(candidate.word)),
      ),
    )
    const fallback = shuffle(pool.filter((candidate) => candidate.id !== word.id))
    const distractors: string[] = []
    for (const candidate of [...samePos, ...fallback]) {
      const text = candidate.word.toLowerCase()
      if (used.has(normalizeAnswer(text))) continue
      used.add(normalizeAnswer(text))
      distractors.push(text)
      if (distractors.length === 3) break
    }
    return shuffle([{ text: answer, isAnswer: true }, ...distractors.map((text) => ({ text, isAnswer: false }))])
  }, [pool, task, word])

  if (!task) {
    return (
      <div className="text-center">
        <p className="text-muted">这个例句暂时无法生成选词填空。</p>
        <button onClick={() => onGrade(2)} className="mt-4 rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white">继续</button>
      </div>
    )
  }

  const choose = (index: number) => {
    if (correct !== null) return
    setSelected(index)
    setCorrect(options[index].isAnswer)
  }
  const chosenText = selected === null ? '' : options[selected].text
  const displayChosen = task.before.trim() === '' && chosenText
    ? `${chosenText[0].toUpperCase()}${chosenText.slice(1)}`
    : chosenText

  return (
    <div>
      <div className="text-center">
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">选一个词，把句子补充完整</p>
        {optional && (
          <button
            type="button"
            onClick={onSkip}
            className="mb-3 inline-flex items-center gap-1.5 rounded-xl bg-sky-soft px-3 py-1.5 text-[10px] font-extrabold text-sky-dark transition hover:bg-[#cceeff]"
          >
            挑战题 · 可选 <span aria-hidden="true">·</span> 先跳过，继续主线
          </button>
        )}
        <p className="text-sm text-muted">空格要填：<strong className="font-bold text-forest">{word.meaning}</strong></p>
      </div>
      <div className="mx-auto mt-6 max-w-2xl rounded-2xl bg-[#f7f7f1] px-5 py-7 text-center sm:px-8">
        <p className="display-word text-[1.55rem] font-medium leading-relaxed text-ink sm:text-[2rem]">
          {task.before}
          <span className={`mx-1 inline-block min-w-[96px] rounded-xl border-b-4 px-3 align-baseline ${correct === true ? 'border-forest bg-forest-soft text-forest-dark' : correct === false ? 'border-coral bg-coral-soft text-coral' : chosenText ? 'border-forest bg-white text-forest' : 'border-sage bg-white text-transparent'}`}>
            {chosenText ? displayChosen : '　'}
          </span>
          {task.after}
        </p>
        <p className="mt-4 border-t border-line pt-4 text-sm leading-relaxed text-muted">{task.translation}</p>
      </div>
      <div className="mx-auto mt-6 grid max-w-2xl grid-cols-2 gap-2.5">
        {options.map((option, index) => {
          const right = correct !== null && option.isAnswer
          const wrong = correct === false && selected === index
          return (
            <button
              key={`${option.text}-${index}`}
              type="button"
              disabled={correct !== null}
              onClick={() => choose(index)}
              className={`min-h-12 rounded-xl border-2 px-4 text-sm font-bold transition ${
                right
                  ? 'border-forest bg-forest text-white'
                  : wrong
                    ? 'border-coral bg-coral text-white'
                    : 'border-line bg-white text-ink shadow-[0_3px_0_#dfe5df] enabled:hover:border-sage enabled:active:translate-y-0.5 enabled:active:shadow-none'
              }`}
            >
              {option.text}
            </button>
          )
        })}
      </div>
      {correct !== null && <FeedbackPanel correct={correct} word={word} onContinue={() => onGrade(correct ? 4 : 2)} />}
    </div>
  )
}

function SentenceCard({
  word,
  pool,
  optional,
  onSkip,
  onGrade,
}: {
  word: Word
  pool: Word[]
  optional: boolean
  onSkip: () => void
  onGrade: (quality: number) => void
}) {
  const task = useMemo(() => buildSentenceTask(word, pool), [pool, word])
  const [chosen, setChosen] = useState<SentenceTile[]>([])
  const [correct, setCorrect] = useState<boolean | null>(null)
  const chosenIds = new Set(chosen.map((tile) => tile.id))
  const bank = task.tiles.filter((tile) => !chosenIds.has(tile.id))

  const addTile = (tile: SentenceTile) => {
    if (correct !== null) return
    setChosen((current) => [...current, tile])
  }
  const undo = () => {
    if (correct !== null) return
    setChosen((current) => current.slice(0, -1))
  }
  const check = () => {
    if (!chosen.length || correct !== null) return
    setCorrect(sentenceMatches(task.answer, chosen.map((tile) => tile.text)))
  }

  return (
    <div>
      <div className="text-center">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">点击单词，拼出完整句子</p>
        {optional && (
          <button
            type="button"
            onClick={onSkip}
            className="mb-3 inline-flex items-center gap-1.5 rounded-xl bg-sky-soft px-3 py-1.5 text-[10px] font-extrabold text-sky-dark transition hover:bg-[#cceeff]"
          >
            挑战题 · 可选 <span aria-hidden="true">·</span> 先跳过，继续主线
          </button>
        )}
        <p className="display-word mx-auto max-w-2xl text-balance text-[1.55rem] font-semibold leading-snug text-ink sm:text-[2rem]">{task.translation}</p>
      </div>

      <div className={`mx-auto mt-6 flex min-h-[92px] max-w-2xl flex-wrap content-start items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-4 ${correct === true ? 'border-forest bg-forest-soft' : correct === false ? 'border-coral bg-coral-soft' : 'border-[#cfd9d4] bg-[#fbfbf7]'}`}>
        {chosen.length === 0 && <span className="text-xs font-medium text-muted">从下面依次点击单词，句子会出现在这里</span>}
        {chosen.map((tile) => (
          <span key={tile.id} className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold text-ink shadow-sm">{tile.text}</span>
        ))}
      </div>

      <div className="mx-auto mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
        {bank.map((tile) => (
          <button
            key={tile.id}
            type="button"
            disabled={correct !== null}
            onClick={() => addTile(tile)}
            className="min-h-10 rounded-xl border border-line bg-white px-3.5 py-2 text-sm font-bold text-ink shadow-[0_3px_0_#dfe5df] transition enabled:hover:border-sage enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-35"
          >
            {tile.text}
          </button>
        ))}
      </div>

      {correct === null && (
        <div className="mx-auto mt-5 flex max-w-2xl items-center justify-between gap-3">
          <button
            type="button"
            disabled={!chosen.length}
            onClick={undo}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-muted transition hover:bg-black/[0.035] hover:text-ink disabled:opacity-30"
          >
            <ChevronLeft size={15} /> 撤回一个
          </button>
          <button
            type="button"
            disabled={!chosen.length}
            onClick={check}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-forest px-6 text-sm font-bold text-white shadow-[0_5px_0_#155248] transition hover:bg-forest-dark enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:bg-[#b9c8c3] disabled:shadow-none"
          >
            检查句子
          </button>
        </div>
      )}

      {correct !== null && <FeedbackPanel correct={correct} word={word} onContinue={() => onGrade(correct ? 4 : 2)} />}
    </div>
  )
}

function AudioButton({
  word,
  notify,
  large = false,
  label = '播放发音',
}: {
  word: Word
  notify: Notify
  large?: boolean
  label?: string
}) {
  const play = () => {
    if (!speakWord(word)) {
      notify('当前浏览器不支持语音朗读。', 'default')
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
      className={`mt-6 rounded-2xl border-2 p-4 shadow-[0_4px_0_rgba(32,52,46,.08)] sm:p-5 ${correct ? 'border-[#9bd9b8] bg-[#effaf3]' : 'border-[#ffb8b2] bg-[#fff1ef]'} animate-fade-up`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${correct ? 'bg-forest text-white' : 'bg-coral text-white'}`}>
          {correct ? <Check size={17} strokeWidth={3} /> : <X size={17} strokeWidth={3} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className={`font-bold ${correct ? 'text-forest-dark' : 'text-[#9d4438]'}`}>
            {correct ? '回答正确！' : '还不对——这个词稍后会在本次学习中再次出现。'}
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
          {word.exampleZh && <p className="mt-1.5 text-xs leading-relaxed text-muted">{word.exampleZh}</p>}
        </div>
      </div>
      <button
        onClick={onContinue}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest px-6 text-sm font-extrabold text-white shadow-[0_5px_0_#187a4d] transition hover:bg-[#34b578] active:translate-y-0.5 active:shadow-[0_2px_0_#187a4d] sm:ml-11 sm:w-auto"
      >
        继续
        <ArrowRight size={16} />
      </button>
    </div>
  )
}

function IntroCard({
  word,
  autoSpeak,
  onIntro,
  notify,
}: {
  word: Word
  autoSpeak: boolean
  onIntro: () => void
  notify: Notify
}) {
  useEffect(() => {
    if (autoSpeak) speakWord(word)
    // Each newly introduced word gets a fresh card.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="text-center animate-fade-up">
      <span className="inline-flex items-center gap-2 rounded-full bg-forest-soft px-3 py-1.5 text-[11px] font-bold text-forest">
        <Sparkles size={14} /> 新词学习 · 先认识，不用拼写
      </span>

      <div className="mt-6 flex items-center justify-center gap-3">
        <h2 className="display-word text-balance text-[3.35rem] font-semibold leading-none text-ink sm:text-[4.5rem]">{word.word}</h2>
        <AudioButton word={word} notify={notify} />
      </div>
      <div className="mt-3 flex items-center justify-center gap-2 text-sm text-muted">
        <span>/{word.phonetic}/</span>
        <span className="text-line">•</span>
        <span className="rounded-md bg-black/[0.045] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">{word.pos}</span>
      </div>

      <div className="mx-auto mt-7 max-w-xl rounded-2xl bg-[#f7f7f1] px-5 py-5">
        <p className="text-xl font-bold leading-snug text-ink sm:text-2xl">{word.meaning}</p>
        <div className="mt-4 border-t border-line pt-4">
          <p className="text-base italic leading-relaxed text-ink">“{word.example}”</p>
          {word.exampleZh && <p className="mt-1.5 text-sm leading-relaxed text-muted">{word.exampleZh}</p>}
        </div>
      </div>

      <p className="mx-auto mt-4 max-w-md text-xs leading-relaxed text-muted">
        先看懂它的意思和例句。本次关卡只用选择题帮你回忆；以后再按掌握程度逐步解锁选词填空、拼写和整句拼句，不会一上来让你写完整句子。
      </p>
      <button
        type="button"
        onClick={onIntro}
        className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-forest px-7 text-sm font-extrabold text-white shadow-[0_5px_0_#187a4d] transition hover:bg-[#34b578] active:translate-y-0.5 active:shadow-[0_2px_0_#187a4d]"
      >
        我记住了，开始回忆
        <ArrowRight size={17} />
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
        <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">选择最接近的中文意思</p>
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
                    : 'border-line bg-white shadow-[0_4px_0_#dfe5e1] enabled:hover:border-sage enabled:hover:bg-[#fbfdfc] enabled:active:translate-y-0.5 enabled:active:shadow-none'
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
          <p className="mb-5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">听发音，拼写你听到的单词</p>
          {!speechUnsupported ? (
            <>
              <div className="relative mx-auto grid h-28 w-28 place-items-center">
                <span className="absolute inset-2 rounded-full bg-forest/10 animate-pulse-soft" />
                <div className="relative"><AudioButton word={word} notify={notify} large label="播放单词发音" /></div>
              </div>
              <p className="mt-3 text-sm font-medium text-muted">点击可以再听一遍</p>
            </>
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl bg-sun-soft px-5 py-4 text-left">
              <div className="flex items-start gap-3">
                <Lightbulb size={19} className="mt-0.5 shrink-0 text-[#a66b18]" />
                <div>
                  <p className="text-sm font-bold text-[#76501c]">当前设备无法播放语音，请根据提示拼写</p>
                  <p className="mt-2 text-sm font-medium text-ink">{word.meaning}</p>
                  <p className="mt-1 text-sm italic text-muted">“{maskedExample}”</p>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center">
          <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">根据中文意思拼写英文单词</p>
          <span className="inline-block rounded-lg bg-black/[0.045] px-2 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">{word.pos}</span>
          <h2 className="display-word mx-auto mt-3 max-w-2xl text-balance text-[2.25rem] font-semibold leading-[1.16] text-ink sm:text-[3.1rem]">{word.meaning}</h2>
        </div>
      )}

      <form onSubmit={submit} className={`${isDictation ? 'mt-7' : 'mt-8'} mx-auto max-w-xl`}>
        <label htmlFor={`answer-${word.id}`} className="sr-only">输入答案</label>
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
            placeholder="在这里输入英文单词…"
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
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-forest px-6 text-sm font-extrabold text-white shadow-[0_5px_0_#187a4d] transition hover:bg-[#34b578] active:translate-y-0.5 active:shadow-[0_2px_0_#187a4d] disabled:cursor-not-allowed disabled:bg-[#b9c8c3] disabled:shadow-[0_5px_0_#9ba8a2]"
          >
            检查答案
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
        <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">先回忆中文意思，再翻面检查</p>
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
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-forest px-7 text-sm font-extrabold text-white shadow-[0_5px_0_#187a4d] transition hover:bg-[#34b578] active:translate-y-0.5 active:shadow-[0_2px_0_#187a4d]"
          >
            <Eye size={18} />
            显示中文意思
          </button>
          <p className="mt-3 text-xs text-muted">别着急，先在脑海里想一想。</p>
        </div>
      ) : (
        <div className="animate-fade-up">
          <div className="mx-auto mt-7 max-w-2xl rounded-2xl bg-[#f7f7f1] px-5 py-5 text-center">
            <span className="inline-block rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">{word.pos}</span>
            <p className="mt-2.5 text-xl font-bold leading-snug text-ink sm:text-2xl">{word.meaning}</p>
            <div className="mx-auto mt-4 max-w-xl border-t border-line pt-4 text-sm italic leading-relaxed text-muted">
              “{word.example}”
            </div>
            {word.exampleZh && <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-muted">{word.exampleZh}</p>}
          </div>

          <div className="mt-6">
            <p className="mb-3 text-center text-xs font-bold uppercase tracking-[0.14em] text-muted">刚才记得怎么样？</p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { quality: 2, label: '忘了', detail: '重新学习', className: 'bg-coral-soft text-[#9d4438] hover:bg-[#f5d8d2]' },
                { quality: 3, label: '困难', detail: '缩短间隔', className: 'bg-sun-soft text-[#895917] hover:bg-[#fbe4bb]' },
                { quality: 4, label: '记得', detail: '正常复习', className: 'bg-forest text-white hover:bg-forest-dark' },
                { quality: 5, label: '很简单', detail: '延长间隔', className: 'bg-lilac-soft text-[#544e85] hover:bg-[#dedaf0]' },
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

function CompletionScreen({
  state,
  onExit,
  onNextLesson,
  canContinueLesson,
}: {
  state: AppState
  onExit: () => void
  onNextLesson: () => void
  canContinueLesson: boolean
}) {
  const session = state.session
  if (!session) return null
  const day = getOrCreateDay(state)
  const gradedCount = session.gradedCount
  const accuracy = gradedCount ? Math.round((session.correctFirstTry / gradedCount) * 100) : 100
  const goalPercent = dayProgressPercent(day, state.settings.dailyGoal)
  const streak = calculateStreak(state.days)
  const isLesson = session.mode === 'mixed'

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-2xl items-center justify-center py-4 animate-fade-up">
      <section className="paper-card relative w-full overflow-hidden p-6 text-center sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-sun-soft/70" />
        <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-forest-soft/70" />
        <div className="relative">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-[1.7rem] bg-forest text-white shadow-[0_14px_32px_rgba(31,111,98,.27)]">
            <Sparkles size={34} />
          </div>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-forest">{isLesson ? '闯关成功' : '本次学习完成'}</p>
          <h1 className="display-word mt-2 text-balance text-[2.5rem] font-semibold leading-[1.06] text-ink sm:text-[3.1rem]">
            {isLesson ? `第 ${session.lessonNumber} 关，通过！` : '又比刚才多记住了一点。'}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted">
            你完成了 {session.initialCount} 个单词。刚才答错的词，都在结束前重新出现并复习了一遍。
          </p>
          {session.bonusXp > 0 && (
            <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full bg-sun-soft px-4 py-2 text-xs font-bold text-[#865614]">
              <Sparkles size={15} /> 全部一次答对，额外奖励 +{session.bonusXp} 经验
            </div>
          )}

          <div className="mt-8 grid grid-cols-3 divide-x divide-line rounded-2xl border border-line bg-white/70 py-5">
            <div className="px-2">
              <p className="display-word text-3xl font-semibold text-ink">{accuracy}%</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">一次答对率</p>
            </div>
            <div className="px-2">
              <p className="display-word text-3xl font-semibold text-ink">+{day.xp}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">今日经验</p>
            </div>
            <div className="px-2">
              <p className="display-word text-3xl font-semibold text-ink">{isLesson ? session.bestCombo : streak}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.13em] text-muted">{isLesson ? '最高连击' : '连续学习天数'}</p>
            </div>
          </div>

          <div className="mt-7 flex flex-col items-center justify-center gap-5 sm:flex-row">
            <ProgressRing value={goalPercent} size={92} stroke={8} label={`${goalPercent}%`} sublabel="每日目标" />
            <div className="text-center sm:text-left">
              <p className="font-bold text-ink">
                {day.studied.length >= state.settings.dailyGoal ? '今日目标已完成！' : `距离今日目标还差 ${Math.max(0, state.settings.dailyGoal - day.studied.length)} 个词`}
              </p>
              <p className="mt-1 text-sm text-muted">今天已学习 {day.studied.length} / {state.settings.dailyGoal} 个词</p>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {isLesson && canContinueLesson && (
              <button
                onClick={onNextLesson}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#f4c56f] px-7 text-sm font-bold text-[#25372f] shadow-[0_6px_0_#d9a84f] transition hover:bg-[#ffd58a] active:translate-y-0.5 active:shadow-[0_3px_0_#d9a84f]"
              >
                继续下一关 · 第 {(session.lessonNumber ?? 0) + 1} 关
                <ArrowRight size={17} />
              </button>
            )}
            <button
              onClick={onExit}
              className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-7 text-sm font-bold transition active:scale-[.98] ${
                isLesson && canContinueLesson
                  ? 'border border-line bg-white/70 text-ink hover:border-sage hover:bg-white'
                  : 'bg-forest text-white shadow-[0_5px_0_#187a4d] hover:bg-[#34b578] active:translate-y-0.5 active:shadow-[0_2px_0_#187a4d]'
              }`}
            >
              {isLesson ? '返回闯关地图' : '返回学习首页'}
              {!(isLesson && canContinueLesson) && <ArrowRight size={17} />}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export function SessionView({
  state,
  words,
  onGrade,
  onExit,
  onIntro,
  onSkipChallenge,
  onNextLesson,
  canContinueLesson,
  notify,
}: SessionViewProps) {
  const session = state.session
  if (!session) return null
  if (!session.queue.length) {
    return (
      <CompletionScreen
        state={state}
        onExit={onExit}
        onNextLesson={onNextLesson}
        canContinueLesson={canContinueLesson}
      />
    )
  }

  const pool = allAvailableWords(words, state)
  const map = new Map(pool.map((word) => [word.id, word]))
  // The active deck at session start can differ only if custom data changed;
  // fall back to the complete pool so an in-progress review can still finish.
  const current = map.get(session.queue[0].wordId) ?? new Map(words.map((word) => [word.id, word])).get(session.queue[0].wordId)
  if (!current) {
    return (
      <div className="paper-card mx-auto mt-10 max-w-lg p-8 text-center">
        <p className="font-bold text-ink">当前词库中已经找不到这个单词。</p>
        <button onClick={onExit} className="mt-4 rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white">返回学习首页</button>
      </div>
    )
  }

  const totalSteps = session.taskTotal
  const remainingSteps = Math.max(0, totalSteps - session.answered)
  const percent = totalSteps ? Math.round((session.answered / totalSteps) * 100) : 0
  const currentItem = session.queue[0]
  const promptMode: PromptMode = currentItem.promptMode ?? (session.mode === 'mixed' ? 'choice' : session.mode)
  const promptLabel =
    promptMode === 'intro'
      ? '新词学习'
      : promptMode === 'cloze'
        ? '选词填空'
        : promptMode === 'sentence'
          ? '词块拼句'
          : MODE_LABELS[promptMode]
  const cardKey = `${current.id}-${session.answered}-${session.queue.length}`

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-up">
      <header className="mb-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('要退出本次学习吗？已经完成的题目会保存，未完成的单词下次会继续出现。')) onExit()
            }}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border-2 border-line bg-white text-muted shadow-[0_3px_0_#dfe5e1] transition hover:border-sage hover:text-ink active:translate-y-0.5 active:shadow-none"
            aria-label="退出本次学习"
          >
            <ChevronLeft size={21} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-forest-soft text-forest-dark"><ModeIcon mode={promptMode} size={16} /></span>
                <span className="truncate text-sm font-extrabold text-ink">{session.mode === 'mixed' ? `第 ${session.lessonNumber} 关` : MODE_LABELS[session.mode]}</span>
                {session.mode === 'mixed' && <span className="rounded-lg bg-sky-soft px-2 py-0.5 text-[9px] font-extrabold text-sky-dark">{promptLabel}</span>}
                {currentItem.isRetry && <span className="rounded-full bg-coral-soft px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-coral">重新复习</span>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {session.combo >= 2 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sun-soft px-2 py-1 text-[10px] font-bold text-[#965e12]">
                    <Flame size={12} fill="currentColor" /> 连击 ×{session.combo}
                  </span>
                )}
                <span className="text-xs font-semibold text-muted">还剩 {remainingSteps} 步</span>
              </div>
            </div>
            <div className="mt-2.5 h-3 overflow-hidden rounded-full border border-[#dfe5e1] bg-[#e9eeeb]">
              <div className="relative h-full rounded-full bg-forest transition-[width] duration-500" style={{ width: `${percent}%` }}>
                <span className="absolute inset-x-1 top-0.5 h-1 rounded-full bg-white/25" />
              </div>
            </div>
          </div>
        </div>
      </header>

      <section className="paper-card relative overflow-hidden p-5 sm:p-8 md:p-10">
        <div className="pointer-events-none absolute right-0 top-0 h-36 w-36 rounded-bl-[5rem] bg-[#f3f3eb]/70" />
        <div className="relative">
          {promptMode === 'intro' && (
            <IntroCard
              key={cardKey}
              word={current}
              autoSpeak={state.settings.autoSpeak}
              onIntro={onIntro}
              notify={notify}
            />
          )}
          {promptMode === 'choice' && (
            <ChoiceCard key={cardKey} word={current} pool={pool} onGrade={onGrade} notify={notify} />
          )}
          {promptMode === 'cloze' && (
            <ClozeCard
              key={cardKey}
              word={current}
              pool={pool}
              optional={Boolean(currentItem.optional)}
              onSkip={onSkipChallenge}
              onGrade={onGrade}
            />
          )}
          {promptMode === 'sentence' && (
            <SentenceCard
              key={cardKey}
              word={current}
              pool={pool}
              optional={Boolean(currentItem.optional)}
              onSkip={onSkipChallenge}
              onGrade={onGrade}
            />
          )}
          {(promptMode === 'spell' || promptMode === 'dictation') && (
            <SpellingCard key={cardKey} word={current} mode={promptMode} autoSpeak={state.settings.autoSpeak} onGrade={onGrade} notify={notify} />
          )}
          {promptMode === 'flashcard' && (
            <Flashcard key={cardKey} word={current} autoSpeak={state.settings.autoSpeak} onGrade={onGrade} notify={notify} />
          )}
        </div>
      </section>

      <p className="mt-4 text-center text-[11px] leading-relaxed text-muted">
        <span className="font-bold text-forest">答对的词</span>会隔更久再复习；<span className="font-bold text-coral">答错的词</span>会重置进度，并在本次学习结束前再次出现。
      </p>
    </div>
  )
}
