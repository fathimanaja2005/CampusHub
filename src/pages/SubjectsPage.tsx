import { useState } from 'react'
import { useApp } from '../store/app-context'
import { assignmentStats, nextOpenTask } from '../lib/derive'
import { fmtDay, parseLocalISO } from '../lib/datetime'
import { Icon } from '../components/Icon'
import { SubjectFormModal } from '../components/SubjectFormModal'

export function SubjectsPage() {
  const { state } = useApp()
  const [adding, setAdding] = useState(false)

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Subjects</h1>
          <p className="page-sub">
            {state.subjects.length} subjects ·{' '}
            {state.subjects.reduce((sum, s) => sum + s.credits, 0)} credits this semester
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
          <Icon name="plus" size={15} />
          Add subject
        </button>
      </header>

      <SubjectFormModal
        open={adding}
        onClose={() => setAdding(false)}
        existingCodes={state.subjects.map((s) => s.code.toUpperCase())}
      />

      <div className="subject-list">
        {state.subjects.map((s) => {
          const stats = assignmentStats(state.tasks, s.id)
          const next = nextOpenTask(state.tasks, s.id, new Date())
          return (
            <a key={s.id} href={`#/subjects/${s.id}`} className="subject-card">
              <span className="subject-code" style={{ background: s.color }}>
                {s.code}
              </span>
              <span className="subject-main">
                <span className="subject-name">{s.name}</span>
                <span className="subject-meta">
                  <span>{s.faculty}</span>
                  <span>{s.credits} credits</span>
                  <span>{s.attendance}% attendance</span>
                  {next && (
                    <span>
                      Next: {next.title.length > 34 ? `${next.title.slice(0, 34)}…` : next.title} (
                      {fmtDay(parseLocalISO(next.dueAt))})
                    </span>
                  )}
                </span>
              </span>
              <span className="subject-aside">
                <span className="bar-head">
                  <span className="bar-label">Assignments</span>
                  <span className="bar-detail">
                    {stats.done}/{stats.total}
                  </span>
                </span>
                <span className="bar-track">
                  <span
                    className="bar-fill"
                    style={{ width: `${stats.pct}%`, background: s.color, display: 'block' }}
                  />
                </span>
              </span>
              <Icon name="chevron-right" size={16} className="subject-chevron" />
            </a>
          )
        })}
      </div>
    </>
  )
}
