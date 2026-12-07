import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { ChevronLeft, ChevronRight, Gauge, Pencil, Plus, Trash2 } from 'lucide-react'
import { createBudgetSchema, updateBudgetSchema, type Budget, type CreateBudgetInput, type UpdateBudgetInput } from '@finnote/shared'
import { BudgetUsage } from '@/components/BudgetUsage'
import { PageIntro } from '@/components/layout/PageIntro'
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, FormError, Input, LoadingRegion, Modal, Select, Skeleton } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useBudgets, useCreateBudget, useDeleteBudget, useUpdateBudget } from '@/hooks/useBudgets'
import { useCategories } from '@/hooks/useCategories'
import { currentMonth, formatMonth, formatMoney, shiftMonth } from '@/lib/format'
import { applyApiError } from '@/lib/forms'
import { sumMoney } from '@/lib/money'
import { errorMessage } from '@/services/api'

type CreateOut = z.output<typeof createBudgetSchema>
type UpdateOut = z.output<typeof updateBudgetSchema>

/** Edit mode: only the limit can change (the category and month are fixed). */
function EditBudgetForm({ budget, onClose }: { budget: Budget; onClose: () => void }) {
  const toast = useToast()
  const update = useUpdateBudget()
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, setError, formState: { errors } } = useForm<UpdateBudgetInput, unknown, UpdateOut>({
    resolver: zodResolver(updateBudgetSchema),
    defaultValues: { limitAmount: budget.limitAmount },
  })
  const onSubmit = handleSubmit((v) => {
    setFormError(null)
    update.mutate({ id: budget.id, input: v }, {
      onSuccess: () => { toast.success('Budget updated'); onClose() },
      onError: (e) => setFormError(applyApiError(e, setError, ['limitAmount'])),
    })
  })
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      <p className="text-sm">Category: <strong>{budget.category.name}</strong></p>
      <Input label="Monthly limit (soʻm)" required inputMode="decimal" error={errors.limitAmount?.message} {...register('limitAmount')} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={update.isPending}>Save changes</Button>
      </div>
    </form>
  )
}

function NewBudgetForm({ month, existing, onClose }: { month: string; existing: Budget[]; onClose: () => void }) {
  const toast = useToast()
  const categories = useCategories()
  const create = useCreateBudget()
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, setError, formState: { errors } } = useForm<CreateBudgetInput, unknown, CreateOut>({
    resolver: zodResolver(createBudgetSchema),
    defaultValues: { categoryId: '', month, limitAmount: '' },
  })
  const onSubmit = handleSubmit((v) => {
    setFormError(null)
    create.mutate(v, {
      onSuccess: () => { toast.success('Budget added'); onClose() },
      onError: (e) => setFormError(applyApiError(e, setError, ['categoryId', 'limitAmount', 'month'])),
    })
  })
  // Only expense categories that have no budget yet this month
  const used = new Set(existing.map((b) => b.category.id))
  const options = (categories.data ?? []).filter((c) => c.type === 'EXPENSE' && !used.has(c.id))
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      <p className="text-sm text-muted">Budget for {formatMonth(month)}</p>
      <Select label="Expense category" required error={errors.categoryId?.message} {...register('categoryId')}>
        <option value="">Choose a category</option>
        {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <Input label="Monthly limit (soʻm)" required inputMode="decimal" error={errors.limitAmount?.message} {...register('limitAmount')} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={create.isPending}>Add budget</Button>
      </div>
    </form>
  )
}

export default function Budgets() {
  const toast = useToast()
  const [month, setMonth] = useState(currentMonth())
  const budgets = useBudgets(month)
  const remove = useDeleteBudget()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)
  const [deleting, setDeleting] = useState<Budget | null>(null)

  const list = budgets.data ?? []
  const openForm = (b: Budget | null) => {
    setEditing(b)
    setFormOpen(true)
  }
  const confirmDelete = () => {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => toast.success('Budget deleted'),
      onError: (e) => toast.error(errorMessage(e)),
      onSettled: () => setDeleting(null),
    })
  }

  return (
    <>
      <PageIntro actions={<Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> Add budget</Button>}>
        Set a spending limit for a category each month and see how much you have used.
      </PageIntro>

      <div className="mb-4 flex items-center gap-2" role="group" aria-label="Choose month">
        <Button variant="secondary" size="sm" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month"><ChevronLeft aria-hidden className="size-4" /></Button>
        <p aria-live="polite" className="min-w-36 text-center text-sm font-semibold">{formatMonth(month)}</p>
        <Button variant="secondary" size="sm" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month"><ChevronRight aria-hidden className="size-4" /></Button>
        {month !== currentMonth() && <Button variant="ghost" size="sm" onClick={() => setMonth(currentMonth())}>This month</Button>}
      </div>

      {budgets.isPending ? (
        <LoadingRegion label="Loading budgets" className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24" />)}</LoadingRegion>
      ) : budgets.isError ? (
        <Card><ErrorState error={budgets.error} onRetry={() => void budgets.refetch()} title="Could not load budgets" /></Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState icon={<Gauge className="size-5" />} title={`No budgets for ${formatMonth(month)}`} description="Pick an expense category, like Food or Transport, and set how much you want to spend on it." action={<Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> Add a budget</Button>} />
        </Card>
      ) : (
        <>
          <Card className="mb-4 p-4 sm:p-5">
            <p className="text-sm text-muted">Across all budgets this month</p>
            <p className="num mt-1 text-lg font-semibold">
              {formatMoney(sumMoney(list.map((b) => b.spentAmount)))} <span className="font-normal text-muted">spent of</span> {formatMoney(sumMoney(list.map((b) => b.limitAmount)))}
            </p>
          </Card>
          <ul className="grid gap-4 md:grid-cols-2">
            {list.map((b) => (
              <li key={b.id}>
                <Card className="p-4 sm:p-5">
                  <BudgetUsage budget={b} />
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => openForm(b)} aria-label={`Edit ${b.category.name} budget`}><Pencil aria-hidden className="size-3.5" /> Edit limit</Button>
                    <Button size="sm" variant="secondary" onClick={() => setDeleting(b)} aria-label={`Delete ${b.category.name} budget`}><Trash2 aria-hidden className="size-3.5" /> Delete</Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit budget' : 'Add budget'}>
        {editing ? (
          <EditBudgetForm budget={editing} onClose={() => setFormOpen(false)} />
        ) : (
          <NewBudgetForm month={month} existing={list} onClose={() => setFormOpen(false)} />
        )}
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        title="Delete this budget?"
        message={deleting ? `The ${deleting.category.name} budget for ${formatMonth(deleting.month)} will be removed. Your transactions are not affected.` : ''}
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
