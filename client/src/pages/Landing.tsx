import { useEffect } from 'react'
import { Link } from 'react-router'
import { BarChart3, FileDown, Gauge, Repeat2, Target, Wallet } from 'lucide-react'
import { ProductMock } from '@/assets/ProductMock'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { ButtonLink } from '@/components/ui'
import { useMe } from '@/hooks/useAuth'

const features = [
  { icon: Wallet, title: 'Every account in one place', text: 'Cash, cards and savings, each with a balance that is always worked out from your real records.' },
  { icon: Repeat2, title: 'Transfers that stay honest', text: 'Move money between your accounts without it being counted twice as income or spending.' },
  { icon: BarChart3, title: 'Charts you can read', text: 'See income against expenses and where your money goes. Every chart has a table version too.' },
  { icon: Target, title: 'Savings goals', text: 'Set a target, add contributions and watch the progress bar fill, with the amount and the percentage.' },
  { icon: Gauge, title: 'Monthly budgets', text: 'Set a limit per category. FINNOTE tells you in words, not just colour, when you go over.' },
  { icon: FileDown, title: 'Your data, portable', text: 'Export your transactions to CSV, or import them from a file, with a clear report of what was accepted.' },
]

const steps = [
  { title: 'Add your accounts', text: 'Create an account for each place you keep money and enter its opening balance.' },
  { title: 'Record what happens', text: 'Log income and expenses as they happen, or import a CSV file.' },
  { title: 'Review and adjust', text: 'Check the dashboard, compare against budgets and move money toward your goals.' },
]

export default function Landing() {
  const { data: user } = useMe()
  useEffect(() => {
    document.title = 'FINNOTE - Personal finance manager'
  }, [])

  return (
    <>
      <a href="#main" className="sr-only z-[200] rounded-md bg-accent px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to main content
      </a>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="FINNOTE home">
          <Logo />
        </Link>
        <nav aria-label="Account" className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <ButtonLink to="/dashboard" size="sm">
              Open dashboard
            </ButtonLink>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm">
                Log in
              </ButtonLink>
              <ButtonLink to="/register" size="sm">
                Get started
              </ButtonLink>
            </>
          )}
        </nav>
      </header>

      <main id="main">
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:gap-14 lg:px-8 lg:pb-24 lg:pt-16">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">Know where your money goes.</h1>
            <p className="mt-5 max-w-md text-lg text-muted">
              FINNOTE keeps your accounts, spending and savings goals in one calm place, so you can see what you have and decide what to do next.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to={user ? '/dashboard' : '/register'}>{user ? 'Open dashboard' : 'Create a free account'}</ButtonLink>
              {!user && (
                <ButtonLink to="/login" variant="secondary">
                  Log in
                </ButtonLink>
              )}
            </div>
            <p className="mt-4 text-sm text-muted">Amounts are shown in Uzbekistani soʻm (UZS).</p>
          </div>
          <ProductMock className="h-auto w-full" />
        </section>

        <section aria-labelledby="features-title" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <h2 id="features-title" className="max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl">
              Everything for everyday money, nothing you do not need
            </h2>
            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-accent-text" />
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 text-sm text-muted">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="steps-title" className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <h2 id="steps-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Up and running in three steps
          </h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="border-t-2 border-accent pt-4">
                <p className="num text-sm font-medium text-accent-text">Step {i + 1}</p>
                <h3 className="mt-1 font-semibold">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
          {!user && (
            <div className="mt-12">
              <ButtonLink to="/register">Start with your first account</ButtonLink>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted sm:flex-row sm:justify-between sm:px-6 lg:px-8">
          <Logo />
          <p>A university coursework project (UDE5007CM). Not a real bank or financial advice.</p>
        </div>
      </footer>
    </>
  )
}
