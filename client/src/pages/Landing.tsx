import { useEffect } from 'react'
import { Link } from 'react-router'
import { BarChart3, FileDown, Gauge, Repeat2, Target, Wallet } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { ButtonLink } from '@/components/ui'
import { useMe } from '@/hooks/useAuth'

const features = [
  {
    icon: Wallet,
    title: 'Every account in one place',
    text: 'Cash, cards and savings, each with a balance that is always worked out from your real records.',
  },
  {
    icon: Repeat2,
    title: 'Transfers that stay honest',
    text: 'Move money between your accounts without it being counted twice as income or spending.',
  },
  {
    icon: BarChart3,
    title: 'Charts you can read',
    text: 'See income against expenses and where your money goes. Every chart has a table version too.',
  },
  {
    icon: Target,
    title: 'Savings goals',
    text: 'Set a target, add contributions and watch the progress bar fill, with the amount and the percentage.',
  },
  {
    icon: Gauge,
    title: 'Monthly budgets',
    text: 'Set a limit per category. FINNOTE tells you in words, not just colour, when you go over.',
  },
  {
    icon: FileDown,
    title: 'Works with Excel',
    text: 'Export your transactions as a CSV file and open it in Excel, or import a CSV from your bank. You get a clear report of what was accepted.',
  },
]

const steps = [
  {
    title: 'Add your accounts',
    text: 'Create an account for each place you keep money and enter its opening balance.',
  },
  {
    title: 'Record what happens',
    text: 'Log income and expenses as they happen, or import a CSV file.',
  },
  {
    title: 'Review and adjust',
    text: 'Check the dashboard, compare against budgets and move money toward your goals.',
  },
]

const faq = [
  {
    q: 'Is my data safe?',
    a: 'Your password is stored as a secure hash, never as plain text, and only you can see your own records.',
  },
  {
    q: 'Can I use it with Excel?',
    a: 'Yes. Export your transactions as a CSV file, or import a CSV file from your bank.',
  },
  {
    q: 'Which currency does it use?',
    a: 'Uzbekistani soʻm (UZS). Amounts are stored exactly, to the tiyin, so totals never drift.',
  },
  {
    q: 'Does it cost anything?',
    a: 'No. FINNOTE is a free university project. It is not a bank and does not give financial advice.',
  },
]

/** Curved white lines with red chevrons: the FINNOTE pattern from the brand. Decoration only. */
function BrandPattern({ className }: { className?: string }) {
  const arcs = Array.from({ length: 9 }, (_, i) => {
    const o = i * 14
    return `M${130 + o} 0 C ${130 + o} 220, ${200 + o} 260, 260 ${300 - i * 6} C ${320 - o} 260, ${390 - o} 220, ${390 - o} 0`
  })
  return (
    <svg aria-hidden viewBox="0 0 520 420" className={className}>
      <g fill="none" stroke="currentColor" strokeWidth="3">
        {arcs.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <g fill="none" stroke="var(--accent)" strokeWidth="3">
        <path d="M20 40 l40 40 l-40 40 M44 40 l40 40 l-40 40 M68 40 l40 40 l-40 40" />
        <path d="M500 40 l-40 40 l40 40 M476 40 l-40 40 l40 40 M452 40 l-40 40 l40 40" />
        <path d="M200 410 l60 -60 l60 60 M220 410 l40 -40 l40 40" />
      </g>
    </svg>
  )
}

export default function Landing() {
  const { data: user } = useMe()
  useEffect(() => {
    document.title = 'FINNOTE - Personal finance manager'
  }, [])

  return (
    <>
      <a
        href="#main"
        className="sr-only z-[200] rounded-md bg-accent px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to main content
      </a>
      {/* "dark" switches the colour tokens inside, so the top block is black in both themes */}
      <div className="dark bg-black text-ink">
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
                <ButtonLink to="/register" variant="brand" size="sm">
                  Get started
                </ButtonLink>
              </>
            )}
          </nav>
        </header>
      </div>

      <main id="main" tabIndex={-1}>
        <div className="dark bg-black text-ink">
          <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:gap-14 lg:px-8 lg:pb-24 lg:pt-16">
            <div>
              <h1 className="text-[clamp(4.5rem,15vw,9.5rem)] font-black leading-[0.85] tracking-[-0.045em]">
                FINNOTE
              </h1>
              <p className="mt-7 max-w-lg text-xl leading-snug text-ink sm:text-2xl">
                Log income. Track expenses. See where every soʻm goes.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <ButtonLink to={user ? '/dashboard' : '/register'} variant="brand">
                  {user ? 'Open dashboard' : 'Create a free account'}
                </ButtonLink>
                {!user && (
                  <ButtonLink to="/login" variant="outline">
                    Log in
                  </ButtonLink>
                )}
              </div>
              <p className="mt-4 text-sm text-muted">
                Free to use. Amounts are in Uzbekistani soʻm (UZS).
              </p>
            </div>
            <BrandPattern className="mx-auto h-auto w-full max-w-md text-ink lg:max-w-none" />
          </section>
        </div>

        <section aria-labelledby="features-title" className="border-y border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <h2
              id="features-title"
              className="max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl"
            >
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

        <section
          aria-labelledby="steps-title"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20"
        >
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
              <ButtonLink to="/register" variant="brand">
                Start with your first account
              </ButtonLink>
            </div>
          )}
        </section>

        <section aria-labelledby="faq-title" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
            <h2 id="faq-title" className="text-2xl font-semibold tracking-tight sm:text-3xl">
              Questions people ask
            </h2>
            <dl className="mt-8 grid gap-x-12 md:grid-cols-2">
              {faq.map(({ q, a }) => (
                <div key={q} className="border-t border-line py-5">
                  <dt className="font-semibold">{q}</dt>
                  <dd className="mt-1 text-sm text-muted">{a}</dd>
                </div>
              ))}
            </dl>
          </div>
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
