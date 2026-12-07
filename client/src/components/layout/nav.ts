import {
  BarChart3,
  Gauge,
  LayoutDashboard,
  Receipt,
  RefreshCw,
  Repeat2,
  Settings,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Show the period filter in the top bar on this page. */
  dateFilter?: boolean
}

export const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, dateFilter: true },
  { to: '/transactions', label: 'Transactions', icon: Receipt },
  { to: '/accounts', label: 'Accounts', icon: Wallet },
  { to: '/transfers', label: 'Transfers', icon: Repeat2 },
  { to: '/goals', label: 'Savings Goals', icon: Target },
  { to: '/budgets', label: 'Budgets', icon: Gauge },
  { to: '/recurring', label: 'Recurring', icon: RefreshCw },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, dateFilter: true },
  { to: '/settings', label: 'Settings', icon: Settings },
]
