import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowDown, ArrowUp, Download, Pencil, Plus, Receipt, Search, Trash2, Upload } from 'lucide-react'
import type { Transaction } from '@finnote/shared'
import { ImportModal } from '@/components/forms/ImportModal'
import { TransactionFormModal } from '@/components/forms/TransactionFormModal'
import { PageIntro } from '@/components/layout/PageIntro'
import {
  Badge,
  Button,
  buttonClass,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  MoneyText,
  Pagination,
  Select,
  SkeletonRows,
  Table,
  Td,
  Th,
} from '@/components/ui'
import { useToast } from '@/components/ui/Toast'
import { useAccounts } from '@/hooks/useAccounts'
import { useCategories } from '@/hooks/useCategories'
import { useDebounce } from '@/hooks/useDebounce'
import { useDeleteTransaction, useTransactions } from '@/hooks/useTransactions'
import { formatDate } from '@/lib/format'
import { errorMessage } from '@/services/api'
import { exportUrl, type TransactionFilters } from '@/services/transactions'

const PAGE_SIZE = 15

export default function Transactions() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ type: '', accountId: '', categoryId: '', from: '', to: '' })
  const [sort, setSort] = useState({ sort: 'transactionDate', order: 'desc' })
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [formOpen, setFormOpen] = useState(params.get('new') === '1')
  const [importOpen, setImportOpen] = useState(false)
  const [deleting, setDeleting] = useState<Transaction | null>(null)

  const debouncedSearch = useDebounce(search.trim(), 300)
  const query: TransactionFilters = { page, pageSize: PAGE_SIZE, search: debouncedSearch, ...filters, ...sort }
  const list = useTransactions(query)

  // If the last row of the last page was deleted, step back to the new last page
  const totalPages = list.data?.totalPages
  if (totalPages !== undefined && page > Math.max(1, totalPages)) setPage(Math.max(1, totalPages))
  const accounts = useAccounts()
  const categories = useCategories()
  const remove = useDeleteTransaction()

  const hasFilters = !!(debouncedSearch || Object.values(filters).some(Boolean))
  const setFilter = (key: keyof typeof filters, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }))
    setPage(1) // a new filter always starts at page 1
  }
  const toggleSort = (field: string) => {
    setSort((s) => (s.sort === field ? { sort: field, order: s.order === 'asc' ? 'desc' : 'asc' } : { sort: field, order: field === 'title' ? 'asc' : 'desc' }))
    setPage(1)
  }
  const clearFilters = () => {
    setSearch('')
    setFilters({ type: '', accountId: '', categoryId: '', from: '', to: '' })
    setPage(1)
  }
  const openForm = (t: Transaction | null) => {
    setEditing(t)
    setFormOpen(true)
  }
  const closeForm = () => {
    setFormOpen(false)
    if (params.has('new')) setParams({}, { replace: true })
  }

  const confirmDelete = () => {
    if (!deleting) return
    remove.mutate(deleting.id, {
      onSuccess: () => toast.success('Transaction deleted'),
      onError: (e) => toast.error(errorMessage(e)),
      onSettled: () => setDeleting(null), // close first so the toast is visible
    })
  }

  const sortHeader = (field: string, label: string, right = false) => {
    const active = sort.sort === field
    return (
      <Th aria-sort={active ? (sort.order === 'asc' ? 'ascending' : 'descending') : 'none'} className={right ? 'text-right' : undefined}>
        <button type="button" onClick={() => toggleSort(field)} className={`inline-flex items-center gap-1 rounded hover:text-ink ${active ? 'text-ink' : ''}`}>
          {label}
          {active && (sort.order === 'asc' ? <ArrowUp aria-hidden className="size-3" /> : <ArrowDown aria-hidden className="size-3" />)}
        </button>
      </Th>
    )
  }

  const rows = list.data?.data ?? []

  return (
    <>
      <PageIntro
        actions={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <Upload aria-hidden className="size-4" /> Import CSV
            </Button>
            <a href={exportUrl({ ...query })} download className={buttonClass('secondary')}>
              <Download aria-hidden className="size-4" /> Export CSV
            </a>
            <Button onClick={() => openForm(null)}>
              <Plus aria-hidden className="size-4" /> Add transaction
            </Button>
          </>
        }
      >
        Your income and expenses. Export respects the filters you have set.
      </PageIntro>

      {/* Filters */}
      <Card className="mb-4 p-4">
        <form role="search" aria-label="Filter transactions" onSubmit={(e) => e.preventDefault()} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="relative col-span-2">
            <Input label="Search" type="search" placeholder="Search by title or note" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} className="pl-9" />
            <Search aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-4 text-muted" />
          </div>
          <Select label="Type" value={filters.type} onChange={(e) => setFilter('type', e.target.value)}>
            <option value="">All types</option>
            <option value="INCOME">Income</option>
            <option value="EXPENSE">Expense</option>
          </Select>
          <Select label="Account" value={filters.accountId} onChange={(e) => setFilter('accountId', e.target.value)}>
            <option value="">All accounts</option>
            {(accounts.data ?? []).map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </Select>
          <Select label="Category" wrapperClassName="col-span-2 lg:col-span-1" value={filters.categoryId} onChange={(e) => setFilter('categoryId', e.target.value)}>
            <option value="">All categories</option>
            {(categories.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.type === 'INCOME' ? 'income' : 'expense'})</option>
            ))}
          </Select>
          <Input label="From" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter('from', e.target.value)} />
          <Input label="To" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter('to', e.target.value)} />
          <div className="col-span-2 flex items-end md:hidden">
            <Select label="Sort by" wrapperClassName="w-full" value={`${sort.sort}:${sort.order}`} onChange={(e) => { const [s = 'transactionDate', o = 'desc'] = e.target.value.split(':'); setSort({ sort: s, order: o }); setPage(1) }}>
              <option value="transactionDate:desc">Newest first</option>
              <option value="transactionDate:asc">Oldest first</option>
              <option value="amount:desc">Largest amount</option>
              <option value="amount:asc">Smallest amount</option>
              <option value="title:asc">Title A to Z</option>
            </Select>
          </div>
          {hasFilters && (
            <div className="col-span-2 flex items-end lg:col-span-1">
              <Button variant="ghost" onClick={clearFilters}>Clear filters</Button>
            </div>
          )}
        </form>
      </Card>

      <Card className="p-4 sm:p-5">
        {list.isPending ? (
          <SkeletonRows rows={6} />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} title="Could not load transactions" />
        ) : rows.length === 0 ? (
          hasFilters ? (
            <EmptyState icon={<Search className="size-5" />} title="No transactions match" description="Try different filters or a wider date range." action={<Button variant="secondary" onClick={clearFilters}>Clear filters</Button>} />
          ) : (
            <EmptyState icon={<Receipt className="size-5" />} title="No transactions yet" description="Record your first income or expense, or import a CSV file." action={<Button onClick={() => openForm(null)}><Plus aria-hidden className="size-4" /> Add transaction</Button>} />
          )
        ) : (
          <>
            {/* Table on tablets and desktops */}
            <div className="hidden md:block" aria-busy={list.isFetching}>
              <Table caption="Transactions">
                <thead>
                  <tr>
                    {sortHeader('transactionDate', 'Date')}
                    {sortHeader('title', 'Title')}
                    <Th>Category</Th>
                    <Th>Account</Th>
                    {sortHeader('amount', 'Amount', true)}
                    <Th className="text-right"><span className="sr-only">Actions</span></Th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id}>
                      <Td className="whitespace-nowrap">{formatDate(t.transactionDate)}</Td>
                      <Td className="max-w-64 truncate font-medium" title={t.description ?? undefined}>{t.title}</Td>
                      <Td>{t.category ? <Badge>{t.category.name}</Badge> : <span className="text-muted">Uncategorised</span>}</Td>
                      <Td>{t.account.name}</Td>
                      <Td className="text-right"><MoneyText value={t.amount} type={t.type} className="font-medium" /></Td>
                      <Td className="whitespace-nowrap text-right">
                        <button type="button" onClick={() => openForm(t)} aria-label={`Edit ${t.title}`} className="rounded p-2 text-muted hover:bg-sunken hover:text-ink"><Pencil aria-hidden className="size-4" /></button>
                        <button type="button" onClick={() => setDeleting(t)} aria-label={`Delete ${t.title}`} className="rounded p-2 text-muted hover:bg-sunken hover:text-danger"><Trash2 aria-hidden className="size-4" /></button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>

            {/* Cards on phones */}
            <ul className="divide-y divide-line md:hidden">
              {rows.map((t) => (
                <li key={t.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 break-words font-medium">{t.title}</p>
                    <MoneyText value={t.amount} type={t.type} className="font-medium" />
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {formatDate(t.transactionDate)} · {t.account.name} · {t.category?.name ?? 'Uncategorised'}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="secondary" onClick={() => openForm(t)} aria-label={`Edit ${t.title}`}><Pencil aria-hidden className="size-3.5" /> Edit</Button>
                    <Button size="sm" variant="secondary" onClick={() => setDeleting(t)} aria-label={`Delete ${t.title}`}><Trash2 aria-hidden className="size-3.5" /> Delete</Button>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination page={list.data.page} totalPages={list.data.totalPages} total={list.data.total} onPage={setPage} />
          </>
        )}
      </Card>

      <TransactionFormModal open={formOpen} onClose={closeForm} transaction={editing} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete this transaction?"
        message={deleting ? `"${deleting.title}" will be removed and your account balance will be updated. This cannot be undone.` : ''}
        loading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  )
}
