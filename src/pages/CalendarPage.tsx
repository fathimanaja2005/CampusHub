import { useMemo, useState } from 'react'
import { useApp } from '../store/app-context'
import { useNow } from '../hooks/useNow'
import {
  addDays,
  addMonths,
  fmtDayLong,
  fmtMonth,
  isoDate,
  minutesOf,
  parseLocalISO,
  sameDay,
  startOfDay,
  startOfMonth,
  startOfWeek,
  WEEKDAY_LABELS,
} from '../lib/datetime'
import { examsOnDate, sessionsOnDate, subjectOf, tasksOnDate } from '../lib/derive'
import { PRIORITY_LABEL, SESSION_KIND_LABEL } from '../types'
import { Checkbox, CheckboxLabel } from '../components/Checkbox'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { TaskFormModal } from '../components/TaskFormModal'

interface Dot {
  kind: 'task' | 'project' | 'exam'
}

export function CalendarPage() {
  const { state, toggleTask } = useApp()
  const now = useNow(60_000)
  const { weekStartsOn, showWeekends } = state.settings

  const [viewMonth, setViewMonth] = useState(() => startOfMonth(new Date()))
  const [selected, setSelected] = useState(() => startOfDay(new Date()))
  const [addOpen, setAddOpen] = useState(false)

  const dowLabels = useMemo(() => {
    const days: number[] = []
    for (let i = 0; i < 7; i++) {
      const day = (weekStartsOn + i) % 7
      if (!showWeekends && (day === 0 || day === 6)) continue
      days.push(day)
    }
    return days
  }, [weekStartsOn, showWeekends])

  const cells = useMemo(() => {
    const gridStart = startOfWeek(startOfMonth(viewMonth), weekStartsOn)
    const out: Date[] = []
    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i)
      if (!showWeekends && (d.getDay() === 0 || d.getDay() === 6)) continue
      out.push(d)
    }
    return out
  }, [viewMonth, weekStartsOn, showWeekends])

  function cellInfo(d: Date) {
    const tasks = tasksOnDate(state.tasks, d)
    const exams = examsOnDate(state.exams, d)
    const classes = sessionsOnDate(state, d).length
    const dots: Dot[] = [
      ...tasks.map((t) => ({ kind: t.kind === 'project' ? ('project' as const) : ('task' as const) })),
      ...exams.map(() => ({ kind: 'exam' as const })),
    ]
    const parts = [
      `${classes} class${classes === 1 ? '' : 'es'}`,
      `${tasks.length} task${tasks.length === 1 ? '' : 's'}`,
      `${exams.length} exam${exams.length === 1 ? '' : 's'}`,
    ]
    return { tasks, exams, dots, label: `${fmtDayLong(d)} — ${parts.join(', ')}` }
  }

  function goToday() {
    setViewMonth(startOfMonth(now))
    setSelected(startOfDay(now))
  }

  // Selected-day details, chronological
  const daySessions = sessionsOnDate(state, selected)
  const dayTasks = tasksOnDate(state.tasks, selected)
  const dayExams = examsOnDate(state.exams, selected)
  const detailEmpty = daySessions.length === 0 && dayTasks.length === 0 && dayExams.length === 0

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Calendar</h1>
          <p className="page-sub">Classes, assignment deadlines, project milestones and exams</p>
        </div>
      </header>

      <div className="card card-pad">
        <div className="cal-toolbar">
          <button
            type="button"
            className="icon-btn"
            aria-label="Previous month"
            onClick={() => setViewMonth(addMonths(viewMonth, -1))}
          >
            <Icon name="chevron-left" size={16} />
          </button>
          <h2 className="cal-month">{fmtMonth(viewMonth)}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Next month"
            onClick={() => setViewMonth(addMonths(viewMonth, 1))}
          >
            <Icon name="chevron-right" size={16} />
          </button>
          <button type="button" className="btn btn-sm" onClick={goToday}>
            Today
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            style={{ marginLeft: 'auto' }}
            onClick={() => setAddOpen(true)}
          >
            <Icon name="plus" size={14} />
            Add task
          </button>
        </div>

        <div className="cal-wrap">
          <div className="cal-dow" style={{ gridTemplateColumns: `repeat(${dowLabels.length}, 1fr)` }}>
            {dowLabels.map((d) => (
              <span key={d}>{WEEKDAY_LABELS[d]}</span>
            ))}
          </div>
          <div className="cal-grid" style={{ gridTemplateColumns: `repeat(${dowLabels.length}, 1fr)` }}>
            {cells.map((d) => {
              const info = cellInfo(d)
              const outside = d.getMonth() !== viewMonth.getMonth()
              const shown = info.dots.slice(0, 4)
              const extra = info.dots.length - shown.length
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  className={[
                    'cal-cell',
                    outside ? 'outside' : '',
                    sameDay(d, selected) ? 'selected' : '',
                    sameDay(d, now) ? 'today' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setSelected(d)}
                  aria-pressed={sameDay(d, selected)}
                  aria-label={info.label}
                >
                  <span className="cal-day-num">{d.getDate()}</span>
                  <span className="cal-dots" aria-hidden="true">
                    {shown.map((dot, i) => (
                      <span key={i} className={`cal-dot dot-${dot.kind}`} />
                    ))}
                    {extra > 0 && <span className="cal-more">+{extra}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="cal-legend">
          <span>
            <span className="cal-dot dot-task" /> Task due
          </span>
          <span>
            <span className="cal-dot dot-project" /> Project deadline
          </span>
          <span>
            <span className="cal-dot dot-exam" /> Exam
          </span>
          <span>Class times are listed under each selected day.</span>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">{fmtDayLong(selected)}</h2>
          <button type="button" className="btn btn-sm" onClick={() => setAddOpen(true)}>
            <Icon name="plus" size={14} />
            Task on this day
          </button>
        </div>
        <div className="card card-pad">
          {detailEmpty ? (
            <EmptyState
              title="Nothing on this day"
              hint="No classes, tasks or exams are scheduled for the selected day."
            />
          ) : (
            <div className="day-events">
              {daySessions.map((s) => {
                const subject = subjectOf(state, s.subjectId)
                return (
                  <div key={s.id} className="day-event">
                    <span className="mono">
                      {s.start}–{s.end}
                    </span>
                    <div className="day-event-body">
                      <div className="day-event-title">
                        <a href={`#/subjects/${s.subjectId}`}>{subject?.name}</a>
                      </div>
                      <div className="task-meta">
                        <span>{s.room}</span>
                        <span className="chip">{SESSION_KIND_LABEL[s.kind]}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
              {dayTasks.map((t) => {
                const subject = subjectOf(state, t.subjectId)
                const done = t.status === 'completed'
                const cbId = `cal-${t.id}`
                return (
                  <div key={t.id} className="day-event">
                    <span className="mono">{t.dueAt.slice(11, 16)}</span>
                    <div className="day-event-body" style={{ display: 'flex', gap: 9 }}>
                      <Checkbox
                        htmlId={cbId}
                        checked={done}
                        onToggle={() => toggleTask(t.id)}
                        label={done ? `Mark “${t.title}” as not done` : `Mark “${t.title}” as completed`}
                      />
                      <CheckboxLabel htmlFor={cbId}>
                        <span className={`day-event-title${done ? ' done' : ''}`}>{t.title}</span>
                      </CheckboxLabel>
                    </div>
                    <div style={{ display: 'flex', gap: 5, flex: 'none' }}>
                      <span className={t.priority === 'high' ? 'chip chip-high' : t.priority === 'medium' ? 'chip chip-medium' : 'chip chip-low'}>
                        {PRIORITY_LABEL[t.priority]}
                      </span>
                    </div>
                  </div>
                )
              })}
              {dayExams.map((e) => {
                const subject = subjectOf(state, e.subjectId)
                return (
                  <div key={e.id} className="day-event">
                    <span className="mono">{e.dateAt.slice(11, 16)}</span>
                    <div className="day-event-body">
                      <div className="day-event-title">{e.title}</div>
                      <div className="task-meta">
                        <span>{subject?.code}</span>
                        <span>{e.venue}</span>
                        <span className="chip chip-solid">Exam</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <TaskFormModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        subjects={state.subjects}
        defaultDate={isoDate(selected)}
        defaultTime={String(Math.min(23, now.getHours() + 1)).padStart(2, '0') + ':00'}
      />
    </>
  )
}
