import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { csvCell, guardFormula, parseCsv, toCsv } from '../src/lib/csv.js'
import {
  API,
  app,
  categoryId,
  makeAccount,
  makeTx,
  newUser,
  prisma,
  resetDb,
  type Agent,
} from './helpers.js'

describe('csv helpers', () => {
  it('guards formula starters and quotes special cells', () => {
    expect(guardFormula('=SUM(A1)')).toBe("'=SUM(A1)")
    for (const start of ['+1', '-1', '@x', '\tx', '\rx'])
      expect(guardFormula(start)).toBe(`'${start}`)
    expect(guardFormula('normal')).toBe('normal')
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('say "hi"')).toBe('"say ""hi"""')
    expect(csvCell('two\nlines')).toBe('"two\nlines"')
    expect(csvCell('=1+1')).toBe("'=1+1")
    expect(csvCell('=1,2')).toBe('"\'=1,2"')
  })

  it('parses RFC 4180: quotes, escaped quotes, embedded newlines, CRLF, BOM, last line without newline', () => {
    const text = '﻿a,b,c\r\n1,"x,y","say ""hi"""\r\n"multi\nline",,end'
    expect(parseCsv(text)).toEqual([
      ['a', 'b', 'c'],
      ['1', 'x,y', 'say "hi"'],
      ['multi\nline', '', 'end'],
    ])
    expect(
      parseCsv(
        toCsv([
          ['a,b', '"q"'],
          ['c', 'd'],
        ]),
      ),
    ).toEqual([
      ['a,b', '"q"'],
      ['c', 'd'],
    ])
    expect(() => parseCsv('a,"open')).toThrow()
  })
})

let u: Agent
let acc: { id: string }

beforeAll(async () => {
  await resetDb()
  u = (await newUser('csv')).agent
  acc = await makeAccount(u, 'Cash', '0')
})
afterAll(() => prisma.$disconnect())

const HEADER = 'date,title,amount,type,account,category,description'
const importCsv = (body: string) =>
  u.post(`${API}/transactions/import`).set('Content-Type', 'text/csv').send(body)

describe('CSV export', () => {
  it('downloads CSV with the right headers, header row and filters', async () => {
    const food = await categoryId(u, 'Food & groceries')
    await makeTx(u, acc.id, '12.50', 'EXPENSE', {
      title: 'Lunch, with "quotes"',
      categoryId: food,
      transactionDate: '2026-03-01',
      description: 'line1\nline2',
    })
    await makeTx(u, acc.id, '99.00', 'INCOME', { title: 'Other', transactionDate: '2026-04-01' })

    const res = await u.get(`${API}/transactions/export?type=EXPENSE`)
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toMatch(/^text\/csv/)
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="finnote-transactions-\d{4}-\d{2}-\d{2}\.csv"$/,
    )
    const rows = parseCsv(res.text)
    expect(rows[0]!.join(',')).toBe(HEADER)
    expect(rows).toHaveLength(2) // header + the one expense
    expect(rows[1]).toEqual([
      '2026-03-01',
      'Lunch, with "quotes"',
      '12.50',
      'EXPENSE',
      'Cash',
      'Food & groceries',
      'line1\nline2',
    ])
  })

  it('guards against CSV formula injection', async () => {
    const evil = await makeAccount(u, '=HYPERLINK("http://evil")', '0')
    for (const title of ['=cmd|calc', '+1+1', '-2+3', '@SUM(1)', '=2*3']) {
      await makeTx(u, evil.id, '1.00', 'INCOME', { title, description: '=1+1' })
    }
    const res = await u.get(`${API}/transactions/export?accountId=${evil.id}`)
    const rows = parseCsv(res.text).slice(1)
    expect(rows).toHaveLength(5)
    for (const row of rows) {
      expect(row[1]!.startsWith("'")).toBe(true) // title
      expect(row[4]!.startsWith("'=")).toBe(true) // account name
      expect(row[6]).toBe("'=1+1") // description
    }
    // No cell may start with a dangerous character in the raw text either
    for (const line of res.text.split('\r\n').slice(1)) expect(line).not.toMatch(/(^|,)[=+\-@]/)
  })

  it('requires login', async () => {
    expect((await request(app).get(`${API}/transactions/export`)).status).toBe(401)
  })
})

describe('CSV import', () => {
  it('imports valid rows and reports rejected rows and duplicates', async () => {
    const account = await makeAccount(u, 'Import acc', '0')
    const csv = [
      HEADER,
      '2026-05-01,Salary May,1000.00,INCOME,Import acc,Salary,',
      '2026-05-02,Coffee,3.50,EXPENSE,Import acc,Food & groceries,"with, comma"',
      '2026-05-02,Coffee,3.50,EXPENSE,Import acc,,second coffee', // repeated in the same file: a real second purchase, kept
      '2026-05-03,Zero,0,EXPENSE,Import acc,,', // amount
      '2026-05-04,Bad date,5.00,EXPENSE,Import acc,,', // fine
      '2026-13-45,Bad date,5.00,EXPENSE,Import acc,,', // date
      '2026-05-05,No account,5.00,EXPENSE,Nope,,', // account
      '2026-05-06,Wrong cat,5.00,EXPENSE,Import acc,Salary,', // category type mismatch
      '2026-05-07,Bad type,5.00,TRANSFER,Import acc,,', // type
      '2026-05-08,Three decimals,5.001,EXPENSE,Import acc,,', // amount
      '2026-05-09,Short row,5.00',
    ].join('\n')
    const res = await importCsv(csv)
    expect(res.status).toBe(200)
    expect(res.body.imported).toBe(4)
    expect(res.body.duplicates).toBe(0) // duplicates = rows already in the database only
    expect(res.body.rejected.map((r: { row: number }) => r.row)).toEqual([5, 7, 8, 9, 10, 11, 12])
    expect(res.body.rejected[0].reason).toMatch(/Amount/)

    // balance: +1000 - 3.50 - 3.50 (both coffees) - 5.00
    expect((await u.get(`${API}/accounts/${account.id}`)).body.balance).toBe('988.00')
    const saved = await u.get(`${API}/transactions?search=Coffee&accountId=${account.id}`)
    expect(saved.body.data).toHaveLength(2)
    expect(saved.body.data).toContainEqual(
      expect.objectContaining({
        description: 'with, comma',
        category: expect.objectContaining({ name: 'Food & groceries' }),
      }),
    )
  })

  it('skips rows that already exist in the database (importing the same file twice)', async () => {
    const csv = [
      HEADER,
      '2026-06-01,Once,10.00,EXPENSE,Cash,,',
      '2026-06-02,Twice,20.00,INCOME,Cash,,',
    ].join('\r\n')
    const first = await importCsv(csv)
    expect(first.body).toMatchObject({ imported: 2, duplicates: 0, rejected: [] })
    const second = await importCsv(csv)
    expect(second.body).toMatchObject({ imported: 0, duplicates: 2, rejected: [] })
  })

  it('round-trips an export (including guarded cells) without creating duplicates', async () => {
    const exported = await u.get(`${API}/transactions/export`)
    const again = await importCsv(exported.text)
    expect(again.status).toBe(200)
    expect(again.body.imported).toBe(0)
    expect(again.body.rejected).toEqual([])
  })

  it('rejects a wrong header, empty body, wrong content type and too many rows with 400', async () => {
    expect((await importCsv('date,title,amount\n2026-01-01,x,1')).status).toBe(400)
    expect((await importCsv('')).status).toBe(400)
    expect((await u.post(`${API}/transactions/import`).send({ not: 'csv' })).status).toBe(400)
    const rows = Array.from({ length: 1001 }, (_, i) => `2026-01-01,T${i},1.00,EXPENSE,Cash,,`)
    const tooMany = await importCsv([HEADER, ...rows].join('\n'))
    expect(tooMany.status).toBe(400)
    expect(tooMany.body.error.message).toMatch(/1000/)
    expect((await importCsv(`${HEADER}\n2026-01-01,"unclosed,1.00,EXPENSE,Cash,,`)).status).toBe(
      400,
    )
  })

  it('accepts exactly 1000 rows', async () => {
    const rows = Array.from({ length: 1000 }, (_, i) => `2026-07-01,Bulk ${i},1.00,EXPENSE,Cash,,`)
    const res = await importCsv([HEADER, ...rows].join('\n'))
    expect(res.status).toBe(200)
    expect(res.body.imported).toBe(1000)
  })

  it("never uses another user's account names", async () => {
    const other = (await newUser('csv-other')).agent
    await makeAccount(other, 'Private acc', '0')
    const res = await importCsv(`${HEADER}\n2026-01-01,x,1.00,EXPENSE,Private acc,,`)
    expect(res.body.imported).toBe(0)
    expect(res.body.rejected).toHaveLength(1)
  })
})
