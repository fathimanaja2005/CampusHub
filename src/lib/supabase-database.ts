/**
 * `Database` generic for @supabase/supabase-js — derived from supabase/schema.sql.
 *
 * This tells supabase-js the shape of the `public` schema so that
 * `supabase.from('tasks')` is fully typed: `Row`/`Insert`/`Update` payloads are
 * checked at compile time. It is intentionally minimal: only the tables the
 * app touches, with the columns that matter, and `Relationships` left empty
 * (the mappers resolve foreign keys in application code with legacy ids).
 *
 * Longer term, generate this file from the live database with
 * `npx supabase gen types typescript` and replace it — the runtime contract is
 * unchanged. Until then it is hand-maintained, like supabase-types.ts.
 */
import type {
  DbAnnouncement,
  DbAnnouncementInsert,
  DbAnnouncementRead,
  DbAnnouncementReadInsert,
  DbClassSession,
  DbClassSessionInsert,
  DbClassSessionUpdate,
  DbExam,
  DbExamInsert,
  DbExamUpdate,
  DbProfile,
  DbProfileInsert,
  DbProfileUpdate,
  DbSubject,
  DbSubjectInsert,
  DbSubjectUpdate,
  DbTask,
  DbTaskInsert,
  DbTaskUpdate,
} from './supabase-types'

export type DbRelationship = {
  foreignKeyName: string
  columns: string[]
  isOneToOne?: boolean
  referencedRelation: string
  referencedColumns: string[]
}

type TableOf<Row, Insert, Update> = {
  Row: Row
  Insert: Insert & Record<string, unknown>
  Update: Update & Record<string, unknown>
  Relationships: DbRelationship[]
}

export type Database = {
  public: {
    Tables: {
      profiles: TableOf<DbProfile, DbProfileInsert, DbProfileUpdate>
      subjects: TableOf<DbSubject, DbSubjectInsert, DbSubjectUpdate>
      tasks: TableOf<DbTask, DbTaskInsert, DbTaskUpdate>
      class_sessions: TableOf<DbClassSession, DbClassSessionInsert, DbClassSessionUpdate>
      exams: TableOf<DbExam, DbExamInsert, DbExamUpdate>
      announcements: TableOf<DbAnnouncement, DbAnnouncementInsert, DbAnnouncementInsert>
      announcement_reads: TableOf<DbAnnouncementRead, DbAnnouncementReadInsert, Partial<DbAnnouncementReadInsert>>
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}
