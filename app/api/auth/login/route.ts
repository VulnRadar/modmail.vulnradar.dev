import { NextResponse, type NextRequest } from "next/server"
import { getAppUrl } from "@/lib/app-url"
import { getDiscordOAuthUrl } from "@/lib/discord"
import { createState, stateCookie } from "@/lib/security/oauth-state"

// GET /api/auth/login
// Redirects to Discord OAuth
export async function GET(request: NextRequest) {
  try {
    // The state cookie only returns to the host that set it, and Discord sends
    // visitors back to the configured one. Move them there first, only once, so
    // a proxy that rewrites Host cannot cause a loop.
    const home = new URL("/api/auth/login", getAppUrl())
    const host = request.headers.get("host")
    if (
      host &&
      host !== home.host &&
      !request.nextUrl.searchParams.has("moved")
    ) {
      home.searchParams.set("moved", "1")
      return NextResponse.redirect(home)
    }

    const state = createState()
    const response = NextResponse.redirect(getDiscordOAuthUrl(state))
    response.cookies.set(stateCookie(state))
    return response
  } catch (error) {
    console.error("Login error:", error)
    return NextResponse.redirect(new URL("/login?error=config", getAppUrl()))
  }
}
