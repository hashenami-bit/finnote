/**
 * Seeds the built-in categories (shared by all users, user_id = NULL).
 * Safe to run many times: existing categories are left alone.
 */
import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient, type TransactionType } from '../src/generated/prisma/client.js'

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })

const defaults: Record<TransactionType, string[]> = {
  INCOME: ['Salary', 'Freelance', 'Scholarship', 'Gifts', 'Investments', 'Other income'],
  EXPENSE: [
    'Food & groceries',
    'Transport',
    'Housing & rent',
    'Utilities',
    'Health',
    'Education',
    'Shopping',
    'Entertainment',
    'Communication',
    'Other expenses',
  ],
}

async function main() {
  let created = 0
  for (const [type, names] of Object.entries(defaults) as [TransactionType, string[]][]) {
    for (const name of names) {
      const exists = await prisma.category.findFirst({ where: { userId: null, name, type } })
      if (!exists) {
        await prisma.category.create({ data: { name, type } })
        created++
      }
    }
  }
  console.log(`Seed complete: ${created} built-in categories created`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
