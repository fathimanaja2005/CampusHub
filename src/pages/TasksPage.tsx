import { useMemo, useState } from 'react'
import type { Task } from '../types'
import { PRIORITY_LABEL } from '../types'
import { useApp } from '../store/app-context'
import { useNow } from '../hooks/useNow'
import {
  bucketize,
  isTaskOverdue,
  sortTasks,
  subjectOf,
  type TaskSortKey,
} from '../lib/derive'
import { TaskRow } from '../components/TaskRow'
import { TaskFormModal } from '../components/TaskFormModal'
import { Modal } from '../components/Modal'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'

type StatusFilter = 'all' | 'todo' | 'in-progress' | 'overdue' | 'completed'

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'todo', label: 'To do' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'completed', label: 'Completed' },
]

const SORT_OPTIONS: { value: TaskSortKey; label: string }[] = [
  { value: 'due-asc', label: 'Due date ↑' },
  { value: 'due-desc', label: 'Due date ↓' },
  { value: 'priority', label: 'Priority' },
  { value: 'subject', label: 'Subject' },
]

export function TasksPage() {
  const { state, deleteTask, toast } = useApp()
  const now = useNow(60_000)

  const [status, setStatus] = useState<StatusFilter>('all')
  const [subjectId, setSubjectId] = useState('all')
  const [priority, setPriority] = useState('all')
  const [sortKey, setSortKey] = useState<TaskSortKey>('due-asc')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [deleting, setDeleting] = useState<Task | null>(null)

  const subjectLabel = (id: string) => subjectOf(state, id)?.code ?? '—'

  const buckets = useMemo(() => {
    const filtered = state.tasks.filter((t) => {
      if (status === 'todo' && t.status !== 'todo') return false
      if (status === 'in-progress' && t.status !== 'in-progress') return false
      if (status === 'completed' && t.status !== 'completed') return false
      if (status === 'overdue' && !isTaskOverdue(t, now)) return false
      if (subjectId !== 'all' && t.subjectId !== subjectId) return false
      if (priority !== 'all' && t.priority !== priority) return false
      return true
    })
    const sorted = sortTasks(filtered, sortKey, subjectLabel)
    return bucketize(sorted, now)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.tasks, status, subjectId, priority, sortKey, now])

  const openCount = state.tasks.filter((t) => t.status !== 'completed').length
  const doneCount = state.tasks.length - openCount
  const hasFilters = status !== 'all' || subjectId !== 'all' || priority !== 'all'

  function clearFilters() {
    setStatus('all')
    setSubjectId('all')
    setPriority('all')
  }

  function startAdd() {
    setEditing(null)
    setFormOpen(true)
  }

  function startEdit(task: Task) {
    setEditing(task)
    setFormOpen(true)
  }

  function confirmDelete() {
    if (!deleting) return
    deleteTask(deleting.id)
    toast('Task deleted')
    setDeleting(null)
  }

  return (
    <>
      <header className="page-head">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-sub">
            {openCount} open · {doneCount} completed this semester
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={startAdd}>
          <Icon name="plus" size={15} />
          Add task
        </button>
      </header>

      <div className="filter-bar">
        <div className="seg" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className="seg-btn"
              aria-pressed={status === f.value}
              onClick={() => setStatus(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          className="select"
          aria-label="Filter by subject"
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
        >
          <option value="all">All subjects</option>
          {state.subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} — {s.shortName}
            </option>
          ))}
        </select>
        <select
          className="select"
          aria-label="Filter by priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
        >
          <option value="all">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select
          className="select"
          aria-label="Sort tasks"
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as TaskSortKey)}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              Sort: {o.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>

      {buckets.length === 0 ? (
        <EmptyState
          title="No tasks match these filters"
          hint={hasFilters ? 'Try widening the filters or clear them.' : 'Add your first task to get started.'}
          action={
            hasFilters ? (
              <button type="button" className="btn" onClick={clearFilters}>
                Clear filters
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={startAdd}>
                <Icon name="plus" size={15} />
                Add task
              </button>
            )
          }
        />
      ) : (
        <div className="card">
          <div className="card-pad" style={{ paddingBottom: 4 }}>
            {buckets.map((bucket) => (
              <section key={bucket.key}>
                <h2 className="bucket-head">
                  {bucket.label}
                  <span className="chip">{bucket.tasks.length}</span>
                  {bucket.key === 'overdue' && <span className="chip chip-overdue">Needs attention</span>}
                </h2>
                <div className="task-list">
                  {bucket.tasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      subject={subjectOf(state, task.subjectId)}
                      now={now}
                      onEdit={() => startEdit(task)}
                      onDelete={() => setDeleting(task)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      <TaskFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        subjects={state.subjects}
        editing={editing}
      />

      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete task"
        footer={
          <>
            <button type="button" className="btn" onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger-solid" onClick={confirmDelete}>
              Delete
            </button>
          </>
        }
      >
        <p style={{ fontSize: 14 }}>
          Delete “{deleting?.title}”? This cannot be undone.
        </p>
        {deleting && (
          <p className="note">
            {PRIORITY_LABEL[deleting.priority]} priority · due {deleting.dueAt.replace('T', ' ')}
          </p>
        )}
      </Modal>
    </>
  )
}
