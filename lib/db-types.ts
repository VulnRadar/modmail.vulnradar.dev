// Database row types
export interface DbUser {
  id: string // Discord user ID (snowflake)
  username: string
  avatar: string | null
  is_admin: boolean
  created_at: Date
  updated_at: Date
}

export interface DbTicket {
  id: string
  channel_name: string
  user_id: string
  user_name: string
  closed_by: string
  message_count: number
  created_at: Date
  closed_at: Date
}

export interface DbTicketMessage {
  id: string
  ticket_id: string
  content: string
  author_id: string
  author_name: string
  is_staff: boolean
  created_at: Date
}

// Session for auth
export interface DbSession {
  id: string
  user_id: string
  access_token: string
  refresh_token: string | null
  expires_at: Date
  created_at: Date
}

// Joined types for API responses
export interface TicketWithMessages extends DbTicket {
  messages: DbTicketMessage[]
}

export interface DbDeletionRequest {
  id: number
  user_id: string
  requested_at: Date
  status: "pending" | "approved" | "denied"
  reviewed_by: string | null
  reviewed_at: Date | null
  reason: string | null
  admin_reason: string | null
}
