import {
  BookOpen,
  Check,
  ChevronRight,
  CloudOff,
  Download,
  Headphones,
  Info,
  Minus,
  PenLine,
  Plus,
  RotateCw,
  ShieldCheck,
  Smartphone,
  Trash2,
  Volume2,
} from 'lucide-react'
import type { AppState, PracticeMode, Settings } from '../types'
import { MODE_DESCRIPTIONS, MODE_LABELS } from '../lib/study'
import { SectionTitle, Toggle } from './ui'

interface SettingsViewProps {
  state: AppState
  offlineReady: boolean
  onUpdate: (patch: Partial<Settings>) => void
  onExport: () => void
  onReset: () => void
  onNavigateDecks: () => void
}

const MODE_ICONS: Record<PracticeMode, typeof BookOpen> = {
  choice: BookOpen,
  spell: PenLine,
  dictation: Headphones,
  flashcard: RotateCw,
}

function Stepper({
  label,
  description,
  value,
  suffix,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  description: string
  value: number
  suffix: string
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  return (
    <div className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-ink">{label}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted">{description}</p>
      </div>
      <div className="flex shrink-0 items-center rounded-xl border border-line bg-[#fafaf6] p-1">
        <button
          type="button"
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
          className="grid h-8 w-8 place-items-center rounded-lg text-ink transition hover:bg-white disabled:opacity-25"
          aria-label={`Decrease ${label}`}
        >
          <Minus size={15} />
        </button>
        <span className="min-w-[68px] text-center text-sm font-bold text-ink">{value} <span className="text-[10px] font-semibold text-muted">{suffix}</span></span>
        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
          className="grid h-8 w-8 place-items-center rounded-lg text-ink transition hover:bg-white disabled:opacity-25"
          aria-label={`Increase ${label}`}
        >
          <Plus size={15} />
        </button>
      </div>
    </div>
  )
}

export function SettingsView({
  state,
  offlineReady,
  onUpdate,
  onExport,
  onReset,
  onNavigateDecks,
}: SettingsViewProps) {
  const settings = state.settings

  return (
    <div className="animate-fade-up">
      <SectionTitle
        eyebrow="Make it yours"
        title="A study plan that fits."
        description="Tune the daily rhythm, choose how new cards feel, and keep a portable backup of everything stored on this device."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="paper-card p-5 sm:p-6">
          <div className="mb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">Daily rhythm</p>
            <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">Plan your sessions</h2>
          </div>
          <div className="divide-y divide-line">
            <Stepper
              label="Daily goal"
              description="Unique words needed to complete a day and protect your streak."
              value={settings.dailyGoal}
              suffix="words"
              min={5}
              max={100}
              step={5}
              onChange={(dailyGoal) => onUpdate({ dailyGoal })}
            />
            <Stepper
              label="New words per day"
              description="The maximum number of unseen words added after due reviews."
              value={settings.newPerDay}
              suffix="new"
              min={1}
              max={50}
              step={1}
              onChange={(newPerDay) => onUpdate({ newPerDay })}
            />
          </div>
          <div className="mt-5 rounded-2xl bg-forest-soft px-4 py-3 text-xs leading-relaxed text-forest-dark">
            <strong className="font-bold">Due reviews always come first.</strong> New words only fill the remaining slots, so a backlog never grows silently.
          </div>
        </section>

        <section className="paper-card p-5 sm:p-6">
          <div className="mb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">Study style</p>
            <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">Choose your default</h2>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(Object.keys(MODE_LABELS) as PracticeMode[]).map((mode) => {
              const Icon = MODE_ICONS[mode]
              const active = settings.defaultMode === mode
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdate({ defaultMode: mode })}
                  className={`flex min-h-[82px] items-start gap-3 rounded-2xl border-2 p-3 text-left transition ${
                    active ? 'border-forest bg-forest-soft/65' : 'border-line bg-[#fbfbf7] hover:border-sage'
                  }`}
                >
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${active ? 'bg-forest text-white' : 'bg-white text-muted ring-1 ring-line'}`}><Icon size={17} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-ink">{MODE_LABELS[mode]}</span>
                    <span className="mt-1 block text-[10px] leading-relaxed text-muted">{MODE_DESCRIPTIONS[mode]}</span>
                  </span>
                  {active && <Check size={15} strokeWidth={3} className="mt-1 shrink-0 text-forest" />}
                </button>
              )
            })}
          </div>

          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-line bg-[#fafaf6] p-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sun-soft text-[#a66b18]"><Volume2 size={19} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink">Speak words automatically</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">Use the device voice in flashcards and dictation.</p>
            </div>
            <Toggle
              checked={settings.autoSpeak}
              onChange={(autoSpeak) => onUpdate({ autoSpeak })}
              label="Speak words automatically"
            />
          </div>
        </section>

        <section className="paper-card p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">On this device</p>
              <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">Your data, kept close</h2>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-forest-soft text-forest"><ShieldCheck size={21} /></span>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            There is no account and no cloud. Progress, review dates, streak, XP, settings, and custom decks live in this browser’s local storage.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#f7f7f1] p-3.5">
              <CloudOff size={17} className="text-forest" />
              <p className="mt-2 text-xs font-bold text-ink">No network calls</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted">Learning works fully offline.</p>
            </div>
            <div className="rounded-2xl bg-[#f7f7f1] p-3.5">
              <Check size={17} className="text-forest" strokeWidth={2.7} />
              <p className="mt-2 text-xs font-bold text-ink">{offlineReady ? 'Offline cache ready' : 'Offline cache pending'}</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{offlineReady ? 'App shell and word list saved.' : 'Finishing setup in this browser.'}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button onClick={onExport} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-forest px-4 text-xs font-bold text-white transition hover:bg-forest-dark">
              <Download size={15} /> Export backup
            </button>
            <button onClick={onNavigateDecks} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-xs font-bold text-ink transition hover:border-sage hover:bg-white">
              Import a custom deck <ChevronRight size={14} />
            </button>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-muted">The backup is a local JSON download containing your settings and progress. Keep it somewhere safe before clearing browser data.</p>

          <div className="mt-5 border-t border-line pt-4">
            <button onClick={onReset} className="inline-flex items-center gap-2 rounded-lg px-1 py-1.5 text-xs font-bold text-coral transition hover:text-[#a5483b]">
              <Trash2 size={14} /> Reset all learning data
            </button>
          </div>
        </section>

        <section className="paper-card p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">Take it with you</p>
              <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">Install as an app</h2>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-lilac-soft text-lilac"><Smartphone size={21} /></span>
          </div>
          <div className="space-y-3">
            <div className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-soft text-[11px] font-bold text-forest">1</span>
              <p className="text-sm leading-relaxed text-muted">Open this site in Safari on iPhone or iPad.</p>
            </div>
            <div className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-soft text-[11px] font-bold text-forest">2</span>
              <p className="text-sm leading-relaxed text-muted">Tap <strong className="font-bold text-ink">Share</strong>, then <strong className="font-bold text-ink">Add to Home Screen</strong>.</p>
            </div>
            <div className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-soft text-[11px] font-bold text-forest">3</span>
              <p className="text-sm leading-relaxed text-muted">Open Wordgrove once while online. After that, your study sessions work without a connection.</p>
            </div>
          </div>
          <div className="mt-5 flex items-start gap-3 rounded-2xl bg-sun-soft p-4">
            <Info size={18} className="mt-0.5 shrink-0 text-[#a66b18]" />
            <p className="text-xs leading-relaxed text-[#76501c]">On Android or desktop Chrome, use the browser menu’s <strong className="font-bold">Install app</strong> option instead.</p>
          </div>
        </section>
      </div>

      <div className="mt-5 flex flex-col gap-2 rounded-2xl px-2 py-3 text-[11px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between">
        <span><strong className="font-semibold text-ink">Wordgrove</strong> · 5,481 curated CET-4/CET-6 words · SM-2 spaced repetition</span>
        <span>Vocabulary data: CozyLingo Open contributors &amp; KyleBing · CC BY 4.0 / BSD-3-Clause</span>
      </div>
    </div>
  )
}
