import { useEffect, useState } from 'react'
import type { Subject } from '../types'
import { useApp } from '../store/app-context'
import { Modal } from './Modal'

interface SubjectFormModalProps {
  open: boolean
  onClose(): void
  editing?: Subject | null
  /** Codes already taken by this account — DB enforces unique (user_id, code). */
  existingCodes: string[]
}

/**
 * Muted, desaturated identification tones — deliberately NOT a rainbow picker.
 * The first five values match the seed palette so new subjects blend in.
 */
const PALETTE: string[] = [
  '#3e5c82', // steel blue
  '#4e7a6a', // pine green
  '#7d5a6c', // plum grey
  '#56707e', // slate
  '#8a6d3b', // ochre
  '#6b5a86', // dusty violet
  '#a0522d', // muted terracotta
  '#5c6b57', // olive
]

interface FormState {
  code: string
  name: string
  shortName: string
  faculty: string
  credits: string
  color: string
  attendance: string
}

const EMPTY: FormState = {
  code: '',
  name: '',
  shortName: '',
  faculty: '',
  credits: '3',
  color: PALETTE[0],
  attendance: '',
}

export function SubjectFormModal({ open, onClose, editing, existingCodes }: SubjectFormModalProps) {
  const { addSubject, updateSubject, toast, authMode } = useApp()
  const [form, setForm] = useState<FormState>(EMPTY)
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})

  useEffect(() => {
    if (!open) return
    if (editing) {
      setForm({
        code: editing.code,
        name: editing.name,
        shortName: editing.shortName,
        faculty: editing.faculty,
        credits: String(editing.credits),
        color: editing.color,
        attendance: String(editing.attendance),
      })
    } else {
      setForm(EMPTY)
    }
    setErrors({})
  }, [open, editing])

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const next: typeof errors = {}

    const code = form.code.trim().toUpperCase()
    if (!code) next.code = 'Every subject needs a code.'
    else if (!editing && existingCodes.includes(code)) {
      // The DB also enforces this (unique (user_id, code)); catching it here
      // gives a friendly message instead of a PostgREST error toast.
      next.code = `You already have ${code}. Codes must be unique.`
    }

    if (!form.name.trim()) next.name = 'Give the subject a name.'

    const credits = Number(form.credits)
    if (form.credits.trim() === '' || !Number.isInteger(credits) || credits < 0 || credits > 10) {
      next.credits = 'Credits must be a whole number from 0 to 10.'
    }

    const attendance = form.attendance.trim() === '' ? 0 : Number(form.attendance)
    if (!Number.isFinite(attendance) || attendance < 0 || attendance > 100) {
      next.attendance = 'Attendance must be between 0 and 100%.'
    }

    setErrors(next)
    if (Object.values(next).some(Boolean)) return

    const payload = {
      code,
      name: form.name.trim(),
      shortName: form.shortName.trim() || code.slice(0, 3),
      faculty: form.faculty.trim() || '—',
      credits,
      color: form.color,
      attendance: Math.round(attendance),
    }

    if (editing) {
      updateSubject(editing.id, payload)
      toast('Subject updated')
    } else {
      const subject = addSubject(payload)
      if (authMode === 'supabase') toast('Subject saved — syncing to cloud')
      else toast(`Subject ${subject.code} added`)
    }
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit subject' : 'Add subject'}>
      <form id="subject-form" onSubmit={submit} noValidate>
        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="sf-code">
              Code <span className="req">*</span>
            </label>
            <input
              id="sf-code"
              className="input mono"
              value={form.code}
              onChange={(e) => set('code', e.target.value)}
              placeholder="CS401"
              maxLength={10}
              autoCapitalize="characters"
              aria-invalid={errors.code ? true : undefined}
              aria-describedby={errors.code ? 'sf-code-err' : undefined}
            />
            {errors.code && (
              <p className="field-error" id="sf-code-err">
                {errors.code}
              </p>
            )}
          </div>
          <div className="field">
            <label className="field-label" htmlFor="sf-short">
              Short name
            </label>
            <input
              id="sf-short"
              className="input"
              value={form.shortName}
              onChange={(e) => set('shortName', e.target.value)}
              placeholder="DBMS"
              maxLength={12}
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="sf-name">
            Subject name <span className="req">*</span>
          </label>
          <input
            id="sf-name"
            className="input"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Database Management Systems"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? 'sf-name-err' : undefined}
          />
          {errors.name && (
            <p className="field-error" id="sf-name-err">
              {errors.name}
            </p>
          )}
        </div>

        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="sf-faculty">
              Faculty
            </label>
            <input
              id="sf-faculty"
              className="input"
              value={form.faculty}
              onChange={(e) => set('faculty', e.target.value)}
              placeholder="Dr. R. Iyer"
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="sf-credits">
              Credits <span className="req">*</span>
            </label>
            <input
              id="sf-credits"
              className="input"
              type="number"
              min={0}
              max={10}
              step={1}
              value={form.credits}
              onChange={(e) => set('credits', e.target.value)}
              aria-invalid={errors.credits ? true : undefined}
              aria-describedby={errors.credits ? 'sf-credits-err' : undefined}
            />
            {errors.credits && (
              <p className="field-error" id="sf-credits-err">
                {errors.credits}
              </p>
            )}
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="sf-attendance">
            Attendance (%) <span className="req">*</span>
          </label>
          <input
            id="sf-attendance"
            className="input"
            type="number"
            min={0}
            max={100}
            step={1}
            value={form.attendance}
            onChange={(e) => set('attendance', e.target.value)}
            placeholder="85"
            aria-invalid={errors.attendance ? true : undefined}
            aria-describedby={errors.attendance ? 'sf-attendance-err' : undefined}
          />
          {errors.attendance && (
            <p className="field-error" id="sf-attendance-err">
              {errors.attendance}
            </p>
          )}
        </div>

        <fieldset className="field">
          <legend className="field-label">Colour</legend>
          <div className="color-swatch-row" role="radiogroup" aria-label="Subject colour">
            {PALETTE.map((hex) => (
              <button
                key={hex}
                type="button"
                role="radio"
                aria-checked={form.color === hex}
                aria-label={`Colour ${hex}`}
                className={`color-swatch${form.color === hex ? ' selected' : ''}`}
                style={{ background: hex }}
                onClick={() => set('color', hex)}
              />
            ))}
          </div>
          <p className="field-hint">Colour identifies the subject in charts and the timetable only.</p>
        </fieldset>
      </form>
    </Modal>
  )
}
