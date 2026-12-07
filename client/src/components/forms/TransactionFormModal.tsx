import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { createTransactionSchema, type CreateTransactionInput, type Transaction } from '@finnote/shared'
import { Link } from 'react-router'
import { Button, FormError, Input, Modal, Select, Textarea } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { useCreateTransaction, useUpdateTransaction } from '@/hooks/useTransactions'
import { emptyToNull, today } from '@/lib/format'
import { applyApiError } from '@/lib/forms'

type Output = z.output<typeof createTransactionSchema>
const FIELDS = ['accountId', 'categoryId', 'title', 'amount', 'type', 'transactionDate', 'description']

interface Props {
  open: boolean
  onClose: () => void
  /** When set, the form edits this transaction; otherwise it creates a new one. */
  transaction?: Transaction | null
}

export function TransactionFormModal({ open, onClose, transaction }: Props) {
  return (
    <Modal open={open} onClose={onClose} title={transaction ? 'Edit transaction' : 'Add transaction'}>
      <TransactionForm transaction={transaction} onClose={onClose} />
    </Modal>
  )
}

function TransactionForm({ transaction, onClose }: { transaction?: Transaction | null; onClose: () => void }) {
  const toast = useToast()
  const accounts = useAccounts()
  const categories = useCategories()
  const create = useCreateTransaction()
  const update = useUpdateTransaction()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm<CreateTransactionInput, unknown, Output>({
    resolver: zodResolver(createTransactionSchema),
    defaultValues: {
      type: transaction?.type ?? 'EXPENSE',
      title: transaction?.title ?? '',
      amount: transaction?.amount ?? '',
      accountId: transaction?.account.id ?? '',
      categoryId: transaction?.category?.id ?? '',
      transactionDate: transaction?.transactionDate.slice(0, 10) ?? today(),
      description: transaction?.description ?? '',
    },
  })

  const type = useWatch({ control, name: 'type' })
  // An expense category cannot be used for income, so only show matching categories
  const matching = (categories.data ?? []).filter((c) => c.type === type)
  const pending = create.isPending || update.isPending

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    const handlers = {
      onSuccess: () => {
        toast.success(transaction ? 'Transaction updated' : 'Transaction added')
        onClose()
      },
      onError: (e: unknown) => setFormError(applyApiError(e, setError, FIELDS)),
    }
    if (transaction) update.mutate({ id: transaction.id, input: values }, handlers)
    else create.mutate(values, handlers)
  })

  if (accounts.isSuccess && accounts.data.length === 0) {
    return (
      <div>
        <p className="text-sm text-muted">You need an account before you can record a transaction.</p>
        <Link to="/accounts" className="mt-4 inline-block text-sm font-medium text-accent-text underline underline-offset-2">
          Go to Accounts and add one
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Type</legend>
        <div className="grid grid-cols-2 gap-2">
          {(['EXPENSE', 'INCOME'] as const).map((t) => (
            <label key={t} className="flex h-10 cursor-pointer items-center justify-center rounded-md border border-field text-sm font-medium has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:text-accent-text has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-text">
              <input
                type="radio"
                value={t}
                className="sr-only"
                {...register('type', { onChange: () => setValue('categoryId', '') })}
              />
              {t === 'EXPENSE' ? 'Expense' : 'Income'}
            </label>
          ))}
        </div>
      </fieldset>

      <Input label="Title" required error={errors.title?.message} {...register('title')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Amount (soʻm)" required inputMode="decimal" placeholder="e.g. 150000" error={errors.amount?.message} {...register('amount')} />
        <Input label="Date" type="date" required error={errors.transactionDate?.message} {...register('transactionDate')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Account" required error={errors.accountId?.message} {...register('accountId')}>
          <option value="">Choose an account</option>
          {(accounts.data ?? []).map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
        <Select label="Category" error={errors.categoryId?.message} {...register('categoryId', { setValueAs: emptyToNull })}>
          <option value="">No category</option>
          {matching.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      <Textarea label="Note (optional)" error={errors.description?.message} {...register('description')} />

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {transaction ? 'Save changes' : 'Add transaction'}
        </Button>
      </div>
    </form>
  )
}
