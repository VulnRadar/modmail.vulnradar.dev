import { NextResponse, type NextRequest } from "next/server"
import { getAppUrl } from "@/lib/app-url"
import { setSessionCookie } from "@/lib/auth"
import {
  cleanupExpiredSessions,
  createSession,
  upsertUser,
} from "@/lib/db-queries"
import { exchangeCode, getAvatarUrl, getDiscordUser } from "@/lib/discord"
import type { LoginErrorCode } from "@/lib/login-errors"
import { rateLimitKey } from "@/lib/security/client-ip"
import {
  getStateCookieName,
  stateCookie,
  statesMatch,
} from "@/lib/security/oauth-state"
import { createRateLimiter } from "@/lib/security/rate-limit"

const perClient = createRateLimiter({ limit: 10, windowMs: 60_000 })
// Requests without the proxy's header did not come through the proxy. They
// share one allowance, so leaving the header out is no way round the limit.
const unidentified = createRateLimiter({ limit: 60, windowMs: 60_000 })

function isAllowed(headers: Headers): boolean {
  const client = rateLimitKey(headers)
  return client
    ? perClient.check(client).allowed
    : unidentified.check("unidentified").allowed
}

function redirectTo(path: string) {
  const response = NextResponse.redirect(new URL(path, getAppUrl()))
  // A state value is good for one attempt, whatever its outcome.
  response.cookies.set(stateCookie(""))
  return response
}

function fail(code: LoginErrorCode) {
  return redirectTo(`/login?error=${code}`)
}

// GET /api/auth/callback
// Discord OAuth callback handler
export async function GET(request: NextRequest) {
  if (!isAllowed(request.headers)) {
    return fail("rate_limited")
  }

  const { searchParams } = request.nextUrl
  const expected = request.cookies.get(getStateCookieName())?.value
  if (!statesMatch(expected, searchParams.get("state"))) {
    return fail("state")
  }

  const error = searchParams.get("error")
  if (error) {
    console.error("Discord OAuth error:", JSON.stringify(error.slice(0, 100)))
    return fail(error === "access_denied" ? "access_denied" : "auth_failed")
  }

  const code = searchParams.get("code")
  if (!code) {
    return fail("no_code")
  }

  try {
    // Exchange code for tokens
    const tokens = await exchangeCode(code)

    // Get Discord user info
    const discordUser = await getDiscordUser(tokens.access_token)

    // Upsert user in database - use actual username, not display name
    const user = await upsertUser({
      id: discordUser.id,
      username: discordUser.username, // This is the actual lowercase username handle
      avatar: getAvatarUrl(discordUser),
    })

    await cleanupExpiredSessions().catch((cleanupError) => {
      console.error("Could not delete expired sessions:", cleanupError)
    })

    // Create session
    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000)
    const session = await createSession({ userId: user.id, expiresAt })

    const response = redirectTo("/dashboard")
    response.cookies.set(setSessionCookie(session.id, expiresAt))
    return response
  } catch (error) {
    console.error("Auth callback error:", error)
    return fail("auth_failed")
  }
}
