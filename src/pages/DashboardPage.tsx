import { useMemo, useState } from 'react'
import type { ClassSession, Exam, Subject, Task } from '../types'
import { PRIORITY_LABEL, SESSION_KIND_LABEL } from '../types'
import { SEMESTER } from '../data/seed'
import {
  daysBetween,
  fmtDay,
  fmtDayLong,
  fmtTime,
  greeting,
  isoDate,
  minutesOf,
  parseLocalISO,
  sameDay,
} from '../lib/datetime'
import {
  assignmentStats,
  dueWithin,
  sessionsOnDate,
  subjectOf,
} from '../lib/derive'
import { useApp } from '../store/app-context'
import { useNow } from '../hooks/useNow'
import { Checkbox, CheckboxLabel } from '../components/Checkbox'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { TaskFormModal } from '../components/TaskFormModal'
import { priorityChipClass } from '../components/TaskRow'

type Entry =
  | { type: 'session'; minutes: number; session: ClassSession; subject: Subject }
  | { type: 'task'; minutes: number; task: Task; subject: Subject }
  | { type: 'exam'; minutes: number; exam: Exam; subject: Subject }

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function countdownLabel(now: Date, dateAt: string): string {
  const d = daysBetween(now, parseLocalISO(dateAt))
  if (d <= 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  return `in ${d} days`
}

export function DashboardPage() {
  const { state, user, toggleTask } = useApp()
  const now = useNow(60_000)
  const [addOpen, setAddOpen] = useState(false)

  const firstName = (user?.name ?? 'Student').split(/\s+/)[0]

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = []
    for (const session of sessionsOnDate(state, now)) {
      const subject = subjectOf(state, session.subjectId)
      if (subject) list.push({ type: 'session', minutes: minutesOf(session.start), session, subject })
    }
    for (const task of state.tasks) {
      if (!sameDay(parseLocalISO(task.dueAt), now)) continue
      const subject = subjectOf(state, task.subjectId)
      if (subject) list.push({ type: 'task', minutes: minutesOf(task.dueAt.slice(11, 16)), task, subject })
    }
    for (const exam of state.exams) {
      if (!sameDay(parseLocalISO(exam.dateAt), now)) continue
      const subject = subjectOf(state, exam.subjectId)
      if (subject) list.push({ type: 'exam', minutes: minutesOf(exam.dateAt.slice(11, 16)), exam, subject })
    }
    return list.sort((a, b) => a.minutes - b.minutes)
  }, [state, now])

  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const markerIndex = entries.findIndex((e) => e.minutes > nowMinutes)

  const openToday = state.tasks.filter(
    (t) => t.status !== 'completed' && sameDay(parseLocalISO(t.dueAt), now),
  ).length
  const overdueCount = state.tasks.filter((t) => t.status !== 'completed' && parseLocalISO(t.dueAt) < now).length
  const classesToday = entries.filter((e) => e.type === 'session').length
  const nextClass = entries.find(
    (e): e is Extract<Entry, { type: 'session' }> =>
      e.type === 'session' && minutesOf(e.session.end) > nowMinutes,
  )
  const upcomingExams = state.exams
    .filter((e) => parseLocalISO(e.dateAt) >= now)
    .sort((a, b) => parseLocalISO(a.dateAt).getTime() - parseLocalISO(b.dateAt).getTime())
  const overall = assignmentStats(state.tasks)

  const weekTasks = dueWithin(state.tasks, now, 7)

  const statusLine = [
    openToday > 0 ? plural(openToday, 'task') + ' due today' : 'All tasks done today',
    classesToday > 0
      ? nextClass
        ? `next class at ${nextClass.session.start}`
        : 'classes done for today'
      : 'no classes today',
    upcomingExams[0]
      ? `${subjectOf(state, upcomingExams[0].subjectId)?.shortName ?? ''} exam ${countdownLabel(now, upcomingExams[0].dateAt).toLowerCase()}`
      : 'no exams scheduled',
  ].join(' · ')

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">
            {greeting(now.getHours())}, {firstName}
          </h1>
          <p className="page-sub">
            {fmtDayLong(now)} · {SEMESTER}
          </p>
          <p className="page-sub">{statusLine}</p>
        </div>
      </header>

      <div className="stat-grid" aria-label="Academic overview">
        <a href="#/tasks" className="stat">
          <span className={`stat-num${overdueCount > 0 ? ' is-danger' : ''}`}>{openToday}</span>
          <span className="stat-label">Tasks due today</span>
          <span className="stat-sub">
            {overdueCount > 0 ? `${overdueCount} overdue in total` : 'Nothing overdue'}
          </span>
        </a>
        <a href="#/timetable" className="stat">
          <span className="stat-num">{classesToday}</span>
          <span className="stat-label">Classes today</span>
          <span className="stat-sub">
            {classesToday > 0
              ? nextClass
                ? `Next at ${nextClass.session.start}`
                : 'All finished'
              : 'Free day'}
          </span>
        </a>
        <a href="#/exams" className="stat">
          <span className="stat-num">{upcomingExams.length}</span>
          <span className="stat-label">Exams ahead</span>
          <span className="stat-sub">
            {upcomingExams[0]
              ? `Next ${countdownLabel(now, upcomingExams[0].dateAt).toLowerCase()}`
              : 'None scheduled'}
          </span>
        </a>
        <a href="#/progress" className="stat">
          <span className="stat-num">{overall.pct}%</span>
          <span className="stat-label">Assignments completed</span>
          <span className="stat-sub">
            {overall.done} of {overall.total} this semester
          </span>
        </a>
      </div>

      <div className="dash-grid" style={{ marginTop: 20 }}>
        <section style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2 className="section-title">Today</h2>
            <button type="button" className="btn btn-sm" onClick={() => setAddOpen(true)}>
              <Icon name="plus" size={14} />
              Add task
            </button>
          </div>
          <div className="card card-pad">
            {entries.length === 0 ? (
              <EmptyState
                title="Nothing scheduled today"
                hint="No classes, tasks or exams fall on this day. Use the time to get ahead on upcoming deadlines."
              />
            ) : (
              <div className="timeline">
                {entries.map((entry, i) => {
                  const isPast =
                    entry.type === 'session'
                      ? minutesOf(entry.session.end) < nowMinutes
                      : entry.minutes < nowMinutes
                  const node = (
                    <div key={keyOf(entry)} className={`tl-item is-${entry.type}${isPast ? ' is-past' : ''}`}>
                      <span className="tl-time">{entryTime(entry)}</span>
                      <span className="tl-rail">
                        <span className="tl-dot" />
                      </span>
                      {entry.type === 'session' && <SessionCard entry={entry} now={now} />}
                      {entry.type === 'task' && (
                        <TaskCard task={entry.task} subject={entry.subject} onToggle={() => toggleTask(entry.task.id)} />
                      )}
                      {entry.type === 'exam' && <ExamCard entry={entry} />}
                    </div>
                  )
                  return (
                    <div key={keyOf(entry)} style={{ display: 'contents' }}>
                      {markerIndex === i && <NowMarker nowMinutes={nowMinutes} />}
                      {node}
                    </div>
                  )
                })}
                {markerIndex === -1 && entries.length > 0 && <NowMarker nowMinutes={nowMinutes} />}
              </div>
            )}
          </div>
        </section>

        <div>
          <section style={{ marginTop: 0 }}>
            <div className="section-head">
              <h2 className="section-title">Due in the next 7 days</h2>
              <a href="#/tasks" className="section-link">
                All tasks
                <Icon name="arrow-right" size={13} />
              </a>
            </div>
            <div className="card">
              {weekTasks.length === 0 ? (
                <div className="card-pad">
                  <EmptyState title="No deadlines this week" hint="Open tasks with due dates beyond next week still appear on the Tasks page." />
                </div>
              ) : (
                weekTasks.map((t) => (
                  <TaskLine key={t.id} task={t} now={now} />
                ))
              )}
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Upcoming exams</h2>
              <a href="#/exams" className="section-link">
                All exams
                <Icon name="arrow-right" size={13} />
              </a>
            </div>
            <div className="card card-pad">
              {upcomingExams.length === 0 ? (
                <EmptyState title="No exams scheduled" hint="Exam entries will appear here once the timetable is published." />
              ) : (
                <ul className="exam-list" style={{ gap: 10 }}>
                  {upcomingExams.slice(0, 3).map((exam) => {
                    const subject = subjectOf(state, exam.subjectId)
                    const when = parseLocalISO(exam.dateAt)
                    const d = daysBetween(now, when)
                    return (
                      <li key={exam.id} className="exam-head" style={{ display: 'block' }}>
                        <div className="exam-title" style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                          <span>{subject?.shortName ?? ''} — {subject?.name ?? ''}</span>
                          <span className={`countdown${d <= 2 ? ' soon' : d <= 7 ? ' near' : ''}`}>
                            {countdownLabel(now, exam.dateAt)}
                          </span>
                        </div>
                        <div className="exam-meta">
                          <span className="mono">{fmtDay(when)} · {fmtTime(when)}</span>
                          <span>{exam.venue}</span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>

      <TaskFormModal open={addOpen} onClose={() => setAddOpen(false)} subjects={state.subjects} defaultDate={isoDate(now)} />
    </>
  )
}

function keyOf(e: Entry): string {
  return e.type === 'session' ? `s-${e.session.id}` : e.type === 'task' ? `t-${e.task.id}` : `e-${e.exam.id}`
}

function entryTime(e: Entry): string {
  if (e.type === 'session') return e.session.start
  if (e.type === 'task') return e.task.dueAt.slice(11, 16)
  return e.exam.dateAt.slice(11, 16)
}

function NowMarker({ nowMinutes }: { nowMinutes: number }) {
  const h = Math.floor(nowMinutes / 60)
  const m = nowMinutes % 60
  return (
    <div className="tl-now" aria-hidden="true">
      <span className="tl-now-time">
        {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}
      </span>
      <span className="tl-now-line" />
      <span className="tl-now-text">Now</span>
    </div>
  )
}

function SessionCard({ entry, now }: { entry: Extract<Entry, { type: 'session' }>; now: Date }) {
  const { session, subject } = entry
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const ongoing = minutesOf(session.start) <= nowMin && nowMin < minutesOf(session.end)
  return (
    <div className={`tl-card${minutesOf(session.end) < nowMin ? ' dim' : ''}`}>
      <div className="tl-card-top">
        <a href={`#/subjects/${subject.id}`} className="tl-title">
          {subject.name}
        </a>
        {ongoing && <span className="chip chip-done">Now</span>}
      </div>
      <div className="tl-meta">
        <span className="tl-subject mono">{session.start}–{session.end}</span>
        <span className="tl-subject">{session.room}</span>
        <span className="chip">{SESSION_KIND_LABEL[session.kind]}</span>
      </div>
    </div>
  )
}

function TaskCard({
  task,
  subject,
  onToggle,
}: {
  task: Task
  subject: Subject
  onToggle(): void
}) {
  const done = task.status === 'completed'
  const cbId = `tl-${task.id}`
  return (
    <div className={`tl-card${done ? ' tl-done' : ''}`}>
      <div style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
        <Checkbox
          htmlId={cbId}
          checked={done}
          onToggle={onToggle}
          label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as completed`}
        />
        <CheckboxLabel htmlFor={cbId}>
          <span className="tl-title">{task.title}</span>
        </CheckboxLabel>
      </div>
      <div className="tl-meta">
        <span className="tl-subject">{subject.code}</span>
        <span className={priorityChipClass(task.priority)}>{PRIORITY_LABEL[task.priority]}</span>
        {done && <span className="chip chip-done">Done</span>}
      </div>
      {task.notes && <p className="task-notes">{task.notes}</p>}
    </div>
  )
}

function ExamCard({ entry }: { entry: Extract<Entry, { type: 'exam' }> }) {
  const { exam, subject } = entry
  return (
    <div className="tl-card">
      <div className="tl-card-top">
        <span className="tl-title">{exam.title}</span>
        <span className="chip chip-solid">Exam</span>
      </div>
      <div className="tl-meta">
        <span className="tl-subject mono">{exam.dateAt.slice(11, 16)}</span>
        <span className="tl-subject">{exam.venue}</span>
        <span className="tl-subject">{subject.code}</span>
      </div>
    </div>
  )
}

function TaskLine({ task, now }: { task: Task; now: Date }) {
  const { toggleTask } = useApp()
  const done = task.status === 'completed'
  const cbId = `dash-${task.id}`
  return (
    <div className="task-row">
      <Checkbox
        htmlId={cbId}
        checked={done}
        onToggle={() => toggleTask(task.id)}
        label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as completed`}
      />
      <div className="task-main">
        <CheckboxLabel htmlFor={cbId}>
          <span className={`task-title${done ? ' done' : ''}`}>{task.title}</span>
        </CheckboxLabel>
        <div className="task-meta">
          <span className="mono">
            {fmtDay(parseLocalISO(task.dueAt))} · {task.dueAt.slice(11, 16)}
          </span>
          <span className={priorityChipClass(task.priority)}>{PRIORITY_LABEL[task.priority]}</span>
        </div>
      </div>
    </div>
  )
}
