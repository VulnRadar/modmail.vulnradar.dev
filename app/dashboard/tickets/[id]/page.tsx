import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { headers } from "next/headers"
import { ArrowLeft } from "lucide-react"
import { InlineAlert, PageHeader, StatStrip } from "@/components/panel"
import { Transcript } from "@/components/tickets/transcript"
import { Button } from "@/components/ui/button"
import { logAdminAction } from "@/lib/activity-log"
import { getAuthSession } from "@/lib/auth"
import { getTicketById } from "@/lib/db-queries"
import { formatDateTime } from "@/lib/format"

export const metadata: Metadata = { title: "Ticket" }

export default async function TicketPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const session = await getAuthSession()
  if (!session) redirect("/login")

  const ticket = await getTicketById((await params).id)
  // "Not found" for someone else's ticket too, so its existence is not shown.
  if (!ticket || (ticket.user_id !== session.user.id && !session.isAdmin)) {
    notFound()
  }

  const othersTicket = ticket.user_id !== session.user.id
  if (session.isAdmin) {
    const requestHeaders = await headers()
    const types = othersTicket
      ? (["ticket_viewed", "user_data_accessed"] as const)
      : (["ticket_viewed"] as const)
    for (const actionType of types) {
      await logAdminAction(session.user, requestHeaders, {
        actionType,
        actionDetails: { ticketId: ticket.id, channelName: ticket.channel_name },
        targetUserId: ticket.user_id,
        targetUsername: ticket.user_name,
      })
    }
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-3">
        <Link href={othersTicket ? "/dashboard/admin" : "/dashboard"}>
          <ArrowLeft aria-hidden="true" />
          All tickets
        </Link>
      </Button>
      <PageHeader
        title={`#${ticket.channel_name}`}
        description="A closed ticket. Nothing here can be changed."
      />
      {othersTicket && (
        <InlineAlert tone="warning">
          You are reading {ticket.user_name}&apos;s ticket. This view is in the
          activity log.
        </InlineAlert>
      )}
      <StatStrip
        stats={[
          { label: "Opened", value: <span className="text-sm">{formatDateTime(ticket.created_at)}</span> },
          { label: "Closed", value: <span className="text-sm">{formatDateTime(ticket.closed_at)}</span> },
          { label: "Closed by", value: <span className="break-words text-sm">{ticket.closed_by}</span> },
          { label: "Messages", value: <span className="text-sm">{ticket.message_count}</span> },
        ]}
      />
      <Transcript messages={ticket.messages} />
    </>
  )
}
