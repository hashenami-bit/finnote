import type { User } from '../generated/prisma/client.js'
import type { User as UserDto } from '@finnote/shared'

/** Never send password hashes or other internal columns to the browser. */
export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    theme: user.theme,
    createdAt: user.createdAt.toISOString(),
  }
}

// ---- Resource DTO builders (money as strings, dates as YYYY-MM-DD, timestamps as ISO) ----
import type {
  Account as AccountDto,
  Category as CategoryDto,
  Contribution as ContributionDto,
  Goal as GoalDto,
  RecurringTransaction as RecurringDto,
  Transaction as TransactionDto,
  Transfer as TransferDto,
} from '@finnote/shared'
import type {
  Account,
  Category,
  RecurringTransaction,
  SavingsContribution,
  SavingsGoal,
  Transaction,
  Transfer,
} from '../generated/prisma/client.js'
import { formatDate } from '../lib/dates.js'
import { money, percent, type Decimal } from '../lib/money.js'

export function toCategoryDto(c: Category): CategoryDto {
  return { id: c.id, name: c.name, type: c.type, isDefault: c.userId === null }
}

export function toAccountDto(a: Account, balance: Decimal, transactionCount: number): AccountDto {
  return {
    id: a.id,
    name: a.name,
    type: a.type,
    currency: 'UZS',
    openingBalance: money(a.openingBalance),
    balance: money(balance),
    transactionCount,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  }
}

export type TransactionWithRefs = Transaction & {
  account: { id: string; name: string }
  category: { id: string; name: string } | null
}

/** Prisma `include` that matches TransactionWithRefs. */
export const transactionInclude = {
  account: { select: { id: true, name: true } },
  category: { select: { id: true, name: true } },
} as const

export function toTransactionDto(t: TransactionWithRefs): TransactionDto {
  return {
    id: t.id,
    title: t.title,
    amount: money(t.amount),
    type: t.type,
    transactionDate: formatDate(t.transactionDate),
    description: t.description,
    account: t.account,
    category: t.category,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  }
}

export type TransferWithRefs = Transfer & {
  sourceAccount: { id: string; name: string }
  destinationAccount: { id: string; name: string }
}

export const transferInclude = {
  sourceAccount: { select: { id: true, name: true } },
  destinationAccount: { select: { id: true, name: true } },
} as const

export function toTransferDto(t: TransferWithRefs): TransferDto {
  return {
    id: t.id,
    amount: money(t.amount),
    transferDate: formatDate(t.transferDate),
    description: t.description,
    sourceAccount: t.sourceAccount,
    destinationAccount: t.destinationAccount,
    createdAt: t.createdAt.toISOString(),
  }
}

export function toContributionDto(c: SavingsContribution): ContributionDto {
  return {
    id: c.id,
    amount: money(c.amount),
    contributionDate: formatDate(c.contributionDate),
    description: c.description,
    createdAt: c.createdAt.toISOString(),
  }
}

export function toGoalDto(g: SavingsGoal, saved: Decimal, contributions?: SavingsContribution[]): GoalDto {
  return {
    id: g.id,
    name: g.name,
    targetAmount: money(g.targetAmount),
    savedAmount: money(saved),
    progressPercent: percent(saved, g.targetAmount),
    targetDate: g.targetDate ? formatDate(g.targetDate) : null,
    description: g.description,
    status: g.status,
    ...(contributions ? { contributions: contributions.map(toContributionDto) } : {}),
    createdAt: g.createdAt.toISOString(),
    updatedAt: g.updatedAt.toISOString(),
  }
}

export type RecurringWithRefs = RecurringTransaction & {
  account: { id: string; name: string }
  category: { id: string; name: string } | null
}

export const recurringInclude = transactionInclude

export function toRecurringDto(r: RecurringWithRefs): RecurringDto {
  return {
    id: r.id,
    title: r.title,
    amount: money(r.amount),
    type: r.type,
    frequency: r.frequency,
    startDate: formatDate(r.startDate),
    endDate: r.endDate ? formatDate(r.endDate) : null,
    nextExecutionDate: formatDate(r.nextExecutionDate),
    isActive: r.isActive,
    account: r.account,
    category: r.category,
  }
}
