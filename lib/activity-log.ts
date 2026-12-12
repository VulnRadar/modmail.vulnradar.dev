import { query, queryOne } from "./db"
import { rateLimitKey } from "./security/client-ip"

export interface ActivityLog {
  id: number
  admin_id: string
  admin_username: string
  admin_avatar: string | null
  action_type: string
  action_details: string | null
  target_user_id: string | null
  target_username: string | null
  ip_address: string | null
  created_at: Date
}

export type ActionType =
  | 'deletion_approved'
  | 'deletion_denied'
  | 'ticket_viewed'
  | 'tickets_exported'
  | 'analytics_viewed'
  | 'user_data_accessed'
  | 'admin_login'
  | 'admin_activity'

export async function logActivity({
  adminId,
  adminUsername,
  adminAvatar,
  actionType,
  actionDetails,
  targetUserId,
  targetUsername,
  ipAddress
}: {
  adminId: string
  adminUsername: string
  adminAvatar?: string | null
  actionType: ActionType
  actionDetails?: unknown
  targetUserId?: string
  targetUsername?: string
  ipAddress?: string
}): Promise<void> {
  await query(
    `INSERT INTO activity_logs (admin_id, admin_username, admin_avatar, action_type, action_details, target_user_id, target_username, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      adminId,
      adminUsername,
      adminAvatar || null,
      actionType,
      actionDetails ? JSON.stringify(actionDetails) : null,
      targetUserId || null,
      targetUsername || null,
      ipAddress || null
    ]
  )
}

// Records what a signed-in admin did, with the address the proxy reports. It
// throws when the entry cannot be written, so private data is not shown without
// a record of it.
export async function logAdminAction(
  admin: { id: string; username: string; avatar: string | null },
  headers: Headers,
  entry: {
    actionType: ActionType
    actionDetails?: Record<string, unknown>
    targetUserId?: string
    targetUsername?: string
  },
): Promise<void> {
  await logActivity({
    adminId: admin.id,
    adminUsername: admin.username,
    adminAvatar: admin.avatar,
    // The column holds 45 characters.
    ipAddress: rateLimitKey(headers)?.slice(0, 45),
    ...entry,
  })
}

export async function getActivityLogs({
  limit = 100,
  offset = 0,
  adminId,
  actionType,
}: {
  limit?: number
  offset?: number
  adminId?: string
  actionType?: string
} = {}): Promise<ActivityLog[]> {
  let queryText = `
    SELECT * FROM activity_logs
    WHERE 1=1
  `
  const params: unknown[] = []
  let paramIndex = 1

  if (adminId) {
    queryText += ` AND admin_id = $${paramIndex}`
    params.push(adminId)
    paramIndex++
  }

  if (actionType) {
    queryText += ` AND action_type = $${paramIndex}`
    params.push(actionType)
    paramIndex++
  }

  queryText += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`
  params.push(limit, offset)

  return query<ActivityLog>(queryText, params)
}

export async function getActivityStats(): Promise<{
  totalActions: number
  actionsByType: Record<string, number>
  topAdmins: Array<{ admin_username: string; action_count: number }>
}> {
  const [totalResult, typeResults, adminResults] = await Promise.all([
    queryOne<{ count: string }>(`SELECT COUNT(*) as count FROM activity_logs`),
    query<{ action_type: string; count: string }>(`
      SELECT action_type, COUNT(*) as count
      FROM activity_logs
      GROUP BY action_type
      ORDER BY count DESC
    `),
    query<{ admin_username: string; count: string }>(`
      SELECT admin_username, COUNT(*) as count
      FROM activity_logs
      GROUP BY admin_username
      ORDER BY count DESC
      LIMIT 10
    `)
  ])

  const actionsByType = typeResults.reduce((acc, row) => {
    acc[row.action_type] = parseInt(row.count)
    return acc
  }, {} as Record<string, number>)

  const topAdmins = adminResults.map(row => ({
    admin_username: row.admin_username,
    action_count: parseInt(row.count)
  }))

  return {
    totalActions: parseInt(totalResult?.count || '0'),
    actionsByType,
    topAdmins
  }
}

export interface ActiveAdmin {
  admin_id: string
  admin_username: string
  admin_avatar: string | null
  last_activity: Date
  is_active: boolean
}

export async function getActiveAdmins(): Promise<ActiveAdmin[]> {
  // Get admins who have had activity in the last 10 minutes
  const admins = await query<{
    admin_id: string
    admin_username: string
    admin_avatar: string | null
    last_activity: Date
  }>(`
    SELECT DISTINCT ON (admin_id)
      admin_id,
      admin_username,
      admin_avatar,
      created_at as last_activity
    FROM activity_logs
    WHERE created_at > NOW() - INTERVAL '10 minutes'
    ORDER BY admin_id, created_at DESC
  `)

  const now = new Date()
  return admins.map(admin => {
    const lastActivity = new Date(admin.last_activity)
    const minutesAgo = (now.getTime() - lastActivity.getTime()) / 1000 / 60

    return {
      admin_id: admin.admin_id,
      admin_username: admin.admin_username,
      admin_avatar: admin.admin_avatar,
      last_activity: lastActivity,
      is_active: minutesAgo <= 4 // Active if activity within last 4 minutes
    }
  })
}

