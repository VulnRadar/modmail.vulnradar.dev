import type { ReactNode } from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { LogOut } from "lucide-react"
import { NavLinks } from "@/components/nav-links"
import { Avatar } from "@/components/panel"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { getAuthSession } from "@/lib/auth"

export const dynamic = "force-dynamic"

export const metadata: Metadata = { robots: { index: false, follow: false } }

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode
}) {
  const session = await getAuthSession()
  if (!session) redirect("/login")

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader nav={<NavLinks isAdmin={session.isAdmin} />}>
        <span className="hidden items-center gap-2 text-sm lg:flex">
          <Avatar name={session.user.username} src={session.user.avatar} className="size-7" />
          <span className="max-w-32 truncate">{session.user.username}</span>
        </span>
        {/* A plain form, so signing out works even if scripts do not run. */}
        <form method="post" action="/api/auth/logout">
          <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title="Sign out">
            <LogOut aria-hidden="true" />
          </Button>
        </form>
      </SiteHeader>
      <main id="content" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
