import {
  BookOpen,
  Check,
  ChevronRight,
  Flame,
  Gift,
  Headphones,
  Lock,
  PenLine,
  Play,
  RotateCw,
  Sparkles,
  Star,
  Zap,
} from 'lucide-react'
import type { AppState, PracticeMode, Word } from '../types'
import { LESSON_SIZE, MODE_DESCRIPTIONS, MODE_LABELS, getOrCreateDay, journeyFor, nextSessionPreview, wordsForDeck } from '../lib/study'
import { calculateStreak, dayProgressPercent } from '../lib/scheduler'
import { ProgressRing } from './ui'

interface HomeViewProps {
  state: AppState
  words: Word[]
  onStart: (mode: PracticeMode) => void
  onStartLesson: (lessonNumber: number) => void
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

const UNIT_THEMES = ['高频起步', '生活表达', '学习与工作', '思考与交流', '进阶词汇', '综合提升']

const NODE_POSITIONS = [
  { x: 50, y: 52 },
  { x: 77, y: 148 },
  { x: 27, y: 244 },
  { x: 72, y: 340 },
  { x: 50, y: 444 },
]

function deckName(state: AppState): string {
  const deck = state.settings.activeDeck
  if (deck === 'cet4') return '四级核心词库'
  if (deck === 'cet6') return '六级核心词库'
  if (deck === 'custom') return state.customName || '自定义词库'
  return '四级 + 六级核心词库'
}

export function HomeView({ state, words, onStart, onStartLesson, onNavigate }: HomeViewProps) {
  const deckWords = wordsForDeck(words, state)
  const preview = nextSessionPreview(deckWords, state)
  const day = getOrCreateDay(state)
  const goalPercent = dayProgressPercent(state.days[day.date], state.settings.dailyGoal)
  const streak = calculateStreak(state.days)
  const journey = journeyFor(state)
  const nextLesson = journey.completedLessons + 1
  const unitIndex = Math.floor(journey.completedLessons / 5)
  const unitStart = unitIndex * 5
  const unitNumber = unitIndex + 1
  const unitTheme = UNIT_THEMES[unitIndex % UNIT_THEMES.length]
  const lessonCardCount = Math.min(LESSON_SIZE, preview.total)
  const canStartLesson = preview.total > 0
  const dateText = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())
  const hour = new Date().getHours()
  const greeting = hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好'

  return (
    <div className="animate-fade-up">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-forest">{dateText} · {deckName(state)}</p>
          <h1 className="display-word text-balance text-[2.15rem] font-semibold leading-[1.06] text-ink sm:text-[2.7rem]">
            {greeting}，继续你的英语闯关吧
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper/85 px-3 py-2 text-xs font-bold text-ink">
            <Flame size={15} className="text-sun" fill="currentColor" /> {streak} 天
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper/85 px-3 py-2 text-xs font-bold text-ink">
            <Sparkles size={15} className="text-sun" /> {state.totalXp.toLocaleString()} 经验
          </span>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.72fr)]">
        <section className="study-grain relative overflow-hidden rounded-[2rem] border border-white/70 bg-[#fbfcf8]/90 shadow-card">
          <div className="relative overflow-hidden bg-[#173f37] px-5 py-6 text-white sm:px-8 sm:py-7">
            <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[38px] border-white/[0.04]" />
            <div className="pointer-events-none absolute -bottom-20 left-1/4 h-48 w-48 rounded-full bg-[#65a992]/10 blur-2xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-[#d6ede5]">
                  <Star size={13} /> 第 {unitNumber} 单元
                </span>
                <h2 className="display-word mt-3 text-[2rem] font-semibold leading-tight sm:text-[2.45rem]">{unitTheme}</h2>
                <p className="mt-1.5 text-sm text-white/65">每关最多 {LESSON_SIZE} 个新词，认识、选择、选词填空和词块拼句交替出现。</p>
              </div>
              <div className="rounded-2xl bg-white/10 px-4 py-3 text-center backdrop-blur-sm">
                <p className="display-word text-2xl font-semibold leading-none">{journey.completedLessons}</p>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.13em] text-white/60">已通关</p>
              </div>
            </div>
          </div>

          <div className="relative mx-auto h-[525px] w-full max-w-[560px]">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 400 525" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M200 52 C310 48 322 105 308 148 C292 194 88 190 108 244 C126 296 304 286 288 340 C274 394 238 415 200 444"
                fill="none"
                stroke="#d7e2dc"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray="3 15"
              />
            </svg>

            {NODE_POSITIONS.map((position, index) => {
              const lessonNumber = unitStart + index + 1
              const completed = lessonNumber <= journey.completedLessons
              const current = lessonNumber === nextLesson && canStartLesson
              return (
                <button
                  key={lessonNumber}
                  type="button"
                  disabled={!current}
                  onClick={() => current && onStartLesson(lessonNumber)}
                  style={{ left: `${position.x}%`, top: position.y }}
                  className="group absolute z-10 -translate-x-1/2 -translate-y-1/2 text-center disabled:cursor-default"
                  aria-label={completed ? `第 ${lessonNumber} 关，已完成` : current ? `开始第 ${lessonNumber} 关` : `第 ${lessonNumber} 关，尚未解锁`}
                >
                  <span
                    className={`relative mx-auto grid place-items-center rounded-full border-[5px] transition ${
                      current
                        ? 'h-[76px] w-[76px] border-[#f5c56f] bg-forest text-white shadow-[0_10px_0_#155248,0_18px_30px_rgba(24,50,45,.2)] group-hover:-translate-y-1 group-active:translate-y-1 group-active:shadow-[0_5px_0_#155248]'
                        : completed
                          ? 'h-[60px] w-[60px] border-[#f5c56f] bg-forest text-white shadow-[0_6px_0_#155248]'
                          : 'h-[58px] w-[58px] border-[#d9e1dc] bg-[#eef1ed] text-[#9aa8a2] shadow-[0_5px_0_#cfd8d3]'
                    }`}
                  >
                    {current && <span className="absolute -inset-3 -z-10 rounded-full border-2 border-forest/20 animate-pulse-soft" />}
                    {completed ? <Check size={25} strokeWidth={3} /> : current ? <Play size={28} fill="currentColor" className="ml-1" /> : <Lock size={21} />}
                  </span>
                  <span className={`mt-3 block text-[11px] font-bold ${current ? 'text-forest' : completed ? 'text-ink' : 'text-[#8a9993]'}`}>
                    {completed ? `第 ${lessonNumber} 关 · 完成` : `第 ${lessonNumber} 关`}
                  </span>
                  {current && <span className="mt-0.5 block text-[10px] font-semibold text-muted">{lessonCardCount} 题</span>}
                </button>
              )
            })}
          </div>

          <div className="relative -mt-4 px-5 pb-6 sm:px-8">
            {canStartLesson ? (
              <button
                onClick={() => onStartLesson(nextLesson)}
                className="group flex min-h-[66px] w-full items-center gap-3 rounded-2xl bg-[#f4c56f] px-4 text-left text-[#25372f] shadow-[0_8px_0_#d9a84f] transition hover:bg-[#ffd58a] active:translate-y-1 active:shadow-[0_4px_0_#d9a84f] sm:px-5"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/45"><Play size={22} fill="currentColor" className="ml-0.5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">继续闯关 · 第 {nextLesson} 关</span>
                  <span className="mt-0.5 block text-[11px] font-semibold text-[#58685c]">
                    {preview.due > 0 ? `先复习 ${Math.min(preview.due, lessonCardCount)} 个到期词` : `${lessonCardCount} 个新词混合练习`}
                  </span>
                </span>
                <ChevronRight size={20} className="shrink-0 transition group-hover:translate-x-0.5" />
              </button>
            ) : (
              <button
                onClick={() => onNavigate('settings')}
                className="flex min-h-[62px] w-full items-center justify-center gap-2 rounded-2xl bg-forest-soft px-4 text-sm font-bold text-forest-dark"
              >
                今日任务已完成，去调整学习计划
                <ChevronRight size={17} />
              </button>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="paper-card p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <ProgressRing value={goalPercent} size={96} stroke={9} label={`${goalPercent}%`} tone="forest" />
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-forest">今日任务</p>
                <h2 className="display-word mt-1 text-[1.6rem] font-semibold leading-tight text-ink">{day.studied.length} / {state.settings.dailyGoal} 个词</h2>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {day.studied.length >= state.settings.dailyGoal ? '目标已达成，还有时间就继续下一关。' : `再学 ${state.settings.dailyGoal - day.studied.length} 个词完成目标。`}
                </p>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-3 divide-x divide-line rounded-2xl bg-[#f7f7f1] py-3.5 text-center">
              <div>
                <p className="text-sm font-bold text-ink">{preview.due}</p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted">待复习</p>
              </div>
              <div>
                <p className="text-sm font-bold text-ink">{preview.newWords}</p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted">可学新词</p>
              </div>
              <div>
                <p className="text-sm font-bold text-ink">{journey.bestCombo}</p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted">最高连击</p>
              </div>
            </div>
            <button onClick={() => onNavigate('stats')} className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-forest hover:text-forest-dark">
              查看完整学习统计 <ChevronRight size={13} />
            </button>
          </section>

          <section className="paper-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">想多练一点？</p>
                <h2 className="display-word mt-1 text-[1.6rem] font-semibold text-ink">自由练习</h2>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-sun-soft text-[#a66b18]"><Zap size={19} /></span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">不按关卡顺序也能练习；没学过的词会先展示认识卡，不会一上来就让你拼写。</p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {(Object.keys(MODE_LABELS) as PracticeMode[]).map((mode) => {
                const Icon = MODE_ICONS[mode]
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={preview.total === 0}
                    onClick={() => onStart(mode)}
                    className="group rounded-2xl border border-line bg-[#fbfbf7] p-3 text-left transition enabled:hover:border-sage enabled:hover:bg-white disabled:opacity-45"
                  >
                    <span className={`grid h-9 w-9 place-items-center rounded-xl ${MODE_ACCENTS[mode]}`}><Icon size={17} /></span>
                    <span className="mt-2.5 block text-xs font-bold text-ink">{MODE_LABELS[mode]}</span>
                    <span className="mt-0.5 block text-[10px] leading-relaxed text-muted">{MODE_DESCRIPTIONS[mode]}</span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="flex items-center gap-3 rounded-[1.4rem] border border-[#cfe0d8] bg-forest-soft/70 p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-forest shadow-sm"><Gift size={19} /></span>
            <div>
              <p className="text-xs font-bold text-forest-dark">整关全部一次答对，额外获得 20 经验</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted">答错也没关系，这个词会在本关结束前再次出现。</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
