import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface FieldShellProps {
  id: string
  label: string
  error?: string
  hint?: string
  required?: boolean
  children: ReactNode
  className?: string
}

/** Label + control + hint + error message. The label is tied to the control through `id`. */
export function Field({ id, label, error: rawError, hint, required, children, className }: FieldShellProps) {
  // The shared rules say "Invalid id" for an empty select; say what the person should do instead
  const error = rawError === 'Invalid id' ? 'Choose an option from the list' : rawError
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {required && (
          <span aria-hidden className="text-muted">
            {' '}
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

const controlClass =
  'w-full rounded-md border bg-surface px-3 text-base text-ink placeholder:text-muted/70 sm:text-sm ' +
  'disabled:opacity-60'

interface Common {
  label: string
  error?: string
  hint?: string
  wrapperClassName?: string
}

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined
}

export function Input({ label, error, hint, wrapperClassName, className, required, ...rest }: Common & ComponentProps<'input'>) {
  const id = useId()
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      <input
        id={id}
        required={required}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, hint)}
        className={cn(controlClass, 'h-10', error ? 'border-danger' : 'border-field', className)}
        {...rest}
      />
    </Field>
  )
}

export function Select({
  label,
  error,
  hint,
  wrapperClassName,
  className,
  required,
  children,
  ...rest
}: Common & ComponentProps<'select'>) {
  const id = useId()
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      <select
        id={id}
        required={required}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, hint)}
        className={cn(controlClass, 'h-10', error ? 'border-danger' : 'border-field', className)}
        {...rest}
      >
        {children}
      </select>
    </Field>
  )
}

export function Textarea({ label, error, hint, wrapperClassName, className, required, ...rest }: Common & ComponentProps<'textarea'>) {
  const id = useId()
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={wrapperClassName}>
      <textarea
        id={id}
        required={required}
        rows={3}
        aria-invalid={!!error}
        aria-describedby={describedBy(id, error, hint)}
        className={cn(controlClass, 'py-2', error ? 'border-danger' : 'border-field', className)}
        {...rest}
      />
    </Field>
  )
}

/** Form-level error (for problems that do not belong to one field). */
export function FormError({ message }: { message?: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-md border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">
      {message}
    </p>
  )
}
