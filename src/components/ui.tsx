import type { ReactNode } from 'react'
import { Check, X } from 'lucide-react'

interface ProgressRingProps {
  value: number
  size?: number
  stroke?: number
  label?: ReactNode
  sublabel?: string
  tone?: 'forest' | 'sun' | 'light'
  className?: string
}

export function ProgressRing({
  value,
  size = 108,
  stroke = 9,
  label,
  sublabel,
  tone = 'forest',
  className = '',
}: ProgressRingProps) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, value))
  const color =
    tone === 'sun' ? '#e7a94b' : tone === 'light' ? '#b9ddd2' : '#1f6f62'
  const track = tone === 'light' ? 'rgba(255,255,255,.16)' : tone === 'sun' ? '#f7edd9' : '#e3ebe6'

  return (
    <div
      className={`relative inline-grid shrink-0 place-items-center ${className}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${Math.round(clamped)} percent complete`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-none">
        <div>
          <div className="display-word text-[1.55rem] font-semibold">{label ?? Math.round(clamped)}</div>
          {sublabel && <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] opacity-60">{sublabel}</div>}
        </div>
      </div>
    </div>
  )
}

export function AppLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-forest text-white shadow-[0_7px_16px_rgba(31,111,98,.24)]">
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <path d="M9 22.5C10.2 13 15.3 8.7 24 8c-.5 8.7-4.7 14-13.5 15.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 25c2.7-5.7 6.5-9.3 11.2-11.3" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M9.5 18.5C7 18 5.8 16.5 5.5 14.5c2.4-.1 4.1.8 5 2.6" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!compact && (
        <span className="display-word text-[1.55rem] font-semibold tracking-[-0.03em] text-ink">
          Wordgrove
        </span>
      )}
    </div>
  )
}

export function SectionTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string
  title: string
  description?: string
}) {
  return (
    <div className="mb-6">
      {eyebrow && <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.18em] text-forest">{eyebrow}</p>}
      <h1 className="display-word text-balance text-[2.15rem] font-semibold leading-[1.06] text-ink sm:text-[2.65rem]">{title}</h1>
      {description && <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-muted">{description}</p>}
    </div>
  )
}

export function Toast({
  message,
  tone = 'default',
  onClose,
}: {
  message: string
  tone?: 'default' | 'success' | 'error'
  onClose: () => void
}) {
  const iconClass =
    tone === 'error'
      ? 'bg-coral-soft text-coral'
      : tone === 'success'
        ? 'bg-forest-soft text-forest'
        : 'bg-[#eef0ed] text-ink'
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex justify-center px-4 md:bottom-8" role="status" aria-live="polite">
      <div className="paper-card pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-3.5 py-2.5 shadow-float animate-fade-up">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${iconClass}`}>
          {tone === 'error' ? <X size={16} strokeWidth={2.5} /> : <Check size={16} strokeWidth={2.5} />}
        </span>
        <p className="text-sm font-semibold leading-snug text-ink">{message}</p>
        <button onClick={onClose} className="ml-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-black/5 hover:text-ink" aria-label="Dismiss notification">
          <X size={15} />
        </button>
      </div>
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? 'bg-forest' : 'bg-[#cdd6d1]'}`}
    >
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  )
}
