import type { ComponentProps } from 'react'
import { Link, type LinkProps } from 'react-router'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'brand' | 'secondary' | 'outline' | 'ghost' | 'danger'
type Size = 'sm' | 'md'

/** Shared look for buttons and button-styled links. */
export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra?: string) {
  return cn(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-md font-medium transition-colors',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    size === 'md' ? 'h-10 px-4 text-sm' : 'h-8 px-3 text-sm',
    // Everyday actions are black; red is kept for the brand call-to-action and for danger
    variant === 'primary' && 'bg-ink text-bg hover:bg-ink/85',
    variant === 'brand' && 'bg-accent text-white hover:bg-accent-hover',
    variant === 'secondary' && 'border border-field bg-surface text-ink hover:bg-sunken',
    variant === 'outline' && 'border border-field text-ink hover:bg-sunken', // no fill: for the black hero
    variant === 'ghost' && 'text-ink hover:bg-sunken',
    variant === 'danger' && 'bg-danger text-white hover:opacity-90 dark:text-black',
    extra,
  )
}

interface ButtonProps extends ComponentProps<'button'> {
  variant?: Variant
  size?: Size
  /** Shows a spinner and disables the button while a request runs. */
  loading?: boolean
}

export function Button({ variant, size, loading, className, children, disabled, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || loading} className={buttonClass(variant, size, className)} {...rest}>
      {loading && <Loader2 aria-hidden className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

export function ButtonLink({
  variant,
  size,
  className,
  ...rest
}: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />
}
