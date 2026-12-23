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
          aria-label={`减少${label}`}
        >
          <Minus size={15} />
        </button>
        <span className="min-w-[68px] text-center text-sm font-bold text-ink">{value} <span className="text-[10px] font-semibold text-muted">{suffix}</span></span>
        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
          className="grid h-8 w-8 place-items-center rounded-lg text-ink transition hover:bg-white disabled:opacity-25"
          aria-label={`增加${label}`}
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
        eyebrow="按你的节奏来"
        title="找到适合自己的学习计划。"
        description="调整每天的学习量，选择默认练习方式，还可以导出保存在这台设备上的全部学习数据。"
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="paper-card p-5 sm:p-6">
          <div className="mb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">每日节奏</p>
            <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">安排每天的学习量</h2>
          </div>
          <div className="divide-y divide-line">
            <Stepper
              label="每日目标"
              description="每天需要学习多少个不同单词，才能完成目标并保持连续学习。"
              value={settings.dailyGoal}
              suffix="个词"
              min={5}
              max={100}
              step={5}
              onChange={(dailyGoal) => onUpdate({ dailyGoal })}
            />
            <Stepper
              label="每关新词上限"
              description="每关在到期复习之后最多加入多少个新词。完成一关后，可以继续挑战下一关。"
              value={settings.newPerDay}
              suffix="个新词"
              min={1}
              max={10}
              step={1}
              onChange={(newPerDay) => onUpdate({ newPerDay })}
            />
          </div>
          <div className="mt-5 rounded-2xl bg-forest-soft px-4 py-3 text-xs leading-relaxed text-forest-dark">
            <strong className="font-bold">到期复习永远排在前面。</strong> 复习完成后才会加入新词，避免积压越来越多。
          </div>
        </section>

        <section className="paper-card p-5 sm:p-6">
          <div className="mb-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">练习方式</p>
            <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">选择默认模式</h2>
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
              <p className="text-sm font-bold text-ink">自动朗读单词</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">在闪卡和听音拼写时，自动使用设备语音朗读。</p>
            </div>
            <Toggle
              checked={settings.autoSpeak}
              onChange={(autoSpeak) => onUpdate({ autoSpeak })}
              label="自动朗读单词"
            />
          </div>
        </section>

        <section className="paper-card p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">只保存在这台设备</p>
              <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">你的数据，自己保管</h2>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-forest-soft text-forest"><ShieldCheck size={21} /></span>
          </div>
          <p className="text-sm leading-relaxed text-muted">
            不需要账号，也不上传云端。学习进度、复习日期、连续天数、经验、设置和自定义词库都保存在当前浏览器里。
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#f7f7f1] p-3.5">
              <CloudOff size={17} className="text-forest" />
              <p className="mt-2 text-xs font-bold text-ink">不调用外部接口</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted">断网也能完整学习。</p>
            </div>
            <div className="rounded-2xl bg-[#f7f7f1] p-3.5">
              <Check size={17} className="text-forest" strokeWidth={2.7} />
              <p className="mt-2 text-xs font-bold text-ink">{offlineReady ? '离线缓存已就绪' : '正在准备离线缓存'}</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-muted">{offlineReady ? '程序页面和单词表都已保存。' : '正在当前浏览器中完成设置。'}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button onClick={onExport} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-forest px-4 text-xs font-bold text-white transition hover:bg-forest-dark">
              <Download size={15} /> 导出学习备份
            </button>
            <button onClick={onNavigateDecks} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-xs font-bold text-ink transition hover:border-sage hover:bg-white">
              导入自定义词库 <ChevronRight size={14} />
            </button>
          </div>
          <p className="mt-3 text-[10px] leading-relaxed text-muted">备份是一个保存在本机的 JSON 文件，里面包含设置和学习进度。清理浏览器数据前，请先把它保存到安全的位置。</p>

          <div className="mt-5 border-t border-line pt-4">
            <button onClick={onReset} className="inline-flex items-center gap-2 rounded-lg px-1 py-1.5 text-xs font-bold text-coral transition hover:text-[#a5483b]">
              <Trash2 size={14} /> 清空全部学习数据
            </button>
          </div>
        </section>

        <section className="paper-card p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">像手机应用一样使用</p>
              <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">安装到手机主屏幕</h2>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-lilac-soft text-lilac"><Smartphone size={21} /></span>
          </div>
          <div className="space-y-3">
            <div className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-soft text-[11px] font-bold text-forest">1</span>
              <p className="text-sm leading-relaxed text-muted">在 iPhone 或 iPad 上用 Safari 打开这个网站。</p>
            </div>
            <div className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-soft text-[11px] font-bold text-forest">2</span>
              <p className="text-sm leading-relaxed text-muted">点击底部的 <strong className="font-bold text-ink">分享</strong>，再选择 <strong className="font-bold text-ink">添加到主屏幕</strong>。</p>
            </div>
            <div className="flex gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest-soft text-[11px] font-bold text-forest">3</span>
              <p className="text-sm leading-relaxed text-muted">联网打开一次 Wordgrove，看到“离线已就绪”后，断网也能继续学习。</p>
            </div>
          </div>
          <div className="mt-5 flex items-start gap-3 rounded-2xl bg-sun-soft p-4">
            <Info size={18} className="mt-0.5 shrink-0 text-[#a66b18]" />
            <p className="text-xs leading-relaxed text-[#76501c]">如果使用安卓手机或电脑 Chrome，请在浏览器菜单里选择 <strong className="font-bold">“安装应用”</strong>。</p>
          </div>
        </section>
      </div>

      <div className="mt-5 flex flex-col gap-2 rounded-2xl px-2 py-3 text-[11px] leading-relaxed text-muted sm:flex-row sm:items-center sm:justify-between">
        <span><strong className="font-semibold text-ink">Wordgrove</strong> · 5,481 个精选四六级词汇 · SM-2 间隔复习</span>
        <span>词汇数据：CozyLingo Open contributors 与 KyleBing · CC BY 4.0 / BSD-3-Clause</span>
      </div>
    </div>
  )
}
