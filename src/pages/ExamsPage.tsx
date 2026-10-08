import { useApp } from '../store/app-context'
import { useNow } from '../hooks/useNow'
import { daysBetween, fmtDayLong, fmtTime, parseLocalISO } from '../lib/datetime'
import { subjectOf } from '../lib/derive'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'

export function ExamsPage() {
  const { state, updateExam } = useApp()
  const now = useNow(30_000)

  const exams = state.exams
    .filter((e) => parseLocalISO(e.dateAt).getTime() >= startOfToday(now).getTime())
    .sort((a, b) => parseLocalISO(a.dateAt).getTime() - parseLocalISO(b.dateAt).getTime())

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Exams</h1>
          <p className="page-sub">
            {exams.length > 0
              ? `Next exam in ${daysBetween(now, parseLocalISO(exams[0].dateAt))} days · track preparation below`
              : 'No upcoming exams'}
          </p>
        </div>
      </header>

      {exams.length === 0 ? (
        <EmptyState
          title="No exams scheduled"
          hint="Exam entries appear here once the mid-semester timetable is published."
        />
      ) : (
        <div className="exam-list">
          {exams.map((exam) => {
            const subject = subjectOf(state, exam.subjectId)
            const when = parseLocalISO(exam.dateAt)
            const d = daysBetween(now, when)
            const pct = Math.round((exam.unitsStudied / exam.syllabusUnits) * 100)
            const status =
              pct >= 75
                ? { label: 'On track', cls: 'chip chip-done' }
                : pct >= 40
                  ? { label: 'Getting there', cls: 'chip chip-medium' }
                  : { label: 'Behind', cls: 'chip chip-overdue' }
            return (
              <article key={exam.id} className="exam-card">
                <div className="exam-head">
                  <div>
                    <h2 className="exam-title">{exam.title}</h2>
                    <div className="exam-meta">
                      <span>{subject?.code}</span>
                      <span className="mono">
                        {fmtDayLong(when)} · {fmtTime(when)}
                      </span>
                      <span>Venue {exam.venue}</span>
                    </div>
                  </div>
                  <span className={`countdown${d <= 2 ? ' soon' : d <= 7 ? ' near' : ''}`}>
                    {d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : `in ${d} days`}
                  </span>
                </div>

                <div className="exam-prep">
                  <div className="prep-row">
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${pct}%`, background: 'var(--navy)' }} />
                    </div>
                    <span className="bar-detail">{pct}%</span>
                    <div className="prep-controls">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Mark one unit not yet studied for ${exam.title}`}
                        onClick={() => updateExam(exam.id, { unitsStudied: exam.unitsStudied - 1 })}
                        disabled={exam.unitsStudied === 0}
                      >
                        <Icon name="minus" size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Mark one more unit studied for ${exam.title}`}
                        onClick={() => updateExam(exam.id, { unitsStudied: exam.unitsStudied + 1 })}
                        disabled={exam.unitsStudied >= exam.syllabusUnits}
                      >
                        <Icon name="plus" size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="prep-row" style={{ justifyContent: 'space-between', marginTop: 6 }}>
                    <span className="prep-unit" style={{ marginTop: 0 }}>
                      {exam.unitsStudied} of {exam.syllabusUnits} syllabus units covered
                    </span>
                    <span className={status.cls}>{status.label}</span>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      <p className="note">
        Countdowns update live. Use +/− to log syllabus units as you cover them in revision.
      </p>
    </>
  )
}

function startOfToday(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}
