import { Prisma } from '../generated/prisma/client.js'
import { prisma } from '../lib/prisma.js'
import { Decimal } from '../lib/money.js'

/** Either the normal client or the client inside prisma.$transaction(...). */
type Db = Pick<typeof prisma, '$queryRaw'>

export interface AccountBalance {
  accountId: string
  balance: Decimal
  transactionCount: number
}

interface BalanceRow {
  id: string
  balance: string
  transaction_count: number
}

/**
 * Balances are never stored; they are derived every time so they cannot get out of sync:
 *   balance = opening_balance + income - expense + transfers in - transfers out
 * ONE query returns all accounts of the user (or only `accountIds`). Values are parameters,
 * never glued into the SQL text, so SQL injection is not possible.
 */
export async function getBalances(
  userId: string,
  accountIds?: string[],
  db: Db = prisma,
): Promise<Map<string, AccountBalance>> {
  const onlyThese = accountIds?.length
    ? Prisma.sql`AND a.id IN (${Prisma.join(accountIds)})`
    : Prisma.empty

  const rows = await db.$queryRaw<BalanceRow[]>`
    SELECT
      a.id::text AS id,
      (
        a.opening_balance
        + COALESCE((SELECT SUM(CASE WHEN t.type = 'INCOME' THEN t.amount ELSE -t.amount END)
                    FROM transactions t WHERE t.account_id = a.id), 0)
        + COALESCE((SELECT SUM(tr.amount) FROM transfers tr WHERE tr.destination_account_id = a.id), 0)
        - COALESCE((SELECT SUM(tr.amount) FROM transfers tr WHERE tr.source_account_id = a.id), 0)
      )::text AS balance,
      (SELECT COUNT(*) FROM transactions t WHERE t.account_id = a.id)::int AS transaction_count
    FROM accounts a
    WHERE a.user_id = ${userId}::uuid ${onlyThese}`

  return new Map(
    rows.map((r) => [
      r.id,
      { accountId: r.id, balance: new Decimal(r.balance), transactionCount: Number(r.transaction_count) },
    ]),
  )
}

/** Current balance of one account (0 if it does not exist). */
export async function getBalance(userId: string, accountId: string, db: Db = prisma): Promise<Decimal> {
  const map = await getBalances(userId, [accountId], db)
  return map.get(accountId)?.balance ?? new Decimal(0)
}
