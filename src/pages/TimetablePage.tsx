import { useState } from 'react'
import { useApp } from '../store/app-context'
import { useNow } from '../hooks/useNow'
import { fmtDay, minutesOf, startOfWeek, WEEKDAY_LABELS } from '../lib/datetime'
import { sessionsForDay, subjectOf } from '../lib/derive'
import { SESSION_KIND_LABEL } from '../types'
import { EmptyState } from '../components/EmptyState'

const HOUR_START = 8
const HOUR_END = 18
const HOUR_PX = 56
const WEEKDAYS = [1, 2, 3, 4, 5]

export function TimetablePage() {
  const { state } = useApp()
  const now = useNow(60_000)
  const today = now.getDay()
  const [selected, setSelected] = useState(() => (today >= 1 && today <= 5 ? today : 1))
  const weekStart = startOfWeek(now, state.settings.weekStartsOn)
  const nowMin = now.getHours() * 60 + now.getMinutes()

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Timetable</h1>
          <p className="page-sub">Week of {fmtDay(weekStart)} · Monday to Friday</p>
        </div>
      </header>

      {/* Desktop week grid */}
      <div className="week-grid week-only" role="img" aria-label="Weekly class timetable, Monday to Friday">
        <div className="wg-corner" />
        {WEEKDAYS.map((d) => (
          <div key={d} className={`wg-day-head${d === today ? ' today' : ''}`}>
            {WEEKDAY_LABELS[d]}
          </div>
        ))}
        <div className="wg-hours" style={{ height: (HOUR_END - HOUR_START) * HOUR_PX }}>
          {Array.from({ length: HOUR_END - HOUR_START }, (_, i) => {
            const h = HOUR_START + i
            return (
              <span key={h} className="wg-hour" style={{ top: i * HOUR_PX }}>
                {String(h).padStart(2, '0')}:00
              </span>
            )
          })}
        </div>
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className={`wg-col${d === today ? ' today' : ''}`}
            style={{ height: (HOUR_END - HOUR_START) * HOUR_PX }}
          >
            {sessionsForDay(state, d).map((s) => {
              const subject = subjectOf(state, s.subjectId)
              const top = ((minutesOf(s.start) - HOUR_START * 60) / 60) * HOUR_PX
              const height = ((minutesOf(s.end) - minutesOf(s.start)) / 60) * HOUR_PX - 6
              const ongoing = d === today && minutesOf(s.start) <= nowMin && nowMin < minutesOf(s.end)
              return (
                <a
                  key={s.id}
                  href={`#/subjects/${s.subjectId}`}
                  className="wg-block"
                  style={{ top, height, borderLeftColor: subject?.color }}
                  title={`${subject?.name} · ${s.room}`}
                >
                  <div className="wg-block-title">
                    {subject?.shortName} {ongoing ? '· now' : ''}
                  </div>
                  <div className="wg-block-meta">
                    {s.start}–{s.end} · {s.room} · {SESSION_KIND_LABEL[s.kind]}
                  </div>
                </a>
              )
            })}
          </div>
        ))}
      </div>

      {/* Mobile day list */}
      <div className="list-only">
        <div className="day-tabs" role="group" aria-label="Choose weekday">
          {WEEKDAYS.map((d) => (
            <button
              key={d}
              type="button"
              className={`day-tab${selected === d ? ' active' : ''}`}
              aria-pressed={selected === d}
              onClick={() => setSelected(d)}
            >
              {WEEKDAY_LABELS[d]}
              {d === today && ' ·'}
            </button>
          ))}
        </div>

        <div className="session-list">
          {sessionsForDay(state, selected).length === 0 ? (
            <EmptyState title="No classes on this day" hint="Weekends are kept free for revision and assignments." />
          ) : (
            sessionsForDay(state, selected).map((s) => {
              const subject = subjectOf(state, s.subjectId)
              const ongoing =
                selected === today && minutesOf(s.start) <= nowMin && nowMin < minutesOf(s.end)
              return (
                <div key={s.id} className={`session-card${ongoing ? ' now' : ''}`} style={{ borderLeftColor: subject?.color }}>
                  <span className="session-time">
                    {s.start}
                    <br />
                    {s.end}
                  </span>
                  <span className="session-main">
                    <span className="session-name">
                      <a href={`#/subjects/${s.subjectId}`}>{subject?.name}</a>
                    </span>
                    <span className="session-room">
                      {s.room} · {SESSION_KIND_LABEL[s.kind]}
                    </span>
                  </span>
                  {ongoing && <span className="chip chip-done">Now</span>}
                </div>
              )
            })
          )}
        </div>
      </div>

      <p className="note">Classes repeat weekly. Tap a class to open its subject page.</p>
    </>
  )
}
