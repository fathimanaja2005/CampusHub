import { useApp } from '../store/app-context'
import { useNow } from '../hooks/useNow'
import { assignmentStats, weeklyCompletions } from '../lib/derive'
import { parseLocalISO } from '../lib/datetime'
import { BarList, LineChart } from '../components/charts'
import { EmptyState } from '../components/EmptyState'

export function ProgressPage() {
  const { state } = useApp()
  const now = useNow(60_000)
  const { tasks, subjects, exams, settings } = state

  const overall = assignmentStats(tasks)
  const completedTasks = tasks.filter((t) => t.status === 'completed').length
  const taskPct = tasks.length === 0 ? 0 : Math.round((completedTasks / tasks.length) * 100)
  const avgAttendance = Math.round(
    subjects.reduce((sum, s) => sum + s.attendance, 0) / Math.max(1, subjects.length),
  )
  const upcomingExams = exams
    .filter((e) => parseLocalISO(e.dateAt) >= now)
    .sort((a, b) => parseLocalISO(a.dateAt).getTime() - parseLocalISO(b.dateAt).getTime())

  const assignmentBars = subjects.map((s) => {
    const st = assignmentStats(tasks, s.id)
    return { label: `${s.code} · ${s.shortName}`, detail: `${st.done}/${st.total}`, value: st.pct, color: s.color }
  })
  const attendanceBars = subjects.map((s) => ({
    label: `${s.code} · ${s.shortName}`,
    detail: `${s.attendance}%`,
    value: s.attendance,
  }))
  const prepBars = upcomingExams.map((e) => {
    const s = subjects.find((x) => x.id === e.subjectId)
    return {
      label: `${s?.code ?? ''} ${s?.shortName ?? ''}`.trim(),
      detail: `${e.unitsStudied}/${e.syllabusUnits} units`,
      value: Math.round((e.unitsStudied / e.syllabusUnits) * 100),
    }
  })
  const weekly = weeklyCompletions(tasks, now, settings.weekStartsOn, 8)

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Progress</h1>
          <p className="page-sub">Where the semester stands — updated live from your tasks and exams</p>
        </div>
      </header>

      <div className="stat-grid" aria-label="Semester summary">
        <div className="stat">
          <span className="stat-num">{overall.pct}%</span>
          <span className="stat-label">Assignments completed</span>
          <span className="stat-sub">
            {overall.done} of {overall.total}
          </span>
        </div>
        <div className="stat">
          <span className="stat-num">{completedTasks}</span>
          <span className="stat-label">Tasks completed</span>
          <span className="stat-sub">{taskPct}% of all tasks</span>
        </div>
        <div className="stat">
          <span className="stat-num">{avgAttendance}%</span>
          <span className="stat-label">Average attendance</span>
          <span className="stat-sub">across {subjects.length} subjects</span>
        </div>
        <div className="stat">
          <span className="stat-num">{upcomingExams.length}</span>
          <span className="stat-label">Exams ahead</span>
          <span className="stat-sub">mid-semester round</span>
        </div>
      </div>

      <div className="two-col" style={{ marginTop: 20 }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <section className="card card-pad">
            <h2 className="section-title">Assignment completion by subject</h2>
            <p className="page-sub" style={{ marginBottom: 14 }}>
              Share of graded assignments submitted per course
            </p>
            <BarList data={assignmentBars} />
          </section>

          <section className="card card-pad">
            <h2 className="section-title">Tasks completed per week</h2>
            <p className="page-sub" style={{ marginBottom: 14 }}>
              Last 8 weeks — helps you see workload patterns before exams
            </p>
            <LineChart
              points={weekly}
              ariaLabel={`Tasks completed per week over the last 8 weeks, from ${weekly[0]?.label} to ${weekly[weekly.length - 1]?.label}, peak ${Math.max(...weekly.map((w) => w.value))} in one week`}
            />
          </section>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <section className="card card-pad">
            <h2 className="section-title">Exam preparation</h2>
            <p className="page-sub" style={{ marginBottom: 14 }}>
              Syllabus units covered for each upcoming exam
            </p>
            {prepBars.length === 0 ? (
              <EmptyState title="No upcoming exams" />
            ) : (
              <BarList data={prepBars} />
            )}
            <p className="note">Adjust units on the Exams page as you revise.</p>
          </section>

          <section className="card card-pad">
            <h2 className="section-title">Attendance by subject</h2>
            <p className="page-sub" style={{ marginBottom: 14 }}>
              Average {avgAttendance}% — most departments require 75% to sit exams
            </p>
            <BarList data={attendanceBars} />
          </section>
        </div>
      </div>
    </>
  )
}
