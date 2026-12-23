import { useRef, useState, type DragEvent } from 'react'
import {
  BookOpen,
  Check,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderOpen,
  Layers3,
  RotateCcw,
  Upload,
} from 'lucide-react'
import type { AppState, DeckId, Word } from '../types'
import type { ImportResult } from '../lib/importer'
import { deckCounts } from '../lib/study'
import { SectionTitle } from './ui'

interface DecksViewProps {
  state: AppState
  words: Word[]
  onSelectDeck: (deck: DeckId) => void
  onImport: (file: File) => Promise<ImportResult>
  onRestore: () => void
  onDownloadTemplate: (kind: 'csv' | 'json') => void
}

interface DeckMeta {
  id: DeckId
  name: string
  label: string
  description: string
  icon: typeof Layers3
  color: string
}

const BUILT_IN_DECKS: DeckMeta[] = [
  {
    id: 'all',
    name: '四六级核心词库',
    label: '全部单词',
    description: '四级和六级高频考试词汇的完整合集。',
    icon: Layers3,
    color: 'bg-forest-soft text-forest',
  },
  {
    id: 'cet4',
    name: '四级核心词库',
    label: '基础',
    description: '大学英语四级考试高频核心词汇。',
    icon: BookOpen,
    color: 'bg-sun-soft text-[#a66b18]',
  },
  {
    id: 'cet6',
    name: '六级核心词库',
    label: '进阶',
    description: '大学英语六级考试高频核心词汇。',
    icon: BookOpen,
    color: 'bg-lilac-soft text-lilac',
  },
]

export function DecksView({
  state,
  words,
  onSelectDeck,
  onImport,
  onRestore,
  onDownloadTemplate,
}: DecksViewProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [importing, setImporting] = useState(false)
  const [report, setReport] = useState<{ words: number; skipped: number; name: string } | null>(null)
  const [error, setError] = useState('')

  const handleFile = async (file?: File) => {
    if (!file) return
    setError('')
    setReport(null)
    setImporting(true)
    try {
      const result = await onImport(file)
      if (!result.words.length) {
        setError('没有找到有效单词。每一行都必须填写单词、音标、中文释义、词性和例句。')
        return
      }
      setReport({ words: result.words.length, skipped: result.skipped, name: file.name })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '无法导入这个文件。')
    } finally {
      setImporting(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    void handleFile(event.dataTransfer.files[0])
  }

  const customMeta: DeckMeta | null = state.customWords?.length
    ? {
        id: 'custom',
        name: state.customName || '自定义词库',
        label: '已导入',
        description: '保存在这台设备上的自定义词库，其他设备看不到。',
        icon: FolderOpen,
        color: 'bg-[#e8f0f4] text-[#416e83]',
      }
    : null

  const decks = [...BUILT_IN_DECKS, ...(customMeta ? [customMeta] : [])]

  return (
    <div className="animate-fade-up">
      <SectionTitle
        eyebrow="你的词库"
        title="选好词库，安心开始。"
        description="按自己的目标选择词库。每个单词的学习进度都会单独保存，切换词库不会丢失。"
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(340px,.8fr)]">
        <section className="space-y-3.5">
          {decks.map((deck) => {
            const Icon = deck.icon
            const counts = deckCounts(words, state, deck.id)
            const active = state.settings.activeDeck === deck.id
            const percent = counts.total ? Math.round((counts.studied / counts.total) * 100) : 0
            return (
              <button
                key={deck.id}
                type="button"
                onClick={() => onSelectDeck(deck.id)}
                className={`paper-card group w-full p-4 text-left transition duration-200 sm:p-5 ${
                  active ? 'border-forest/45 ring-2 ring-forest/12' : 'hover:-translate-y-0.5 hover:border-sage hover:shadow-float'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${deck.color}`}><Icon size={22} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bold text-ink">{deck.name}</h2>
                      <span className="rounded-full bg-black/[0.045] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-muted">{deck.label}</span>
                      {active && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-forest px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-white">
                          <Check size={10} strokeWidth={3} /> 正在使用
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{deck.description}</p>

                    <div className="mt-4 flex items-center gap-3">
                      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#e5eae6]">
                        <div className={`h-full rounded-full transition-all ${active ? 'bg-forest' : 'bg-sage'}`} style={{ width: `${percent}%` }} />
                      </div>
                      <span className="shrink-0 text-[11px] font-bold text-muted">{counts.studied.toLocaleString()} / {counts.total.toLocaleString()}</span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-muted">
                      <span>{counts.total.toLocaleString()} 个单词</span>
                      <span className="text-line">•</span>
                      <span>{counts.due > 0 ? `${counts.due} 个待复习` : '暂无待复习'}</span>
                      <span className="text-line">•</span>
                      <span>{Math.max(0, counts.total - counts.studied).toLocaleString()} 个未学</span>
                    </div>
                  </div>
                </div>
              </button>
            )
          })}

          {!customMeta && (
            <div className="rounded-[1.5rem] border border-dashed border-[#b9c8c2] bg-white/35 px-5 py-5">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-muted ring-1 ring-line"><FolderOpen size={19} /></span>
                <div>
                  <h3 className="font-bold text-ink">这里也可以放你的自定义词库</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">从旁边导入 JSON 或 CSV 文件，就会切换为新的词库；系统自带的四六级词库仍然保留。</p>
                </div>
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <section className="paper-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">使用自己的单词表</p>
                <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">导入词库</h2>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest-soft text-forest"><Upload size={19} /></span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              不用修改代码就能更换词库。文件只在这台设备上读取，不会上传到网络。
            </p>

            <input
              ref={inputRef}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="sr-only"
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => inputRef.current?.click()}
              onDragEnter={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragOver={(event) => event.preventDefault()}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={`mt-5 flex min-h-[146px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 text-center transition ${
                dragging ? 'border-forest bg-forest-soft' : 'border-[#b9c8c2] bg-[#fafaf5] hover:border-forest hover:bg-forest-soft/50'
              }`}
            >
              <span className="flex items-center gap-2 text-forest">
                <FileJson size={22} />
                <FileSpreadsheet size={22} />
              </span>
              <span className="mt-2 text-sm font-bold text-ink">{importing ? '正在读取文件…' : '把文件拖到这里，或点击选择'}</span>
              <span className="mt-1 text-xs text-muted">支持 JSON、CSV · 必填字段需要完整</span>
            </button>

            {error && (
              <div className="mt-4 rounded-xl bg-coral-soft px-3.5 py-3 text-xs font-semibold leading-relaxed text-[#954337]" role="alert">{error}</div>
            )}
            {report && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-forest-soft px-3.5 py-3 text-xs leading-relaxed text-forest-dark" role="status">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                <span>
                  <strong>{report.name}</strong> 已设为当前词库，共 {report.words.toLocaleString()} 个单词。
                  {report.skipped > 0 && ` 已跳过 ${report.skipped} 行信息不完整的记录。`}
                </span>
              </div>
            )}

            <div className="mt-5 border-t border-line pt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted">字段名</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {['单词', '音标', '中文释义', '词性', '英文例句', '例句翻译（可选）'].map((field) => (
                  <code key={field} className="rounded-md bg-[#f0f2ee] px-2 py-1 text-[10px] font-semibold text-ink">{field}</code>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => onDownloadTemplate('csv')} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-forest transition hover:bg-forest-soft">
                  <Download size={14} /> CSV 模板
                </button>
                <button onClick={() => onDownloadTemplate('json')} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-forest transition hover:bg-forest-soft">
                  <Download size={14} /> JSON 模板
                </button>
              </div>
            </div>
          </section>

          {state.customWords && (
            <section className="paper-card flex items-center gap-3 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#eef0ed] text-muted"><RotateCcw size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink">回到系统自带词库</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">恢复后会移除应用里保存的自定义文件，原有学习进度不受影响。</p>
              </div>
              <button onClick={onRestore} className="shrink-0 rounded-xl border border-line px-3 py-2 text-xs font-bold text-ink transition hover:border-sage hover:bg-white">恢复</button>
            </section>
          )}

          <div className="flex items-start gap-3 px-1 text-xs leading-relaxed text-muted">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sun-soft text-[#a66b18]"><Check size={13} strokeWidth={3} /></span>
            <p><strong className="font-bold text-ink">数据只保存在本机。</strong> 自定义词库、复习日期、经验和设置都只保存在当前浏览器中。</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
