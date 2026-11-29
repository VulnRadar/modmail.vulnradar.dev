import { NextResponse, type NextRequest } from "next/server"
import { getAppUrl } from "@/lib/app-url"
import { clearSessionCookie, getSessionCookieName } from "@/lib/auth"
import { deleteSession } from "@/lib/db-queries"
import { rejectForeignOrigin } from "@/lib/security/origin"

// POST /api/auth/logout
// Logs out the current user
export async function POST(request: NextRequest) {
  const refused = rejectForeignOrigin(request)
  if (refused) return refused

  try {
    const sessionId = request.cookies.get(getSessionCookieName())?.value
    if (sessionId) {
      await deleteSession(sessionId)
    }
  } catch (error) {
    console.error("Logout error:", error)
  }

  // 303, so the browser fetches the sign-in page with GET.
  const response = NextResponse.redirect(new URL("/login", getAppUrl()), 303)
  response.cookies.set(clearSessionCookie())
  return response
}
