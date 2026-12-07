import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Archive, CheckCircle2, Pencil, Plus, RotateCcw, Target, Trash2 } from 'lucide-react'
import {
  createContributionSchema,
  createGoalSchema,
  type CreateContributionInput,
  type CreateGoalInput,
  type Goal,
  type GoalStatus,
} from '@finnote/shared'
import { GoalProgress } from '@/components/GoalProgress'
import { PageIntro } from '@/components/layout/PageIntro'
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, FormError, Input, LoadingRegion, Modal, Skeleton, Textarea } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import {
  useAddContribution,
  useCreateGoal,
  useDeleteContribution,
  useDeleteGoal,
  useGoal,
  useGoals,
  useUpdateGoal,
} from '@/hooks/useGoals'
import { emptyToNull, formatDate, formatMoney, today } from '@/lib/format'
import { applyApiError } from '@/lib/forms'
import { errorMessage } from '@/services/api'

const statusLabel: Record<GoalStatus, string> = { ACTIVE: 'Active', COMPLETED: 'Completed', ARCHIVED: 'Archived' }
const statusTone = { ACTIVE: 'accent', COMPLETED: 'neutral', ARCHIVED: 'neutral' } as const

/* ---------- create / edit goal ---------- */
type GoalOutput = z.output<typeof createGoalSchema>

function GoalForm({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const toast = useToast()
  const create = useCreateGoal()
  const update = useUpdateGoal()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateGoalInput, unknown, GoalOutput>({
    resolver: zodResolver(createGoalSchema),
    defaultValues: { name: goal?.name ?? '', targetAmount: goal?.targetAmount ?? '', targetDate: goal?.targetDate?.slice(0, 10) ?? '', description: goal?.description ?? '' },
  })
  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    const handlers = {
      onSuccess: () => {
        toast.success(goal ? 'Goal updated' : 'Goal created')
        onClose()
      },
      onError: (e: unknown) => setFormError(applyApiError(e, setError, ['name', 'targetAmount', 'targetDate', 'description'])),
    }
    if (goal) update.mutate({ id: goal.id, input: values }, handlers)
    else create.mutate(values, handlers)
  })
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      <Input label="Goal name" required placeholder="e.g. New laptop" error={errors.name?.message} {...register('name')} />
      <Input label="Target amount (soʻm)" required inputMode="decimal" error={errors.targetAmount?.message} {...register('targetAmount')} />
      <Input label="Target date (optional)" type="date" error={errors.targetDate?.message} {...register('targetDate', { setValueAs: emptyToNull })} />
      <Textarea label="Description (optional)" error={errors.description?.message} {...register('description')} />
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={create.isPending || update.isPending}>{goal ? 'Save changes' : 'Create goal'}</Button>
      </div>
    </form>
  )
}

/* ---------- add contribution ---------- */
type ContribOutput = z.output<typeof createContributionSchema>

function ContributionForm({ goalId }: { goalId: string }) {
  const toast = useToast()
  const add = useAddContribution()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<CreateContributionInput, unknown, ContribOutput>({
    resolver: zodResolver(createContributionSchema),
    defaultValues: { amount: '', contributionDate: today(), description: '' },
  })
  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    add.mutate(
      { id: goalId, input: values },
      {
        onSuccess: () => {
          toast.success('Contribution added')
          reset({ amount: '', contributionDate: today(), description: '' })
        },
        onError: (e) => setFormError(applyApiError(e, setError, ['amount', 'contributionDate', 'description'])),
      },
    )
  })
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3 rounded-md bg-sunken p-4">
      <h4 className="text-sm font-semibold">Add a contribution</h4>
      <FormError message={formError} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Amount (soʻm)" required inputMode="decimal" error={errors.amount?.message} {...register('amount')} />
        <Input label="Date" type="date" required error={errors.contributionDate?.message} {...register('contributionDate')} />
      </div>
      <Input label="Note (optional)" error={errors.description?.message} {...register('description')} />
      <Button type="submit" loading={add.isPending}>Add contribution</Button>
    </form>
  )
}

/* ---------- goal details ---------- */
function GoalDetail({ goalId, onClose, onEdit }: { goalId: string; onClose: () => void; onEdit: (g: Goal) => void }) {
  const toast = useToast()
  const detail = useGoal(goalId)
  const update = useUpdateGoal()
  const removeGoal = useDeleteGoal()
  const removeContribution = useDeleteContribution()
  const [confirmGoal, setConfirmGoal] = useState(false)
  const [confirmContribution, setConfirmContribution] = useState<string | null>(null)
  const g = detail.data

  // The toast follows the status the server really returned (it may differ from what was asked)
  const setStatus = (status: GoalStatus, message: string) =>
    update.mutate(
      { id: goalId, input: { status } },
      {
        onSuccess: (saved) => toast.success(saved.status === status ? message : `Goal is now ${statusLabel[saved.status].toLowerCase()}`),
        onError: (e) => toast.error(errorMessage(e)),
      },
    )

  if (detail.isPending) return <LoadingRegion label="Loading goal"><Skeleton className="h-40" /></LoadingRegion>
  if (detail.isError || !g) return <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />

  const contributions = g.contributions ?? []
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={statusTone[g.status]} icon={g.status === 'COMPLETED' ? <CheckCircle2 aria-hidden className="size-3" /> : undefined}>{statusLabel[g.status]}</Badge>
        {g.targetDate && <span className="text-sm text-muted">Target date {formatDate(g.targetDate)}</span>}
      </div>
      {g.description && <p className="text-sm text-muted">{g.description}</p>}
      <GoalProgress goal={g} />

      <div className="flex flex-wrap gap-2">
        {g.status === 'ACTIVE' && <Button size="sm" onClick={() => setStatus('COMPLETED', 'Goal marked as completed')} loading={update.isPending}><CheckCircle2 aria-hidden className="size-4" /> Mark complete</Button>}
        {g.status === 'ACTIVE' && <Button size="sm" variant="secondary" onClick={() => setStatus('ARCHIVED', 'Goal archived')}><Archive aria-hidden className="size-4" /> Archive</Button>}
        {g.status !== 'ACTIVE' && <Button size="sm" variant="secondary" onClick={() => setStatus('ACTIVE', 'Goal is active again')}><RotateCcw aria-hidden className="size-4" /> Make active</Button>}
        <Button size="sm" variant="secondary" onClick={() => onEdit(g)}><Pencil aria-hidden className="size-4" /> Edit</Button>
        <Button size="sm" variant="secondary" onClick={() => setConfirmGoal(true)}><Trash2 aria-hidden className="size-4" /> Delete</Button>
      </div>

      {g.status === 'ACTIVE' && <ContributionForm goalId={g.id} />}

      <section aria-labelledby="contrib-title">
        <h3 id="contrib-title" className="mb-2 text-sm font-semibold">Contributions</h3>
        {contributions.length === 0 ? (
          <p className="text-sm text-muted">No contributions yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {contributions.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="num text-sm font-medium">{formatMoney(c.amount)}</p>
                  <p className="truncate text-xs text-muted">{formatDate(c.contributionDate)}{c.description ? ` · ${c.description}` : ''}</p>
                </div>
                <button type="button" onClick={() => setConfirmContribution(c.id)} aria-label={`Delete contribution of ${formatMoney(c.amount)} on ${formatDate(c.contributionDate)}`} className="rounded p-2 text-muted hover:bg-sunken hover:text-danger"><Trash2 aria-hidden className="size-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={confirmGoal}
        title="Delete this goal?"
        message={`"${g.name}" and its contribution history will be removed. This cannot be undone.`}
        loading={removeGoal.isPending}
        onCancel={() => setConfirmGoal(false)}
        onConfirm={() =>
          removeGoal.mutate(g.id, {
            onSuccess: () => {
              toast.success('Goal deleted')
              onClose()
            },
            onError: (e) => toast.error(errorMessage(e)),
            onSettled: () => setConfirmGoal(false),
          })
        }
      />
      <ConfirmDialog
        open={!!confirmContribution}
        title="Delete this contribution?"
        message="The saved amount will go down by this contribution."
        loading={removeContribution.isPending}
        onCancel={() => setConfirmContribution(null)}
        onConfirm={() =>
          removeContribution.mutate(
            { id: g.id, cid: confirmContribution! },
            {
              onSuccess: () => toast.success('Contribution deleted'),
              onError: (e) => toast.error(errorMessage(e)),
              onSettled: () => setConfirmContribution(null),
            },
          )
        }
      />
    </div>
  )
}

/* ---------- page ---------- */
const tabs: GoalStatus[] = ['ACTIVE', 'COMPLETED', 'ARCHIVED']

export default function Goals() {
  const goals = useGoals()
  const [tab, setTab] = useState<GoalStatus>('ACTIVE')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)

  const all = goals.data ?? []
  const shown = all.filter((g) => g.status === tab)
  const openForm = (g: Goal | null) => {
    setEditing(g)
    setFormOpen(true)
  }

  return (
    <>
      <PageIntro actions={<Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> New goal</Button>}>
        Save toward something specific. Add contributions as you go and watch the progress.
      </PageIntro>

      <div role="group" aria-label="Show goals" className="mb-4 inline-flex rounded-md border border-field p-0.5">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={`rounded px-3 py-1.5 text-sm font-medium ${tab === t ? 'bg-accent text-white' : 'text-muted hover:text-ink'}`}
          >
            {statusLabel[t]} <span className="num opacity-80">({all.filter((g) => g.status === t).length})</span>
          </button>
        ))}
      </div>

      {goals.isPending ? (
        <LoadingRegion label="Loading goals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}
        </LoadingRegion>
      ) : goals.isError ? (
        <Card><ErrorState error={goals.error} onRetry={() => void goals.refetch()} title="Could not load goals" /></Card>
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Target className="size-5" />}
            title={tab === 'ACTIVE' ? 'No active goals' : `No ${statusLabel[tab].toLowerCase()} goals`}
            description={tab === 'ACTIVE' ? 'Create a goal, such as an emergency fund or a new laptop, and add money toward it.' : 'Goals you mark this way will appear here.'}
            action={tab === 'ACTIVE' ? <Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> Create a goal</Button> : undefined}
          />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((g) => (
            <li key={g.id}>
              <Card className="flex h-full flex-col p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="min-w-0 break-words font-semibold">{g.name}</h2>
                  <Badge tone={statusTone[g.status]}>{statusLabel[g.status]}</Badge>
                </div>
                {g.targetDate && <p className="mt-1 text-xs text-muted">Target date {formatDate(g.targetDate)}</p>}
                <div className="mt-4"><GoalProgress goal={g} /></div>
                <div className="mt-auto pt-4">
                  <Button size="sm" variant="secondary" onClick={() => setDetailId(g.id)} aria-label={`Open details for ${g.name}`}>Details and contributions</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit goal' : 'New goal'}>
        <GoalForm goal={editing} onClose={() => setFormOpen(false)} />
      </Modal>
      <Modal open={!!detailId} onClose={() => setDetailId(null)} title={all.find((g) => g.id === detailId)?.name ?? 'Goal details'} size="lg">
        {detailId && <GoalDetail goalId={detailId} onClose={() => setDetailId(null)} onEdit={openForm} />}
      </Modal>
    </>
  )
}
