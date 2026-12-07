import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { ArrowRight, Repeat2, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { createTransferSchema, type CreateTransferInput, type Transfer } from '@finnote/shared'
import { PageIntro } from '@/components/layout/PageIntro'
import { Button, CardSection, ConfirmDialog, EmptyState, ErrorState, FormError, Input, MoneyText, Pagination, Select, SkeletonRows, Table, Td, Textarea, Th } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useAccounts } from '@/hooks/useAccounts'
import { useCreateTransfer, useDeleteTransfer, useTransfers } from '@/hooks/useTransfers'
import { formatDate, today } from '@/lib/format'
import { applyApiError } from '@/lib/forms'
import { errorMessage } from '@/services/api'

type Output = z.output<typeof createTransferSchema>
const FIELDS = ['sourceAccountId', 'destinationAccountId', 'amount', 'transferDate', 'description']
const blank = (): CreateTransferInput => ({ sourceAccountId: '', destinationAccountId: '', amount: '', transferDate: today(), description: '' })

export default function Transfers() {
  const toast = useToast()
  const accounts = useAccounts()
  const [page, setPage] = useState(1)
  const list = useTransfers({ page, pageSize: 10 })

  // If the last row of the last page was deleted, step back to the new last page
  const totalPages = list.data?.totalPages
  if (totalPages !== undefined && page > Math.max(1, totalPages)) setPage(Math.max(1, totalPages))
  const create = useCreateTransfer()
  const remove = useDeleteTransfer()
  const [formError, setFormError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Transfer | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<CreateTransferInput, unknown, Output>({ resolver: zodResolver(createTransferSchema), defaultValues: blank() })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    create.mutate(values, {
      onSuccess: () => {
        toast.success('Transfer made')
        reset(blank())
      },
      // INSUFFICIENT_FUNDS (422) arrives here with a clear message from the server
      onError: (e) => setFormError(applyApiError(e, setError, FIELDS)),
    })
  }, () => setFormError(null)) // a new client-side error replaces an old server error

  const confirmDelete = () => {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => toast.success('Transfer deleted'),
      onError: (e) => toast.error(errorMessage(e)),
      onSettled: () => setDeleting(null),
    })
  }

  const accountList = accounts.data ?? []
  const needMore = accounts.isSuccess && accountList.length < 2

  return (
    <div className="space-y-6">
      <PageIntro>Move money between your own accounts. Transfers are not counted as income or expenses.</PageIntro>

      <CardSection title="New transfer">
        {accounts.isPending ? (
          <SkeletonRows rows={2} />
        ) : accounts.isError ? (
          <ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} title="Could not load accounts" />
        ) : needMore ? (
          <EmptyState icon={<Repeat2 className="size-5" />} title="You need two accounts to transfer" description="Add at least two accounts, then you can move money between them." action={<Link to="/accounts" className="text-sm font-medium text-accent-text underline underline-offset-2">Go to Accounts</Link>} />
        ) : (
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            <FormError message={formError} />
            <div className="grid gap-4 md:grid-cols-2">
              <Select label="From account" required error={errors.sourceAccountId?.message} {...register('sourceAccountId')}>
                <option value="">Choose an account</option>
                {accountList.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
              <Select label="To account" required error={errors.destinationAccountId?.message} {...register('destinationAccountId')}>
                <option value="">Choose an account</option>
                {accountList.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </Select>
              <Input label="Amount (soʻm)" required inputMode="decimal" placeholder="e.g. 500000" error={errors.amount?.message} {...register('amount')} />
              <Input label="Date" type="date" required error={errors.transferDate?.message} {...register('transferDate')} />
            </div>
            <Textarea label="Note (optional)" error={errors.description?.message} {...register('description')} />
            <Button type="submit" loading={create.isPending}>Make transfer</Button>
          </form>
        )}
      </CardSection>

      <CardSection title="History">
        {list.isPending ? (
          <SkeletonRows rows={4} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} title="Could not load transfers" />
        ) : list.data.data.length === 0 ? (
          <EmptyState title="No transfers yet" description="Transfers you make will be listed here." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table caption="Transfer history">
                <thead>
                  <tr>
                    <Th>Date</Th><Th>From</Th><Th><span className="sr-only">to</span></Th><Th>To</Th><Th>Note</Th><Th className="text-right">Amount</Th><Th className="text-right"><span className="sr-only">Actions</span></Th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.data.map((t) => (
                    <tr key={t.id}>
                      <Td className="whitespace-nowrap">{formatDate(t.transferDate)}</Td>
                      <Td className="font-medium">{t.sourceAccount.name}</Td>
                      <Td aria-hidden><ArrowRight className="size-4 text-muted" /></Td>
                      <Td className="font-medium">{t.destinationAccount.name}</Td>
                      <Td className="max-w-48 truncate text-muted">{t.description ?? ''}</Td>
                      <Td className="text-right"><MoneyText value={t.amount} /></Td>
                      <Td className="text-right">
                        <button type="button" onClick={() => setDeleting(t)} aria-label={`Delete transfer from ${t.sourceAccount.name} to ${t.destinationAccount.name}`} className="rounded p-2 text-muted hover:bg-sunken hover:text-danger"><Trash2 aria-hidden className="size-4" /></button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {list.data.data.map((t) => (
                <li key={t.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-medium">{t.sourceAccount.name} <span aria-hidden>→</span><span className="sr-only">to</span> {t.destinationAccount.name}</p>
                    <MoneyText value={t.amount} className="font-medium" />
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{formatDate(t.transferDate)}{t.description ? ` · ${t.description}` : ''}</p>
                  <Button size="sm" variant="secondary" className="mt-2" onClick={() => setDeleting(t)}><Trash2 aria-hidden className="size-3.5" /> Delete</Button>
                </li>
              ))}
            </ul>
            <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onPage={setPage} />
          </>
        )}
      </CardSection>

      <ConfirmDialog
        open={!!deleting}
        title="Delete this transfer?"
        message="The money goes back to the source account and leaves the destination account. This cannot be undone."
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  )
}
