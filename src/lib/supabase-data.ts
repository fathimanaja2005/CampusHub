/**
 * Supabase data layer for CampusHub — hydration + writes for the academic
 * tables, mirroring the demo store's action shapes.
 *
 * Offline-cache-first contract:
 *   - Reads:  hydrateAppState() replaces the in-memory AppState (which is
 *     itself persisted to localStorage as the cache) once per sign-in.
 *   - Writes: the store updates local state optimistically first, then calls
 *     these helpers. On failure the local change survives and the UI toasts —
 *     the cache is the fallback, Supabase is the source of truth when online.
 *
 * Every write is RLS-scoped server-side; passing user_id is still required by
 * the schema and keeps inserts explicit.
 */
import type { AppState, Exam, Settings, Subject, Task } from '../types'
import { tables, requireSupabase } from './supabase-client'
import {
  rowsToAppState,
  subjectFromApp,
  subjectUpdateFromApp,
  taskFromApp,
  taskUpdateFromApp,
  examUpdateFromApp,
  settingsUpdateFromApp,
} from './supabase-mappers'
import type { DbTaskUpdate, DbExamUpdate, DbProfileUpdateShape } from './supabase-types'

/** Client-generated uuid for optimistic inserts (DB default is gen_random_uuid). */
export function newUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Non-secure-context fallback (demo only) — v4-shaped random hex.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function fail(context: string, err: unknown): never {
  const msg = err instanceof Error ? err.message : String(err)
  throw new Error(`${context}: ${msg}`)
}

// ---------------------------------------------------------------------------
// Hydration
// ---------------------------------------------------------------------------

/**
 * Fetch every academic table for the signed-in user in parallel and rebuild
 * the full AppState (subjects, tasks, sessions, exams, announcements with
 * per-user read flags, settings from the profile row).
 */
export async function hydrateAppState(userId: string): Promise<AppState> {
  const supabase = requireSupabase()

  const [subjects, tasks, sessions, exams, announcements, reads, profile] = await Promise.all([
    supabase.from('subjects').select('*').eq('user_id', userId).order('code'),
    supabase.from('tasks').select('*').eq('user_id', userId).order('due_date'),
    supabase.from('class_sessions').select('*').eq('user_id', userId).order('day_of_week'),
    supabase.from('exams').select('*').eq('user_id', userId).order('exam_date'),
    supabase.from('announcements').select('*').order('published_at', { ascending: false }),
    supabase.from('announcement_reads').select('*').eq('user_id', userId),
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
  ])

  for (const res of [subjects, tasks, sessions, exams, announcements, reads, profile]) {
    if (res.error) fail('Sync failed', res.error)
  }

  return rowsToAppState({
    subjects: subjects.data ?? [],
    tasks: tasks.data ?? [],
    sessions: sessions.data ?? [],
    exams: exams.data ?? [],
    announcements: announcements.data ?? [],
    reads: reads.data ?? [],
    profile: profile.data ?? null,
  })
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

/** Insert a task the app already created locally (client-generated uuid id). */
export async function pushNewTask(task: Task, userId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('tasks')
    .insert(taskFromApp(task, userId, task.subjectId))
  if (error) fail('Could not save task', error)
}

export async function pushTaskUpdate(
  taskId: string,
  patch: Partial<Task>,
  subjectId?: string,
): Promise<void> {
  const payload: DbTaskUpdate = taskUpdateFromApp(patch, subjectId)
  if (Object.keys(payload).length === 0) return
  const { error } = await requireSupabase().from('tasks').update(payload).eq('id', taskId)
  if (error) fail('Could not update task', error)
}

export async function deleteTaskRow(taskId: string): Promise<void> {
  const { error } = await requireSupabase().from('tasks').delete().eq('id', taskId)
  if (error) fail('Could not delete task', error)
}

// ---------------------------------------------------------------------------
// Subjects
// ---------------------------------------------------------------------------

/** Insert a subject the app already created locally (client-generated uuid id). */
export async function pushNewSubject(subject: Subject, userId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('subjects')
    .insert(subjectFromApp(subject, userId))
  if (error) fail('Could not save subject', error)
}

export async function pushSubjectUpdate(
  subjectId: string,
  patch: Partial<Subject>,
): Promise<void> {
  const payload = subjectUpdateFromApp(patch)
  if (Object.keys(payload).length === 0) return
  const { error } = await requireSupabase().from('subjects').update(payload).eq('id', subjectId)
  if (error) fail('Could not update subject', error)
}

/**
 * Remove a subject row. The tasks/class_sessions/exams FKs cascade
 * (ON DELETE CASCADE in schema.sql), so the DB mirrors what the app deletes
 * locally.
 */
export async function deleteSubjectRow(subjectId: string): Promise<void> {
  const { error } = await requireSupabase().from('subjects').delete().eq('id', subjectId)
  if (error) fail('Could not delete subject', error)
}

// ---------------------------------------------------------------------------
// Exams (prep progress)
// ---------------------------------------------------------------------------

export async function pushExamUpdate(
  examId: string,
  patch: Partial<Exam>,
  subjectId?: string,
): Promise<void> {
  const payload: DbExamUpdate = examUpdateFromApp(patch, subjectId)
  if (Object.keys(payload).length === 0) return
  const { error } = await requireSupabase().from('exams').update(payload).eq('id', examId)
  if (error) fail('Could not update exam', error)
}

// ---------------------------------------------------------------------------
// Announcement read-state
// ---------------------------------------------------------------------------

/** Record one read. Duplicate reads are ignored (PK announcement_id+user_id). */
export async function pushAnnouncementRead(announcementId: string, userId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('announcement_reads')
    .upsert(
      { announcement_id: announcementId, user_id: userId },
      { onConflict: 'announcement_id,user_id', ignoreDuplicates: true },
    )
  if (error) fail('Could not mark read', error)
}

/** "Mark all read" — bulk-upsert without re-downloading the announcements. */
export async function pushAnnouncementReadMany(
  announcementIds: string[],
  userId: string,
): Promise<void> {
  if (announcementIds.length === 0) return
  const { error } = await requireSupabase()
    .from('announcement_reads')
    .upsert(
      announcementIds.map((announcement_id) => ({ announcement_id, user_id: userId })),
      { onConflict: 'announcement_id,user_id', ignoreDuplicates: true },
    )
  if (error) fail('Could not mark read', error)
}

// ---------------------------------------------------------------------------
// Settings (profile row)
// ---------------------------------------------------------------------------

/** Persist preference changes (theme, week start, notifications, privacy). */
export async function pushSettings(userId: string, patch: Partial<Settings>): Promise<void> {
  const payload: DbProfileUpdateShape = settingsUpdateFromApp(patch)
  if (Object.keys(payload).length === 0) return
  const { error } = await requireSupabase().from('profiles').update(payload).eq('id', userId)
  if (error) fail('Could not save settings', error)
}
