import { dateSchema, positiveMoneySchema, transactionTypeSchema, type ImportResult } from '@finnote/shared'
import type { TransactionType } from '../generated/prisma/client.js'
import { parseCsv, toCsv, unguardFormula } from '../lib/csv.js'
import { formatDate, parseDate } from '../lib/dates.js'
import { money } from '../lib/money.js'
import { prisma } from '../lib/prisma.js'
import { HttpError, badRequest } from '../utils/http-error.js'
import {
  MAX_TRANSACTIONS,
  buildOrderBy,
  assertStorageRoom,
  buildWhere,
  lockTransactionRoom,
  transactionLimitReached,
  type TransactionFilters,
} from './transactions.service.js'

export const CSV_HEADER = ['date', 'title', 'amount', 'type', 'account', 'category', 'description']
export const MAX_IMPORT_ROWS = 1000
const MAX_BLANK_LINES = 100

/** One export holds every row in memory, so a file is capped (equal to the per-user limit). */
export const MAX_EXPORT_ROWS = MAX_TRANSACTIONS
/** Exports running at once: one per user, a few in total, so parallel downloads cannot use up memory. */
const MAX_EXPORTS_TOTAL = 4
const exportsRunning = new Set<string>()

/** Runs `work` only if this user has no export running and the server is not busy with others. */
export async function withExportSlot<T>(userId: string, work: () => Promise<T>): Promise<T> {
  if (exportsRunning.has(userId) || exportsRunning.size >= MAX_EXPORTS_TOTAL) {
    throw new HttpError(429, 'RATE_LIMITED', 'Another export is still running. Please try again in a moment')
  }
  exportsRunning.add(userId)
  try {
    return await work()
  } finally {
    exportsRunning.delete(userId)
  }
}

/** All transactions that match the filters (no pagination) as CSV text. */
export async function exportTransactionsCsv(userId: string, filters: TransactionFilters): Promise<string> {
  const rows = await prisma.transaction.findMany({
    where: buildWhere(userId, filters),
    orderBy: buildOrderBy(filters),
    take: MAX_EXPORT_ROWS + 1, // one extra row tells us the result is too big
    include: { account: { select: { name: true } }, category: { select: { name: true } } },
  })
  if (rows.length > MAX_EXPORT_ROWS) {
    throw new HttpError(
      422,
      'EXPORT_TOO_LARGE',
      `More than ${MAX_EXPORT_ROWS} transactions match. Narrow the filters (dates, account or type) and try again`,
    )
  }
  return toCsv([
    CSV_HEADER,
    ...rows.map((t) => [
      formatDate(t.transactionDate),
      t.title,
      money(t.amount),
      t.type,
      t.account.name,
      t.category?.name ?? '',
      t.description ?? '',
    ]),
  ])
}

/** Two rows are "the same" when these six values match. */
function duplicateKey(accountId: string, date: string, title: string, amount: string, type: string) {
  return JSON.stringify([accountId, date, title, amount, type])
}

interface ValidRow {
  accountId: string
  categoryId: string | null
  title: string
  amount: string
  type: TransactionType
  date: string
  description: string | null
}

/**
 * Imports CSV text. Row numbers in messages count the header as row 1, so the first
 * data row is row 2 (the same number a spreadsheet shows). All valid rows are saved in
 * ONE database transaction: either all of them are saved or none.
 */
export async function importTransactionsCsv(userId: string, text: unknown): Promise<ImportResult> {
  if (typeof text !== 'string' || text.trim() === '') {
    throw badRequest('Send the CSV text as the request body with Content-Type: text/csv')
  }
  let table: string[][]
  try {
    // Header + data rows + a little room for blank lines; parsing stops beyond that.
    table = parseCsv(text, MAX_IMPORT_ROWS + 1 + MAX_BLANK_LINES)
  } catch (err) {
    throw badRequest(`Invalid CSV: ${(err as Error).message}`)
  }

  const header = (table[0] ?? []).map((h) => h.trim().toLowerCase())
  if (header.join(',') !== CSV_HEADER.join(',')) {
    throw badRequest(`Wrong header. The first row must be exactly: ${CSV_HEADER.join(',')}`)
  }
  // Ignore completely empty lines (e.g. at the end of the file).
  const dataRows = table.slice(1).map((cells, i) => ({ row: i + 2, cells })).filter((r) => r.cells.some((c) => c.trim()))
  if (dataRows.length > MAX_IMPORT_ROWS) {
    throw badRequest(`Too many rows (${dataRows.length}). The limit is ${MAX_IMPORT_ROWS} per file`)
  }

  const [accounts, categories] = await Promise.all([
    prisma.account.findMany({ where: { userId }, select: { id: true, name: true } }),
    prisma.category.findMany({ where: { OR: [{ userId: null }, { userId }] } }),
  ])
  const accountByName = new Map(accounts.map((a) => [a.name, a.id]))

  const rejected: ImportResult['rejected'] = []
  const valid: { row: number; data: ValidRow }[] = []

  for (const { row, cells } of dataRows) {
    const result = validateRow(cells, accountByName, categories)
    if (typeof result === 'string') rejected.push({ row, reason: result })
    else valid.push({ row, data: result })
  }

  // Existing transactions on the file's dates, to detect duplicates. Only the exact dates are
  // read (not the whole window between the first and last date), so a file dated 1900 and
  // 2100 cannot pull every row into memory.
  const seen = new Set<string>()
  if (valid.length > 0) {
    const dates = [...new Set(valid.map((v) => v.data.date))].map(parseDate)
    const existing = await prisma.transaction.findMany({
      where: { userId, transactionDate: { in: dates } },
      select: { accountId: true, transactionDate: true, title: true, amount: true, type: true },
    })
    for (const t of existing) {
      seen.add(duplicateKey(t.accountId, formatDate(t.transactionDate), t.title, money(t.amount), t.type))
    }
  }

  let duplicates = 0
  const toInsert: ValidRow[] = []
  for (const { data } of valid) {
    const key = duplicateKey(data.accountId, data.date, data.title, data.amount, data.type)
    if (seen.has(key)) {
      duplicates++
      continue
    }
    // Identical rows inside the same file are kept (two bus rides on one day are real);
    // only rows that already exist in the database count as duplicates.
    toInsert.push(data)
  }

  if (toInsert.length > 0) {
    await prisma.$transaction(async (tx) => {
      // All or nothing, like the rest of the import: a file that does not fit is refused whole.
      const room = await lockTransactionRoom(tx, userId)
      if (toInsert.length > room) throw transactionLimitReached(room)
      await assertStorageRoom(tx)
      await tx.transaction.createMany({
        data: toInsert.map((d) => ({
          userId,
          accountId: d.accountId,
          categoryId: d.categoryId,
          title: d.title,
          amount: d.amount,
          type: d.type,
          description: d.description,
          transactionDate: parseDate(d.date),
        })),
      })
    })
  }
  return { imported: toInsert.length, rejected, duplicates }
}

/** Returns a clean row, or a text explaining why the row is rejected. */
function validateRow(
  cells: string[],
  accountByName: Map<string, string>,
  categories: { id: string; name: string; type: TransactionType; userId: string | null }[],
): ValidRow | string {
  if (cells.length !== CSV_HEADER.length) {
    return `Expected ${CSV_HEADER.length} columns but found ${cells.length}`
  }
  const [dateRaw, titleRaw, amountRaw, typeRaw, accountRaw, categoryRaw, descRaw] = cells.map((c) => c.trim()) as [
    string, string, string, string, string, string, string,
  ]

  const date = dateSchema.safeParse(dateRaw)
  if (!date.success) return 'Invalid date (use YYYY-MM-DD)'

  const title = unguardFormula(titleRaw)
  if (!title) return 'Title is empty'
  if (title.length > 120) return 'Title is longer than 120 characters'

  const amount = positiveMoneySchema.safeParse(amountRaw)
  if (!amount.success) return 'Amount must be greater than zero with at most 2 decimals'

  const type = transactionTypeSchema.safeParse(typeRaw.toUpperCase())
  if (!type.success) return 'Type must be INCOME or EXPENSE'

  // An exported file has formula-guarded names (leading '), so try the plain text too.
  const accountId = accountByName.get(accountRaw) ?? accountByName.get(unguardFormula(accountRaw))
  if (!accountId) return `Account "${accountRaw}" does not exist`

  let categoryId: string | null = null
  if (categoryRaw) {
    // Prefer the user's own category over a built-in one with the same name.
    const wanted = unguardFormula(categoryRaw).toLowerCase()
    const matches = categories.filter((c) => c.name.toLowerCase() === wanted)
    const category = matches.find((c) => c.type === type.data && c.userId) ?? matches.find((c) => c.type === type.data)
    if (!category) {
      return matches.length > 0
        ? `Category "${categoryRaw}" is not a ${type.data.toLowerCase()} category`
        : `Category "${categoryRaw}" does not exist`
    }
    categoryId = category.id
  }

  const description = unguardFormula(descRaw)
  if (description.length > 500) return 'Description is longer than 500 characters'

  return {
    accountId,
    categoryId,
    title,
    amount: money(amount.data),
    type: type.data,
    date: date.data,
    description: description || null,
  }
}
