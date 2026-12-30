import { cookies } from "next/headers"
import { getSession, isUserAdmin } from "./db-queries"
import type { DbUser } from "./db-types"

// The __Host- prefix stops other subdomains from planting this cookie. Browsers
// only accept it over HTTPS, so local development uses the plain name.
export function getSessionCookieName(): string {
  return process.env.NODE_ENV === "production" ? "__Host-session" : "session"
}

export interface AuthSession {
  user: DbUser
  isAdmin: boolean
}

// Null means nobody is signed in. A database error is thrown instead, so a
// short outage shows the error page and does not look like being signed out.
export async function getAuthSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get(getSessionCookieName())?.value
  if (!sessionId) return null

  const session = await getSession(sessionId)
  if (!session) return null

  return { user: session.user, isAdmin: await isUserAdmin(session.user_id) }
}

export async function requireAuth(): Promise<AuthSession> {
  const session = await getAuthSession()
  
  if (!session) {
    throw new Error("Unauthorized")
  }
  
  return session
}

export async function requireAdmin(): Promise<AuthSession> {
  const session = await requireAuth()
  
  if (!session.isAdmin) {
    throw new Error("Forbidden - Admin access required")
  }
  
  return session
}

export function setSessionCookie(sessionId: string, expiresAt: Date) {
  // This function is used in route handlers
  return {
    name: getSessionCookieName(),
    value: sessionId,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  }
}

export function clearSessionCookie() {
  return {
    name: getSessionCookieName(),
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  }
}
