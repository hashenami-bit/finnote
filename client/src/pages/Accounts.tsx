import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import { AlertTriangle, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import { accountTypeLabels, accountTypes, createAccountSchema, type Account, type CreateAccountInput } from '@finnote/shared'
import { PageIntro } from '@/components/layout/PageIntro'
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, FormError, Input, LoadingRegion, Modal, Select, Skeleton } from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useAccounts, useCreateAccount, useDeleteAccount, useUpdateAccount } from '@/hooks/useAccounts'
import { formatMoney } from '@/lib/format'
import { applyApiError } from '@/lib/forms'
import { toCents } from '@/lib/money'
import { errorMessage } from '@/services/api'

type Output = z.output<typeof createAccountSchema>

function AccountForm({ account, onClose }: { account: Account | null; onClose: () => void }) {
  const toast = useToast()
  const create = useCreateAccount()
  const update = useUpdateAccount()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateAccountInput, unknown, Output>({
    resolver: zodResolver(createAccountSchema),
    defaultValues: { name: account?.name ?? '', type: account?.type ?? 'BANK', openingBalance: account?.openingBalance ?? '0' },
  })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    const handlers = {
      onSuccess: () => {
        toast.success(account ? 'Account updated' : 'Account added')
        onClose()
      },
      onError: (e: unknown) => setFormError(applyApiError(e, setError, ['name', 'type', 'openingBalance'])),
    }
    if (account) update.mutate({ id: account.id, input: values }, handlers)
    else create.mutate(values, handlers)
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormError message={formError} />
      <Input label="Account name" required placeholder="e.g. Main card" error={errors.name?.message} {...register('name')} />
      <Select label="Type" required error={errors.type?.message} {...register('type')}>
        {accountTypes.map((t) => (
          <option key={t} value={t}>{accountTypeLabels[t]}</option>
        ))}
      </Select>
      <Input
        label="Opening balance (soʻm)"
        inputMode="decimal"
        hint="What the account holds today. Later income, expenses and transfers are added to this."
        error={errors.openingBalance?.message}
        {...register('openingBalance')}
      />
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={create.isPending || update.isPending}>{account ? 'Save changes' : 'Add account'}</Button>
      </div>
    </form>
  )
}

export default function Accounts() {
  const toast = useToast()
  const accounts = useAccounts()
  const remove = useDeleteAccount()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Account | null>(null)
  const [deleting, setDeleting] = useState<Account | null>(null)

  const openForm = (a: Account | null) => {
    setEditing(a)
    setFormOpen(true)
  }
  const confirmDelete = () => {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => toast.success('Account deleted'),
      // e.g. 409: the account already has activity
      onError: (e) => toast.error(errorMessage(e)),
      onSettled: () => setDeleting(null),
    })
  }

  return (
    <>
      <PageIntro actions={<Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> Add account</Button>}>
        Places where you keep money. Each balance is the opening balance plus income, minus expenses, plus and minus transfers.
      </PageIntro>

      {accounts.isPending ? (
        <LoadingRegion label="Loading accounts" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}
        </LoadingRegion>
      ) : accounts.isError ? (
        <Card><ErrorState error={accounts.error} onRetry={() => void accounts.refetch()} title="Could not load accounts" /></Card>
      ) : accounts.data.length === 0 ? (
        <Card>
          <EmptyState icon={<Wallet className="size-5" />} title="No accounts yet" description="Add the places you keep money, such as cash or a bank card, to start tracking." action={<Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> Add your first account</Button>} />
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.data.map((a) => (
            <li key={a.id}>
              <Card className="flex h-full flex-col p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="min-w-0 break-words font-semibold">{a.name}</h2>
                  <Badge>{accountTypeLabels[a.type]}</Badge>
                </div>
                <p className="num mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xl font-semibold tracking-tight">
                  {formatMoney(a.balance)}
                  {/* Expenses may take a balance below zero: say it in words, not just with the minus sign */}
                  {toCents(a.balance) < 0n && <Badge tone="danger" icon={<AlertTriangle aria-hidden className="size-3" />}>Overdrawn</Badge>}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Opening balance {formatMoney(a.openingBalance)} · {a.transactionCount} transaction{a.transactionCount === 1 ? '' : 's'}
                </p>
                <div className="mt-auto flex gap-2 pt-4">
                  <Button size="sm" variant="secondary" onClick={() => openForm(a)} aria-label={`Edit ${a.name}`}><Pencil aria-hidden className="size-3.5" /> Edit</Button>
                  <Button size="sm" variant="secondary" onClick={() => setDeleting(a)} aria-label={`Delete ${a.name}`}><Trash2 aria-hidden className="size-3.5" /> Delete</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit account' : 'Add account'}>
        <AccountForm account={editing} onClose={() => setFormOpen(false)} />
      </Modal>
      <ConfirmDialog
        open={!!deleting}
        title="Delete this account?"
        message={deleting ? `"${deleting.name}" will be removed. Accounts that already have transactions or transfers cannot be deleted.` : ''}
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
