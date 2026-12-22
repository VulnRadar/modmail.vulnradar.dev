import { NextResponse } from "next/server"
import { getAuthSession } from "@/lib/auth"
import { withTransaction } from "@/lib/db"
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

    const outcome = await withTransaction(async (client) => {
      // Locking the person's row makes requests sent at the same moment take
      // turns, so only one can be left waiting. An approval deletes that row.
      const person = await client.query("SELECT 1 FROM users WHERE id = $1 FOR UPDATE", [session.user.id])
      if (!person.rowCount) return "gone"

      const pending = await client.query(
        "SELECT 1 FROM deletion_requests WHERE user_id = $1 AND status = 'pending'",
        [session.user.id],
      )
      if (pending.rowCount) return "waiting"

      // A refused request can be followed by a new one.
      await client.query(
        `INSERT INTO deletion_requests (user_id, reason, status, requested_at)
         VALUES ($1, $2, 'pending', NOW())`,
        [session.user.id, typeof reason === "string" ? reason.trim().slice(0, 1000) || null : null],
      )
      return "created"
    })
    if (outcome === "gone") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    if (outcome === "waiting") {
      return NextResponse.json(
        { error: "You already have a request waiting for review" },
        { status: 400 },
      )
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error creating deletion request:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
