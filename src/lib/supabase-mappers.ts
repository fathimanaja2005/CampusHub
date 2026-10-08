/**
 * Mappers between Supabase rows (src/lib/supabase-types.ts, snake_case DB
 * columns) and the application models (src/types.ts, camelCase).
 *
 * Conventions
 * -----------
 * * Wall-clock scheduling keeps the app's local-time semantics. The DB stores
 *   `date` + `time` columns; the app speaks "YYYY-MM-DDTHH:mm" naive-local
 *   strings (see src/lib/datetime.ts). Both directions are lossless here.
 * * True instants (task completion, announcement publish/read) are timestamptz
 *   in the DB and arrive as UTC ISO strings. They are converted to the app's
 *   naive-local string format on the way in (Date → toLocalISO) and back to
 *   ISO-UTC on the way out via parseLocalISO.
 * * `announcements.read` does not exist in the DB: it is derived from the
 *   user's rows in `announcement_reads` (readIds set → read: true).
 * * Subject ids: the app id IS the DB uuid (`row.id`), so tasks' `subject_id`
 *   joins against app subjects directly. `legacy_id` exists purely for the
 *   one-time localStorage migration and SQL seeding.
 * * Insert mappers stamp `user_id` themselves from the session where needed,
 *   so call sites don't have to remember.
 */
import type {
  Announcement,
  AppState,
  ClassSession,
  Exam,
  Settings,
  Subject,
  Task,
} from '../types'
import { parseLocalISO, toLocalISO } from './datetime'
import type {
  DbAnnouncement,
  DbAnnouncementInsertShape,
  DbAnnouncementRead,
  DbClassSession,
  DbClassSessionInsertShape,
  DbClassSessionUpdateShape,
  DbExam,
  DbExamInsertShape,
  DbExamUpdateShape,
  DbProfile,
  DbProfileUpdateShape,
  DbSubject,
  DbSubjectInsertShape,
  DbSubjectUpdateShape,
  DbTask,
  DbTaskInsertShape,
  DbTaskUpdateShape,
} from './supabase-types'

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** "08:30" or "08:30:55" → "08:30" (DB time may arrive with seconds). */
function shortTime(t: string): string {
  return t.slice(0, 5)
}

/** "2026-10-08" + "16:00" → "2026-10-08T16:00" (the app's dueAt format). */
function naiveLocal(date: string, time: string): string {
  return `${date}T${shortTime(time)}`
}

/** Naive-local app string → UTC ISO instant for a timestamptz column. */
export function naiveToInstant(local: string): string {
  return parseLocalISO(local).toISOString()
}

/** timestamptz instant from the DB → the app's naive-local string. */
export function instantToNaive(iso: string): string {
  return toLocalISO(new Date(iso))
}

/** Split the app's dueAt/dateAt into the DB's date + time columns. */
export function splitNaive(iso: string): { date: string; time: string } {
  const [date, time] = iso.split('T')
  return { date, time: time ? shortTime(time) : '17:00' }
}

// ---------------------------------------------------------------------------
// Subjects
// ---------------------------------------------------------------------------

export function subjectToApp(row: DbSubject): Subject {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    shortName: row.short_name,
    faculty: row.faculty,
    credits: row.credits,
    color: row.color,
    attendance: row.attendance,
  }
}

export function subjectFromApp(subject: Subject, userId: string): DbSubjectInsertShape {
  return {
    user_id: userId,
    code: subject.code,
    name: subject.name,
    short_name: subject.shortName,
    faculty: subject.faculty,
    credits: subject.credits,
    color: subject.color,
    attendance: subject.attendance,
    legacy_id: subject.id,
  }
}

export function subjectUpdateFromApp(patch: Partial<Subject>): DbSubjectUpdateShape {
  const out: DbSubjectUpdateShape = {}
  if (patch.code !== undefined) out.code = patch.code
  if (patch.name !== undefined) out.name = patch.name
  if (patch.shortName !== undefined) out.short_name = patch.shortName
  if (patch.faculty !== undefined) out.faculty = patch.faculty
  if (patch.credits !== undefined) out.credits = patch.credits
  if (patch.color !== undefined) out.color = patch.color
  if (patch.attendance !== undefined) out.attendance = patch.attendance
  return out
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export function taskToApp(row: DbTask): Task {
  return {
    id: row.id,
    title: row.title,
    subjectId: row.subject_id,
    kind: row.kind,
    dueAt: naiveLocal(row.due_date, row.due_time),
    priority: row.priority,
    status: row.status,
    completedAt: row.completed_at ? instantToNaive(row.completed_at) : undefined,
    notes: row.notes ?? undefined,
  }
}

export function taskFromApp(task: Task, userId: string, subjectDbId: string): DbTaskInsertShape {
  const { date, time } = splitNaive(task.dueAt)
  return {
    user_id: userId,
    subject_id: subjectDbId,
    title: task.title,
    kind: task.kind,
    priority: task.priority,
    status: task.status,
    due_date: date,
    due_time: time,
    completed_at: task.completedAt ? naiveToInstant(task.completedAt) : null,
    notes: task.notes ?? null,
  }
}

export function taskUpdateFromApp(patch: Partial<Task>, subjectId?: string): DbTaskUpdateShape {
  const out: DbTaskUpdateShape = {}
  if (patch.title !== undefined) out.title = patch.title
  if (patch.kind !== undefined) out.kind = patch.kind
  if (patch.priority !== undefined) out.priority = patch.priority
  if (patch.status !== undefined) out.status = patch.status
  if (patch.notes !== undefined) out.notes = patch.notes ?? null
  if (patch.dueAt !== undefined) {
    const { date, time } = splitNaive(patch.dueAt)
    out.due_date = date
    out.due_time = time
  }
  if (patch.completedAt !== undefined) {
    out.completed_at = patch.completedAt ? naiveToInstant(patch.completedAt) : null
  }
  if (subjectId !== undefined) out.subject_id = subjectId
  return out
}

// ---------------------------------------------------------------------------
// Class sessions
// ---------------------------------------------------------------------------

export function sessionToApp(row: DbClassSession): ClassSession {
  return {
    id: row.id,
    subjectId: row.subject_id,
    day: row.day_of_week,
    start: shortTime(row.start_time),
    end: shortTime(row.end_time),
    room: row.room,
    kind: row.kind,
  }
}

export function sessionFromApp(
  session: ClassSession,
  userId: string,
  subjectDbId: string,
): DbClassSessionInsertShape {
  return {
    user_id: userId,
    subject_id: subjectDbId,
    day_of_week: session.day,
    start_time: session.start,
    end_time: session.end,
    room: session.room,
    kind: session.kind,
  }
}

export function sessionUpdateFromApp(
  patch: Partial<ClassSession>,
  subjectId?: string,
): DbClassSessionUpdateShape {
  const out: DbClassSessionUpdateShape = {}
  if (patch.day !== undefined) out.day_of_week = patch.day
  if (patch.start !== undefined) out.start_time = patch.start
  if (patch.end !== undefined) out.end_time = patch.end
  if (patch.room !== undefined) out.room = patch.room
  if (patch.kind !== undefined) out.kind = patch.kind
  if (subjectId !== undefined) out.subject_id = subjectId
  return out
}

// ---------------------------------------------------------------------------
// Exams
// ---------------------------------------------------------------------------

export function examToApp(row: DbExam): Exam {
  return {
    id: row.id,
    subjectId: row.subject_id,
    title: row.title,
    dateAt: naiveLocal(row.exam_date, row.exam_time),
    venue: row.venue,
    syllabusUnits: row.syllabus_units,
    unitsStudied: row.units_studied,
  }
}

export function examFromApp(exam: Exam, userId: string, subjectDbId: string): DbExamInsertShape {
  const { date, time } = splitNaive(exam.dateAt)
  return {
    user_id: userId,
    subject_id: subjectDbId,
    title: exam.title,
    exam_date: date,
    exam_time: time,
    venue: exam.venue,
    syllabus_units: exam.syllabusUnits,
    units_studied: exam.unitsStudied,
  }
}

export function examUpdateFromApp(patch: Partial<Exam>, subjectId?: string): DbExamUpdateShape {
  const out: DbExamUpdateShape = {}
  if (patch.title !== undefined) out.title = patch.title
  if (patch.venue !== undefined) out.venue = patch.venue
  if (patch.syllabusUnits !== undefined) out.syllabus_units = patch.syllabusUnits
  if (patch.unitsStudied !== undefined) out.units_studied = patch.unitsStudied
  if (patch.dateAt !== undefined) {
    const { date, time } = splitNaive(patch.dateAt)
    out.exam_date = date
    out.exam_time = time
  }
  if (subjectId !== undefined) out.subject_id = subjectId
  return out
}

// ---------------------------------------------------------------------------
// Announcements (shared content) + per-user reads
// ---------------------------------------------------------------------------

export function announcementToApp(row: DbAnnouncement, readIds: ReadonlySet<string>): Announcement {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: row.category,
    dateAt: instantToNaive(row.published_at),
    read: readIds.has(row.id),
  }
}

export function announcementInsertFromApp(
  a: Omit<Announcement, 'id' | 'read'>,
): DbAnnouncementInsertShape {
  return {
    title: a.title,
    body: a.body,
    category: a.category,
    published_at: naiveToInstant(a.dateAt),
  }
}

export function readsToReadIds(rows: DbAnnouncementRead[]): Set<string> {
  return new Set(rows.map((r) => r.announcement_id))
}

// ---------------------------------------------------------------------------
// Profile ↔ PublicUser / Settings
// ---------------------------------------------------------------------------

/**
 * The account shape the app works with (PublicUser in app-context.tsx, which
 * is { name, email }), plus the settings half of the profile row.
 */
export function profileToUserAndSettings(row: DbProfile): {
  user: { name: string; email: string }
  settings: Settings
} {
  return {
    user: { name: row.full_name, email: row.email ?? '' },
    settings: {
      theme: row.theme,
      weekStartsOn: row.week_starts_on,
      notifyDeadlines: row.notify_deadlines,
      notifyExams: row.notify_exams,
      showWeekends: row.show_weekends,
      profileVisible: row.profile_visible,
      // keepSignedIn is a client-only session-storage concern; never from DB.
      keepSignedIn: true,
    },
  }
}

export function settingsUpdateFromApp(patch: Partial<Settings>): DbProfileUpdateShape {
  const out: DbProfileUpdateShape = {}
  if (patch.theme !== undefined) out.theme = patch.theme
  if (patch.weekStartsOn !== undefined) out.week_starts_on = patch.weekStartsOn
  if (patch.notifyDeadlines !== undefined) out.notify_deadlines = patch.notifyDeadlines
  if (patch.notifyExams !== undefined) out.notify_exams = patch.notifyExams
  if (patch.showWeekends !== undefined) out.show_weekends = patch.showWeekends
  if (patch.profileVisible !== undefined) out.profile_visible = patch.profileVisible
  return out
}

// ---------------------------------------------------------------------------
// Whole-state hydration — fetch everything for one user in parallel.
// ---------------------------------------------------------------------------

/** Raw fetch results for one user; used by hydrateAppState in supabase-data.ts. */
export interface HydratedRows {
  subjects: DbSubject[]
  tasks: DbTask[]
  sessions: DbClassSession[]
  exams: DbExam[]
  announcements: DbAnnouncement[]
  reads: DbAnnouncementRead[]
  profile: DbProfile | null
}

export function rowsToAppState(rows: HydratedRows): AppState {
  const readIds = readsToReadIds(rows.reads)
  const settings: Settings = rows.profile
    ? profileToUserAndSettings(rows.profile).settings
    : {
        theme: 'system',
        weekStartsOn: 1,
        notifyDeadlines: true,
        notifyExams: true,
        showWeekends: false,
        profileVisible: true,
        keepSignedIn: true,
      }
  return {
    subjects: rows.subjects.map(subjectToApp),
    tasks: rows.tasks.map(taskToApp),
    sessions: rows.sessions.map(sessionToApp),
    exams: rows.exams.map(examToApp),
    announcements: rows.announcements.map((a) => announcementToApp(a, readIds)),
    settings,
  }
}
