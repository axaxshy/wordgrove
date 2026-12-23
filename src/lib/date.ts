const DAY_MS = 86_400_000

export { DAY_MS }

export function startOfDay(value: number): number {
  const date = new Date(value)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

export function endOfDay(value: number): number {
  const date = new Date(value)
  date.setHours(23, 59, 59, 999)
  return date.getTime()
}

export function addCalendarDays(value: number, amount: number): number {
  const date = new Date(value)
  date.setDate(date.getDate() + amount)
  return date.getTime()
}

export function dateKey(value: number | string | Date = Date.now()): string {
  const date = typeof value === 'number' || typeof value === 'string' ? new Date(value) : value
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function recentDateKeys(count: number, now = Date.now()): string[] {
  return Array.from({ length: count }, (_, index) =>
    dateKey(addCalendarDays(startOfDay(now), index - (count - 1))),
  )
}

export function formatShortDate(value: number): string {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(value)
}

export function formatDue(value: number, now = Date.now()): string {
  const days = Math.round((startOfDay(value) - startOfDay(now)) / DAY_MS)
  if (days <= 0) return 'Due now'
  if (days === 1) return 'Tomorrow'
  return `In ${days} days`
}
