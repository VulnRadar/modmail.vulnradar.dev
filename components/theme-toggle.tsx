"use client"

import { useSyncExternalStore } from "react"
import { Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

const subscribe = () => () => {}

// The switch used on vulnradar.dev. CSS draws it from the "dark" class, so the
// server and the first client render match; only aria-checked waits for mount.
export function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme()
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  const isDark = mounted && resolvedTheme === "dark"

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="relative flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full border border-border bg-primary/10 px-1 transition-colors dark:bg-muted"
    >
      <Sun
        aria-hidden="true"
        className="absolute left-2 size-3.5 text-muted-foreground opacity-0 dark:opacity-40"
      />
      <Moon
        aria-hidden="true"
        className="absolute right-2 size-3.5 text-muted-foreground opacity-40 dark:opacity-0"
      />
      <span className="flex size-6 translate-x-0 items-center justify-center rounded-full bg-card shadow-xs transition-transform duration-300 dark:translate-x-8">
        <Moon aria-hidden="true" className="hidden size-3.5 text-primary dark:block" />
        <Sun aria-hidden="true" className="size-3.5 text-primary dark:hidden" />
      </span>
    </button>
  )
}
