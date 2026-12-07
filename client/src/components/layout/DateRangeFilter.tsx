import { periodLabels, periodPresets, type PeriodPreset } from '@finnote/shared'
import { useDateRange } from '@/context/DateRangeContext'
import { formatDate } from '@/lib/format'

/** Period picker for Dashboard and Analytics. Choosing "Custom range" shows two date inputs. */
export function DateRangeFilter() {
  const { preset, from, to, setPreset, setCustom } = useDateRange()
  const inputClass = 'h-9 rounded-md border border-field bg-surface px-2 text-sm'
  return (
    <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
      <div className="flex flex-col gap-1">
        <label htmlFor="period" className="text-xs font-medium text-muted">
          Period
        </label>
        <select
          id="period"
          value={preset}
          onChange={(e) => setPreset(e.target.value as PeriodPreset)}
          className={`${inputClass} pr-8`}
        >
          {periodPresets.map((p) => (
            <option key={p} value={p}>
              {periodLabels[p]}
            </option>
          ))}
        </select>
      </div>
      {preset === 'custom' && (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="range-from" className="text-xs font-medium text-muted">
              From
            </label>
            <input id="range-from" type="date" value={from} max={to} onChange={(e) => e.target.value && setCustom(e.target.value, to)} className={inputClass} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="range-to" className="text-xs font-medium text-muted">
              To
            </label>
            <input id="range-to" type="date" value={to} min={from} onChange={(e) => e.target.value && setCustom(from, e.target.value)} className={inputClass} />
          </div>
        </>
      )}
      <p className="pb-2 text-sm text-muted">
        {formatDate(from)} to {formatDate(to)}
      </p>
    </div>
  )
}
