import { query, queryOne } from "./db"
import type {
  DbUser,
  DbTicket,
  DbTicketMessage,
  DbSession,
  DbDeletionRequest,
  TicketWithMessages,
} from "./db-types"
import type { TicketRow } from "./tickets"
import { randomBytes } from "crypto"

// ============================================================
// USER QUERIES
// ============================================================

export async function upsertUser(user: {
  id: string
  username: string
  avatar: string | null
}): Promise<DbUser> {
  const result = await queryOne<DbUser>(
    `INSERT INTO users (id, username, avatar)
     VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET
       username = EXCLUDED.username,
       avatar = EXCLUDED.avatar,
       updated_at = NOW()
     RETURNING *`,
    [user.id, user.username, user.avatar]
  )
  return result!
}

export async function isUserAdmin(userId: string): Promise<boolean> {
  // Check if user is in admin_owners table OR has is_admin flag
  const admin = await queryOne<{ exists: boolean }>(
    `SELECT EXISTS(
      SELECT 1 FROM admin_owners WHERE discord_id = $1
      UNION
      SELECT 1 FROM users WHERE id = $1 AND is_admin = true
    ) as exists`,
    [userId]
  )
  return admin?.exists ?? false
}

// ============================================================
// SESSION QUERIES
// ============================================================

export async function createSession(session: {
  userId: string
  expiresAt: Date
}): Promise<DbSession> {
  const id = randomBytes(32).toString("hex")
  // Discord tokens are only needed during sign-in, so none are kept. The
  // access_token column is still NOT NULL, hence the empty string.
  const result = await queryOne<DbSession>(
    `INSERT INTO sessions (id, user_id, access_token, refresh_token, expires_at)
     VALUES ($1, $2, '', NULL, $3)
     RETURNING *`,
    [id, session.userId, session.expiresAt]
  )
  return result!
}

export async function getSession(sessionId: string): Promise<(DbSession & { user: DbUser }) | null> {
  const result = await queryOne<DbSession & DbUser>(
    `SELECT s.*, u.username, u.avatar, u.is_admin
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     WHERE s.id = $1 AND s.expires_at > NOW()`,
    [sessionId]
  )
  if (!result) return null
  
  return {
    id: result.id,
    user_id: result.user_id,
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    expires_at: result.expires_at,
    created_at: result.created_at,
    user: {
      id: result.user_id,
      username: result.username,
      avatar: result.avatar,
      is_admin: result.is_admin,
      created_at: result.created_at,
      updated_at: result.updated_at,
    }
  }
}

export async function deleteSession(sessionId: string): Promise<void> {
  await query("DELETE FROM sessions WHERE id = $1", [sessionId])
}

export async function cleanupExpiredSessions(): Promise<void> {
  await query("DELETE FROM sessions WHERE expires_at < NOW()")
}

// ============================================================
// TICKET QUERIES
// ============================================================

// Tickets with the last message of each, newest first. A null limit means all.
export async function getTicketRows(
  options: { userId?: string; limit?: number; withPreview?: boolean } = {},
): Promise<TicketRow[]> {
  return query<TicketRow>(
    `SELECT t.*, m.author_name AS preview_author, m.content AS preview_content,
            m.is_staff AS preview_is_staff
     FROM tickets t
     LEFT JOIN LATERAL (
       SELECT author_name, left(content, 200) AS content, is_staff
       FROM ticket_messages
       WHERE ticket_id = t.id AND $3
       ORDER BY created_at DESC, id DESC
       LIMIT 1
     ) m ON true
     WHERE $1::varchar IS NULL OR t.user_id = $1
     ORDER BY t.closed_at DESC
     LIMIT $2`,
    [
      options.userId ?? null,
      options.limit ?? null,
      options.withPreview ?? true,
    ],
  )
}

export async function getTicketById(
  ticketId: string,
): Promise<TicketWithMessages | null> {
  const ticket = await queryOne<DbTicket>(
    "SELECT * FROM tickets WHERE id = $1",
    [ticketId],
  )
  if (!ticket) return null

  const messages = await query<DbTicketMessage>(
    "SELECT * FROM ticket_messages WHERE ticket_id = $1 ORDER BY created_at ASC, id ASC",
    [ticketId],
  )
  return { ...ticket, messages }
}

export async function getTicketsWithMessages(
  userId?: string,
): Promise<TicketWithMessages[]> {
  const tickets = await query<DbTicket>(
    `SELECT * FROM tickets WHERE $1::varchar IS NULL OR user_id = $1
     ORDER BY closed_at DESC`,
    [userId ?? null],
  )
  const messages = await query<DbTicketMessage>(
    `SELECT * FROM ticket_messages WHERE ticket_id = ANY($1::varchar[])
     ORDER BY created_at ASC, id ASC`,
    [tickets.map((ticket) => ticket.id)],
  )
  const byTicket = Map.groupBy(messages, (message) => message.ticket_id)
  return tickets.map((ticket) => ({
    ...ticket,
    messages: byTicket.get(ticket.id) ?? [],
  }))
}

export interface TicketOwner {
  user_id: string
  user_name: string
  tickets: number
  last_closed: Date
}

export async function getTicketOwners(): Promise<TicketOwner[]> {
  return query<TicketOwner>(
    `SELECT user_id,
            (array_agg(user_name ORDER BY closed_at DESC))[1] AS user_name,
            count(*)::int AS tickets,
            max(closed_at) AS last_closed
     FROM tickets
     GROUP BY user_id
     ORDER BY max(closed_at) DESC`,
  )
}

// ============================================================
// STATS QUERIES (for admin dashboard)
// ============================================================

export interface TicketStats {
  totalTickets: number
  totalUsers: number
  totalMessages: number
  ticketsThisWeek: number
  ticketsThisMonth: number
  averageMinutes: number | null
  fastestMinutes: number | null
}

export async function getTicketStats(): Promise<TicketStats> {
  const stats = await queryOne<TicketStats>(
    `SELECT count(*)::int AS "totalTickets",
            count(DISTINCT user_id)::int AS "totalUsers",
            coalesce(sum(message_count), 0)::int AS "totalMessages",
            count(*) FILTER (WHERE closed_at > now() - interval '7 days')::int AS "ticketsThisWeek",
            count(*) FILTER (WHERE closed_at > now() - interval '30 days')::int AS "ticketsThisMonth",
            (avg(extract(epoch FROM closed_at - created_at)) / 60)::float8 AS "averageMinutes",
            (min(extract(epoch FROM closed_at - created_at)) / 60)::float8 AS "fastestMinutes"
     FROM tickets`,
  )
  return stats!
}

export interface Count {
  label: string
  count: number
}

export interface Analytics {
  stats: TicketStats
  perDay: Count[]
  closers: Count[]
  lengths: Count[]
  busiestDay: Count | null
  busiestHour: Count | null
}

// Every figure covers all tickets. Days and hours are in UTC.
export async function getAnalytics(): Promise<Analytics> {
  const [stats, perDay, closers, lengths, busiestDay, busiestHour] =
    await Promise.all([
      getTicketStats(),
      query<Count>(
        `SELECT to_char(day, 'YYYY-MM-DD') AS label, count(t.id)::int AS count
         FROM generate_series(
                (now() AT TIME ZONE 'UTC')::date - 29,
                (now() AT TIME ZONE 'UTC')::date,
                interval '1 day') AS day
         LEFT JOIN tickets t ON (t.closed_at AT TIME ZONE 'UTC')::date = day::date
         GROUP BY day ORDER BY day`,
      ),
      query<Count>(
        `SELECT closed_by AS label, count(*)::int AS count FROM tickets
         GROUP BY closed_by ORDER BY count DESC, closed_by LIMIT 5`,
      ),
      query<Count>(
        `SELECT bucket.label, count(t.id)::int AS count
         FROM (VALUES ('0 to 5', 0, 5), ('6 to 10', 6, 10), ('11 to 20', 11, 20),
                      ('21 to 50', 21, 50), ('51 or more', 51, 2147483647))
              AS bucket(label, low, high)
         LEFT JOIN tickets t ON t.message_count BETWEEN bucket.low AND bucket.high
         GROUP BY bucket.label, bucket.low ORDER BY bucket.low`,
      ),
      queryOne<Count>(
        `SELECT to_char(closed_at AT TIME ZONE 'UTC', 'FMDay') AS label, count(*)::int AS count
         FROM tickets GROUP BY 1 ORDER BY count DESC, 1 LIMIT 1`,
      ),
      queryOne<Count>(
        `SELECT to_char(closed_at AT TIME ZONE 'UTC', 'HH24:00') AS label, count(*)::int AS count
         FROM tickets GROUP BY 1 ORDER BY count DESC, 1 LIMIT 1`,
      ),
    ])
  return { stats, perDay, closers, lengths, busiestDay, busiestHour }
}

// ============================================================
// DELETION REQUEST QUERIES
// ============================================================

// What a signed-in user sees: their open or refused request. An approved one
// is history, and belongs to an account that no longer exists.
export async function getCurrentDeletionRequest(
  userId: string,
): Promise<DbDeletionRequest | null> {
  return queryOne<DbDeletionRequest>(
    `SELECT * FROM deletion_requests
     WHERE user_id = $1 AND status IN ('pending', 'denied')
       AND requested_at > coalesce(
         (SELECT max(requested_at) FROM deletion_requests
          WHERE user_id = $1 AND status = 'approved'), '-infinity')
     ORDER BY requested_at DESC LIMIT 1`,
    [userId],
  )
}

export async function getDeletionRequests(): Promise<
  (DbDeletionRequest & { username: string })[]
> {
  return query(
    `SELECT dr.*, coalesce(u.username, dr.deleted_username, 'Deleted user') AS username
     FROM deletion_requests dr
     LEFT JOIN users u ON dr.user_id = u.id
     ORDER BY (dr.status = 'pending') DESC, dr.requested_at DESC`,
  )
}

export async function countPendingDeletionRequests(): Promise<number> {
  const row = await queryOne<{ count: number }>(
    "SELECT count(*)::int AS count FROM deletion_requests WHERE status = 'pending'",
  )
  return row?.count ?? 0
}

export async function countUnseenActivity(adminId: string): Promise<number> {
  const row = await queryOne<{ count: number }>(
    `SELECT count(*)::int AS count FROM activity_logs
     WHERE created_at > coalesce(
       (SELECT last_activity_view FROM users WHERE id = $1), '1970-01-01')`,
    [adminId],
  )
  return row?.count ?? 0
}
