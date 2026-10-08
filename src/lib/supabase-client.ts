/**
 * Typed Supabase client for CampusHub.
 *
 * Reads config from Vite env vars (see .env.example):
 *   VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 *
 * When neither is set this module still imports, but every accessor throws a
 * descriptive error — this is what the app checks with `isSupabaseConfigured`
 * to fall back to local demo mode. The anon key is public by design; Row
 * Level Security in supabase/schema.sql is what actually protects the data.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './supabase-database'
import type { DbProfile, DbSubject, DbTask, DbClassSession, DbExam, DbAnnouncement, DbAnnouncementRead } from './supabase-types'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isSupabaseConfigured = Boolean(url && anonKey)

/**
 * Singleton typed client. `null` until configured — call sites should check
 * `isSupabaseConfigured` (or use the helpers at the bottom) before use.
 */
let client: SupabaseClient<Database> | null = null

export function getSupabase(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) return null
  if (!client) {
    // persistSession mirrors the app's "keep me signed in" setting only loosely
    // (Supabase always persists); per-tab sessions would need getUser() checks.
    client = createClient<Database>(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true, // handles Supabase email-confirmation redirects
      },
    })
  }
  return client
}

/** Typed accessor that throws if Supabase is not configured — for code paths that require it. */
export function requireSupabase(): SupabaseClient<Database> {
  const c = getSupabase()
  if (!c) throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  return c
}

/** The one public schema the app uses. */
export type Tables = {
  profiles: DbProfile
  subjects: DbSubject
  tasks: DbTask
  class_sessions: DbClassSession
  exams: DbExam
  announcements: DbAnnouncement
  announcement_reads: DbAnnouncementRead
}

export type TableName = keyof Tables

/**
 * Convenience accessors, equivalent to `supabase.from('tasks')` but returning
 * the hand-written row type. Keep table names in sync with supabase/schema.sql.
 */
export const tables = {
  profiles: () => getSupabase()!.from('profiles'),
  subjects: () => getSupabase()!.from('subjects'),
  tasks: () => getSupabase()!.from('tasks'),
  classSessions: () => getSupabase()!.from('class_sessions'),
  exams: () => getSupabase()!.from('exams'),
  announcements: () => getSupabase()!.from('announcements'),
  announcementReads: () => getSupabase()!.from('announcement_reads'),
}
