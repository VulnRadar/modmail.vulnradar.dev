import type { DbTicket } from "./db-types"

export interface TicketSummary {
  id: string
  channelName: string
  userId: string
  userName: string
  closedBy: string
  messageCount: number
  createdAt: string
  closedAt: string
  preview: { authorName: string; content: string; isStaff: boolean } | null
}

export type TicketRow = DbTicket & {
  preview_author?: string | null
  preview_content?: string | null
  preview_is_staff?: boolean | null
}

export function toTicketSummary(row: TicketRow): TicketSummary {
  return {
    id: row.id,
    channelName: row.channel_name,
    userId: row.user_id,
    userName: row.user_name,
    closedBy: row.closed_by,
    messageCount: row.message_count,
    createdAt: row.created_at.toISOString(),
    closedAt: row.closed_at.toISOString(),
    preview: row.preview_author
      ? {
          authorName: row.preview_author,
          content: row.preview_content ?? "",
          isStaff: Boolean(row.preview_is_staff),
        }
      : null,
  }
}

export type TicketSort = "newest" | "oldest" | "longest"

type Searchable = Pick<
  TicketSummary,
  "channelName" | "userName" | "userId" | "closedBy"
>

// Used by the list in the browser and by the export on the server, so a
// download always holds what the search shows.
export function filterTickets<T extends Searchable>(
  tickets: T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return tickets
  return tickets.filter((ticket) =>
    [ticket.channelName, ticket.userName, ticket.userId, ticket.closedBy].some(
      (value) => value.toLowerCase().includes(needle),
    ),
  )
}

export function sortTickets(
  tickets: TicketSummary[],
  sort: TicketSort,
): TicketSummary[] {
  return [...tickets].sort((a, b) => {
    if (sort === "longest") return b.messageCount - a.messageCount
    // ISO dates sort correctly as text.
    return sort === "newest"
      ? b.closedAt.localeCompare(a.closedAt)
      : a.closedAt.localeCompare(b.closedAt)
  })
}
