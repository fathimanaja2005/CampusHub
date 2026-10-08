import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { AppState, Exam, Settings, Subject, Task, TaskStatus } from '../types'
import { buildSeedState } from '../data/seed'
import { makeId } from '../lib/id'
import { toLocalISO } from '../lib/datetime'
import { isSupabaseConfigured } from '../lib/supabase-client'
import {
  supabaseSignIn,
  supabaseSignUp,
  supabaseResetPassword,
  supabaseSignOut,
  supabaseUpdateProfile,
  watchSession,
  type SessionUser,
} from '../lib/supabase-auth'
import {
  hydrateAppState,
  pushAnnouncementRead,
  pushAnnouncementReadMany,
  pushExamUpdate,
  pushNewSubject,
  pushNewTask,
  pushSettings,
  pushSubjectUpdate,
  pushTaskUpdate,
  deleteSubjectRow,
  deleteTaskRow,
  newUuid,
} from '../lib/supabase-data'

const DATA_KEY = 'campushub.data.v1'
const AUTH_KEY = 'campushub.auth.v1'

export interface PublicUser {
  name: string
  email: string
}

interface StoredAccount extends PublicUser {
  salt: string
  passwordHash: string
  createdAt: string
}

/**
 * Demo authentication. Hashes passwords with SHA-256 so they are not stored in
 * plain text, but this is NOT production security: swap `signIn`/`signUp` for a
 * real backend (see README) before handling genuine credentials.
 */
async function hashPassword(password: string, salt: string): Promise<string> {
  try {
    const data = new TextEncoder().encode(`${salt}:${password}`)
    const digest = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  } catch {
    // Non-secure context fallback (demo only, non-cryptographic).
    let h = 2166136261
    const input = `${salt}:${password}`
    for (let i = 0; i < input.length; i++) {
      h ^= input.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    return (h >>> 0).toString(16)
  }
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(DATA_KEY)
    if (raw) return JSON.parse(raw) as AppState
  } catch {
    // Corrupted storage — fall through to seed.
  }
  return buildSeedState()
}

function loadAccount(): StoredAccount | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY) ?? sessionStorage.getItem(AUTH_KEY)
    if (raw) return JSON.parse(raw) as StoredAccount
  } catch {
    // ignore
  }
  return null
}

function saveAccount(acct: StoredAccount, keep: boolean) {
  try {
    const store = keep ? localStorage : sessionStorage
    store.setItem(AUTH_KEY, JSON.stringify(acct))
    ;(keep ? sessionStorage : localStorage).removeItem(AUTH_KEY)
  } catch {
    // ignore
  }
}

function clearAccount() {
  localStorage.removeItem(AUTH_KEY)
  sessionStorage.removeItem(AUTH_KEY)
}

export type NewTaskInput = Omit<Task, 'id' | 'status' | 'completedAt'> & { status?: TaskStatus }

export type NewSubjectInput = Omit<Subject, 'id'>

interface AppContextValue {
  state: AppState
  user: PublicUser | null
  /** 'supabase' when real auth is configured; otherwise 'demo' (localStorage). */
  authMode: 'demo' | 'supabase'
  signIn(email: string, password: string): Promise<void>
  signUp(name: string, email: string, password: string): Promise<void>
  resetPassword(email: string, newPassword: string): Promise<void>
  signOut(): void
  updateProfile(name: string, email: string): void
  addTask(input: NewTaskInput): Task
  updateTask(id: string, patch: Partial<Task>): void
  deleteTask(id: string): void
  toggleTask(id: string): void
  addSubject(input: NewSubjectInput): Subject
  updateSubject(id: string, patch: Partial<Subject>): void
  /** Deletes the subject and everything attached to it (tasks/sessions/exams). */
  deleteSubject(id: string): void
  markAnnouncementRead(id: string): void
  markAllAnnouncementsRead(): void
  updateExam(id: string, patch: Partial<Exam>): void
  updateSettings(patch: Partial<Settings>): void
  resetDemoData(): void
  toast(message: string): void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadState)
  // Holds either a StoredAccount (demo mode) or the session user (Supabase mode).
  const [account, setAccount] = useState<PublicUser | null>(loadAccount)
  const [toastItem, setToastItem] = useState<{ id: number; message: string } | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)
  const keepSignedIn = state.settings.keepSignedIn

  // Persist app data.
  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(state))
    } catch {
      // Storage full or unavailable — app still works in-memory.
    }
  }, [state])

  // Resolve theme preference onto <html data-theme>.
  useEffect(() => {
    const root = document.documentElement
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const resolved =
        state.settings.theme === 'system' ? (mq.matches ? 'dark' : 'light') : state.settings.theme
      root.dataset.theme = resolved
    }
    apply()
    if (state.settings.theme === 'system') {
      mq.addEventListener('change', apply)
      return () => mq.removeEventListener('change', apply)
    }
  }, [state.settings.theme])

  const showToast = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current)
    const id = Date.now()
    setToastItem({ id, message })
    toastTimer.current = window.setTimeout(() => setToastItem(null), 2600)
  }, [])

  const toast = showToast

  // --- Auth: dual path -----------------------------------------------------
  // When Supabase env vars are set, every auth flows through Supabase Auth and
  // `account` is driven by the session watcher. Otherwise the original local
  // demo store (salted-hash localStorage account) runs exactly as before.

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (isSupabaseConfigured) return supabaseSignIn(email, password)
      const stored = loadAccount()
      await new Promise((r) => setTimeout(r, 600)) // simulated network latency
      const normalized = email.trim().toLowerCase()
      if (!stored || stored.email !== normalized) {
        throw new Error('No account found for this email on this device.')
      }
      const hash = await hashPassword(password, stored.salt)
      if (hash !== stored.passwordHash) {
        throw new Error('Incorrect password.')
      }
      saveAccount(stored, keepSignedIn)
      setAccount(stored)
    },
    [keepSignedIn],
  )

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      if (isSupabaseConfigured) return supabaseSignUp(name, email, password)
      await new Promise((r) => setTimeout(r, 700))
      const normalized = email.trim().toLowerCase()
      if (loadAccount()?.email === normalized) {
        throw new Error('An account with this email already exists on this device.')
      }
      const salt = makeId('salt')
      const passwordHash = await hashPassword(password, salt)
      const next: StoredAccount = {
        name: name.trim(),
        email: normalized,
        salt,
        passwordHash,
        createdAt: toLocalISO(new Date()),
      }
      saveAccount(next, keepSignedIn)
      setAccount(next)
    },
    [keepSignedIn],
  )

  const resetPassword = useCallback(
    async (email: string, newPassword: string) => {
      if (isSupabaseConfigured) return supabaseResetPassword(email, newPassword)
      await new Promise((r) => setTimeout(r, 600))
      const stored = loadAccount()
      const normalized = email.trim().toLowerCase()
      if (!stored || stored.email !== normalized) {
        throw new Error('No account found for this email on this device.')
      }
      const salt = makeId('salt')
      const passwordHash = await hashPassword(newPassword, salt)
      const next: StoredAccount = { ...stored, salt, passwordHash }
      saveAccount(next, keepSignedIn)
    },
    [keepSignedIn],
  )

  const signOut = useCallback(() => {
    if (isSupabaseConfigured) {
      // Session watcher clears `account` via onAuthStateChange; if the network
      // is down, clear locally anyway so the UI never gets stuck signed in.
      void supabaseSignOut().catch(() => {
        setAccount(null)
      })
      return
    }
    clearAccount()
    setAccount(null)
  }, [])

  const updateProfile = useCallback(
    (name: string, email: string) => {
      if (isSupabaseConfigured) {
        void supabaseUpdateProfile(name, email).then(
          () => {
            showToast('Profile updated')
          },
          (err) => {
            showToast(err instanceof Error ? err.message : 'Could not update profile.')
          },
        )
        return
      }
      const stored = loadAccount()
      if (!stored) return
      const next: StoredAccount = { ...stored, name: name.trim(), email: email.trim().toLowerCase() }
      saveAccount(next, keepSignedIn)
      setAccount(next)
      showToast('Profile updated')
    },
    [keepSignedIn, showToast],
  )

  // In Supabase mode, `account` mirrors the auth session. Mounted at provider
  // init so a restored session survives a page refresh. Each sign-in also
  // triggers a full AppState hydration from the database; the localStorage
  // copy (above) keeps rendering while that request is in flight and remains
  // the fallback if hydration fails.
  useEffect(() => {
    if (!isSupabaseConfigured) return
    let generation = 0
    return watchSession((next) => {
      setAccount(next)
      if (!next) return
      const myGen = ++generation
      void hydrateAppState(next.id)
        .then((dbState) => {
          if (myGen !== generation) return // a newer sign-in superseded this
          setState((prev) => ({
            ...dbState,
            settings: { ...dbState.settings, keepSignedIn: prev.settings.keepSignedIn },
          }))
          showToast('Synced from CampusHub cloud')
        })
        .catch((err) => {
          if (myGen !== generation) return
          showToast(
            err instanceof Error
              ? err.message
              : 'Could not sync — showing locally saved data.',
          )
        })
    })
  }, [showToast])

  // --- Data mutations: optimistic locally, synced to Supabase when set up ---
  // Every mutation updates in-memory state first (which the localStorage
  // effect persists as the offline cache), then fires the DB write. A failed
  // write never rolls back the local change — the user keeps working offline;
  // a toast surfaces the sync failure.
  const syncTask = useCallback(
    (task: Task, patch: Partial<Task> | null, op: 'insert' | 'update' | 'delete') => {
      if (!isSupabaseConfigured || !account || !('id' in account && account.id)) return
      const userId = (account as SessionUser).id
      const run =
        op === 'insert'
          ? pushNewTask(task, userId)
          : op === 'delete'
            ? deleteTaskRow(task.id)
            : pushTaskUpdate(task.id, patch ?? {}, undefined)
      void run.catch((err) => showToast(err instanceof Error ? err.message : 'Sync failed'))
    },
    [account, showToast],
  )

  const addTask = useCallback(
    (input: NewTaskInput): Task => {
      const isCloud = isSupabaseConfigured && account && 'id' in account
      const task: Task = {
        ...input,
        status: input.status ?? 'todo',
        // Cloud mode uses real uuids (they become the DB primary key); the
        // demo store keeps its short prefixed ids.
        id: isCloud ? newUuid() : makeId('task'),
      }
      if (task.status === 'completed' && !task.completedAt) {
        task.completedAt = toLocalISO(new Date())
      }
      setState((s) => ({ ...s, tasks: [task, ...s.tasks] }))
      syncTask(task, null, 'insert')
      return task
    },
    [account, syncTask],
  )

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      let updated: Task | undefined
      setState((s) => ({
        ...s,
        tasks: s.tasks.map((t) => {
          if (t.id !== id) return t
          updated = { ...t, ...patch }
          return updated
        }),
      }))
      if (updated) syncTask(updated, patch, 'update')
    },
    [syncTask],
  )

  const deleteTask = useCallback(
    (id: string) => {
      let removed: Task | undefined
      setState((s) => {
        removed = s.tasks.find((t) => t.id === id)
        return { ...s, tasks: s.tasks.filter((t) => t.id !== id) }
      })
      if (removed) syncTask(removed, null, 'delete')
    },
    [syncTask],
  )

  const toggleTask = useCallback(
    (id: string) => {
      let updated: Task | undefined
      setState((s) => ({
        ...s,
        tasks: s.tasks.map((t) => {
          if (t.id !== id) return t
          if (t.status === 'completed') {
            updated = { ...t, status: 'todo' as const, completedAt: undefined }
          } else {
            updated = { ...t, status: 'completed' as const, completedAt: toLocalISO(new Date()) }
          }
          return updated
        }),
      }))
      if (updated) {
        syncTask(updated, { status: updated.status, completedAt: updated.completedAt }, 'update')
        showToast('Task updated')
      }
    },
    [syncTask, showToast],
  )

  const addSubject = useCallback(
    (input: NewSubjectInput): Subject => {
      const isCloud = isSupabaseConfigured && account && 'id' in account
      const subject: Subject = {
        ...input,
        // Cloud ids are uuids (they become the DB primary key, with legacy_id
        // stamped to the same value by the mapper); demo keeps short ids.
        id: isCloud ? newUuid() : makeId('subject'),
      }
      setState((s) => ({ ...s, subjects: [...s.subjects, subject] }))
      if (isCloud) void pushNewSubject(subject, (account as SessionUser).id).catch((err) => showToast(err instanceof Error ? err.message : 'Sync failed'))
      return subject
    },
    [account, showToast],
  )

  const updateSubject = useCallback(
    (id: string, patch: Partial<Subject>) => {
      let updated: Subject | undefined
      setState((s) => ({
        ...s,
        subjects: s.subjects.map((sub) => {
          if (sub.id !== id) return sub
          updated = { ...sub, ...patch }
          return updated
        }),
      }))
      if (updated && isSupabaseConfigured && account && 'id' in account) {
        void pushSubjectUpdate(id, patch).catch((err) =>
          showToast(err instanceof Error ? err.message : 'Sync failed'),
        )
      }
    },
    [account, showToast],
  )

  const deleteSubject = useCallback(
    (id: string) => {
      let removed: Subject | undefined
      setState((s) => {
        removed = s.subjects.find((sub) => sub.id === id)
        return {
          ...s,
          // Mirror the DB's ON DELETE CASCADE locally: the subject and every
          // task/class session/exam attached to it disappear together.
          subjects: s.subjects.filter((sub) => sub.id !== id),
          tasks: s.tasks.filter((t) => t.subjectId !== id),
          sessions: s.sessions.filter((se) => se.subjectId !== id),
          exams: s.exams.filter((e) => e.subjectId !== id),
        }
      })
      if (removed && isSupabaseConfigured && account && 'id' in account) {
        void deleteSubjectRow(removed.id).catch((err) =>
          showToast(err instanceof Error ? err.message : 'Sync failed'),
        )
      }
    },
    [account, showToast],
  )

  const markAnnouncementRead = useCallback(
    (id: string) => {
      setState((s) => ({
        ...s,
        announcements: s.announcements.map((a) => (a.id === id ? { ...a, read: true } : a)),
      }))
      if (isSupabaseConfigured && account && 'id' in account) {
        void pushAnnouncementRead(id, (account as SessionUser).id).catch((err) =>
          showToast(err instanceof Error ? err.message : 'Sync failed'),
        )
      }
    },
    [account, showToast],
  )

  const markAllAnnouncementsRead = useCallback(() => {
    setState((s) => {
      // Snapshot the unread ids before flipping local state so the bulk write
      // touches only what was actually unread.
      if (isSupabaseConfigured && account && 'id' in account) {
        const unread = s.announcements.filter((a) => !a.read).map((a) => a.id)
        void pushAnnouncementReadMany(unread, (account as SessionUser).id).catch((err) =>
          showToast(err instanceof Error ? err.message : 'Sync failed'),
        )
      }
      return {
        ...s,
        announcements: s.announcements.map((a) => ({ ...a, read: true })),
      }
    })
    showToast('All announcements marked read')
  }, [account, showToast])

  const updateExam = useCallback(
    (id: string, patch: Partial<Exam>) => {
      let updated: Exam | undefined
      setState((s) => ({
        ...s,
        exams: s.exams.map((e) => {
          if (e.id !== id) return e
          const merged = { ...e, ...patch }
          merged.unitsStudied = Math.max(0, Math.min(e.syllabusUnits, merged.unitsStudied))
          updated = merged
          return merged
        }),
      }))
      if (updated && isSupabaseConfigured && account && 'id' in account) {
        const { subjectId: _subjectId, id: _id, ...rest } = updated
        void pushExamUpdate(id, rest).catch((err) =>
          showToast(err instanceof Error ? err.message : 'Sync failed'),
        )
      }
    },
    [account, showToast],
  )

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
      if (isSupabaseConfigured && account && 'id' in account) {
        // keepSignedIn is client-only; pushSettings ignores it via the mapper.
        void pushSettings((account as SessionUser).id, patch).catch((err) =>
          showToast(err instanceof Error ? err.message : 'Sync failed'),
        )
      }
      if (
        patch.keepSignedIn !== undefined &&
        !isSupabaseConfigured &&
        account
      ) {
        saveAccount(account as StoredAccount, patch.keepSignedIn)
      }
    },
    [account],
  )

  const resetDemoData = useCallback(() => {
    if (isSupabaseConfigured) {
      showToast('Data reset is only available in demo mode.')
      return
    }
    setState(buildSeedState())
    showToast('Demo data reset')
  }, [showToast])

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      user: account ? { name: account.name, email: account.email } : null,
      authMode: isSupabaseConfigured ? 'supabase' : 'demo',
      signIn,
      signUp,
      resetPassword,
      signOut,
      updateProfile,
      addTask,
      updateTask,
      deleteTask,
      toggleTask,
      addSubject,
      updateSubject,
      deleteSubject,
      markAnnouncementRead,
      markAllAnnouncementsRead,
      updateExam,
      updateSettings,
      resetDemoData,
      toast,
    }),
    [
      state,
      account,
      signIn,
      signUp,
      resetPassword,
      signOut,
      updateProfile,
      addTask,
      updateTask,
      deleteTask,
      toggleTask,
      addSubject,
      updateSubject,
      deleteSubject,
      markAnnouncementRead,
      markAllAnnouncementsRead,
      updateExam,
      updateSettings,
      resetDemoData,
      toast,
    ],
  )

  return (
    <AppContext.Provider value={value}>
      {children}
      {toastItem && (
        <div className="toast" role="status" key={toastItem.id}>
          {toastItem.message}
        </div>
      )}
    </AppContext.Provider>
  )
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>')
  return ctx
}
