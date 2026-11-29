import type { ReactNode } from "react"
import { Brand } from "@/components/brand"
import { ThemeToggle } from "@/components/theme-toggle"

export function SiteHeader({
  nav,
  children,
}: {
  nav?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/50 bg-background/90 backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-x-4 px-4 sm:px-6">
        <Brand />
        {/* On phones the navigation drops to its own row. */}
        {nav && (
          <div className="order-last -mx-4 w-[calc(100%+2rem)] border-t border-border/50 px-2 md:order-none md:mx-0 md:w-auto md:flex-1 md:border-0 md:px-0">
            {nav}
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {children}
        </div>
      </div>
    </header>
  )
}
