import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { rangeForPreset, type PeriodPreset } from '@finnote/shared'

interface DateRangeValue {
  preset: PeriodPreset
  from: string
  to: string
  setPreset: (p: PeriodPreset) => void
  setCustom: (from: string, to: string) => void
}
const DateRangeContext = createContext<DateRangeValue | null>(null)

/** One shared period filter for Dashboard and Analytics (shown in the top bar). */
export function DateRangeProvider({ children }: { children: ReactNode }) {
  const [preset, setPresetState] = useState<PeriodPreset>('this-month')
  const [range, setRange] = useState(() => rangeForPreset('this-month'))

  // A tab left open past midnight / month end: recompute preset ranges when the user comes back
  useEffect(() => {
    if (preset === 'custom') return
    const refresh = () => {
      if (document.visibilityState === 'hidden') return
      const next = rangeForPreset(preset)
      setRange((r) => (r.from === next.from && r.to === next.to ? r : next))
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [preset])

  const value = useMemo<DateRangeValue>(
    () => ({
      preset,
      from: range.from,
      to: range.to,
      setPreset: (p) => {
        setPresetState(p)
        if (p !== 'custom') setRange(rangeForPreset(p))
      },
      setCustom: (from, to) => {
        setPresetState('custom')
        setRange({ from, to })
      },
    }),
    [preset, range],
  )
  return <DateRangeContext.Provider value={value}>{children}</DateRangeContext.Provider>
}

export function useDateRange() {
  const ctx = useContext(DateRangeContext)
  if (!ctx) throw new Error('useDateRange must be used inside DateRangeProvider')
  return ctx
}
