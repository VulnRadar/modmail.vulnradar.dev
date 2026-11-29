import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({
  upsertUser: vi.fn(),
  createSession: vi.fn(),
  cleanupExpiredSessions: vi.fn(),
}))
const discord = vi.hoisted(() => ({
  exchangeCode: vi.fn(),
  getDiscordUser: vi.fn(),
}))

vi.mock("@/lib/db-queries", () => db)
vi.mock("@/lib/discord", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/discord")>()),
  ...discord,
}))

import { GET as callback } from "@/app/api/auth/callback/route"
import { GET as login } from "@/app/api/auth/login/route"

const APP = "https://modmail.example.test"

function callbackRequest(query: string, cookie?: string, ip?: string) {
  const headers: Record<string, string> = {}
  if (cookie) headers.cookie = cookie
  if (ip) headers["cf-connecting-ip"] = ip
  return new NextRequest(`${APP}/api/auth/callback?${query}`, { headers })
}

function loginRequest(host = new URL(APP).host, query = "") {
  return new NextRequest(`${APP}/api/auth/login${query}`, {
    headers: { host },
  })
}

const location = (res: Response) => res.headers.get("location")
const cookies = (res: Response) => res.headers.getSetCookie().join("\n")

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", APP)
  vi.stubEnv("DISCORD_CLIENT_ID", "test-client")
  for (const fn of [...Object.values(db), ...Object.values(discord)]) {
    fn.mockReset()
  }
  discord.exchangeCode.mockResolvedValue({
    access_token: "test-access",
    refresh_token: "test-refresh",
    expires_in: 3600,
  })
  discord.getDiscordUser.mockResolvedValue({
    id: "100",
    username: "tester",
    avatar: null,
  })
  db.upsertUser.mockResolvedValue({ id: "100" })
  db.createSession.mockResolvedValue({ id: "new-session" })
  db.cleanupExpiredSessions.mockResolvedValue(undefined)
})

describe("GET /api/auth/login", () => {
  it("sends the same state to Discord and to a cookie", async () => {
    const res = await login(loginRequest())
    const state = new URL(location(res)!).searchParams.get("state")
    expect(state).toBeTruthy()
    expect(cookies(res)).toContain(`oauth_state=${state}`)
    expect(cookies(res)).toMatch(/HttpOnly/i)
    expect(cookies(res)).toMatch(/SameSite=lax/i)
    expect(cookies(res)).toMatch(/Max-Age=600/i)
  })

  it("sets cookies a browser will accept under the __Host- prefix", async () => {
    vi.stubEnv("NODE_ENV", "production")
    const started = await login(loginRequest())
    expect(cookies(started)).toMatch(/__Host-oauth_state=.*Path=\/;.*Secure/i)
    expect(cookies(started)).not.toMatch(/Domain=/i)

    const finished = await callback(
      callbackRequest("code=c&state=s1", "__Host-oauth_state=s1"),
    )
    expect(cookies(finished)).toMatch(/__Host-session=.*Path=\/;.*Secure/i)
    expect(cookies(finished)).not.toMatch(/Domain=/i)
  })

  it("moves a visitor on another address to the site's own first", async () => {
    // The state cookie only returns to the host that set it.
    const res = await login(loginRequest("www.modmail.example.test"))
    expect(location(res)).toBe(`${APP}/api/auth/login?moved=1`)
    expect(cookies(res)).toBe("")
  })

  it("does not move anyone twice", async () => {
    // A proxy that rewrites Host must not cause a loop.
    const res = await login(loginRequest("localhost:3000", "?moved=1"))
    expect(location(res)).toContain("discord.com/api/oauth2/authorize")
  })
})

describe("GET /api/auth/callback", () => {
  it.each([
    ["no state cookie", "code=c&state=s1", undefined],
    ["a different state", "code=c&state=s1", "oauth_state=s2"],
    ["no state in the address", "code=c", "oauth_state=s1"],
  ])("creates no session with %s", async (_name, query, cookie) => {
    const res = await callback(callbackRequest(query, cookie))
    expect(location(res)).toBe(`${APP}/login?error=state`)
    expect(discord.exchangeCode).not.toHaveBeenCalled()
    expect(db.createSession).not.toHaveBeenCalled()
  })

  it("signs in, keeps no Discord tokens and clears the state", async () => {
    const res = await callback(
      callbackRequest("code=c&state=s1", "oauth_state=s1"),
    )
    expect(location(res)).toBe(`${APP}/dashboard`)
    expect(db.cleanupExpiredSessions).toHaveBeenCalled()
    expect(db.createSession).toHaveBeenCalledWith({
      userId: "100",
      expiresAt: expect.any(Date),
    })
    expect(cookies(res)).toContain("session=new-session")
    expect(cookies(res)).toMatch(/oauth_state=;/)
  })

  it("still signs in when clearing old sessions fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    db.cleanupExpiredSessions.mockRejectedValue(new Error("db busy"))
    const res = await callback(
      callbackRequest("code=c&state=s1", "oauth_state=s1"),
    )
    expect(location(res)).toBe(`${APP}/dashboard`)
  })

  it.each([
    ["access_denied", "access_denied"],
    ["<script>&next=//evil.test", "auth_failed"],
  ])("reports a Discord error %j as a fixed code", async (given, shown) => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await callback(
      callbackRequest(
        `error=${encodeURIComponent(given)}&state=s1`,
        "oauth_state=s1",
      ),
    )
    expect(location(res)).toBe(`${APP}/login?error=${shown}`)
  })

  it("limits one client to 10 attempts a minute", async () => {
    const ip = "203.0.113.9"
    for (let i = 0; i < 10; i++) {
      const res = await callback(
        callbackRequest("code=c&state=s1", undefined, ip),
      )
      expect(location(res)).toBe(`${APP}/login?error=state`)
    }
    const blocked = await callback(
      callbackRequest("code=c&state=s1", "oauth_state=s1", ip),
    )
    expect(location(blocked)).toBe(`${APP}/login?error=rate_limited`)
    expect(discord.exchangeCode).not.toHaveBeenCalled()
  })

  it("gives requests without the proxy's header one shared allowance", async () => {
    vi.useFakeTimers({ now: Date.now() + 3_600_000 })
    try {
      for (let i = 0; i < 60; i++) {
        // A forged forwarding header does not buy a fresh allowance.
        const request = callbackRequest("code=c&state=s1")
        request.headers.set("x-forwarded-for", `198.51.100.${i}`)
        expect(location(await callback(request))).toBe(
          `${APP}/login?error=state`,
        )
      }
      const blocked = await callback(
        callbackRequest("code=c&state=s1", "oauth_state=s1"),
      )
      expect(location(blocked)).toBe(`${APP}/login?error=rate_limited`)

      // Visitors who come through the proxy are unaffected.
      const proxied = await callback(
        callbackRequest("code=c&state=s1", "oauth_state=s1", "203.0.113.77"),
      )
      expect(location(proxied)).toBe(`${APP}/dashboard`)
    } finally {
      vi.useRealTimers()
    }
  })
})
