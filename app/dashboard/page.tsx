import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { PageHeader, StatStrip } from "@/components/panel"
import { TicketList } from "@/components/tickets/ticket-list"
import { getAuthSession } from "@/lib/auth"
import { getTicketRows } from "@/lib/db-queries"
import { formatDate } from "@/lib/format"
import { toTicketSummary } from "@/lib/tickets"

export const metadata: Metadata = { title: "Your tickets" }

export default async function DashboardPage() {
  const session = await getAuthSession()
  if (!session) redirect("/login")

  const rows = await getTicketRows({ userId: session.user.id })
  const tickets = rows.map(toTicketSummary)
  const messages = tickets.reduce((sum, ticket) => sum + ticket.messageCount, 0)

  return (
    <>
      <PageHeader
        title="Your tickets"
        description="Closed ModMail tickets, with every saved message."
      />
      <StatStrip
        stats={[
          { label: "Tickets", value: tickets.length },
          { label: "Messages", value: messages },
          {
            label: "Last closed",
            value: tickets[0] ? formatDate(tickets[0].closedAt) : "None yet",
          },
        ]}
      />
      <TicketList tickets={tickets} exportParams={{ scope: "mine" }} />
    </>
  )
}
