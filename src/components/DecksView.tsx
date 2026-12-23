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
    name: 'CET Core Complete',
    label: 'All words',
    description: 'The full high-frequency exam set, combining both levels.',
    icon: Layers3,
    color: 'bg-forest-soft text-forest',
  },
  {
    id: 'cet4',
    name: 'CET-4 Core',
    label: 'Foundation',
    description: 'High-frequency College English Test Band 4 vocabulary.',
    icon: BookOpen,
    color: 'bg-sun-soft text-[#a66b18]',
  },
  {
    id: 'cet6',
    name: 'CET-6 Core',
    label: 'Advanced',
    description: 'Higher-level College English Test Band 6 vocabulary.',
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
        setError('No valid words found. Every row needs word, phonetic, meaning, part of speech, and example.')
        return
      }
      setReport({ words: result.words.length, skipped: result.skipped, name: file.name })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The file could not be imported.')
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
        name: state.customName || 'Custom deck',
        label: 'Imported',
        description: 'Your local vocabulary file. Only you can see it on this device.',
        icon: FolderOpen,
        color: 'bg-[#e8f0f4] text-[#416e83]',
      }
    : null

  const decks = [...BUILT_IN_DECKS, ...(customMeta ? [customMeta] : [])]

  return (
    <div className="animate-fade-up">
      <SectionTitle
        eyebrow="Your library"
        title="Pick a deck, settle in."
        description="Choose the word set that fits your goal. Progress is remembered for every word, so switching decks never loses your place."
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
                          <Check size={10} strokeWidth={3} /> Active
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
                      <span>{counts.total.toLocaleString()} words</span>
                      <span className="text-line">•</span>
                      <span>{counts.due > 0 ? `${counts.due} due now` : 'Nothing due'}</span>
                      <span className="text-line">•</span>
                      <span>{Math.max(0, counts.total - counts.studied).toLocaleString()} unseen</span>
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
                  <h3 className="font-bold text-ink">Your own deck can live here</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">Import a JSON or CSV file in the panel beside this list. It replaces the active word set, while built-in decks stay available.</p>
                </div>
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <section className="paper-card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest">Bring your own words</p>
                <h2 className="display-word mt-1 text-[1.65rem] font-semibold text-ink">Import a deck</h2>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-forest-soft text-forest"><Upload size={19} /></span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Swap the word list without touching code. Files are read on this device and never uploaded.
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
              <span className="mt-2 text-sm font-bold text-ink">{importing ? 'Reading your file…' : 'Drop a file, or browse'}</span>
              <span className="mt-1 text-xs text-muted">JSON or CSV · required fields must be complete</span>
            </button>

            {error && (
              <div className="mt-4 rounded-xl bg-coral-soft px-3.5 py-3 text-xs font-semibold leading-relaxed text-[#954337]" role="alert">{error}</div>
            )}
            {report && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-forest-soft px-3.5 py-3 text-xs leading-relaxed text-forest-dark" role="status">
                <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
                <span>
                  <strong>{report.name}</strong> is now your active deck with {report.words.toLocaleString()} words.
                  {report.skipped > 0 && ` ${report.skipped} incomplete row${report.skipped === 1 ? ' was' : 's were'} skipped.`}
                </span>
              </div>
            )}

            <div className="mt-5 border-t border-line pt-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted">Fields</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {['word', 'phonetic', 'meaning', 'part of speech', 'example'].map((field) => (
                  <code key={field} className="rounded-md bg-[#f0f2ee] px-2 py-1 text-[10px] font-semibold text-ink">{field}</code>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => onDownloadTemplate('csv')} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-forest transition hover:bg-forest-soft">
                  <Download size={14} /> CSV template
                </button>
                <button onClick={() => onDownloadTemplate('json')} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-forest transition hover:bg-forest-soft">
                  <Download size={14} /> JSON template
                </button>
              </div>
            </div>
          </section>

          {state.customWords && (
            <section className="paper-card flex items-center gap-3 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#eef0ed] text-muted"><RotateCcw size={18} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink">Back to the built-in library</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">Keep this custom file saved, or remove it from the app.</p>
              </div>
              <button onClick={onRestore} className="shrink-0 rounded-xl border border-line px-3 py-2 text-xs font-bold text-ink transition hover:border-sage hover:bg-white">Restore</button>
            </section>
          )}

          <div className="flex items-start gap-3 px-1 text-xs leading-relaxed text-muted">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sun-soft text-[#a66b18]"><Check size={13} strokeWidth={3} /></span>
            <p><strong className="font-bold text-ink">Local by design.</strong> Imported decks, review dates, XP, and settings are stored only in this browser.</p>
          </div>
        </aside>
      </div>
    </div>
  )
}
