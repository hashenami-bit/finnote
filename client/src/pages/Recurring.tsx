import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { Pencil, Play, Plus, RefreshCw, Trash2 } from 'lucide-react'
import {
  createRecurringSchema,
  frequencies,
  updateRecurringSchema,
  type CreateRecurringInput,
  type RecurringTransaction,
  type UpdateRecurringInput,
} from '@finnote/shared'
import { PageIntro } from '@/components/layout/PageIntro'
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, FormError, Input, Modal, MoneyText, Select, SkeletonRows, Table, Td, Th } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { useCreateRecurring, useDeleteRecurring, useRecurring, useRunRecurring, useUpdateRecurring } from '@/hooks/useRecurring'
import { emptyToNull, formatDate, today } from '@/lib/format'
import { applyApiError } from '@/lib/forms'
import { errorMessage } from '@/services/api'

const frequencyLabel = { WEEKLY: 'Weekly', MONTHLY: 'Monthly', YEARLY: 'Yearly' } as const
type CreateOut = z.output<typeof createRecurringSchema>
type UpdateOut = z.output<typeof updateRecurringSchema>

function NewForm({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const accounts = useAccounts()
  const categories = useCategories()
  const create = useCreateRecurring()
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, setError, setValue, control, formState: { errors } } = useForm<CreateRecurringInput, unknown, CreateOut>({
    resolver: zodResolver(createRecurringSchema),
    defaultValues: { type: 'EXPENSE', frequency: 'MONTHLY', title: '', amount: '', accountId: '', categoryId: '', startDate: today(), endDate: '' },
  })
  const type = useWatch({ control, name: 'type' })
  const matching = (categories.data ?? []).filter((c) => c.type === type)

  const onSubmit = handleSubmit((v) => {
    setFormError(null)
    create.mutate(v, {
      onSuccess: () => { toast.success('Recurring transaction added'); onClose() },
      onError: (e) => setFormError(applyApiError(e, setError, ['accountId', 'categoryId', 'title', 'amount', 'type', 'frequency', 'startDate', 'endDate'])),
    })
  })
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Type" required error={errors.type?.message} {...register('type', { onChange: () => setValue('categoryId', '') })}>
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </Select>
        <Select label="Repeats" required error={errors.frequency?.message} {...register('frequency')}>
          {frequencies.map((f) => <option key={f} value={f}>{frequencyLabel[f]}</option>)}
        </Select>
      </div>
      <Input label="Title" required placeholder="e.g. Rent" error={errors.title?.message} {...register('title')} />
      <Input label="Amount (soʻm)" required inputMode="decimal" error={errors.amount?.message} {...register('amount')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Account" required error={errors.accountId?.message} {...register('accountId')}>
          <option value="">Choose an account</option>
          {(accounts.data ?? []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
        <Select label="Category" error={errors.categoryId?.message} {...register('categoryId', { setValueAs: emptyToNull })}>
          <option value="">No category</option>
          {matching.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Input label="Start date" type="date" required error={errors.startDate?.message} {...register('startDate')} />
        <Input label="End date (optional)" type="date" error={errors.endDate?.message} {...register('endDate', { setValueAs: emptyToNull })} />
      </div>
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={create.isPending}>Add</Button>
      </div>
    </form>
  )
}

/** Editing can change title, amount, category and end date. Account, type, frequency and start date are fixed. */
function EditForm({ item, onClose }: { item: RecurringTransaction; onClose: () => void }) {
  const toast = useToast()
  const categories = useCategories()
  const update = useUpdateRecurring()
  const [formError, setFormError] = useState<string | null>(null)
  const { register, handleSubmit, setError, formState: { errors } } = useForm<UpdateRecurringInput, unknown, UpdateOut>({
    resolver: zodResolver(updateRecurringSchema),
    defaultValues: { title: item.title, amount: item.amount, categoryId: item.category?.id ?? '', endDate: item.endDate?.slice(0, 10) ?? '' },
  })
  const matching = (categories.data ?? []).filter((c) => c.type === item.type)
  const onSubmit = handleSubmit((v) => {
    setFormError(null)
    update.mutate({ id: item.id, input: v }, {
      onSuccess: () => { toast.success('Recurring transaction updated'); onClose() },
      onError: (e) => setFormError(applyApiError(e, setError, ['title', 'amount', 'categoryId', 'endDate'])),
    })
  })
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      <p className="text-sm text-muted">{item.type === 'INCOME' ? 'Income' : 'Expense'}, {frequencyLabel[item.frequency].toLowerCase()}, from {formatDate(item.startDate)}, in {item.account.name}.</p>
      <Input label="Title" required error={errors.title?.message} {...register('title')} />
      <Input label="Amount (soʻm)" required inputMode="decimal" error={errors.amount?.message} {...register('amount')} />
      <Select label="Category" error={errors.categoryId?.message} {...register('categoryId', { setValueAs: emptyToNull })}>
        <option value="">No category</option>
        {matching.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <Input label="End date (optional)" type="date" error={errors.endDate?.message} {...register('endDate', { setValueAs: emptyToNull })} />
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={update.isPending}>Save changes</Button>
      </div>
    </form>
  )
}

/** "Ended" once the next date is past the end date, "Paused" for inactive rules, else the next date. */
function nextDueText(r: RecurringTransaction): string {
  if (!r.isActive) return 'Paused'
  if (r.endDate && r.nextExecutionDate.slice(0, 10) > r.endDate.slice(0, 10)) return 'Ended'
  return formatDate(r.nextExecutionDate)
}

function ActiveSwitch({ item }: { item: RecurringTransaction }) {
  const toast = useToast()
  const update = useUpdateRecurring()
  const toggle = () =>
    update.mutate(
      { id: item.id, input: { isActive: !item.isActive } },
      { onSuccess: () => toast.success(item.isActive ? 'Paused' : 'Resumed'), onError: (e) => toast.error(errorMessage(e)) },
    )
  return (
    <button
      type="button"
      role="switch"
      aria-checked={item.isActive}
      aria-label={`${item.title} is ${item.isActive ? 'active' : 'paused'}`}
      onClick={toggle}
      disabled={update.isPending}
      className={`inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs font-medium ${item.isActive ? 'border-accent bg-accent-soft text-accent-text' : 'border-field text-muted'}`}
    >
      <span className={`block size-4 rounded-full ${item.isActive ? 'bg-accent' : 'bg-field'}`} aria-hidden />
      {item.isActive ? 'Active' : 'Paused'}
    </button>
  )
}

export default function Recurring() {
  const toast = useToast()
  const list = useRecurring()
  const run = useRunRecurring()
  const remove = useDeleteRecurring()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<RecurringTransaction | null>(null)
  const [deleting, setDeleting] = useState<RecurringTransaction | null>(null)

  const openForm = (r: RecurringTransaction | null) => {
    setEditing(r)
    setFormOpen(true)
  }
  const postDue = () =>
    run.mutate(undefined, {
      onSuccess: (r) => toast.success(r.created === 0 ? 'Nothing was due today' : `${r.created} transaction${r.created === 1 ? '' : 's'} posted`),
      onError: (e) => toast.error(errorMessage(e)),
    })
  const confirmDelete = () => {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => toast.success('Recurring transaction deleted'),
      onError: (e) => toast.error(errorMessage(e)),
      onSettled: () => setDeleting(null),
    })
  }

  const items = list.data ?? []
  return (
    <>
      <PageIntro
        actions={
          <>
            <Button variant="secondary" onClick={postDue} loading={run.isPending}><Play aria-hidden className="size-4" /> Post due items</Button>
            <Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> Add recurring</Button>
          </>
        }
      >
        Repeating income and bills, such as salary or rent. FINNOTE does not post these automatically: press Post due items to create the transactions that are due. Resuming a paused rule skips payments missed while paused.
      </PageIntro>

      <Card className="p-4 sm:p-5">
        {list.isPending ? (
          <SkeletonRows rows={4} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} title="Could not load recurring transactions" />
        ) : items.length === 0 ? (
          <EmptyState icon={<RefreshCw className="size-5" />} title="Nothing repeats yet" description="Add salary, rent or subscriptions once and post them whenever they are due." action={<Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> Add a recurring transaction</Button>} />
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Recurring transactions">
                <thead>
                  <tr><Th>Title</Th><Th>Repeats</Th><Th>Next due</Th><Th>Account</Th><Th className="text-right">Amount</Th><Th>Status</Th><Th className="text-right"><span className="sr-only">Actions</span></Th></tr>
                </thead>
                <tbody>
                  {items.map((r) => (
                    <tr key={r.id}>
                      <Td className="font-medium">{r.title}</Td>
                      <Td><Badge>{frequencyLabel[r.frequency]}</Badge></Td>
                      <Td className="whitespace-nowrap">{nextDueText(r)}</Td>
                      <Td>{r.account.name}</Td>
                      <Td className="text-right"><MoneyText value={r.amount} type={r.type} className="font-medium" /></Td>
                      <Td><ActiveSwitch item={r} /></Td>
                      <Td className="whitespace-nowrap text-right">
                        <button type="button" onClick={() => openForm(r)} aria-label={`Edit ${r.title}`} className="rounded p-2 text-muted hover:bg-sunken hover:text-ink"><Pencil aria-hidden className="size-4" /></button>
                        <button type="button" onClick={() => setDeleting(r)} aria-label={`Delete ${r.title}`} className="rounded p-2 text-muted hover:bg-sunken hover:text-danger"><Trash2 aria-hidden className="size-4" /></button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {items.map((r) => (
                <li key={r.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">{r.title}</p>
                    <MoneyText value={r.amount} type={r.type} className="font-medium" />
                  </div>
                  <p className="text-xs text-muted">{frequencyLabel[r.frequency]} · {nextDueText(r) === 'Paused' || nextDueText(r) === 'Ended' ? nextDueText(r) : `next ${nextDueText(r)}`} · {r.account.name}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <ActiveSwitch item={r} />
                    <Button size="sm" variant="secondary" onClick={() => openForm(r)} aria-label={`Edit ${r.title}`}><Pencil aria-hidden className="size-3.5" /> Edit</Button>
                    <Button size="sm" variant="secondary" onClick={() => setDeleting(r)} aria-label={`Delete ${r.title}`}><Trash2 aria-hidden className="size-3.5" /> Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit recurring transaction' : 'Add recurring transaction'}>
        {editing ? <EditForm item={editing} onClose={() => setFormOpen(false)} /> : <NewForm onClose={() => setFormOpen(false)} />}
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        title="Delete this recurring transaction?"
        message={deleting ? `"${deleting.title}" will stop repeating. Transactions already posted stay.` : ''}
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
