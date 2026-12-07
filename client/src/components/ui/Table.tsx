import type { ComponentProps } from 'react'
import { cn } from '@/lib/cn'

/** Scrolls sideways on small screens instead of breaking the layout. */
export function Table({ caption, className, children, ...rest }: ComponentProps<'table'> & { caption: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-left text-sm', className)} {...rest}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  )
}

export function Th({ className, ...rest }: ComponentProps<'th'>) {
  return (
    <th
      scope="col"
      className={cn('border-b border-line px-3 py-2.5 text-xs font-medium text-muted first:pl-0 last:pr-0', className)}
      {...rest}
    />
  )
}

export function Td({ className, ...rest }: ComponentProps<'td'>) {
  return <td className={cn('border-b border-line px-3 py-3 align-middle first:pl-0 last:pr-0', className)} {...rest} />
}
