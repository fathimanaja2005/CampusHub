import { useEffect, useState } from 'react'
import type { Subject, Task, TaskKind, Priority } from '../types'
import { PRIORITY_LABEL, TASK_KIND_LABEL } from '../types'
import { parseLocalISO, toLocalISO } from '../lib/datetime'
import { useApp } from '../store/app-context'
import { Modal } from './Modal'
import { Icon } from './Icon'

interface TaskFormModalProps {
  open: boolean
  onClose(): void
  subjects: Subject[]
  editing?: Task | null
  /** Local ISO date "YYYY-MM-DD" prefill for quick-add. */
  defaultDate?: string
  defaultTime?: string
  defaultSubjectId?: string
}

const KINDS: TaskKind[] = ['assignment', 'lab', 'reading', 'revision', 'project']
const PRIORITIES: Priority[] = ['high', 'medium', 'low']

export function TaskFormModal({
  open,
  onClose,
  subjects,
  editing,
  defaultDate,
  defaultTime = '17:00',
  defaultSubjectId,
}: TaskFormModalProps) {
  const { addTask, updateTask, toast } = useApp()

  const [title, setTitle] = useState('')
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? '')
  const [kind, setKind] = useState<TaskKind>('assignment')
  const [date, setDate] = useState('')
  const [time, setTime] = useState(defaultTime)
  const [priority, setPriority] = useState<Priority>('medium')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState<{ title?: string; date?: string }>({})

  useEffect(() => {
    if (!open) return
    if (editing) {
      const due = parseLocalISO(editing.dueAt)
      setTitle(editing.title)
      setSubjectId(editing.subjectId)
      setKind(editing.kind)
      setDate(`${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`)
      setTime(`${String(due.getHours()).padStart(2, '0')}:${String(due.getMinutes()).padStart(2, '0')}`)
      setPriority(editing.priority)
      setNotes(editing.notes ?? '')
    } else {
      const now = new Date()
      const d = defaultDate ?? toLocalISO(now).slice(0, 10)
      setTitle('')
      setSubjectId(defaultSubjectId ?? subjects[0]?.id ?? '')
      setKind('assignment')
      setDate(d)
      setTime(defaultTime)
      setPriority('medium')
      setNotes('')
    }
    setErrors({})
  }, [open, editing, defaultDate, defaultTime, defaultSubjectId, subjects])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const nextErrors: typeof errors = {}
    if (!title.trim()) nextErrors.title = 'Give the task a title.'
    if (!date) nextErrors.date = 'Choose a due date.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const dueAt = `${date}T${time || '17:00'}`
    if (editing) {
      updateTask(editing.id, {
        title: title.trim(),
        subjectId,
        kind,
        dueAt,
        priority,
        notes: notes.trim() || undefined,
      })
      toast('Task updated')
    } else {
      addTask({
        title: title.trim(),
        subjectId,
        kind,
        dueAt,
        priority,
        notes: notes.trim() || undefined,
      })
      toast('Task added')
    }
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit task' : 'Add task'}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="task-form" className="btn btn-primary">
            {editing ? 'Save changes' : 'Add task'}
          </button>
        </>
      }
    >
      <form id="task-form" onSubmit={submit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor="tf-title">
            Task <span className="req">*</span>
          </label>
          <input
            id="tf-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. CN Assignment 4 — routing algorithms"
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? 'tf-title-err' : undefined}
          />
          {errors.title && (
            <p className="field-error" id="tf-title-err">
              {errors.title}
            </p>
          )}
        </div>

        <div className="form-grid">
          <div className="field">
            <label className="field-label" htmlFor="tf-subject">
              Subject
            </label>
            <select id="tf-subject" className="select" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.shortName}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="tf-kind">
              Type
            </label>
            <select id="tf-kind" className="select" value={kind} onChange={(e) => setKind(e.target.value as TaskKind)}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {TASK_KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="tf-date">
              Due date <span className="req">*</span>
            </label>
            <input
              id="tf-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={errors.date ? true : undefined}
              aria-describedby={errors.date ? 'tf-date-err' : undefined}
            />
            {errors.date && (
              <p className="field-error" id="tf-date-err">
                {errors.date}
              </p>
            )}
          </div>
          <div className="field">
            <label className="field-label" htmlFor="tf-time">
              Due time
            </label>
            <input id="tf-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="tf-priority">
              Priority
            </label>
            <select
              id="tf-priority"
              className="select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
            >
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="tf-notes">
            Notes
          </label>
          <textarea
            id="tf-notes"
            className="textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Submission format, chapters, reminders…"
          />
        </div>

        <p className="field-hint">
          <Icon name="check" size={12} /> Tick a task’s checkbox any time to mark it completed.
        </p>
      </form>
    </Modal>
  )
}
