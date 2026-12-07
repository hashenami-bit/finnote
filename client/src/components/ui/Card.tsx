import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function Card({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cn('min-w-0 rounded-lg border border-line bg-surface', className)} {...rest} />
}

/** A card with a heading row (title on the left, optional action on the right). */
export function CardSection({
  title,
  description,
  action,
  children,
  className,
  headingLevel = 2,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  headingLevel?: 2 | 3
}) {
  const H = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <Card className={cn('p-4 sm:p-5', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <H className="text-base font-semibold tracking-tight">{title}</H>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  )
}
