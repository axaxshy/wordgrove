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
  { id: 'new', label: 'New', description: 'Not studied yet', color: 'bg-[#c8d2cd]', bar: 'bg-[#c8d2cd]' },
  { id: 'learning', label: 'Learning', description: 'Building the memory', color: 'bg-sun', bar: 'bg-sun' },
  { id: 'familiar', label: 'Familiar', description: 'A week or more apart', color: 'bg-sage', bar: 'bg-sage' },
  { id: 'mastered', label: 'Mastered', description: 'A month or more apart', color: 'bg-forest', bar: 'bg-forest' },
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
    label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(new Date(`${key}T12:00:00`)).slice(0, 2),
    isToday: key === dateKey(),
    index,
  }))
  const trendMax = Math.max(state.settings.dailyGoal, ...trend.map((item) => item.count), 1)
  const weekTotal = trend.reduce((sum, day) => sum + day.count, 0)

  return (
    <div className="animate-fade-up">
      <SectionTitle
        eyebrow="Your progress"
        title="Small steps, made visible."
        description="A clear view of what is sticking, how consistently you are showing up, and where the next session will take you."
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MetricCard icon={Sparkles} tone="sun" label="Total XP" value={state.totalXp.toLocaleString()} note="10 XP per new word" />
        <MetricCard icon={Flame} tone="coral" label="Current streak" value={`${streak}`} suffix={streak === 1 ? 'day' : 'days'} note="Reach your daily goal" />
        <MetricCard icon={BookOpen} tone="forest" label="Words studied" value={learned.toLocaleString()} note={`of ${deckWords.length.toLocaleString()} in this deck`} />
        <MetricCard icon={CheckCircle2} tone="lilac" label="Accuracy" value={totalAnswers ? `${accuracy}%` : '—'} note={`${totalAnswers.toLocaleString()} answers all time`} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,.8fr)]">
        <section className="paper-card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">Memory health</p>
              <h2 className="display-word mt-1 text-[1.7rem] font-semibold text-ink">Mastery distribution</h2>
              <p className="mt-1 text-sm text-muted">Based on the review interval SM-2 has earned for each word.</p>
            </div>
            <div className="text-right">
              <p className="display-word text-3xl font-semibold text-ink">{masteryPercent}%</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted">familiar or mastered</p>
            </div>
          </div>

          <div className="mt-7 flex h-4 overflow-hidden rounded-full bg-[#eceeea]" aria-label="Mastery distribution" role="img">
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
                <p className="text-xs font-bold text-ink">Memory strength</p>
                <p className="mt-0.5 text-[11px] text-muted">Intervals are the spacing between reviews.</p>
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
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">Today</p>
            <h2 className="display-word mt-1 text-[1.7rem] font-semibold text-ink">Daily goal</h2>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center py-6">
            <ProgressRing value={todayPercent} size={154} stroke={12} label={`${todayPercent}%`} sublabel="complete" />
            <p className="mt-5 text-center text-sm font-bold text-ink">{today.studied.length} of {state.settings.dailyGoal} words studied</p>
            <p className="mt-1 text-center text-xs text-muted">
              {today.studied.length >= state.settings.dailyGoal ? 'Goal complete — anything more is a bonus.' : `${state.settings.dailyGoal - today.studied.length} more to keep your streak moving.`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-line pt-4">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-soft text-forest"><Target size={17} /></span>
              <div>
                <p className="text-sm font-bold text-ink">{today.answers}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">answers today</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-sun-soft text-[#a66b18]"><Clock3 size={17} /></span>
              <div>
                <p className="text-sm font-bold text-ink">{activeDays}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">active days</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="paper-card mt-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">Last 7 days</p>
            <h2 className="display-word mt-1 text-[1.7rem] font-semibold text-ink">A week in words</h2>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-forest-soft px-3 py-1.5 text-xs font-bold text-forest">
            <TrendingUp size={14} />
            {weekTotal} studied this week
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
                    title={`${item.count} of ${item.goal} words`}
                  />
                </div>
                <span className={`mt-2 grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-[11px] font-bold ${item.isToday ? 'bg-forest text-white' : 'text-muted'}`}>
                  {item.isToday ? 'Today' : item.label}
                </span>
              </div>
            )
          })}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-[11px] font-semibold text-muted">
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-forest" /> Daily goal met</span>
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-sage" /> Some practice</span>
          <span className="inline-flex items-center gap-2"><Brain size={13} /> Unique words studied each day</span>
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
