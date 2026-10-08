import { useEffect, useState } from 'react'
import { APP_NAME } from '../data/seed'
import { fmtDay } from '../lib/datetime'
import { useApp } from '../store/app-context'
import { useNow } from '../hooks/useNow'
import { Icon, type IconName } from './Icon'
import { Modal } from './Modal'
import type { ReactNode } from 'react'

interface NavItem {
  to: string
  label: string
  icon: IconName
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: 'dashboard' },
  { to: '/tasks', label: 'Tasks', icon: 'tasks' },
  { to: '/timetable', label: 'Timetable', icon: 'clock' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/subjects', label: 'Subjects', icon: 'book' },
  { to: '/exams', label: 'Exams', icon: 'exam' },
  { to: '/progress', label: 'Progress', icon: 'chart' },
  { to: '/announcements', label: 'Announcements', icon: 'bell' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

const PRIMARY_MOBILE = ['/', '/tasks', '/timetable', '/calendar']

function isActive(route: string, to: string): boolean {
  if (to === '/') return route === '/'
  return route === to || route.startsWith(`${to}/`)
}

export function AppShell({ route, children }: { route: string; children: ReactNode }) {
  const { user, signOut, state } = useApp()
  const [moreOpen, setMoreOpen] = useState(false)
  const now = useNow(60_000)
  const unread = state.announcements.filter((a) => !a.read).length

  useEffect(() => {
    setMoreOpen(false)
  }, [route])

  const name = user?.name ?? 'Student'
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const navLink = (item: NavItem, badge?: number) => (
    <a
      key={item.to}
      href={`#${item.to}`}
      className={`nav-item${isActive(route, item.to) ? ' active' : ''}`}
      aria-current={isActive(route, item.to) ? 'page' : undefined}
    >
      <Icon name={item.icon} size={17} />
      <span>{item.label}</span>
      {badge ? <span className="nav-badge">{badge}</span> : null}
    </a>
  )

  const moreItems = NAV_ITEMS.filter(
    (n) => !PRIMARY_MOBILE.includes(n.to) && n.to !== '/settings',
  )

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside className="sidebar">
        <a href="#/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          <span className="brand-name">{APP_NAME}</span>
        </a>
        <nav aria-label="Main" className="sidebar-nav">
          <ul>
            {NAV_ITEMS.map((item) =>
              navLink(item, item.to === '/announcements' ? unread : undefined),
            )}
          </ul>
        </nav>
        <div className="sidebar-foot">
          <div className="user-block">
            <span className="avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="user-meta">
              <strong>{name}</strong>
              <span>{user?.email}</span>
            </span>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={signOut}>
            <Icon name="logout" size={15} />
            Sign out
          </button>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <a href="#/" className="brand">
            <span className="brand-mark" aria-hidden="true">
              C
            </span>
            <span className="brand-name">{APP_NAME}</span>
          </a>
          <span className="topbar-date">{fmtDay(now)}</span>
        </header>
        <main id="main" className="main-inner" key={route}>
          {children}
        </main>
      </div>

      <nav className="bottomnav" aria-label="Primary">
        {NAV_ITEMS.filter((n) => PRIMARY_MOBILE.includes(n.to)).map((item) =>
          navLink(item, item.to === '/announcements' ? unread : undefined),
        )}
        <button
          type="button"
          className={`nav-item${moreOpen ? ' active' : ''}`}
          onClick={() => setMoreOpen(true)}
          aria-expanded={moreOpen}
          aria-haspopup="dialog"
        >
          <Icon name="more" size={17} />
          <span>More</span>
          {unread > 0 ? <span className="nav-badge">{unread}</span> : null}
        </button>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="More sections">
        <nav aria-label="More sections">
          <ul className="more-list">
            {moreItems.map((item) => (
              <li key={item.to}>
                <a href={`#${item.to}`} className="more-link">
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {item.to === '/announcements' && unread > 0 ? (
                    <span className="nav-badge">{unread}</span>
                  ) : null}
                </a>
              </li>
            ))}
            <li>
              <a href="#/settings" className="more-link">
                <Icon name="settings" size={17} />
                <span>Settings</span>
              </a>
            </li>
            <li>
              <button type="button" className="more-link" onClick={signOut}>
                <Icon name="logout" size={17} />
                <span>Sign out</span>
              </button>
            </li>
          </ul>
        </nav>
      </Modal>
    </div>
  )
}
