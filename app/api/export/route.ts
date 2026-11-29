import { NextResponse, type NextRequest } from "next/server"
import { logAdminAction } from "@/lib/activity-log"
import { getAuthSession } from "@/lib/auth"
import { getAnalytics, getTicketsWithMessages } from "@/lib/db-queries"
import { filterTickets } from "@/lib/tickets"

// GET /api/export?scope=mine|user|all|analytics&user=&q=
// A JSON download. Every scope but "mine" is for admins.
// shortcut: the whole download is built in memory; stream it if the archive
// grows large.
export async function GET(request: NextRequest) {
  const session = await getAuthSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const scope = request.nextUrl.searchParams.get("scope") ?? "mine"
  if (!["mine", "user", "all", "analytics"].includes(scope)) {
    return NextResponse.json({ error: "Unknown scope" }, { status: 400 })
  }
  // Admin downloads start from a button on this site, never from a link
  // somebody else sent.
  if (
    scope !== "mine" &&
    (!session.isAdmin ||
      request.headers.get("sec-fetch-site") !== "same-origin")
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const person = request.nextUrl.searchParams.get("user")
  if (scope === "user" && !person) {
    return NextResponse.json({ error: "Say whose tickets" }, { status: 400 })
  }

  try {
    let data: unknown
    let ticketCount: number

    if (scope === "analytics") {
      const analytics = await getAnalytics()
      data = analytics
      ticketCount = analytics.stats.totalTickets
    } else {
      const tickets = await getTicketsWithMessages(
        scope === "mine"
          ? session.user.id
          : scope === "user"
            ? person!
            : undefined,
      )
      const matching = filterTickets(
        tickets.map((ticket) => ({
          id: ticket.id,
          channelName: ticket.channel_name,
          userId: ticket.user_id,
          userName: ticket.user_name,
          closedBy: ticket.closed_by,
          messageCount: ticket.message_count,
          createdAt: ticket.created_at,
          closedAt: ticket.closed_at,
          messages: ticket.messages.map((message) => ({
            id: message.id,
            authorId: message.author_id,
            authorName: message.author_name,
            isStaff: message.is_staff,
            content: message.content,
            createdAt: message.created_at,
          })),
        })),
        request.nextUrl.searchParams.get("q") ?? "",
      )
      data = matching
      ticketCount = matching.length
    }

    if (scope !== "mine") {
      await logAdminAction(session.user, request.headers, {
        actionType: "tickets_exported",
        actionDetails: { scope, ticketCount },
        targetUserId: scope === "user" ? person!.slice(0, 32) : undefined,
      })
    }

    const day = new Date().toISOString().slice(0, 10)
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="modmail-${scope}-${day}.json"`,
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("Export failed:", error)
    return NextResponse.json({ error: "Export failed" }, { status: 500 })
  }
}
