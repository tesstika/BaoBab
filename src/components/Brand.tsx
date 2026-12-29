import { useState, useEffect } from 'react'
import { Icon } from './Icon'
export const themeKey = 'baobab:theme'
type Theme = 'dark' | 'light'
export function useTheme() {
  const [theme, set] = useState<Theme>(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark')
  function apply(value: Theme) {
    document.documentElement.dataset.theme = value
    set(value)
  }
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === themeKey) apply(e.newValue === 'light' ? 'light' : 'dark')
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  return {
    theme,
    choose: (value: Theme) => {
      apply(value)
      try {
        localStorage.setItem(themeKey, value)
      } catch {
        // The current tab still keeps the selected theme in React state.
      }
    },
  }
}
export type ThemeProps = ReturnType<typeof useTheme>
export function ThemeSwitch({ theme, choose }: ThemeProps) {
  return (
    <div className="theme" role="group" aria-label="Оформление">
      {(['dark', 'light'] as const).map((t) => (
        <button
          key={t}
          aria-label={t === 'dark' ? 'Тёмная' : 'Светлая'}
          aria-pressed={theme === t}
          onClick={() => choose(t)}
        >
          <Icon name={t === 'dark' ? 'moon' : 'sun'} />
          <span>{t === 'dark' ? 'Тёмная' : 'Светлая'}</span>
        </button>
      ))}
    </div>
  )
}
export function Brand({ home }: { home: () => void }) {
  return (
    <button className="brand" onClick={home}>
      <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M4 13 10 6h6l4-4 4 4h6l6 7v5l-8 3H12l-8-3Z M20 3v15m-9-9 9 8 9-8M6 14l10 4 1 4-2 10-6 4h22l-6-4-2-10 1-4 10-4M20 24v12" />
      </svg>
      BaoBab<span>Вырасти растение</span>
    </button>
  )
}
