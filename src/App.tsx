import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  GraduationCap,
  Layers3,
  RefreshCw,
  Settings2,
  WifiOff,
} from 'lucide-react'
import type { DeckId, PracticeMode, Settings, Word } from './types'
import { loadBuiltInWords } from './lib/data'
import {
  CSV_TEMPLATE,
  JSON_TEMPLATE,
  parseVocabularyFile,
  type ImportResult,
} from './lib/importer'
import { resetStoredState, exportState, loadState, saveState } from './lib/storage'
import {
  adaptUpcomingChallenge,
  allAvailableWords,
  answerCurrentWord,
  createSession,
  exposeCurrentWord,
  journeyFor,
  nextSessionPreview,
  skipOptionalCurrent,
  wordsForDeck,
} from './lib/study'
import { HomeView } from './components/HomeView'
import { DecksView } from './components/DecksView'
import { StatsView } from './components/StatsView'
import { SettingsView } from './components/SettingsView'
import { SessionView } from './components/SessionView'
import { AppLogo, Toast } from './components/ui'

type Tab = 'study' | 'decks' | 'stats' | 'settings'

const NAV_ITEMS: Array<{ id: Tab; label: string; icon: typeof GraduationCap }> = [
  { id: 'study', label: '学习', icon: GraduationCap },
  { id: 'decks', label: '词库', icon: Layers3 },
  { id: 'stats', label: '统计', icon: BarChart3 },
  { id: 'settings', label: '设置', icon: Settings2 },
]

interface ToastState {
  message: string
  tone: 'default' | 'success' | 'error'
}

function downloadText(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function LoadingScreen({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="grid min-h-[100dvh] place-items-center px-5">
      <div className="paper-card w-full max-w-md p-8 text-center">
        <AppLogo />
        {error ? (
          <>
            <h1 className="display-word mt-6 text-2xl font-semibold text-ink">单词表没有成功打开。</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">{error} 请确认网站数据文件已完整部署，然后重试。</p>
            <button onClick={onRetry} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white">
              <RefreshCw size={16} /> 重试
            </button>
          </>
        ) : (
          <>
            <div className="mx-auto mt-8 h-2 w-40 overflow-hidden rounded-full bg-[#e5eae6]">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-forest" />
            </div>
            <p className="mt-4 text-sm font-semibold text-muted">正在打开你的单词库…</p>
          </>
        )}
      </div>
    </div>
  )
}

export default function App() {
  const [state, setState] = useState(loadState)
  const [words, setWords] = useState<Word[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [tab, setTab] = useState<Tab>('study')
  const [toast, setToast] = useState<ToastState | null>(null)
  const [offlineReady, setOfflineReady] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)

  const notify = useCallback(
    (message: string, tone: ToastState['tone'] = 'default') => setToast({ message, tone }),
    [],
  )

  useEffect(() => {
    let active = true
    setLoadError('')
    loadBuiltInWords()
      .then((loaded) => {
        if (active) setWords(loaded)
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : '无法加载本地单词文件。')
      })
    return () => {
      active = false
    }
  }, [loadAttempt])

  useEffect(() => {
    if (!saveState(state)) {
      notify('当前浏览器无法保存最新更改，存储空间可能已经满了。', 'error')
    }
  }, [state, notify])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
    let active = true
    navigator.serviceWorker.ready
      .then(() => {
        if (active) setOfflineReady(true)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  const navigate = (next: Tab) => {
    setTab(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startSession = (mode: PracticeMode) => {
    if (!words) return
    const pool = wordsForDeck(words, state)
    const session = createSession(state, pool, mode)
    if (!session) {
      notify('这个模式下暂时没有可练习的单词，可以调整每关新词数量或更换词库。', 'default')
      return
    }
    setState((current) => ({
      ...current,
      settings: { ...current.settings, defaultMode: mode },
      session,
    }))
    window.scrollTo({ top: 0 })
  }

  const startLesson = (lessonNumber: number) => {
    if (!words) return
    const pool = wordsForDeck(words, state)
    const session = createSession(state, pool, 'mixed', Date.now(), lessonNumber)
    if (!session) {
      notify('这一关暂时没有可学习的单词，可以调整每日计划或明天再来。', 'default')
      return
    }
    setState((current) => ({ ...current, session }))
    window.scrollTo({ top: 0 })
  }

  const gradeCurrent = (quality: number) => {
    if (!words) return
    setState((current) => {
      const item = current.session?.queue[0]
      if (!item) return current
      const pool = allAvailableWords(words, current)
      const word = pool.find((candidate) => candidate.id === item.wordId) ?? words.find((candidate) => candidate.id === item.wordId)
      return word ? adaptUpcomingChallenge(answerCurrentWord(current, word, quality), words) : current
    })
  }

  const introduceCurrent = () => {
    if (!words) return
    setState((current) => {
      const item = current.session?.queue[0]
      if (!item) return current
      const pool = allAvailableWords(words, current)
      const word = pool.find((candidate) => candidate.id === item.wordId) ?? words.find((candidate) => candidate.id === item.wordId)
      return word ? exposeCurrentWord(current, word) : current
    })
  }

  const skipCurrentChallenge = () => {
    setState((current) => skipOptionalCurrent(current))
  }

  const exitSession = () => {
    setState((current) => ({ ...current, session: null }))
  }

  const selectDeck = (deck: DeckId) => {
    if (deck === 'custom' && !state.customWords?.length) return
    setState((current) => ({
      ...current,
      settings: { ...current.settings, activeDeck: deck },
      session: null,
    }))
    const name = deck === 'custom' ? state.customName || '自定义词库' : deck === 'all' ? '四六级核心词库' : deck === 'cet4' ? '四级核心词库' : '六级核心词库'
    notify(`已切换为“${name}”。`, 'success')
  }

  const importDeck = async (file: File): Promise<ImportResult> => {
    if (file.size > 8 * 1024 * 1024) throw new Error('文件超过 8 MB，请拆分成更小的词库后再导入。')
    const result = parseVocabularyFile(file.name, await file.text())
    if (!result.words.length) return result

    const customName = file.name.replace(/\.(json|csv)$/i, '') || '自定义词库'
    const next = {
      ...state,
      customWords: result.words,
      customName,
      session: null,
      settings: { ...state.settings, activeDeck: 'custom' as DeckId },
    }
    if (!saveState(next)) {
      throw new Error('文件格式有效，但内容太大，浏览器本地空间无法保存。请换一个更小的文件。')
    }
    setState(next)
    return result
  }

  const restoreBuiltIn = () => {
    setState((current) => ({
      ...current,
      customWords: null,
      customName: '',
      session: null,
      settings: { ...current.settings, activeDeck: 'all' },
    }))
    notify('已移除自定义词库，并恢复使用系统自带词库。', 'success')
  }

  const updateSettings = (patch: Partial<Settings>) => {
    setState((current) => ({ ...current, settings: { ...current.settings, ...patch } }))
  }

  const resetProgress = () => {
    if (!window.confirm('要清空这台设备上的全部学习进度、复习日期、经验、自定义词库和设置吗？此操作无法撤销。')) return
    const fresh = resetStoredState()
    setState(fresh)
    setTab('study')
    notify('全部学习数据已清空。', 'success')
  }

  const allWords = words ?? []
  const hasActiveSession = Boolean(state.session)
  const nextLessonNumber = journeyFor(state).completedLessons + 1
  const canContinueLesson = nextSessionPreview(wordsForDeck(allWords, state), state).total > 0
  const currentNav = useMemo(() => NAV_ITEMS.find((item) => item.id === tab) ?? NAV_ITEMS[0], [tab])

  if (!words) return <LoadingScreen error={loadError} onRetry={() => setLoadAttempt((value) => value + 1)} />

  return (
    <div className="min-h-[100dvh] text-ink">
      {!hasActiveSession && (
        <>
          <aside className="fixed bottom-5 left-5 top-5 z-40 hidden w-[228px] flex-col rounded-[2rem] border border-white/70 bg-[#fbfaf5]/85 p-4 shadow-card backdrop-blur-xl min-[960px]:flex">
            <div className="px-2 pb-7 pt-2"><AppLogo /></div>
            <nav className="space-y-1.5" aria-label="主导航">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(item.id)}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-bold transition ${
                      active ? 'bg-forest text-white shadow-[0_8px_18px_rgba(31,111,98,.18)]' : 'text-muted hover:bg-white hover:text-ink'
                    }`}
                  >
                    <Icon size={19} strokeWidth={active ? 2.4 : 2} />
                    {item.label}
                    {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#f4c56f]" />}
                  </button>
                )
              })}
            </nav>

            <div className="mt-auto">
              <div className="rounded-[1.35rem] bg-[#eaf2ee] p-4">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.13em] text-forest">
                  <span className={`h-2 w-2 rounded-full ${online ? 'bg-forest' : 'bg-sun'}`} />
                  {online ? (offlineReady ? '离线已就绪' : '正在准备离线') : '当前离线使用'}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  默认保护隐私。你的学习记录、复习进度和连续天数只保存在当前浏览器。
                </p>
              </div>
              <p className="mt-4 text-center text-[10px] font-semibold tracking-wide text-[#8b9994]">Wordgrove · 版本 1.0</p>
            </div>
          </aside>

          <header className="safe-top sticky top-0 z-30 border-b border-white/60 bg-canvas/85 backdrop-blur-xl min-[960px]:hidden">
            <div className="mx-auto flex h-[68px] max-w-[1260px] items-center justify-between px-4 sm:px-6">
              <AppLogo />
              <div className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.1em] ${online ? 'bg-forest-soft text-forest' : 'bg-sun-soft text-[#96601a]'}`}>
                {online ? <span className="h-1.5 w-1.5 rounded-full bg-forest" /> : <WifiOff size={12} />}
                {online ? (offlineReady ? '离线已就绪' : '仅本机') : '离线中'}
              </div>
            </div>
          </header>
        </>
      )}

      <main
        className={
          hasActiveSession
            ? 'mx-auto min-h-[100dvh] w-full max-w-[1080px] px-4 py-4 sm:px-6 sm:py-7'
            : 'mx-auto max-w-[1280px] px-4 pb-28 pt-6 sm:px-6 sm:pt-8 min-[960px]:ml-[260px] min-[960px]:max-w-[calc(1280px+260px)] min-[960px]:px-8 min-[960px]:pb-12 min-[960px]:pt-9 min-[1240px]:mr-auto min-[1240px]:ml-[calc(50%-390px)]'
        }
      >
        {hasActiveSession ? (
          <SessionView
            state={state}
            words={allWords}
            onGrade={gradeCurrent}
            onExit={exitSession}
            onIntro={introduceCurrent}
            onSkipChallenge={skipCurrentChallenge}
            onNextLesson={() => startLesson(nextLessonNumber)}
            canContinueLesson={canContinueLesson}
            notify={notify}
          />
        ) : (
          <>
            {tab === 'study' && <HomeView state={state} words={allWords} onStart={startSession} onStartLesson={startLesson} onNavigate={navigate} />}
            {tab === 'decks' && (
              <DecksView
                state={state}
                words={allWords}
                onSelectDeck={selectDeck}
                onImport={importDeck}
                onRestore={restoreBuiltIn}
                onDownloadTemplate={(kind) =>
                  downloadText(
                    kind === 'csv' ? 'wordgrove-template.csv' : 'wordgrove-template.json',
                    kind === 'csv' ? CSV_TEMPLATE : JSON_TEMPLATE,
                    kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8',
                  )
                }
              />
            )}
            {tab === 'stats' && <StatsView state={state} words={allWords} />}
            {tab === 'settings' && (
              <SettingsView
                state={state}
                offlineReady={offlineReady}
                onUpdate={updateSettings}
                onExport={() => {
                  downloadText(`wordgrove-backup-${new Date().toISOString().slice(0, 10)}.json`, exportState(state), 'application/json;charset=utf-8')
                  notify('学习备份已下载到本机。', 'success')
                }}
                onReset={resetProgress}
                onNavigateDecks={() => navigate('decks')}
              />
            )}
          </>
        )}
      </main>

      {!hasActiveSession && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-50 mx-auto min-[960px]:hidden" aria-label="底部导航">
          <div className="grid grid-cols-4 border-t-2 border-line bg-white px-2 pb-1 pt-2 shadow-[0_-4px_0_rgba(32,52,46,.05)]">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl text-[10px] font-extrabold transition ${
                    active ? 'scale-[1.04] bg-forest-soft text-forest-dark' : 'text-muted hover:bg-black/[0.025] hover:text-ink'
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.5 : 2.1} />
                  {item.label}
                </button>
              )
            })}
          </div>
        </nav>
      )}

      {toast && <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />}

      <span className="sr-only" aria-live="polite">{currentNav.label}</span>
    </div>
  )
}
