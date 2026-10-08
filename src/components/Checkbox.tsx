import { useId, type ReactNode } from 'react'

interface TaskCheckboxProps {
  /** Stable DOM id so the row title can also toggle the checkbox. */
  htmlId: string
  checked: boolean
  onToggle(): void
  /** Accessible name when no visible <label> is paired with this checkbox. */
  label: string
  className?: string
}

/**
 * Real <input type="checkbox"> under the hood: keyboard operable, announced
 * correctly by screen readers, with a custom visual box.
 */
export function Checkbox({ htmlId, checked, onToggle, label, className }: TaskCheckboxProps) {
  return (
    <span className={`cb${className ? ` ${className}` : ''}`}>
      <input
        id={htmlId}
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        aria-label={label}
      />
      <label htmlFor={htmlId} className="cb-box" aria-hidden="true">
        <svg viewBox="0 0 12 10">
          <polyline points="1.5 5.2 4.5 8.2 10.5 1.5" />
        </svg>
      </label>
    </span>
  )
}

/** Wraps arbitrary visible content in a clickable label for a checkbox. */
export function CheckboxLabel({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label className="cb-label" htmlFor={htmlFor}>
      {children}
    </label>
  )
}

export function useCheckboxId(): string {
  return useId()
}
