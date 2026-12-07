import { cn } from '@/lib/cn'

/** The FINNOTE mark (same drawing as public/favicon.svg) with the wordmark. */
export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg aria-hidden viewBox="0 0 32 32" className="size-7 shrink-0">
        <rect width="32" height="32" rx="7" fill="#0f766e" />
        <path d="M10 23V9h12M10 16h9" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {showText && <span className="text-[15px] font-semibold tracking-tight">FINNOTE</span>}
    </span>
  )
}
