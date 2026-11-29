import { NextResponse } from "next/server"
import { getAuthSession } from "@/lib/auth"
import { query } from "@/lib/db"
import { rejectForeignOrigin } from "@/lib/security/origin"

export async function POST(request: Request) {
  const refused = rejectForeignOrigin(request)
  if (refused) return refused

  try {
    const session = await getAuthSession()

    if (!session || !session.isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Update the user's last_activity_view timestamp
    await query(
      `UPDATE users SET last_activity_view = NOW() WHERE id = $1`,
      [session.user.id]
    )

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error marking activity logs as viewed:", error)
    return NextResponse.json(
      { error: "Failed to mark as viewed" },
      { status: 500 }
    )
  }
}
