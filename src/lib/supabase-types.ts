/**
 * Database row types — hand-maintained mirror of supabase/schema.sql.
 *
 * IMPORTANT: keys use the actual Postgres column names (snake_case), because
 * PostgREST returns and filters by those exact names. When supabase/schema.sql
 * changes, update this file to match. (Longer term, run
 * `npx supabase gen types typescript` and swap this file for the generated
 * output; the shapes are identical.)
 *
 * These are *database* shapes — src/lib/supabase-mappers.ts converts them
 * to/from the application models in src/types.ts, so no page or component
 * ever sees them directly.
 */

/** Postgres enums matching the CHECK constraints in schema.sql. */
export type DbPriority = 'high' | 'medium' | 'low'
export type DbTaskStatus = 'todo' | 'in-progress' | 'completed'
export type DbTaskKind = 'assignment' | 'lab' | 'reading' | 'revision' | 'project'
export type DbSessionKind = 'lecture' | 'lab' | 'tutorial'
export type DbAnnouncementCategory = 'exam' | 'assignment' | 'lab' | 'department'
export type DbTheme = 'light' | 'dark' | 'system'

/** public.profiles */
export type DbProfile = {
  id: string
  full_name: string
  email: string | null
  theme: DbTheme
  week_starts_on: 0 | 1
  notify_deadlines: boolean
  notify_exams: boolean
  show_weekends: boolean
  profile_visible: boolean
  is_admin: boolean
  created_at: string
  updated_at: string
}

/** public.subjects */
export type DbSubject = {
  id: string
  user_id: string
  code: string
  name: string
  short_name: string
  faculty: string
  credits: number
  color: string
  attendance: number
  /** String id from the legacy localStorage seed; null for rows created in-app. */
  legacy_id: string | null
  created_at: string
  updated_at: string
}

/** public.tasks */
export type DbTask = {
  id: string
  user_id: string
  subject_id: string
  title: string
  kind: DbTaskKind
  priority: DbPriority
  status: DbTaskStatus
  /** "YYYY-MM-DD" wall-clock date (PostgREST sends it as a plain string). */
  due_date: string
  /** "HH:mm[:ss]" wall-clock time (PostgREST sends it as a plain string). */
  due_time: string
  /** timestamptz read as an ISO instant; null until completed. */
  completed_at: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

/** public.class_sessions */
export type DbClassSession = {
  id: string
  user_id: string
  subject_id: string
  /** 0 = Sunday … 6 = Saturday (matches ClassSession.day). */
  day_of_week: number
  /** "HH:mm[:ss]" wall-clock times. */
  start_time: string
  end_time: string
  room: string
  kind: DbSessionKind
  created_at: string
  updated_at: string
}

/** public.exams */
export type DbExam = {
  id: string
  user_id: string
  subject_id: string
  title: string
  /** "YYYY-MM-DD" and "HH:mm[:ss]" wall-clock values. */
  exam_date: string
  exam_time: string
  venue: string
  syllabus_units: number
  units_studied: number
  created_at: string
  updated_at: string
}

/** public.announcements */
export type DbAnnouncement = {
  id: string
  title: string
  body: string
  category: DbAnnouncementCategory
  /** timestamptz read as an ISO instant. */
  published_at: string
  created_by: string | null
  created_at: string
  updated_at: string
}

/** public.announcement_reads */
export type DbAnnouncementRead = {
  announcement_id: string
  user_id: string
  read_at: string
}

/** Insert payloads: PK and audit columns are filled by the database. */
export type DbProfileInsert = Partial<
  Pick<DbProfile, 'full_name' | 'email' | 'theme' | 'week_starts_on' | 'notify_deadlines' | 'notify_exams' | 'show_weekends' | 'profile_visible' | 'is_admin'>
> & { id: string }

export type DbSubjectInsert = Omit<DbSubject, 'id' | 'user_id' | 'created_at' | 'updated_at'> & {
  id?: string
  user_id: string
  legacy_id?: string | null
}

export type DbTaskInsert = Omit<DbTask, 'id' | 'user_id' | 'created_at' | 'updated_at' | 'completed_at' | 'notes'> & {
  id?: string
  user_id: string
  completed_at?: string | null
  notes?: string | null
}

export type DbClassSessionInsert = Omit<DbClassSession, 'id' | 'user_id' | 'created_at' | 'updated_at'> & {
  id?: string
  user_id: string
}

export type DbExamInsert = Omit<DbExam, 'id' | 'user_id' | 'created_at' | 'updated_at'> & {
  id?: string
  user_id: string
}

export type DbAnnouncementInsert = Omit<DbAnnouncement, 'id' | 'created_at' | 'updated_at' | 'created_by'> & {
  id?: string
  created_by?: string | null
}

export type DbAnnouncementReadInsert = Pick<DbAnnouncementRead, 'announcement_id' | 'user_id'> & {
  read_at?: string
}

/** Update payloads: everything optional (records are keyed by id). */
export type DbSubjectUpdate = Partial<Omit<DbSubjectInsert, 'user_id'>>
export type DbTaskUpdate = Partial<Omit<DbTaskInsert, 'user_id'>>
export type DbClassSessionUpdate = Partial<Omit<DbClassSessionInsert, 'user_id'>>
export type DbExamUpdate = Partial<Omit<DbExamInsert, 'user_id'>>
export type DbProfileUpdate = Partial<Pick<DbProfile, 'full_name' | 'email' | 'theme' | 'week_starts_on' | 'notify_deadlines' | 'notify_exams' | 'show_weekends' | 'profile_visible'>>

/** Aliases used by src/lib/supabase-mappers.ts — identical to the types above. */
export type DbSubjectInsertShape = DbSubjectInsert
export type DbTaskInsertShape = DbTaskInsert
export type DbClassSessionInsertShape = DbClassSessionInsert
export type DbExamInsertShape = DbExamInsert
export type DbAnnouncementInsertShape = DbAnnouncementInsert
export type DbSubjectUpdateShape = DbSubjectUpdate
export type DbTaskUpdateShape = DbTaskUpdate
export type DbClassSessionUpdateShape = DbClassSessionUpdate
export type DbExamUpdateShape = DbExamUpdate
export type DbProfileUpdateShape = DbProfileUpdate
