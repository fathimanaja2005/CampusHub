# CampusHub

**🔗 Live:** https://campus-hub-sigma-sandy.vercel.app/ (use the demo account button to try it)

A mobile-first academic productivity dashboard for college students: subjects, tasks, timetable, calendar, exams, progress and announcements in one place.

Built with **React 18 + TypeScript + Vite**, deployable to **Vercel** with zero configuration.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run typecheck  # tsc -b (strict, no emit)
npm run build      # typecheck + production bundle to dist/
npm run preview    # serve the production build locally
```

## Demo account

The auth screen includes a **Use demo account** button. Credentials:

- Email: `demo@campushub.app`
- Password: `demo-2026`

You can also create your own account via **Create account**. Accounts live only in the current browser — see *Authentication note* below.

## Environment variables

Copy `.env.example` to `.env` (or `.env.local`) and adjust as needed:

| Variable | Purpose | Default fallback |
| --- | --- | --- |
| `VITE_APP_NAME` | App name shown in the header/title | `CampusHub` |
| `VITE_SEMESTER_LABEL` | Semester label shown on the dashboard | `Monsoon Semester 2026` |
| `VITE_SUPABASE_URL` | Your Supabase project URL | unset (demo mode) |
| `VITE_SUPABASE_ANON_KEY` | Publishable/anon key (public by design) | unset (demo mode) |

No secrets belong in `VITE_*` variables — everything prefixed `VITE_` is bundled into the client. `.env` / `.env.local` are gitignored; only `.env.example` is committed. Set the two Supabase variables in your Vercel project's Environment Variables as well.

The Supabase Auth paths (sign in/up/Forgot password) fully activate with these two variables:

## Working with subjects

Subjects are fully editable in-app:

- **Add subject** button on the Subjects page (or Edit/Delete on a subject's detail page) opens a form modal with code, name, short name, faculty, credits (0–10), attendance (0–100%) and a muted colour palette.
- Codes are unique per account — validated in the form and again by a unique constraint in the `subjects` table.
- **Deleting a subject is cascade-aware**: the confirmation dialog lists exactly how many tasks, class sessions and exams attached to that subject will be permanently deleted (the DB mirrors this with `ON DELETE CASCADE`).
- In cloud mode every change syncs to Supabase optimistically; the localStorage copy is your offline cache.

1. Push the repo to GitHub.
2. In Vercel: **New Project → Import**, framework preset **Vite**.
3. Build command `npm run build`, output directory `dist` (both detected automatically).
4. Add `VITE_APP_NAME` / `VITE_SEMESTER_LABEL` in **Project → Settings → Environment Variables** if you want non-default values.
5. Deploy. The app uses hash-based routing, so no rewrite rules are needed.

## What's inside

```
src/
  components/   Icon, Checkbox, Modal (focus trap), charts, TaskRow, task form, app shell
  pages/        Dashboard, Tasks, Subjects (+ detail), Timetable, Calendar,
                Exams, Progress, Announcements, Settings, auth (sign in/up/forgot)
  store/        app-context.tsx — single source of truth: state, actions, persistence, toasts
  data/         seed.ts — realistic, internally consistent demo semester
  lib/          datetime helpers, id generator
  hooks/        useNow (ticking clock for "Now" markers and countdowns)
  router.ts     minimal hash router
  styles/       global.css — design tokens (light + dark), all component styles
```

### Data & persistence

- App data persists to `localStorage` under `campushub.data.v1`.
- The signed-in account persists to `localStorage` (keep-signed-in on) or `sessionStorage` (tab-only) under `campushub.auth.v1`.
- **With Supabase configured**, the same localStorage copy acts as an **offline cache**: on every sign-in the full AppState is hydrated from the tables (`subjects`, `tasks`, `class_sessions`, `exams`, `announcements` + per-user `announcement_reads`, settings from `profiles`) via `src/lib/supabase-data.ts`; every mutation writes locally first (optimistic) and syncs to the database behind the same action names. Failed writes surface a toast but never discard the local change.
- Task ids in cloud mode are real uuids (they become the DB primary key); demo mode keeps its short ids.
- **Settings → Reset demo data** restores the original seed in demo mode only; **Export data** downloads your data as JSON.

### Authentication (dual mode)

CampusHub ships **two auth paths**, chosen at runtime:

- **Supabase Auth** (when `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` are set): real sign-in/up, email confirmation, emailed password recovery links, and persistent sessions handled by Supabase. Passwords never touch any CampusHub table. Implemented in `src/lib/supabase-auth.ts`; the SQL schema (including the auto-create-profile trigger) is in `supabase/schema.sql`.
- **Local demo auth** (env vars absent, the default): passwords are salted and SHA-256 hashed before storage, and the hash lives in browser storage. That is *not* production security — it exists so every screen and flow is exercisable without a backend.

All credential logic sits in `src/store/app-context.tsx` (`signIn`, `signUp`, `resetPassword`, `signOut`) plus `src/pages/auth.tsx`; the pages adapt their copy to the active mode via `authMode`. All data mutations in the same store (`addTask`, `addSubject`, `updateSubject`, `deleteSubject`, …) branch on `isSupabaseConfigured` the same way: local optimistic update first, then the DB write.

- All credential logic sits in `src/store/app-context.tsx` (`signIn`, `signUp`, `resetPassword`, `signOut`) plus the auth pages in `src/pages/auth.tsx`.
- To connect a real backend, replace those four functions with API calls returning the same shapes (`PublicUser` / errors), keep the rest of the app untouched, and set tokens via your backend's session mechanism.
- Anywhere the UI says "demo", swap the copy once auth is real.

## Design system

- Type: **IBM Plex Sans** (UI) + **IBM Plex Mono** (numbers/times), loaded in `index.html`.
- Palette: deep navy primary (`--navy`), warm off-white background, charcoal text; green/amber/red reserved strictly for status (completed, upcoming, overdue/urgent).
- Tokens live at the top of `src/styles/global.css`; dark mode via `[data-theme='dark']`, controlled from Settings (Light / Dark / System).
- Mobile-first: bottom navigation under 1000px, sidebar above; all layouts verified down to 360px with no horizontal overflow.
- Accessibility: semantic landmarks, real checkboxes and switches, labelled forms, visible focus rings, skip link, focus-trapped modals, `prefers-reduced-motion` support.

## Verification performed

- `npm run typecheck` and `npm run build` pass clean.
- All 9 sections + auth screens render; task checkboxes update completion stats live; filters/sorting, calendar day selection, exam prep controls, read/unread announcements, settings and theme switching all function.
- No console errors; no horizontal overflow at 390px or 1280px.
