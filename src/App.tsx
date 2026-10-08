import { useEffect, type ReactNode } from 'react'
import { AppProvider, useApp } from './store/app-context'
import { useHashRoute } from './router'
import { AppShell } from './components/AppShell'
import { DashboardPage } from './pages/DashboardPage'
import { TasksPage } from './pages/TasksPage'
import { SubjectsPage } from './pages/SubjectsPage'
import { SubjectDetailPage } from './pages/SubjectDetailPage'
import { TimetablePage } from './pages/TimetablePage'
import { CalendarPage } from './pages/CalendarPage'
import { ExamsPage } from './pages/ExamsPage'
import { ProgressPage } from './pages/ProgressPage'
import { AnnouncementsPage } from './pages/AnnouncementsPage'
import { SettingsPage } from './pages/SettingsPage'
import { ForgotPasswordPage, SignInPage, SignUpPage } from './pages/auth'

const AUTH_ROUTES = ['/signin', '/signup', '/forgot-password']

const TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/tasks': 'Tasks',
  '/timetable': 'Timetable',
  '/calendar': 'Calendar',
  '/subjects': 'Subjects',
  '/exams': 'Exams',
  '/progress': 'Progress',
  '/announcements': 'Announcements',
  '/settings': 'Settings',
  '/signin': 'Sign in',
  '/signup': 'Create account',
  '/forgot-password': 'Reset password',
}

function pageFor(route: string): ReactNode {
  switch (route) {
    case '/':
      return <DashboardPage />
    case '/tasks':
      return <TasksPage />
    case '/timetable':
      return <TimetablePage />
    case '/calendar':
      return <CalendarPage />
    case '/subjects':
      return <SubjectsPage />
    case '/exams':
      return <ExamsPage />
    case '/progress':
      return <ProgressPage />
    case '/announcements':
      return <AnnouncementsPage />
    case '/settings':
      return <SettingsPage />
    default:
      if (route.startsWith('/subjects/')) {
        return <SubjectDetailPage subjectId={route.split('/')[2] ?? ''} />
      }
      return <DashboardPage />
  }
}

function Router() {
  const route = useHashRoute()
  const { user } = useApp()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  useEffect(() => {
    const label = TITLES[route] ?? (route.startsWith('/subjects/') ? 'Subject' : 'CampusHub')
    document.title = `${label} · CampusHub`
  }, [route])

  useEffect(() => {
    if (user && AUTH_ROUTES.includes(route)) {
      window.location.hash = '#/'
    }
  }, [user, route])

  if (!user) {
    if (route === '/signup') return <SignUpPage />
    if (route === '/forgot-password') return <ForgotPasswordPage />
    return <SignInPage />
  }

  return <AppShell route={route}>{pageFor(route)}</AppShell>
}

export default function App() {
  return (
    <AppProvider>
      <Router />
    </AppProvider>
  )
}
