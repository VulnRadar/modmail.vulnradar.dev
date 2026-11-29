import { randomBytes, timingSafeEqual } from "crypto"

const STATE_LIFETIME_SECONDS = 10 * 60

export function createState(): string {
  return randomBytes(32).toString("base64url")
}

export function statesMatch(
  cookie: string | undefined,
  query: string | null,
): boolean {
  if (!cookie || !query) return false
  const expected = Buffer.from(cookie)
  const received = Buffer.from(query)
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  )
}

export function getStateCookieName(): string {
  return process.env.NODE_ENV === "production"
    ? "__Host-oauth_state"
    : "oauth_state"
}

// Lax, because the browser arrives back from Discord with a top-level GET.
export function stateCookie(value: string) {
  return {
    name: getStateCookieName(),
    value,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: value ? STATE_LIFETIME_SECONDS : 0,
  }
}
