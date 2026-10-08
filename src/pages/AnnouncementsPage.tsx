import { useMemo, useState } from 'react'
import { ANNOUNCEMENT_CATEGORY_LABEL } from '../types'
import { fmtDay, parseLocalISO } from '../lib/datetime'
import { useApp } from '../store/app-context'
import { EmptyState } from '../components/EmptyState'

export function AnnouncementsPage() {
  const { state, markAnnouncementRead, markAllAnnouncementsRead } = useApp()
  const [filter, setFilter] = useState<'all' | 'unread'>('all')
  const [openId, setOpenId] = useState<string | null>(null)

  const unread = state.announcements.filter((a) => !a.read).length

  const list = useMemo(() => {
    const sorted = [...state.announcements].sort(
      (a, b) => parseLocalISO(b.dateAt).getTime() - parseLocalISO(a.dateAt).getTime(),
    )
    return filter === 'unread' ? sorted.filter((a) => !a.read) : sorted
  }, [state.announcements, filter])

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Announcements</h1>
          <p className="page-sub">
            {unread > 0 ? `${unread} unread` : 'All caught up'} · exam, assignment, lab and
            department notices
          </p>
        </div>
        {unread > 0 && (
          <button type="button" className="btn" onClick={markAllAnnouncementsRead}>
            Mark all read
          </button>
        )}
      </header>

      <div className="filter-bar">
        <div className="seg" role="group" aria-label="Filter announcements">
          <button
            type="button"
            className="seg-btn"
            aria-pressed={filter === 'all'}
            onClick={() => setFilter('all')}
          >
            All ({state.announcements.length})
          </button>
          <button
            type="button"
            className="seg-btn"
            aria-pressed={filter === 'unread'}
            onClick={() => setFilter('unread')}
          >
            Unread ({unread})
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          hint="New exam, assignment, lab and department announcements will appear here."
        />
      ) : (
        <div className="ann-list">
          {list.map((a) => {
            const open = openId === a.id
            return (
              <article key={a.id} className={`ann-item${a.read ? ' read' : ''}`}>
                <button
                  type="button"
                  className="ann-head"
                  aria-expanded={open}
                  onClick={() => {
                    setOpenId(open ? null : a.id)
                    if (!a.read) markAnnouncementRead(a.id)
                  }}
                >
                  {a.read ? (
                    <span className="ann-unread-dot" style={{ background: 'var(--line-2)' }} aria-hidden="true" />
                  ) : (
                    <span className="ann-unread-dot" aria-label="Unread" />
                  )}
                  <span className="ann-title">{a.title}</span>
                </button>
                {open && <p className="ann-body">{a.body}</p>}
                <div className="ann-meta">
                  <span className="chip">{ANNOUNCEMENT_CATEGORY_LABEL[a.category]}</span>
                  <span className="meta-text mono">{fmtDay(parseLocalISO(a.dateAt))}</span>
                  <span className={a.read ? 'chip' : 'chip chip-todo'}>
                    {a.read ? 'Read' : 'Unread'}
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}
