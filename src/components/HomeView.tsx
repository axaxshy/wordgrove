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
  Target,
  Trophy,
  Zap,
} from 'lucide-react'
import type { AppState, PracticeMode, Word } from '../types'
import { LESSON_SIZE, MODE_DESCRIPTIONS, MODE_LABELS, getOrCreateDay, journeyFor, nextSessionPreview, wordsForDeck } from '../lib/study'
import { calculateStreak, dayProgressPercent } from '../lib/scheduler'
import { ProgressRing, SproutBuddy } from './ui'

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
  choice: 'bg-forest-soft text-forest-dark',
  spell: 'bg-sun-soft text-[#a66b18]',
  dictation: 'bg-sky-soft text-sky-dark',
  flashcard: 'bg-lilac-soft text-lilac',
}

const UNIT_THEMES = ['高频起步', '生活表达', '学习与工作', '思考与交流', '进阶词汇', '综合提升']
const UNIT_COLORS = ['#2eaa6f', '#1cb0f6', '#8e7be8', '#ff9f43', '#ff6b6b', '#2eaa6f']

const NODE_POSITIONS = [
  { x: 50, y: 62 },
  { x: 77, y: 158 },
  { x: 27, y: 254 },
  { x: 72, y: 350 },
  { x: 50, y: 452 },
  { x: 50, y: 570 },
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
  const unitColor = UNIT_COLORS[unitIndex % UNIT_COLORS.length]
  const unitComplete = journey.completedLessons >= unitStart + 5
  const lessonCardCount = Math.min(LESSON_SIZE, preview.total)
  const canStartLesson = preview.total > 0
  const dateText = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())
  const hour = new Date().getHours()
  const greeting = hour < 12 ? '早上好' : hour < 18 ? '下午好' : '晚上好'

  return (
    <div className="animate-fade-up">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-4 md:mb-7">
        <div>
          <p className="mb-1 text-xs font-extrabold uppercase tracking-[0.16em] text-forest">{dateText} · {deckName(state)}</p>
          <h1 className="display-word text-balance text-[2rem] leading-[1.08] text-ink sm:text-[2.5rem]">
            {greeting}，继续你的英语冒险
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-line bg-white px-3 py-2 text-xs font-extrabold text-ink shadow-[0_3px_0_#dfe5e1]">
            <Flame size={16} className="text-[#ff9600]" fill="currentColor" /> {streak}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-line bg-white px-3 py-2 text-xs font-extrabold text-ink shadow-[0_3px_0_#dfe5e1]">
            <Sparkles size={16} className="text-[#ffc800]" fill="currentColor" /> {state.totalXp.toLocaleString()}
          </span>
        </div>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.72fr)]">
        <section className="relative overflow-hidden rounded-[2rem] border-2 border-line bg-white shadow-[0_6px_0_#d9dfdc]">
          <div className="relative overflow-hidden px-5 pb-6 pt-5 text-white sm:px-8 sm:pb-7 sm:pt-6" style={{ backgroundColor: unitColor }}>
            <div className="pointer-events-none absolute -right-12 -top-20 h-52 w-52 rounded-full border-[32px] border-white/[0.08]" />
            <div className="relative flex min-h-[132px] items-center justify-between gap-4">
              <div className="max-w-[72%]">
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/10 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-[0.13em]">
                  <Star size={13} fill="currentColor" /> 第 {unitNumber} 单元
                </span>
                <h2 className="display-word mt-2.5 text-[2rem] leading-tight sm:text-[2.45rem]">{unitTheme}</h2>
                <p className="mt-1 text-xs font-bold text-white/85 sm:text-sm">每关最多 {LESSON_SIZE} 个新词 · 认识、选择、填空、拼句</p>
              </div>
              <div className="relative shrink-0">
                <div className="absolute -inset-1 rounded-full bg-white/15" />
                <SproutBuddy className="relative h-[92px] w-[92px] animate-buddy-float drop-shadow-[0_6px_4px_rgba(0,0,0,.12)] sm:h-[108px] sm:w-[108px]" />
                <span className="absolute -bottom-1 -right-1 grid h-9 min-w-9 place-items-center rounded-full border-2 border-white bg-[#ffc800] px-2 text-xs font-extrabold text-[#6d4a00] shadow-[0_3px_0_#d49a00]">
                  {journey.completedLessons}
                </span>
              </div>
            </div>
          </div>

          <div className="relative mx-auto h-[650px] w-full max-w-[580px] bg-[radial-gradient(#d8e6df_1.2px,transparent_1.2px)] [background-size:22px_22px]">
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 400 650" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M200 62 C310 58 324 112 308 158 C292 204 88 202 108 254 C126 304 304 296 288 350 C274 402 238 414 200 452 C138 496 144 548 200 570"
                fill="none"
                stroke="#d3ddd8"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray="2 17"
              />
            </svg>

            {NODE_POSITIONS.slice(0, 5).map((position, index) => {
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
                  {current && (
                    <span className="absolute -top-11 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-xl border-2 border-line bg-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.1em] text-forest shadow-[0_3px_0_#d7e1dc] after:absolute after:-bottom-2 after:left-1/2 after:h-3 after:w-3 after:-translate-x-1/2 after:rotate-45 after:border-b-2 after:border-r-2 after:border-line after:bg-white">
                      开始
                    </span>
                  )}
                  <span
                    className={`relative mx-auto grid place-items-center rounded-full border-[5px] transition ${
                      current
                        ? 'h-[78px] w-[78px] border-[#9ae5bf] bg-forest text-white shadow-[0_10px_0_#187a4d,0_0_0_9px_rgba(46,170,111,.14)] group-hover:-translate-y-1 group-active:translate-y-1.5 group-active:shadow-[0_4px_0_#187a4d]'
                        : completed
                          ? 'h-[64px] w-[64px] border-[#ffe59c] bg-[#ffc84a] text-[#805600] shadow-[0_7px_0_#d39b00]'
                          : 'h-[62px] w-[62px] border-[#f3f5f3] bg-[#e8ebe9] text-[#aab4af] shadow-[0_7px_0_#ccd3cf]'
                    }`}
                  >
                    {completed ? <Check size={29} strokeWidth={3.4} /> : current ? <Play size={31} fill="currentColor" className="ml-1" /> : <Lock size={23} strokeWidth={2.7} />}
                  </span>
                  <span className={`mt-2.5 block text-[11px] font-extrabold ${current ? 'text-forest-dark' : completed ? 'text-[#996800]' : 'text-[#9aa6a1]'}`}>
                    {completed ? `第 ${lessonNumber} 关 · 完成` : `第 ${lessonNumber} 关`}
                  </span>
                  {current && <span className="mt-0.5 block text-[10px] font-bold text-muted">{lessonCardCount} 个新词</span>}
                </button>
              )
            })}

            <div
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-center"
              style={{ left: `${NODE_POSITIONS[5].x}%`, top: NODE_POSITIONS[5].y }}
              aria-label={unitComplete ? `第 ${unitNumber} 单元已完成` : `完成前五关后解锁单元奖励`}
            >
              <span
                className={`mx-auto grid h-[68px] w-[68px] place-items-center rounded-full border-[5px] ${
                  unitComplete
                    ? 'border-[#ffe59c] bg-[#ffc84a] text-[#7b5200] shadow-[0_8px_0_#d39b00]'
                    : 'border-[#f3f5f3] bg-[#e8ebe9] text-[#aab4af] shadow-[0_7px_0_#ccd3cf]'
                }`}
              >
                {unitComplete ? <Trophy size={30} strokeWidth={2.7} /> : <Gift size={25} strokeWidth={2.4} />}
              </span>
              <span className="mt-2.5 block text-[11px] font-extrabold text-muted">单元奖励</span>
            </div>
          </div>

          <div className="relative px-5 pb-6 sm:px-8">
            {canStartLesson ? (
              <button
                onClick={() => onStartLesson(nextLesson)}
                className="group flex min-h-[68px] w-full items-center gap-3 rounded-2xl bg-forest px-4 text-left text-white shadow-[0_7px_0_#187a4d] transition hover:bg-[#34b578] active:translate-y-1 active:shadow-[0_3px_0_#187a4d] sm:px-5"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/20"><Play size={22} fill="currentColor" className="ml-0.5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold">继续第 {nextLesson} 关</span>
                  <span className="mt-0.5 block text-[11px] font-bold text-white/75">
                    {preview.due > 0 ? `先复习 ${Math.min(preview.due, lessonCardCount)} 个到期词` : `${lessonCardCount} 个新词 · 约 15 步互动`}
                  </span>
                </span>
                <ChevronRight size={22} className="shrink-0 transition group-hover:translate-x-1" />
              </button>
            ) : (
              <button
                onClick={() => onNavigate('settings')}
                className="flex min-h-[64px] w-full items-center justify-center gap-2 rounded-2xl bg-forest-soft px-4 text-sm font-extrabold text-forest-dark"
              >
                今日内容已完成，去调整每关新词数量
                <ChevronRight size={18} />
              </button>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <section className="paper-card p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <ProgressRing value={goalPercent} size={98} stroke={10} label={`${goalPercent}%`} tone="forest" />
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.15em] text-forest">每日任务</p>
                <h2 className="display-word mt-1 text-[1.55rem] leading-tight text-ink">{day.studied.length} / {state.settings.dailyGoal} 个词</h2>
                <p className="mt-1 text-xs font-semibold leading-relaxed text-muted">
                  {day.studied.length >= state.settings.dailyGoal ? '目标达成！有时间就继续下一关。' : `再学 ${state.settings.dailyGoal - day.studied.length} 个词完成目标。`}
                </p>
              </div>
            </div>
            <div className="mt-5 overflow-hidden rounded-2xl border-2 border-line">
              {[
                { icon: Target, color: 'bg-forest-soft text-forest-dark', label: '完成今日目标', value: `${day.studied.length}/${state.settings.dailyGoal}`, done: day.studied.length >= state.settings.dailyGoal },
                { icon: Zap, color: 'bg-sun-soft text-[#a66b18]', label: '今天开始过一关', value: day.answers > 0 ? '已完成' : '0/1', done: day.answers > 0 },
                { icon: Flame, color: 'bg-[#fff0e7] text-[#f06d24]', label: '本词库最高连击', value: `${journey.bestCombo}`, done: journey.bestCombo >= 5 },
              ].map(({ icon: Icon, color, label, value, done }, index) => (
                <div key={label} className={`flex items-center gap-3 px-3.5 py-3 ${index ? 'border-t-2 border-line' : ''}`}>
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${color}`}><Icon size={18} /></span>
                  <span className="min-w-0 flex-1 text-xs font-extrabold text-ink">{label}</span>
                  <span className={`text-xs font-extrabold ${done ? 'text-forest' : 'text-muted'}`}>{value}</span>
                </div>
              ))}
            </div>
            <button onClick={() => onNavigate('stats')} className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-sky-dark hover:text-forest">
              查看完整学习统计 <ChevronRight size={13} />
            </button>
          </section>

          <section className="paper-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-sky-dark">想多练一点？</p>
                <h2 className="display-word mt-1 text-[1.55rem] text-ink">自由练习</h2>
              </div>
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sky-soft text-sky-dark"><Zap size={20} /></span>
            </div>
            <p className="mt-1.5 text-xs font-semibold leading-relaxed text-muted">自选练习方式；新词仍会先出现认识卡。</p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {(Object.keys(MODE_LABELS) as PracticeMode[]).map((mode) => {
                const Icon = MODE_ICONS[mode]
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={preview.total === 0}
                    onClick={() => onStart(mode)}
                    className="group rounded-2xl border-2 border-line bg-white p-3 text-left shadow-[0_3px_0_#e0e5e2] transition enabled:hover:-translate-y-0.5 enabled:hover:border-sage enabled:active:translate-y-0.5 enabled:active:shadow-none disabled:opacity-45"
                  >
                    <span className={`grid h-9 w-9 place-items-center rounded-xl ${MODE_ACCENTS[mode]}`}><Icon size={17} /></span>
                    <span className="mt-2.5 block text-xs font-extrabold text-ink">{MODE_LABELS[mode]}</span>
                    <span className="mt-0.5 block text-[10px] font-medium leading-relaxed text-muted">{MODE_DESCRIPTIONS[mode]}</span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="flex items-center gap-3 rounded-[1.35rem] border-2 border-[#cfe5f2] bg-sky-soft p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-sky-dark shadow-[0_3px_0_#b8ddec]"><Gift size={20} /></span>
            <div>
              <p className="text-xs font-extrabold text-[#1178a8]">整关一次答对，额外奖励 20 经验</p>
              <p className="mt-0.5 text-[10px] font-semibold leading-relaxed text-muted">答错的词会在本关结束前再次出现。</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
