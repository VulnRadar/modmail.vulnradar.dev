"use client"

import { useState } from "react"
import Link from "next/link"
import { Archive, ChevronRight, Download, Search } from "lucide-react"
import { EmptyState, Panel } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { formatDate, plural } from "@/lib/format"
import {
  filterTickets,
  sortTickets,
  type TicketSort,
  type TicketSummary,
} from "@/lib/tickets"

const field =
  "h-11 rounded-md border border-input bg-background px-3 text-base transition-colors focus-visible:border-foreground/35 sm:h-10 sm:text-sm"

export function TicketList({
  tickets,
  exportParams,
  showOwner = false,
}: {
  tickets: TicketSummary[]
  exportParams: { scope: "mine" | "all" } | { scope: "user"; user: string }
  showOwner?: boolean
}) {
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<TicketSort>("newest")
  const shown = sortTickets(filterTickets(tickets, query), sort)
  const exportHref = `/api/export?${new URLSearchParams({
    ...exportParams,
    ...(query.trim() && { q: query.trim() }),
  })}`

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search tickets</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={
              showOwner ? "Ticket, user, user ID or closer" : "Ticket name or closer"
            }
            className={`${field} w-full pl-9`}
          />
        </label>
        <div className="flex gap-2">
          <label className="flex-1 sm:flex-none">
            <span className="sr-only">Sort by</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as TicketSort)}
              className={`${field} w-full`}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="longest">Most messages</option>
            </select>
          </label>
          <Button asChild variant="outline">
            <a href={exportHref} download>
              <Download aria-hidden="true" />
              Export
            </a>
          </Button>
        </div>
      </div>

      <p role="status" className="text-sm text-muted-foreground">
        {shown.length === tickets.length
          ? plural(tickets.length, "ticket")
          : `${shown.length} of ${plural(tickets.length, "ticket")}`}
      </p>

      {shown.length === 0 ? (
        <EmptyState
          icon={Archive}
          title={query ? "No ticket matches that search" : "No closed tickets yet"}
        >
          {query
            ? "Search looks at names, not at message text."
            : "A ticket appears here once staff close it."}
        </EmptyState>
      ) : (
        <Panel aria-label="Tickets" className="overflow-hidden">
          <ul className="divide-y divide-border/50">
            {shown.map((ticket) => (
              <li key={ticket.id}>
                <Link
                  href={`/dashboard/tickets/${ticket.id}`}
                  // Opening someone's ticket is logged, so never fetch ahead.
                  prefetch={false}
                  className="flex items-center gap-3 p-4 transition-colors hover:bg-primary/5 focus-visible:-outline-offset-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-sm font-medium">
                      #{ticket.channelName}
                    </p>
                    {ticket.preview && (
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">
                          {ticket.preview.authorName}
                          {ticket.preview.isStaff && " (staff)"}:
                        </span>{" "}
                        {ticket.preview.content}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {showOwner && `${ticket.userName}, `}
                      closed {formatDate(ticket.closedAt)} by {ticket.closedBy},{" "}
                      {plural(ticket.messageCount, "message")}
                    </p>
                  </div>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
