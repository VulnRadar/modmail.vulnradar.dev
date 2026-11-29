import { NextResponse } from "next/server"
import { getAuthSession } from "@/lib/auth"
import { queryOne } from "@/lib/db"
import { rejectForeignOrigin } from "@/lib/security/origin"

// POST /api/deletion-requests - ask for your data to be deleted
export async function POST(request: Request) {
  const refused = rejectForeignOrigin(request)
  if (refused) return refused

  const session = await getAuthSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const { reason } = await request.json()

    const pending = await queryOne(
      "SELECT id FROM deletion_requests WHERE user_id = $1 AND status = 'pending'",
      [session.user.id],
    )
    if (pending) {
      return NextResponse.json(
        { error: "You already have a request waiting for review" },
        { status: 400 },
      )
    }

    // A refused request can be followed by a new one.
    await queryOne(
      `INSERT INTO deletion_requests (user_id, reason, status, requested_at)
       VALUES ($1, $2, 'pending', NOW())
       RETURNING id`,
      [
        session.user.id,
        typeof reason === "string" ? reason.trim().slice(0, 1000) || null : null,
      ],
    )
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error creating deletion request:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
