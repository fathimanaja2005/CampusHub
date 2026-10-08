import type { AppState, Task } from '../types'
import { PRIORITY_ORDER } from '../types'
import {
  addDays,
  fmtMonthDay,
  minutesOf,
  parseLocalISO,
  sameDay,
  startOfWeek,
} from './datetime'

export function subjectOf(state: AppState, id: string) {
  return state.subjects.find((s) => s.id === id)
}

export function isTaskOpen(t: Task): boolean {
  return t.status !== 'completed'
}

export function isTaskOverdue(t: Task, now: Date): boolean {
  return t.status !== 'completed' && parseLocalISO(t.dueAt).getTime() < now.getTime()
}

export interface TaskCounts {
  done: number
  total: number
  pct: number
}

export function assignmentStats(tasks: Task[], subjectId?: string): TaskCounts {
  const rel = tasks.filter(
    (t) => t.kind === 'assignment' && (subjectId === undefined || t.subjectId === subjectId),
  )
  const total = rel.length
  const done = rel.filter((t) => t.status === 'completed').length
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) }
}

/** Completed tasks bucketed into the last `weeks` ISO weeks (ending this week). */
export function weeklyCompletions(
  tasks: Task[],
  now: Date,
  weekStartsOn: 0 | 1,
  weeks = 8,
): { label: string; value: number }[] {
  const thisWeek = startOfWeek(now, weekStartsOn).getTime()
  const buckets = new Map<number, number>()
  for (let i = weeks - 1; i >= 0; i--) {
    buckets.set(thisWeek - i * 7 * 86_400_000, 0)
  }
  for (const t of tasks) {
    if (t.status !== 'completed' || !t.completedAt) continue
    const wk = startOfWeek(parseLocalISO(t.completedAt), weekStartsOn).getTime()
    if (buckets.has(wk)) buckets.set(wk, (buckets.get(wk) ?? 0) + 1)
  }
  return Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([ts, value]) => ({ label: fmtMonthDay(new Date(ts)), value }))
}

/** Open tasks due within the next `days` days, soonest first. */
export function dueWithin(tasks: Task[], now: Date, days: number): Task[] {
  const limit = addDays(now, days).getTime()
  return tasks
    .filter((t) => {
      if (t.status === 'completed') return false
      const due = parseLocalISO(t.dueAt).getTime()
      return due >= now.getTime() - 86_400_000 && due <= limit
    })
    .sort((a, b) => parseLocalISO(a.dueAt).getTime() - parseLocalISO(b.dueAt).getTime())
}

export function tasksForSubject(tasks: Task[], subjectId: string): Task[] {
  return tasks
    .filter((t) => t.subjectId === subjectId)
    .sort((a, b) => parseLocalISO(a.dueAt).getTime() - parseLocalISO(b.dueAt).getTime())
}

/** Earliest open task for a subject, or undefined. */
export function nextOpenTask(tasks: Task[], subjectId: string, now: Date): Task | undefined {
  return tasks
    .filter((t) => t.subjectId === subjectId && t.status !== 'completed')
    .sort((a, b) => parseLocalISO(a.dueAt).getTime() - parseLocalISO(b.dueAt).getTime())
    .find((t) => true)
}

export type TaskBucketKey = 'overdue' | 'today' | 'tomorrow' | 'this-week' | 'later' | 'completed'

export interface TaskBucket {
  key: TaskBucketKey
  label: string
  tasks: Task[]
}

const BUCKET_ORDER: TaskBucketKey[] = [
  'overdue',
  'today',
  'tomorrow',
  'this-week',
  'later',
  'completed',
]

const BUCKET_LABEL: Record<TaskBucketKey, string> = {
  overdue: 'Overdue',
  today: 'Today',
  tomorrow: 'Tomorrow',
  'this-week': 'This week',
  later: 'Later',
  completed: 'Completed',
}

/** Group tasks into due-date buckets, keeping a stable sort inside each. */
export function bucketize(tasks: Task[], now: Date): TaskBucket[] {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const tomorrow = today + 86_400_000
  const weekEnd = today + 7 * 86_400_000

  const buckets: Record<TaskBucketKey, Task[]> = {
    overdue: [],
    today: [],
    tomorrow: [],
    'this-week': [],
    later: [],
    completed: [],
  }

  for (const t of tasks) {
    if (t.status === 'completed') {
      buckets.completed.push(t)
      continue
    }
    const due = parseLocalISO(t.dueAt)
    const dueTs = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime()
    if (dueTs < today) buckets.overdue.push(t)
    else if (dueTs === today) buckets.today.push(t)
    else if (dueTs === tomorrow) buckets.tomorrow.push(t)
    else if (dueTs < weekEnd) buckets['this-week'].push(t)
    else buckets.later.push(t)
  }

  return BUCKET_ORDER.map((key) => ({ key, label: BUCKET_LABEL[key], tasks: buckets[key] })).filter(
    (b) => b.tasks.length > 0,
  )
}

export type TaskSortKey = 'due-asc' | 'due-desc' | 'priority' | 'subject'

export function sortTasks(
  tasks: Task[],
  key: TaskSortKey,
  subjectName: (id: string) => string,
): Task[] {
  const due = (t: Task) => parseLocalISO(t.dueAt).getTime()
  const out = [...tasks]
  switch (key) {
    case 'due-asc':
      out.sort((a, b) => due(a) - due(b))
      break
    case 'due-desc':
      out.sort((a, b) => due(b) - due(a))
      break
    case 'priority':
      out.sort(
        (a, b) =>
          PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || due(a) - due(b),
      )
      break
    case 'subject':
      out.sort(
        (a, b) =>
          subjectName(a.subjectId).localeCompare(subjectName(b.subjectId)) || due(a) - due(b),
      )
      break
  }
  return out
}

/** Sorted class sessions for a weekday (0–6). */
export function sessionsForDay(state: AppState, day: number) {
  return state.sessions
    .filter((s) => s.day === day)
    .sort((a, b) => minutesOf(a.start) - minutesOf(b.start))
}

export function sessionsOnDate(state: AppState, date: Date) {
  return sessionsForDay(state, date.getDay())
}

export function tasksOnDate(tasks: Task[], date: Date): Task[] {
  return tasks
    .filter((t) => sameDay(parseLocalISO(t.dueAt), date))
    .sort((a, b) => parseLocalISO(a.dueAt).getTime() - parseLocalISO(b.dueAt).getTime())
}

export function examsOnDate(exams: AppState['exams'], date: Date) {
  return exams.filter((e) => sameDay(parseLocalISO(e.dateAt), date))
}
