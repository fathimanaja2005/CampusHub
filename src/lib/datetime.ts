const pad = (n: number) => String(n).padStart(2, '0')

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function addDays(d: Date, n: number): Date {
  const out = new Date(d)
  out.setDate(out.getDate() + n)
  return out
}

export function addMinutes(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 60_000)
}

export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function isBefore(a: Date, b: Date): boolean {
  return a.getTime() < b.getTime()
}

/** Minutes since midnight for "HH:mm". */
export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + (m || 0)
}

/** Combine a day with an "HH:mm" time. */
export function atTime(day: Date, hhmm: string): Date {
  const mins = minutesOf(hhmm)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(mins / 60), mins % 60)
}

/** Local ISO "YYYY-MM-DDTHH:mm" (no timezone suffix; parse with parseLocalISO). */
export function toLocalISO(d: Date): string {
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}`
  )
}

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Parse "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm[:ss]" as *local* time. */
export function parseLocalISO(s: string): Date {
  const [datePart, timePart] = s.split('T')
  const [y, mo, d] = datePart.split('-').map(Number)
  if (timePart) {
    const [h, mi] = timePart.split(':').map(Number)
    return new Date(y, mo - 1, d, h, mi || 0)
  }
  return new Date(y, mo - 1, d)
}

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const dayLongFmt = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const monthFmt = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const monthDayFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

/** "Mon 7 Oct" */
export function fmtDay(d: Date): string {
  return dayFmt.format(d)
}

/** "Monday, 7 October 2026" */
export function fmtDayLong(d: Date): string {
  return dayLongFmt.format(d)
}

/** "October 2026" */
export function fmtMonth(d: Date): string {
  return monthFmt.format(d)
}

/** "7 Oct" */
export function fmtMonthDay(d: Date): string {
  return monthDayFmt.format(d)
}

/** "16:00" */
export function fmtTime(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "08:30–09:45" */
export function fmtTimeRange(a: Date, b: Date): string {
  return `${fmtTime(a)}–${fmtTime(b)}`
}

export function greeting(hour: number): string {
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function startOfWeek(d: Date, weekStartsOn: 0 | 1): Date {
  const day = d.getDay()
  const diff = (day - weekStartsOn + 7) % 7
  return startOfDay(addDays(d, -diff))
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86_400_000)
}

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]
