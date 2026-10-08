/**
 * Supabase Auth wrapper for CampusHub.
 *
 * Every function here has the same async signature as its demo counterpart in
 * app-context.tsx, so the store can pick a path at runtime:
 *
 *   - env vars present  → these functions (real auth; RLS-protected data)
 *   - env vars absent   → the localStorage demo store (unchanged behaviour)
 *
 * Passwords are handled exclusively by Supabase Auth — they are never written
 * to any CampusHub table. Errors are translated into friendly messages the
 * auth pages already render.
 */
import type { PublicUser } from '../store/app-context'
import { tables, requireSupabase } from './supabase-client'

/** Session user: PublicUser plus the auth.users id used for data queries. */
export interface SessionUser extends PublicUser {
  id: string
}

/** Translate a raw Supabase error into a message suitable for the ErrorBanner. */
export function friendlyAuthError(err: unknown): Error {
  const raw =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Authentication failed.'
  const msg = raw.toLowerCase()

  if (msg.includes('invalid login credentials')) return new Error('Incorrect email or password.')
  if (msg.includes('email not confirmed'))
    return new Error('Please confirm your email first — check your inbox for the confirmation link.')
  if (msg.includes('already registered') || msg.includes('already exists'))
    return new Error('An account with this email already exists.')
  if (msg.includes('rate limit') || msg.includes('too many requests'))
    return new Error('Too many attempts. Please wait a minute and try again.')
  if (msg.includes('unable to validate email') || msg.includes('invalid email'))
    return new Error('Enter a valid email address.')
  return new Error(raw)
}

// ---------------------------------------------------------------------------
// Core operations (same shapes as the demo functions in app-context.tsx)
// ---------------------------------------------------------------------------

export async function supabaseSignIn(email: string, password: string): Promise<void> {
  try {
    const { error } = await requireSupabase().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) throw friendlyAuthError(error)
  } catch (err) {
    throw friendlyAuthError(err)
  }
}

export async function supabaseSignUp(name: string, email: string, password: string): Promise<void> {
  const supabase = requireSupabase()
  try {
    // `full_name` matches what the on_auth_user_created trigger reads from
    // raw_user_meta_data when it creates the profile row.
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: name.trim() } },
    })
    if (error) throw friendlyAuthError(error)
    // If "Confirm email" is enabled (the default), there is no session yet —
    // surface that clearly instead of letting the user wonder why nothing
    // seemed to happen.
    if (!data.session) {
      throw new Error('Account created. Check your inbox and confirm your email, then sign in.')
    }
  } catch (err) {
    throw friendlyAuthError(err)
  }
}

/**
 * Two paths, mirroring how Supabase recovery actually works:
 *
 *  1. No session → the user is on the Forgot password form cold: send the
 *     recovery email. Supabase emails a link (redirectTo = this app's origin)
 *     that signs the user in on click.
 *  2. Session present → the user arrived via that recovery link, so set the
 *     new password directly.
 */
export async function supabaseResetPassword(email: string, newPassword: string): Promise<void> {
  const supabase = requireSupabase()
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw friendlyAuthError(error)
      return
    }

    const redirectTo = window.location.origin + window.location.pathname
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo,
    })
    if (error) throw friendlyAuthError(error)
  } catch (err) {
    throw friendlyAuthError(err)
  }
}

export async function supabaseSignOut(): Promise<void> {
  await requireSupabase().auth.signOut()
}

// ---------------------------------------------------------------------------
// Profile updates (used by Settings → Account in Supabase mode)
// ---------------------------------------------------------------------------

/**
 * Update the signed-in user's display name (auth metadata + profiles row) and,
 * if the email changed, request the change via Supabase Auth (which emails the
 * new address for confirmation).
 */
export async function supabaseUpdateProfile(name: string, email: string): Promise<void> {
  const supabase = requireSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('You are not signed in.')

  const { error: metaError } = await supabase.auth.updateUser({ data: { full_name: name } })
  if (metaError) throw friendlyAuthError(metaError)

  const currentEmail = (user.email ?? '').trim().toLowerCase()
  let emailChanged = false
  if (email !== currentEmail) {
    const { error } = await supabase.auth.updateUser({ email })
    if (error) throw friendlyAuthError(error)
    emailChanged = true
  }

  const { error: profileError } = await tables
    .profiles()
    .update({ full_name: name })
    .eq('id', user.id)
  if (profileError) throw friendlyAuthError(profileError)

  if (emailChanged) {
    throw new Error('Profile saved — confirm the new email via the link Supabase sent you.')
  }
}

// ---------------------------------------------------------------------------
// Session discovery
// ---------------------------------------------------------------------------

/** Resolve the signed-in Supabase user to a PublicUser via their profile row. */
export async function fetchSessionUser(): Promise<SessionUser | null> {
  const supabase = requireSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await tables.profiles().select('*').eq('id', user.id).maybeSingle()

  const metaName =
    typeof user.user_metadata?.['full_name'] === 'string'
      ? (user.user_metadata['full_name'] as string)
      : ''
  const email = user.email ?? profile?.email ?? ''
  const name = profile?.full_name?.trim() || metaName.trim() || email.split('@')[0] || 'Student'
  return { id: user.id, name, email }
}

/**
 * Subscribe to session changes. Calls back immediately with the current state
 * (so restored sessions survive a refresh) and on every sign-in/out after.
 * Returns an unsubscribe function for the effect cleanup.
 */
export function watchSession(onChange: (user: SessionUser | null) => void): () => void {
  const supabase = requireSupabase()
  let cancelled = false

  const apply = async () => {
    const user = await fetchSessionUser().catch(() => null)
    if (!cancelled) onChange(user)
  }

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    if (!session) {
      cancelled = true
      onChange(null)
      return
    }
    void apply()
  })

  void apply()

  return () => {
    cancelled = true
    data.subscription.unsubscribe()
  }
}
