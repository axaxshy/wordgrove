import { BookOpen, Brain, CheckCircle2, Clock3, Flame, Sparkles, Target, TrendingUp } from 'lucide-react'
import type { AppState, MasteryLevel, Word } from '../types'
import { dateKey, recentDateKeys } from '../lib/date'
import { calculateStreak, dayProgressPercent, masteryLevel } from '../lib/scheduler'
import { getOrCreateDay, wordsForDeck } from '../lib/study'
import { ProgressRing, SectionTitle } from './ui'

const MASTERY: Array<{
  id: MasteryLevel
  label: string
  description: string
  color: string
  bar: string
}> = [
  { id: 'new', label: '新词', description: '还没有学习', color: 'bg-[#c8d2cd]', bar: 'bg-[#c8d2cd]' },
  { id: 'learning', label: '学习中', description: '正在建立记忆', color: 'bg-sun', bar: 'bg-sun' },
  { id: 'familiar', label: '较熟悉', description: '复习间隔达到一周', color: 'bg-sage', bar: 'bg-sage' },
  { id: 'mastered', label: '已掌握', description: '复习间隔达到一个月', color: 'bg-forest', bar: 'bg-forest' },
]

export function StatsView({ state, words }: { state: AppState; words: Word[] }) {
  const deckWords = wordsForDeck(words, state)
  const counts: Record<MasteryLevel, number> = { new: 0, learning: 0, familiar: 0, mastered: 0 }
  for (const word of deckWords) counts[masteryLevel(state.progress[word.id])] += 1
  const total = Math.max(1, deckWords.length)
  const learned = deckWords.length - counts.new
  const masteryPercent = Math.round(((counts.familiar + counts.mastered) / total) * 100)
  const masteryScore = Math.round((((counts.learning * 0.25) + (counts.familiar * 0.65) + counts.mastered) / total) * 100)

  const records = Object.values(state.days)
  const totalAnswers = records.reduce((sum, day) => sum + day.answers, 0)
  const totalCorrect = records.reduce((sum, day) => sum + day.correct, 0)
  const accuracy = totalAnswers ? Math.round((totalCorrect / totalAnswers) * 100) : 0
  const activeDays = records.filter((day) => day.studied.length > 0).length
  const streak = calculateStreak(state.days)
  const today = getOrCreateDay(state)
  const todayPercent = dayProgressPercent(state.days[today.date], state.settings.dailyGoal)

  const dateKeys = recentDateKeys(7)
  const trend = dateKeys.map((key, index) => ({
    key,
    count: state.days[key]?.studied.length ?? 0,
    goal: state.days[key]?.goal ?? state.settings.dailyGoal,
    label: new Intl.DateTimeFormat('zh-CN', { weekday: 'narrow' }).format(new Date(`${key}T12:00:00`)),
    isToday: key === dateKey(),
    index,
  }))
  const trendMax = Math.max(state.settings.dailyGoal, ...trend.map((item) => item.count), 1)
  const weekTotal = trend.reduce((sum, day) => sum + day.count, 0)

  return (
    <div className="animate-fade-up">
      <SectionTitle
        eyebrow="你的学习进度"
        title="每一点进步，都看得见。"
        description="清楚了解哪些单词已经记住、每天坚持得怎么样，以及下一步该复习什么。"
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MetricCard icon={Sparkles} tone="sun" label="累计经验" value={state.totalXp.toLocaleString()} note="答对一个新词获得 10 经验" />
        <MetricCard icon={Flame} tone="coral" label="连续学习" value={`${streak}`} suffix="天" note="完成每日目标即可保持" />
        <MetricCard icon={BookOpen} tone="forest" label="已学单词" value={learned.toLocaleString()} note={`当前词库共 ${deckWords.length.toLocaleString()} 个`} />
        <MetricCard icon={CheckCircle2} tone="lilac" label="正确率" value={totalAnswers ? `${accuracy}%` : '—'} note={`累计作答 ${totalAnswers.toLocaleString()} 次`} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,.8fr)]">
        <section className="paper-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">记忆情况</p>
              <h2 className="display-word mt-1 text-[1.7rem] font-semibold text-ink">掌握程度分布</h2>
              <p className="mt-1 text-sm text-muted">根据每个单词已经达到的 SM-2 复习间隔计算。</p>
            </div>
            <div className="text-right">
              <p className="display-word text-3xl font-semibold text-ink">{masteryPercent}%</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted">较熟悉或已掌握</p>
            </div>
          </div>

          <div className="mt-7 flex h-4 overflow-hidden rounded-full bg-[#eceeea]" aria-label="掌握程度分布" role="img">
            {MASTERY.map((item) => (
              <div
                key={item.id}
                className={`${item.bar} h-full transition-all duration-500`}
                style={{ width: `${(counts[item.id] / total) * 100}%` }}
                title={`${item.label}: ${counts[item.id]}`}
              />
            ))}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
            {MASTERY.map((item) => (
              <div key={item.id}>
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                  <span className="text-xs font-bold text-ink">{item.label}</span>
                </div>
                <p className="display-word mt-2 text-[17px] font-semibold text-ink">{counts[item.id].toLocaleString()}</p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{item.description}</p>
              </div>
            ))}
          </div>

          <div className="mt-7 rounded-2xl bg-[#f7f7f1] p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold text-ink">记忆牢固度</p>
                <p className="mt-0.5 text-[11px] text-muted">复习间隔越长，说明单词记得越牢。</p>
              </div>
              <span className="display-word text-2xl font-semibold text-forest">{masteryScore}%</span>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#e3e7e2]">
              <div className="h-full rounded-full bg-forest transition-all" style={{ width: `${masteryScore}%` }} />
            </div>
          </div>
        </section>

        <section className="paper-card flex flex-col p-5 sm:p-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">今天</p>
            <h2 className="display-word mt-1 text-[1.7rem] font-semibold text-ink">每日目标</h2>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center py-6">
            <ProgressRing value={todayPercent} size={154} stroke={12} label={`${todayPercent}%`} sublabel="已完成" />
            <p className="mt-5 text-center text-sm font-bold text-ink">今天已学习 {today.studied.length} / {state.settings.dailyGoal} 个词</p>
            <p className="mt-1 text-center text-xs text-muted">
              {today.studied.length >= state.settings.dailyGoal ? '今日目标已完成，多学的都是额外收获。' : `再学 ${state.settings.dailyGoal - today.studied.length} 个词，就能保持连续学习。`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-soft text-forest"><Target size={17} /></span>
              <div>
                <p className="text-sm font-bold text-ink">{today.answers}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">今日作答</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-sun-soft text-[#a66b18]"><Clock3 size={17} /></span>
              <div>
                <p className="text-sm font-bold text-ink">{activeDays}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">学习天数</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="paper-card mt-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">最近 7 天</p>
            <h2 className="display-word mt-1 text-[1.7rem] font-semibold text-ink">一周学习趋势</h2>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-forest-soft px-3 py-1.5 text-xs font-bold text-forest">
            <TrendingUp size={14} />
            本周已学 {weekTotal} 个词
          </div>
        </div>

        <div className="mt-7 grid grid-cols-[repeat(7,minmax(0,1fr))] gap-2 sm:gap-4">
          {trend.map((item) => {
            const height = item.count === 0 ? 4 : Math.max(10, Math.round((item.count / trendMax) * 100))
            const metGoal = item.count >= item.goal
            return (
              <div key={item.key} className="flex min-w-0 flex-col items-center">
                <span className={`mb-2 text-xs font-bold ${item.isToday ? 'text-forest' : 'text-muted'}`}>{item.count}</span>
                <div className="relative flex h-40 w-full max-w-[46px] items-end overflow-hidden rounded-[14px] bg-[#f0f2ee]">
                  <div
                    className={`w-full rounded-[14px] transition-all duration-500 ${metGoal ? 'bg-forest' : item.count > 0 ? 'bg-sage' : 'bg-[#d5ddd8]'}`}
                    style={{ height: `${height}%` }}
                    title={`已学 ${item.count} / ${item.goal} 个词`}
                  />
                </div>
                <span className={`mt-2 grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-[11px] font-bold ${item.isToday ? 'bg-forest text-white' : 'text-muted'}`}>
                  {item.isToday ? '今天' : `周${item.label}`}
                </span>
              </div>
            )
          })}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-[11px] font-semibold text-muted">
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-forest" /> 已完成当日目标</span>
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-sage" /> 当天有学习</span>
          <span className="inline-flex items-center gap-2"><Brain size={13} /> 按每天学习的不同单词数统计</span>
        </div>
      </section>

      <section className="paper-card mt-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-sky-dark">题型表现</p>
            <h2 className="display-word mt-1 text-[1.7rem] text-ink">系统怎样判断何时升级挑战</h2>
          </div>
          <span className="rounded-xl bg-sky-soft px-3 py-1.5 text-[10px] font-bold text-sky-dark">仅保存在本机</span>
        </div>
        <p className="mt-1.5 text-xs font-semibold leading-relaxed text-muted">连续答对后，系统会参考这些真实正确率选择更有挑战的题型；准确率低时继续提供提示更多的练习。</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
          {[
            ['choice', '英译中选择'],
            ['cloze', '选词填空'],
            ['flashcard', '闪卡辨认'],
            ['spell', '中译英拼写'],
            ['dictation', '听音拼写'],
            ['sentence', '词块拼句'],
          ].map(([mode, label]) => {
            const stats = state.responseStats[mode as keyof typeof state.responseStats]
            const rate = stats?.attempts ? Math.round((stats.correct / stats.attempts) * 100) : null
            return (
              <div key={mode} className="rounded-2xl border-2 border-line bg-[#fbfcfa] px-3 py-3 text-center">
                <p className="text-[10px] font-extrabold text-muted">{label}</p>
                <p className="display-word mt-1.5 text-xl text-ink">{rate === null ? '—' : `${rate}%`}</p>
                <p className="mt-0.5 text-[9px] font-semibold text-muted">{stats?.attempts ? `${stats.correct}/${stats.attempts} 次正确` : '还没练过'}</p>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function MetricCard({
  icon: Icon,
  tone,
  label,
  value,
  suffix,
  note,
}: {
  icon: typeof Sparkles
  tone: 'sun' | 'coral' | 'forest' | 'lilac'
  label: string
  value: string
  suffix?: string
  note: string
}) {
  const tones = {
    sun: 'bg-sun-soft text-[#a66b18]',
    coral: 'bg-coral-soft text-coral',
    forest: 'bg-forest-soft text-forest',
    lilac: 'bg-lilac-soft text-lilac',
  }
  return (
    <section className="paper-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted">{label}</span>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tones[tone]}`}><Icon size={17} /></span>
      </div>
      <p className="display-word mt-3 text-[2rem] font-semibold leading-none text-ink">
        {value} {suffix && <span className="text-sm font-medium tracking-normal text-muted">{suffix}</span>}
      </p>
      <p className="mt-2 text-[10px] font-medium leading-relaxed text-muted">{note}</p>
    </section>
  )
}
