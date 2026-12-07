import { Moon, Sun } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'

/** Quick light/dark switch. The full light/dark/system choice is in Settings. */
export function ThemeToggle() {
  const { resolved, setTheme } = useTheme()
  const next = resolved === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} theme`}
      className="rounded-md p-2 text-muted hover:bg-sunken hover:text-ink"
    >
      {resolved === 'dark' ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
    </button>
  )
}
