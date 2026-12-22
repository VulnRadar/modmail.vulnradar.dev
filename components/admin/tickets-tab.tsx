import Link from "next/link"
import { headers } from "next/headers"
import { ArrowLeft, Users } from "lucide-react"
import { EmptyState, Panel, StatStrip } from "@/components/panel"
import { TicketList } from "@/components/tickets/ticket-list"
import { Button } from "@/components/ui/button"
import { logAdminAction } from "@/lib/activity-log"
import type { AuthSession } from "@/lib/auth"
import { getTicketOwners, getTicketRows, getTicketStats } from "@/lib/db-queries"
import { formatDate, plural } from "@/lib/format"
import { toTicketSummary } from "@/lib/tickets"

// The newest tickets the list holds at once.
const LIMIT = 200

export async function TicketsTab({
  session,
  view,
  userId,
}: {
  session: AuthSession
  view?: string
  userId?: string
}) {
  if (userId) {
    const tickets = (await getTicketRows({ userId })).map(toTicketSummary)
    const name = tickets[0]?.userName ?? userId
    // Nothing is shown for an unknown ID, so there is nothing to record.
    if (tickets.length > 0) {
      await logAdminAction(session.user, await headers(), {
        actionType: "user_data_accessed",
        actionDetails: { accessType: "user_tickets_view", ticketCount: tickets.length },
        targetUserId: userId,
        targetUsername: tickets[0].userName,
      })
    }
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href="/dashboard/admin?view=users">
            <ArrowLeft aria-hidden="true" />
            All users
          </Link>
        </Button>
        <h2 className="break-words text-lg font-semibold tracking-tight text-foreground">
          Tickets from {name}
        </h2>
        <TicketList
          tickets={tickets}
          exportParams={{ scope: "user", user: userId }}
          showOwner
        />
      </div>
    )
  }

  const byUser = view === "users"
  const [stats, rows, owners] = await Promise.all([
    getTicketStats(),
    // No message text here: reading it is logged, and this list is not.
    byUser ? [] : getTicketRows({ limit: LIMIT, withPreview: false }),
    byUser ? getTicketOwners() : [],
  ])

  return (
    <div className="space-y-4">
      <StatStrip
        stats={[
          { label: "Tickets", value: stats.totalTickets },
          { label: "People", value: stats.totalUsers },
          { label: "Closed in 7 days", value: stats.ticketsThisWeek },
          { label: "Closed in 30 days", value: stats.ticketsThisMonth },
        ]}
      />
      <div className="flex gap-2" role="group" aria-label="Group tickets">
        <Button asChild size="sm" variant={byUser ? "outline" : "secondary"}>
          <Link href="/dashboard/admin" aria-current={byUser ? undefined : "true"}>
            All tickets
          </Link>
        </Button>
        <Button asChild size="sm" variant={byUser ? "secondary" : "outline"}>
          <Link href="/dashboard/admin?view=users" aria-current={byUser ? "true" : undefined}>
            By person
          </Link>
        </Button>
      </div>

      {!byUser && (
        <>
          {stats.totalTickets > rows.length && (
            <p className="text-sm text-muted-foreground">
              Showing and searching the newest {rows.length} of{" "}
              {stats.totalTickets}. Group by person to reach older ones. Export
              covers every matching ticket.
            </p>
          )}
          <TicketList
            tickets={rows.map(toTicketSummary)}
            exportParams={{ scope: "all" }}
            showOwner
          />
        </>
      )}

      {byUser &&
        (owners.length === 0 ? (
          <EmptyState icon={Users} title="No tickets yet" />
        ) : (
          <Panel aria-label="People with tickets" className="overflow-hidden">
            <ul className="divide-y divide-border/50">
              {owners.map((owner) => (
                <li key={owner.user_id}>
                  <Link
                    href={`/dashboard/admin?user=${encodeURIComponent(owner.user_id)}`}
                    // Opening this is logged, so never fetch it ahead.
                    prefetch={false}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 p-4 transition-colors hover:bg-primary/5 focus-visible:-outline-offset-2"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{owner.user_name}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{owner.user_id}</span>
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {plural(owner.tickets, "ticket")}, last closed {formatDate(owner.last_closed)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
    </div>
  )
}
