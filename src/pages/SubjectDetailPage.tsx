import { useMemo, useState } from 'react'
import { useApp } from '../store/app-context'
import { useNow } from '../hooks/useNow'
import {
  assignmentStats,
  sessionsForDay,
  subjectOf,
  tasksForSubject,
} from '../lib/derive'
import {
  daysBetween,
  fmtDayLong,
  fmtTime,
  parseLocalISO,
  WEEKDAY_LABELS,
} from '../lib/datetime'
import { SESSION_KIND_LABEL } from '../types'
import { TaskRow } from '../components/TaskRow'
import { EmptyState } from '../components/EmptyState'
import { Modal } from '../components/Modal'
import { Icon } from '../components/Icon'
import { SubjectFormModal } from '../components/SubjectFormModal'

export function SubjectDetailPage({ subjectId }: { subjectId: string }) {
  const { state, deleteSubject, toast } = useApp()
  const now = useNow(60_000)
  const subject = subjectOf(state, subjectId)
  const [editing, setEditing] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  // Snapshot the cascade impact while the confirm dialog is open, so the
  // warning counts match exactly what deleteSubject will remove.
  const cascade = useMemo(() => {
    if (!subject) return null
    return {
      tasks: state.tasks.filter((t) => t.subjectId === subject.id).length,
      sessions: state.sessions.filter((s) => s.subjectId === subject.id).length,
      exams: state.exams.filter((e) => e.subjectId === subject.id).length,
    }
  }, [subject, state.tasks, state.sessions, state.exams, confirmingDelete])

  if (!subject) {
    return (
      <>
        <a href="#/subjects" className="section-link" style={{ display: 'inline-flex', marginBottom: 12 }}>
          ← All subjects
        </a>
        <EmptyState title="Subject not found" hint="This subject may have been removed from the semester plan." />
      </>
    )
  }

  function confirmDelete() {
    if (!subject) return
    const code = subject.code
    deleteSubject(subject.id)
    setConfirmingDelete(false)
    toast(`${code} deleted`)
  }

  const stats = assignmentStats(state.tasks, subject.id)
  const tasks = tasksForSubject(state.tasks, subject.id)
  const exams = state.exams
    .filter((e) => e.subjectId === subject.id)
    .sort((a, b) => parseLocalISO(a.dateAt).getTime() - parseLocalISO(b.dateAt).getTime())
  const week = [1, 2, 3, 4, 5].flatMap((day) =>
    sessionsForDay(state, day).map((s) => ({ ...s, dayLabel: WEEKDAY_LABELS[day] })),
  )

  return (
    <>
      <a href="#/subjects" className="section-link" style={{ display: 'inline-flex', marginBottom: 10 }}>
        ← All subjects
      </a>
      <header className="page-head">
        <div>
          <h1 className="page-title">{subject.name}</h1>
          <p className="page-sub">
            {subject.code} · {subject.faculty} · {subject.credits} credits
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={() => setEditing(true)}>
            <Icon name="pencil" size={14} />
            Edit
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmingDelete(true)}>
            <Icon name="trash" size={14} />
            Delete
          </button>
        </div>
      </header>

      <SubjectFormModal open={editing} onClose={() => setEditing(false)} editing={subject} existingCodes={[]} />

      <Modal
        open={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        title="Delete subject"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setConfirmingDelete(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger-solid" onClick={confirmDelete}>
              Delete permanently
            </button>
          </>
        }
      >
        <p style={{ fontSize: 14 }}>
          Delete <strong>{subject.code}</strong> — {subject.name}? This cannot be undone.
        </p>
        {cascade && (cascade.tasks > 0 || cascade.sessions > 0 || cascade.exams > 0) ? (
          <p className="note">
            Also permanently deletes{' '}
            {[
              cascade.tasks > 0 && `${cascade.tasks} task${cascade.tasks === 1 ? '' : 's'}`,
              cascade.sessions > 0 &&
                `${cascade.sessions} class session${cascade.sessions === 1 ? '' : 's'}`,
              cascade.exams > 0 && `${cascade.exams} exam${cascade.exams === 1 ? '' : 's'}`,
            ]
              .filter(Boolean)
              .join(', ')}{' '}
            attached to this subject.
          </p>
        ) : (
          <p className="note">No tasks, class sessions or exams are attached to this subject.</p>
        )}
      </Modal>

      <div className="detail-grid">
        <div style={{ display: 'grid', gap: 16 }}>
          <section className="card card-pad">
            <h2 className="section-title">Overview</h2>
            <dl className="fact-list" style={{ marginTop: 8 }}>
              <div className="fact-row">
                <dt>Faculty</dt>
                <dd>{subject.faculty}</dd>
              </div>
              <div className="fact-row">
                <dt>Credits</dt>
                <dd>{subject.credits}</dd>
              </div>
              <div className="fact-row">
                <dt>Attendance</dt>
                <dd>{subject.attendance}%</dd>
              </div>
              <div className="fact-row">
                <dt>Assignments completed</dt>
                <dd>
                  {stats.done} / {stats.total} ({stats.pct}%)
                </dd>
              </div>
            </dl>
            <div className="bar-track" style={{ marginTop: 10 }}>
              <div className="bar-fill" style={{ width: `${stats.pct}%`, background: subject.color }} />
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="section-title">Tasks</h2>
            {tasks.length === 0 ? (
              <div style={{ marginTop: 10 }}>
                <EmptyState title="No tasks for this subject yet" />
              </div>
            ) : (
              <div className="task-list" style={{ marginTop: 6 }}>
                {tasks.map((t) => (
                  <TaskRow key={t.id} task={t} now={now} showSubject={false} />
                ))}
              </div>
            )}
          </section>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <section className="card card-pad">
            <h2 className="section-title">Exams</h2>
            {exams.length === 0 ? (
              <p className="note">No exams scheduled for this subject.</p>
            ) : (
              <ul className="exam-list" style={{ marginTop: 10 }}>
                {exams.map((e) => {
                  const when = parseLocalISO(e.dateAt)
                  const d = daysBetween(now, when)
                  const pct = Math.round((e.unitsStudied / e.syllabusUnits) * 100)
                  return (
                    <li key={e.id}>
                      <div className="exam-head">
                        <span className="exam-title" style={{ fontSize: 13 }}>
                          {fmtDayLong(when)}
                        </span>
                        <span className={`countdown${d <= 2 ? ' soon' : d <= 7 ? ' near' : ''}`}>
                          {d <= 0 ? 'Done' : d === 1 ? 'Tomorrow' : `in ${d}d`}
                        </span>
                      </div>
                      <div className="exam-meta">
                        <span className="mono">{fmtTime(when)}</span>
                        <span>{e.venue}</span>
                      </div>
                      <div className="bar-track" style={{ marginTop: 8 }}>
                        <div className="bar-fill" style={{ width: `${pct}%`, background: subject.color }} />
                      </div>
                      <p className="prep-unit">
                        Preparation: {e.unitsStudied}/{e.syllabusUnits} units ({pct}%)
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="card card-pad">
            <h2 className="section-title">Weekly schedule</h2>
            <dl className="fact-list" style={{ marginTop: 8 }}>
              {week.map((s) => (
                <div className="fact-row" key={s.id}>
                  <dt>{s.dayLabel}</dt>
                  <dd>
                    <span className="mono">{s.start}–{s.end}</span> · {s.room} ·{' '}
                    {SESSION_KIND_LABEL[s.kind]}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </>
  )
}
