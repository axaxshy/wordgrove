import {
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  ChevronRight,
  Flame,
  Headphones,
  Layers3,
  PenLine,
  RotateCw,
  Sparkles,
  Target,
} from 'lucide-react'
import type { AppState, PracticeMode, Word } from '../types'
import { MODE_DESCRIPTIONS, MODE_LABELS, getOrCreateDay, nextSessionPreview, wordsForDeck } from '../lib/study'
import { calculateStreak, dayProgressPercent, masteryLevel } from '../lib/scheduler'
import { ProgressRing } from './ui'

interface HomeViewProps {
  state: AppState
  words: Word[]
  onStart: (mode: PracticeMode) => void
  onNavigate: (tab: 'decks' | 'stats' | 'settings') => void
}

const MODE_ICONS: Record<PracticeMode, typeof BookOpen> = {
  choice: BookOpen,
  spell: PenLine,
  dictation: Headphones,
  flashcard: RotateCw,
}

const MODE_ACCENTS: Record<PracticeMode, string> = {
  choice: 'bg-forest-soft text-forest',
  spell: 'bg-sun-soft text-[#a66b18]',
  dictation: 'bg-lilac-soft text-lilac',
  flashcard: 'bg-[#e8f0f4] text-[#416e83]',
}

function deckName(state: AppState): string {
  const deck = state.settings.activeDeck
  if (deck === 'cet4') return 'CET-4 Core'
  if (deck === 'cet6') return 'CET-6 Core'
  if (deck === 'custom') return state.customName || 'Custom deck'
  return 'CET-4 + CET-6'
}

export function HomeView({ state, words, onStart, onNavigate }: HomeViewProps) {
  const deckWords = wordsForDeck(words, state)
  const preview = nextSessionPreview(deckWords, state)
  const day = getOrCreateDay(state)
  const goalPercent = dayProgressPercent(state.days[day.date], state.settings.dailyGoal)
  const streak = calculateStreak(state.days)
  const mastered = deckWords.filter((word) => masteryLevel(state.progress[word.id]) === 'mastered').length
  const learned = deckWords.filter((word) => Boolean(state.progress[word.id])).length
  const mode = state.settings.defaultMode
  const dateText = new Intl.DateTimeFormat('en', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date())
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="animate-fade-up">
      <header className="mb-6 flex items-end justify-between gap-4 md:mb-8">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-forest">{dateText}</p>
          <h1 className="display-word text-balance text-[2.15rem] font-semibold leading-[1.05] text-ink sm:text-[2.7rem]">
            {greeting}. Ready for a few words?
          </h1>
        </div>
        <button
          onClick={() => onNavigate('stats')}
          className="hidden items-center gap-2 rounded-full border border-line bg-paper/80 px-4 py-2 text-sm font-semibold text-ink transition hover:border-sage hover:bg-white md:flex"
        >
          <Sparkles size={15} className="text-sun" />
          {state.totalXp.toLocaleString()} XP
        </button>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(290px,.75fr)]">
        <section className="study-grain relative overflow-hidden rounded-[1.8rem] bg-[#173f37] p-6 text-white shadow-[0_22px_50px_rgba(23,63,55,.2)] sm:p-8">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border-[44px] border-white/[0.035]" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-[#4b9b83]/10 blur-2xl" />
          <div className="relative z-10 flex h-full flex-col">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-[#d6ede5]">
                  <Layers3 size={13} />
                  {deckName(state)}
                </span>
                <h2 className="display-word mt-5 text-[2.15rem] font-semibold leading-none sm:text-[2.65rem]">
                  {preview.total > 0 ? "Today's session" : 'All caught up'}
                </h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-white/68 sm:text-[15px]">
                  {preview.total > 0
                    ? preview.due > 0
                      ? 'Reviews come first while they are fresh, then a few new words to keep growing.'
                      : 'No reviews waiting. A small set of new words is ready when you are.'
                    : 'There are no reviews due and today’s new-word limit is complete. Come back tomorrow, or adjust your daily plan.'}
                </p>
              </div>
              <ProgressRing
                value={goalPercent}
                size={92}
                stroke={8}
                tone="light"
                label={<span className="text-white">{day.studied.length}</span>}
                sublabel="of goal"
                className="hidden text-white sm:inline-grid"
              />
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10"><RotateCw size={15} /></span>
                <span><strong className="font-bold text-white">{preview.due}</strong> <span className="text-white/58">due</span></span>
              </div>
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10"><Sparkles size={15} /></span>
                <span><strong className="font-bold text-white">{preview.newWords}</strong> <span className="text-white/58">new</span></span>
              </div>
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/10"><CheckCircle2 size={15} /></span>
                <span><strong className="font-bold text-white">{learned.toLocaleString()}</strong> <span className="text-white/58">in deck</span></span>
              </div>
            </div>

            <div className="mt-auto flex flex-col gap-3 pt-8 sm:flex-row sm:items-center">
              {preview.total > 0 ? (
                <button
                  onClick={() => onStart(mode)}
                  className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#f4c56f] px-6 text-sm font-bold text-[#25372f] shadow-[0_8px_24px_rgba(0,0,0,.15)] transition hover:bg-[#ffd58a] active:scale-[.98]"
                >
                  Start today’s session
                  <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" />
                </button>
              ) : (
                <button
                  onClick={() => onNavigate('settings')}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-white/12 px-6 text-sm font-bold text-white transition hover:bg-white/18"
                >
                  Adjust daily plan
                  <ChevronRight size={17} />
                </button>
              )}
              <button
                onClick={() => onNavigate('decks')}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold text-white/78 transition hover:bg-white/8 hover:text-white"
              >
                {preview.total > 0 ? 'Choose another mode below' : 'Browse decks'}
              </button>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-1">
          <section className="paper-card flex flex-col items-start gap-3 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
            <ProgressRing value={goalPercent} size={82} stroke={8} label={`${goalPercent}%`} tone="forest" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-muted">Daily goal</p>
              <p className="mt-1 text-base font-bold leading-tight text-ink sm:text-lg">{day.studied.length} <span className="text-xs font-medium text-muted sm:text-sm">/ {state.settings.dailyGoal} words</span></p>
              <button onClick={() => onNavigate('stats')} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-forest hover:text-forest-dark">
                View progress <ChevronRight size={13} />
              </button>
            </div>
          </section>

          <section className="paper-card grid grid-cols-1 gap-3 p-3.5 sm:p-5 lg:gap-0">
            <div className="flex items-center gap-3 lg:pb-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-sun-soft text-[#b4751e] sm:h-11 sm:w-11 sm:rounded-2xl"><Flame size={19} fill="currentColor" /></span>
              <div>
                <p className="display-word text-xl font-semibold leading-none text-ink sm:text-2xl">{streak}</p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">day streak</p>
              </div>
            </div>
            <div className="flex items-center gap-3 border-t border-line pt-3 lg:border-t lg:pt-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-lilac-soft text-lilac sm:h-11 sm:w-11 sm:rounded-2xl"><Brain size={19} /></span>
              <div>
                <p className="display-word text-xl font-semibold leading-none text-ink sm:text-2xl">{mastered.toLocaleString()}</p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">mastered</p>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section className="mt-8">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.17em] text-forest">Practice your way</p>
            <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">Four ways to remember</h2>
          </div>
          <span className="hidden text-xs text-muted sm:block">SM-2 adapts every answer</span>
        </div>
        <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
          {(Object.keys(MODE_LABELS) as PracticeMode[]).map((item) => {
            const Icon = MODE_ICONS[item]
            const active = mode === item
            return (
              <button
                key={item}
                onClick={() => onStart(item)}
                disabled={preview.total === 0}
                className={`group paper-card min-h-[142px] p-4 text-left transition duration-200 enabled:hover:-translate-y-0.5 enabled:hover:border-sage enabled:hover:shadow-float disabled:cursor-not-allowed disabled:opacity-55 sm:p-5 ${active ? 'ring-2 ring-forest/25' : ''}`}
              >
                <div className="flex items-start justify-between">
                  <span className={`grid h-11 w-11 place-items-center rounded-2xl ${MODE_ACCENTS[item]}`}><Icon size={21} strokeWidth={2.1} /></span>
                  <ArrowRight size={17} className="mt-1 text-[#a6b3ae] transition group-hover:translate-x-0.5 group-hover:text-forest" />
                </div>
                <h3 className="mt-4 font-bold text-ink">{MODE_LABELS[item]}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{MODE_DESCRIPTIONS[item]}</p>
                {active && <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-[0.13em] text-forest">Your default</span>}
              </button>
            )
          })}
        </div>
      </section>

      <section className="mt-8 grid gap-4 md:grid-cols-2">
        <button onClick={() => onNavigate('stats')} className="paper-card group flex items-center gap-4 p-5 text-left transition hover:border-sage">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-soft text-forest"><Target size={22} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-ink">See your learning rhythm</span>
            <span className="mt-1 block text-xs leading-relaxed text-muted">Mastery, accuracy, and the last seven days at a glance.</span>
          </span>
          <ChevronRight size={18} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-forest" />
        </button>
        <button onClick={() => onNavigate('decks')} className="paper-card group flex items-center gap-4 p-5 text-left transition hover:border-sage">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sun-soft text-[#a66b18]"><Layers3 size={22} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-ink">Make the words yours</span>
            <span className="mt-1 block text-xs leading-relaxed text-muted">Switch exam decks or import your own JSON or CSV list.</span>
          </span>
          <ChevronRight size={18} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-forest" />
        </button>
      </section>
    </div>
  )
}
