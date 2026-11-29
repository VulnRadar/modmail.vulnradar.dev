import { NextResponse } from "next/server"
import { logAdminAction } from "@/lib/activity-log"
import { getAuthSession } from "@/lib/auth"
import { withTransaction } from "@/lib/db"
import { rejectForeignOrigin } from "@/lib/security/origin"

// PATCH /api/admin/deletion-requests
// Body: { requestId, action: "approve" | "deny", adminReason? }
export async function PATCH(request: Request) {
  const refused = rejectForeignOrigin(request)
  if (refused) return refused

  const session = await getAuthSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!session.isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  try {
    const { requestId, action, adminReason } = await request.json()
    const reason =
      typeof adminReason === "string" ? adminReason.trim().slice(0, 1000) : ""

    if (!Number.isInteger(requestId) || (action !== "approve" && action !== "deny")) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 })
    }
    if (action === "deny" && !reason) {
      return NextResponse.json({ error: "Give a reason for refusing" }, { status: 400 })
    }

    const reviewed = await withTransaction(async (client) => {
      // The row is locked, so two admins cannot both act on one request.
      const { rows } = await client.query(
        `SELECT dr.user_id, u.username
         FROM deletion_requests dr
         LEFT JOIN users u ON dr.user_id = u.id
         WHERE dr.id = $1 AND dr.status = 'pending'
         FOR UPDATE OF dr`,
        [requestId],
      )
      const found = rows[0]
      if (!found) return null

      await client.query(
        `UPDATE deletion_requests
         SET status = $1, reviewed_by = $2, reviewed_at = NOW(),
             admin_reason = $3, deleted_username = $4
         WHERE id = $5`,
        [
          action === "approve" ? "approved" : "denied",
          session.user.username,
          reason || null,
          found.username,
          requestId,
        ],
      )

      if (action === "approve") {
        // The request itself stays, as the record of what was done.
        for (const statement of [
          "DELETE FROM ticket_messages WHERE ticket_id IN (SELECT id FROM tickets WHERE user_id = $1)",
          "DELETE FROM tickets WHERE user_id = $1",
          "DELETE FROM sessions WHERE user_id = $1",
          "DELETE FROM users WHERE id = $1",
        ]) {
          await client.query(statement, [found.user_id])
        }
      }
      return { userId: found.user_id as string, username: found.username as string | null }
    })

    if (!reviewed) {
      return NextResponse.json(
        { error: "This request was already reviewed" },
        { status: 409 },
      )
    }

    try {
      await logAdminAction(session.user, request.headers, {
        actionType: action === "approve" ? "deletion_approved" : "deletion_denied",
        actionDetails: { requestId, adminReason: reason || null },
        targetUserId: reviewed.userId,
        targetUsername: reviewed.username ?? undefined,
      })
    } catch (error) {
      // The change is already made, so a failed log entry must not hide that.
      console.error("Could not record the review:", error)
    }

    return NextResponse.json({ success: true, action })
  } catch (error) {
    console.error("Error processing deletion request:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
