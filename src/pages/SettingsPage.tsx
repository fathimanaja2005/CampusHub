import { useState } from 'react'
import type { ThemePreference } from '../types'
import { useApp } from '../store/app-context'
import { Icon } from '../components/Icon'
import { Modal } from '../components/Modal'

const EMAIL_RE = /^\S+@\S+\.\S+$/

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange(v: boolean): void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  )
}

export function SettingsPage() {
  const { state, user, updateSettings, updateProfile, signOut, resetDemoData, toast } = useApp()
  const { settings } = state

  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [profileError, setProfileError] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)

  function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setProfileError('Enter your name.')
      return
    }
    if (!EMAIL_RE.test(email.trim())) {
      setProfileError('Enter a valid email address.')
      return
    }
    setProfileError(null)
    updateProfile(name, email)
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'campushub-data.json'
    a.click()
    URL.revokeObjectURL(url)
    toast('Data exported as JSON')
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Account, preferences and data controls</p>
        </div>
      </header>

      <div style={{ maxWidth: 720 }}>
        {/* Account */}
        <section className="settings-section card card-pad">
          <h2 className="section-title">Account</h2>
          <form onSubmit={saveProfile} noValidate style={{ marginTop: 12 }}>
            {profileError && (
              <div className="form-error" role="alert">
                <Icon name="alert" size={15} />
                <span>{profileError}</span>
              </div>
            )}
            <div className="form-grid">
              <div className="field">
                <label className="field-label" htmlFor="set-name">
                  Full name
                </label>
                <input
                  id="set-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="set-email">
                  Email
                </label>
                <input
                  id="set-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                Save profile
              </button>
            </div>
          </form>
        </section>

        {/* Preferences */}
        <section className="settings-section card card-pad">
          <h2 className="section-title">Preferences</h2>
          <div style={{ marginTop: 6 }}>
            <div className="setting-row">
              <div className="setting-info">
                <p className="setting-name">Deadline notifications</p>
                <p className="setting-desc">Flag tasks that are due within a day</p>
              </div>
              <Switch
                checked={settings.notifyDeadlines}
                onChange={(v) => updateSettings({ notifyDeadlines: v })}
                label="Deadline notifications"
              />
            </div>
            <div className="setting-row">
              <div className="setting-info">
                <p className="setting-name">Exam reminders</p>
                <p className="setting-desc">Highlight exams starting within 48 hours</p>
              </div>
              <Switch
                checked={settings.notifyExams}
                onChange={(v) => updateSettings({ notifyExams: v })}
                label="Exam reminders"
              />
            </div>
            <div className="setting-row">
              <div className="setting-info">
                <p className="setting-name">Week starts on</p>
                <p className="setting-desc">Used by the calendar and weekly charts</p>
              </div>
              <div className="seg" role="group" aria-label="Week starts on">
                <button
                  type="button"
                  className="seg-btn"
                  aria-pressed={settings.weekStartsOn === 1}
                  onClick={() => updateSettings({ weekStartsOn: 1 })}
                >
                  Monday
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  aria-pressed={settings.weekStartsOn === 0}
                  onClick={() => updateSettings({ weekStartsOn: 0 })}
                >
                  Sunday
                </button>
              </div>
            </div>
            <div className="setting-row">
              <div className="setting-info">
                <p className="setting-name">Show weekends in calendar</p>
                <p className="setting-desc">Hide them for a Mon–Fri academic view</p>
              </div>
              <Switch
                checked={settings.showWeekends}
                onChange={(v) => updateSettings({ showWeekends: v })}
                label="Show weekends in calendar"
              />
            </div>
          </div>
          <p className="note">
            Preferences are saved on this device. Push/email delivery needs a connected backend.
          </p>
        </section>

        {/* Appearance */}
        <section className="settings-section card card-pad">
          <h2 className="section-title">Appearance</h2>
          <div className="setting-row" style={{ borderBottom: 'none' }}>
            <div className="setting-info">
              <p className="setting-name">Theme</p>
              <p className="setting-desc">System follows your device setting</p>
            </div>
            <div className="seg" role="group" aria-label="Theme">
              {(['light', 'dark', 'system'] as ThemePreference[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className="seg-btn"
                  aria-pressed={settings.theme === t}
                  onClick={() => updateSettings({ theme: t })}
                >
                  {t === 'light' ? 'Light' : t === 'dark' ? 'Dark' : 'System'}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Privacy & data */}
        <section className="settings-section card card-pad">
          <h2 className="section-title">Privacy &amp; data</h2>
          <div style={{ marginTop: 6 }}>
            <div className="setting-row">
              <div className="setting-info">
                <p className="setting-name">Keep me signed in on this device</p>
                <p className="setting-desc">
                  Off = sign-in lasts only for this browser tab session
                </p>
              </div>
              <Switch
                checked={settings.keepSignedIn}
                onChange={(v) => updateSettings({ keepSignedIn: v })}
                label="Keep me signed in on this device"
              />
            </div>
            <div className="setting-row" style={{ borderBottom: 'none' }}>
              <div className="setting-info">
                <p className="setting-name">Data visibility</p>
                <p className="setting-desc">
                  Tasks, exams and settings live only in this browser. No data is sent to any
                  server.
                </p>
              </div>
            </div>
          </div>
          <div className="inline-actions" style={{ marginTop: 12 }}>
            <button type="button" className="btn" onClick={exportData}>
              <Icon name="download" size={15} />
              Export data
            </button>
            <button type="button" className="btn" onClick={() => setResetOpen(true)}>
              <Icon name="refresh" size={15} />
              Reset demo data
            </button>
            <button type="button" className="btn btn-danger" onClick={signOut}>
              <Icon name="logout" size={15} />
              Sign out
            </button>
          </div>
          <p className="note">
            This build is a demo: accounts are local to your browser and are not production-grade
            authentication.
          </p>
        </section>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demo data"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setResetOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger-solid"
              onClick={() => {
                resetDemoData()
                setResetOpen(false)
              }}
            >
              Reset
            </button>
          </>
        }
      >
        <p style={{ fontSize: 14 }}>
          Tasks, exams and announcements return to the sample semester plan, with dates
          recalculated from today. Your profile and settings are kept.
        </p>
      </Modal>
    </>
  )
}
