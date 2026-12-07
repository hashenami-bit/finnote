import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Theme } from '@finnote/shared'
import { useMe, useUpdateProfile } from '@/hooks/useAuth'

const KEY = 'finnote-theme'

function readStored(): Theme {
  let v: string | null = null
  try {
    v = localStorage.getItem(KEY)
  } catch {
    // storage blocked (e.g. Safari private mode): fall back to 'system'
  }
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'system'
}

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches

interface ThemeValue {
  theme: Theme
  /** What is actually showing: "light" or "dark". */
  resolved: 'light' | 'dark'
  setTheme: (t: Theme) => void
}
const ThemeContext = createContext<ThemeValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readStored)
  const [prefersDark, setPrefersDark] = useState(systemDark)
  const { data: user } = useMe()
  const updateProfile = useUpdateProfile()

  // Follow the operating system when the choice is "system"
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setPrefersDark(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolved = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme

  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0d0d0e' : '#ffffff')
  }, [resolved])

  // After login, adopt the theme saved on the profile (once per user)
  const [syncedUser, setSyncedUser] = useState<string | null>(null)
  if (user && syncedUser !== user.id) {
    setSyncedUser(user.id)
    setThemeState(user.theme)
  }
  useEffect(() => {
    try {
      localStorage.setItem(KEY, theme) // mirrored locally so the next page load has no flash
    } catch {
      // storage blocked: the theme still works for this visit
    }
  }, [theme])

  const { mutate } = updateProfile
  const setTheme = useCallback(
    (t: Theme) => {
      setThemeState(t)
      if (user) mutate({ theme: t }) // also save it to the profile
    },
    [user, mutate],
  )

  const value = useMemo(() => ({ theme, resolved, setTheme }), [theme, resolved, setTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}
