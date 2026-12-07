import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { Menu, X } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { DateRangeProvider } from '@/context/DateRangeContext'
import { cn } from '@/lib/cn'
import { DateRangeFilter } from './DateRangeFilter'
import { navItems } from './nav'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'

/** The signed-in app shell: sidebar (a drawer on phones), top bar, and the page content. */
export function AppLayout() {
  const { pathname } = useLocation()
  // The drawer is open only for the page it was opened on, so it closes by itself after navigating
  const [openAt, setOpenAt] = useState<string | null>(null)
  const drawerOpen = openAt === pathname
  const setDrawerOpen = (open: boolean) => setOpenAt(open ? pathname : null)
  const current = navItems.find((n) => pathname === n.to || pathname.startsWith(`${n.to}/`))
  const title = current?.label ?? 'FINNOTE'

  const closeRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLButtonElement>(null)
  // Keyboard users: move focus into the drawer when it opens
  useEffect(() => {
    if (drawerOpen) closeRef.current?.focus()
  }, [drawerOpen])

  // Put the title in the browser tab
  useEffect(() => {
    document.title = `${title} - FINNOTE`
  }, [title])

  // Esc closes the drawer
  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpenAt(null)
      menuRef.current?.focus() // give focus back to the menu button
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <DateRangeProvider>
      <a
        href="#main"
        className="sr-only z-[200] rounded-md bg-accent px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to main content
      </a>

      {drawerOpen && <div aria-hidden onClick={() => setDrawerOpen(false)} className="fixed inset-0 z-30 bg-black/50 lg:hidden" />}

      <aside
        className={cn(
          // "dark" switches the colour tokens inside the sidebar, so it is always black like the brand
          'dark fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-black text-ink transition-transform duration-200',
          // On phones the sidebar slides in; "invisible" also removes it from the tab order while hidden
          drawerOpen ? 'translate-x-0' : 'max-lg:invisible max-lg:-translate-x-full',
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-line px-4">
          <Logo />
          <button
            ref={closeRef}
            type="button"
            onClick={() => {
              setDrawerOpen(false)
              menuRef.current?.focus()
            }}
            aria-label="Close menu"
            className="rounded-md p-2 text-muted hover:bg-sunken lg:hidden"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-0.5">
            {navItems.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium',
                      isActive ? 'bg-sunken text-ink shadow-[inset_3px_0_0_var(--accent)]' : 'text-muted hover:bg-sunken hover:text-ink',
                    )
                  }
                >
                  <Icon aria-hidden className="size-[18px]" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <p className="border-t border-line p-4 text-xs text-muted">All amounts are in Uzbekistani soʻm (UZS).</p>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line bg-bg">
          <div className="flex h-14 items-center gap-2 px-4 sm:px-6 lg:px-8">
            <button
              ref={menuRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              className="-ml-2 rounded-md p-2 text-ink hover:bg-sunken lg:hidden"
            >
              <Menu aria-hidden className="size-5" />
            </button>
            <h1 className="flex-1 truncate text-lg font-semibold tracking-tight">{title}</h1>
            <ThemeToggle />
            <UserMenu />
          </div>
          {current?.dateFilter && (
            <div className="border-t border-line px-4 py-2.5 sm:px-6 lg:px-8">
              <DateRangeFilter />
            </div>
          )}
        </header>
        <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </DateRangeProvider>
  )
}
