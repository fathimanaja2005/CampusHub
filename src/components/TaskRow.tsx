import type { Task, Subject } from '../types'
import { PRIORITY_LABEL, TASK_KIND_LABEL } from '../types'
import { fmtDay, fmtTime, parseLocalISO } from '../lib/datetime'
import { isTaskOverdue } from '../lib/derive'
import { useApp } from '../store/app-context'
import { Checkbox, CheckboxLabel } from './Checkbox'
import { Icon } from './Icon'

interface TaskRowProps {
  task: Task
  subject?: Subject
  now: Date
  showSubject?: boolean
  onEdit?(): void
  onDelete?(): void
}

export function priorityChipClass(priority: Task['priority']): string {
  return priority === 'high' ? 'chip chip-high' : priority === 'medium' ? 'chip chip-medium' : 'chip chip-low'
}

export function TaskRow({ task, subject, now, showSubject = true, onEdit, onDelete }: TaskRowProps) {
  const { toggleTask } = useApp()
  const done = task.status === 'completed'
  const overdue = isTaskOverdue(task, now)
  const due = parseLocalISO(task.dueAt)
  const cbId = `task-cb-${task.id}`

  return (
    <div className="task-row">
      <Checkbox
        htmlId={cbId}
        checked={done}
        onToggle={() => toggleTask(task.id)}
        label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as completed`}
      />
      <div className="task-main">
        <CheckboxLabel htmlFor={cbId}>
          <span className={`task-title${done ? ' done' : ''}`}>{task.title}</span>
        </CheckboxLabel>
        <div className="task-meta">
          {showSubject && subject && <span>{subject.code}</span>}
          <span className="mono">
            {fmtDay(due)} · {fmtTime(due)}
          </span>
          <span className={priorityChipClass(task.priority)}>{PRIORITY_LABEL[task.priority]}</span>
          <span className="chip">{TASK_KIND_LABEL[task.kind]}</span>
          {overdue && <span className="chip chip-overdue">Overdue</span>}
        </div>
        {task.notes && <p className="task-notes">{task.notes}</p>}
      </div>
      {(onEdit || onDelete) && (
        <div className="task-actions">
          {onEdit && (
            <button
              type="button"
              className="icon-btn"
              onClick={onEdit}
              aria-label={`Edit task: ${task.title}`}
            >
              <Icon name="pencil" size={15} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="icon-btn danger"
              onClick={onDelete}
              aria-label={`Delete task: ${task.title}`}
            >
              <Icon name="trash" size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
