import type { Goal } from '@finnote/shared'
import { ProgressBar } from '@/components/ui'
import { formatMoney } from '@/lib/format'

/** Goal progress as a bar plus words: "X of Y (Z%)". */
export function GoalProgress({ goal }: { goal: Goal }) {
  return (
    <div>
      <ProgressBar value={goal.progressPercent} label={`${goal.name} progress`} />
      <p className="num mt-1.5 text-xs text-muted">
        {formatMoney(goal.savedAmount)} of {formatMoney(goal.targetAmount)}{' '}
        <span className="font-medium text-ink">({goal.progressPercent}%)</span>
      </p>
    </div>
  )
}
