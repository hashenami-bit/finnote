# FINNOTE user guide

FINNOTE helps you record your income and spending, see your balances, move money between your own accounts, save towards goals and stay inside monthly budgets. All amounts are in Uzbekistani soʻm (UZS).

> Screenshots: add real screenshots from the live app to each section before submission (Settings → light theme looks best in print).

## 1. Create an account and log in
1. Open the site and click **Get started**.
2. Enter your name, email and a password (at least 8 characters, with a letter and a number).
3. You are logged in and taken to the **Dashboard**. You stay logged in for up to 7 days of inactivity (30 days at most). Use **Log out** in the user menu (top right) on shared computers.

Wrong password? You'll see "Incorrect email or password". After 10 failed attempts, wait 15 minutes.

## 2. Accounts (where your money is)
**Accounts → Add account.** Give it a name (e.g. "Uzcard", "Cash"), a type and the money already in it (opening balance).
- The balance is always calculated from your records: opening balance + income − expenses ± transfers.
- An account can go below zero if you record more spending than it holds. It is then marked **Overdrawn**.
- You can delete an account only when it has no transactions, transfers or recurring rules.

## 3. Transactions (income and expenses)
**Transactions → Add transaction.** Choose income or expense, the account, a category, the amount, the date and an optional note.
- **Search** by title or note. **Filter** by type, account, category and dates. **Sort** by date, amount or title.
- **Edit** or **Delete** each row. Deleting asks you to confirm.
- **Export CSV** downloads the rows that match your current filters. It opens in Excel or Google Sheets.
- **Import CSV** adds many rows at once. The first line must be exactly `date,title,amount,type,account,category,description`. Dates look like `2026-12-31`, type is `INCOME` or `EXPENSE`, and the account must already exist. You get a report of imported rows, rejected rows (with the reason) and duplicates (rows already saved). The limit is 1,000 rows and 1 MB per file.

## 4. Transfers (between your own accounts)
**Transfers.** Choose the "from" and "to" accounts, the amount and the date.
- Transfers are **not** counted as income or spending, so your reports stay correct.
- A transfer is refused if the "from" account does not have enough money.

## 5. Savings goals
**Savings Goals → New goal.** Give it a name, a target amount and an optional target date.
- **Add money** records a contribution. Progress is shown as an amount and a percentage.
- A goal becomes **Completed** by itself when you reach the target. You can also mark it complete, archive it, or make it active again yourself.

## 6. Budgets
**Budgets → Add budget.** Pick an expense category, a month and a limit.
- The bar shows how much you have spent. Messages say **On track**, **Close to the limit** (80 % or more), **Limit reached** or **Over budget by …**. These are always shown as text and an icon, not colour alone.
- Use the arrows to switch months.

## 7. Recurring transactions
For salary, rent, subscriptions and anything else that repeats weekly, monthly or yearly.
1. **Add recurring**: title, amount, type, account, category, how often, start date and optional end date.
2. FINNOTE does **not** post them automatically. Press **Post due items** to create every transaction that is due up to today. Pressing it twice never creates duplicates.
3. **Pause** a rule to stop it. Resuming skips the payments missed while it was paused.

## 8. Dashboard and Analytics
- Choose the period at the top: this week, this month, previous month, last 3 months, or a custom range.
- **Total balance** is the money in all accounts right now. **Income**, **Expenses** and **Net cash flow** cover only the chosen period.
- Charts: income vs expenses over time, spending by category, monthly trends and account activity. Every chart has a **Show table** button with the exact numbers, which helps with screen readers and printing.

## 9. Settings
- Change your name, email (needs your current password) or password. After a password or email change, other devices are logged out.
- Theme: light, dark or system. It is saved to your profile.
- Categories: add your own income or expense categories. Built-in ones can't be deleted.

## 10. Privacy and safety
- Your data is visible only to you. Every request is checked against your account.
- Passwords are stored only as Argon2id hashes. Nobody can read them.
- FINNOTE doesn't connect to banks and never moves real money. It's a record-keeping tool, not financial advice.
