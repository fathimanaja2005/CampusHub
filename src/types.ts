export type Priority = 'high' | 'medium' | 'low'

export type TaskStatus = 'todo' | 'in-progress' | 'completed'

export type TaskKind = 'assignment' | 'lab' | 'reading' | 'revision' | 'project'

export type SessionKind = 'lecture' | 'lab' | 'tutorial'

export type AnnouncementCategory = 'exam' | 'assignment' | 'lab' | 'department'

export type ThemePreference = 'light' | 'dark' | 'system'

export interface Subject {
  id: string
  code: string
  name: string
  shortName: string
  faculty: string
  credits: number
  /** Muted, desaturated tone used only to identify the subject in charts/timetable. */
  color: string
  attendance: number
}

export interface Task {
  id: string
  title: string
  subjectId: string
  kind: TaskKind
  /** Local ISO datetime: YYYY-MM-DDTHH:mm */
  dueAt: string
  priority: Priority
  status: TaskStatus
  completedAt?: string
  notes?: string
}

export interface ClassSession {
  id: string
  subjectId: string
  /** 0 = Sunday … 6 = Saturday */
  day: number
  /** HH:mm, 24h */
  start: string
  end: string
  room: string
  kind: SessionKind
}

export interface Exam {
  id: string
  subjectId: string
  title: string
  dateAt: string
  venue: string
  syllabusUnits: number
  unitsStudied: number
}

export interface Announcement {
  id: string
  title: string
  body: string
  category: AnnouncementCategory
  dateAt: string
  read: boolean
}

export interface Settings {
  theme: ThemePreference
  weekStartsOn: 0 | 1
  notifyDeadlines: boolean
  notifyExams: boolean
  showWeekends: boolean
  profileVisible: boolean
  /** When false, the sign-in only lasts for the current browser tab session. */
  keepSignedIn: boolean
}

export interface AppState {
  subjects: Subject[]
  tasks: Task[]
  sessions: ClassSession[]
  exams: Exam[]
  announcements: Announcement[]
  settings: Settings
}

export interface Account {
  name: string
  email: string
  salt: string
  passwordHash: string
  createdAt: string
}

export const PRIORITY_ORDER: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
}

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const TASK_KIND_LABEL: Record<TaskKind, string> = {
  assignment: 'Assignment',
  lab: 'Lab',
  reading: 'Reading',
  revision: 'Revision',
  project: 'Project',
}

export const SESSION_KIND_LABEL: Record<SessionKind, string> = {
  lecture: 'Lecture',
  lab: 'Lab',
  tutorial: 'Tutorial',
}

export const ANNOUNCEMENT_CATEGORY_LABEL: Record<AnnouncementCategory, string> = {
  exam: 'Exams',
  assignment: 'Assignments',
  lab: 'Labs',
  department: 'Department',
}
