import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ActivityTab } from "@/components/admin/activity-tab"
import { AnalyticsTab } from "@/components/admin/analytics-tab"
import { RequestsTab } from "@/components/admin/requests-tab"
import { TicketsTab } from "@/components/admin/tickets-tab"
import { PageHeader } from "@/components/panel"
import { Badge } from "@/components/ui/badge"
import { getAuthSession } from "@/lib/auth"
import { countPendingDeletionRequests, countUnseenActivity } from "@/lib/db-queries"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Admin" }

const TABS = ["tickets", "analytics", "requests", "activity"] as const

const TAB_LABELS: Record<(typeof TABS)[number], string> = {
  tickets: "Tickets",
  analytics: "Analytics",
  requests: "Data requests",
  activity: "Activity",
}

type Search = Partial<Record<"tab" | "view" | "user" | "action", string | string[]>>

const first = (value?: string | string[]) =>
  Array.isArray(value) ? value[0] : value

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Search>
}) {
  const session = await getAuthSession()
  if (!session) redirect("/login")
  if (!session.isAdmin) redirect("/dashboard")

  const search = await searchParams
  const tab = TABS.find((name) => name === first(search.tab)) ?? "tickets"
  const [pending, unseen] = await Promise.all([
    countPendingDeletionRequests(),
    countUnseenActivity(session.user.id),
  ])
  const marks: Partial<Record<(typeof TABS)[number], string>> = {
    ...(pending > 0 && { requests: `${pending} waiting` }),
    ...(unseen > 0 && tab !== "activity" && { activity: "new" }),
  }

  return (
    <>
      <PageHeader title="Admin" description="What you open here is recorded in the activity log." />
      <nav aria-label="Admin sections" className="border-b border-border/50">
        <ul className="-mb-px flex gap-1 overflow-x-auto">
          {TABS.map((name) => (
            <li key={name}>
              <Link
                href={name === "tickets" ? "/dashboard/admin" : `/dashboard/admin?tab=${name}`}
                aria-current={tab === name ? "page" : undefined}
                // Opening a section is logged, so never fetch it ahead.
                prefetch={false}
                className={cn(
                  "flex h-11 items-center gap-2 whitespace-nowrap border-b-2 px-3 text-sm font-medium transition-colors",
                  tab === name
                    ? "border-[hsl(var(--primary-text))] text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {TAB_LABELS[name]}
                {marks[name] && <Badge variant="warning">{marks[name]}</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {tab === "tickets" && (
        <TicketsTab session={session} view={first(search.view)} userId={first(search.user)} />
      )}
      {tab === "analytics" && <AnalyticsTab session={session} />}
      {tab === "requests" && <RequestsTab />}
      {tab === "activity" && <ActivityTab action={first(search.action)} />}
    </>
  )
}
