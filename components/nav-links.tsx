"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

export function NavLinks({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname()
  const links = [
    { href: "/dashboard", label: "Tickets" },
    { href: "/dashboard/requests", label: "Your data" },
    { href: "/dashboard/help", label: "Help" },
    ...(isAdmin ? [{ href: "/dashboard/admin", label: "Admin" }] : []),
  ]

  return (
    <nav aria-label="Dashboard">
      <ul className="flex gap-1 overflow-x-auto md:justify-center">
        {links.map(({ href, label }) => {
          // A single ticket belongs to the ticket list.
          const active =
            href === "/dashboard"
              ? pathname === href || pathname.startsWith("/dashboard/tickets")
              : pathname.startsWith(href)
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors md:h-9",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
