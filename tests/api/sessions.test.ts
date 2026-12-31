import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({
  getSession: vi.fn(),
  isUserAdmin: vi.fn(),
  deleteSession: vi.fn(),
}))
const jar = vi.hoisted(() => new Map<string, string>())

vi.mock("@/lib/db-queries", () => db)
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      jar.has(name) ? { name, value: jar.get(name)! } : undefined,
  }),
}))

import * as logoutRoute from "@/app/api/auth/logout/route"
import { getAuthSession, getSessionCookieName } from "@/lib/auth"

const APP = "https://modmail.example.test"
const cleared = /(^|\n)session=;.*Max-Age=0/i

function logout(origin: string, cookie: string) {
  return logoutRoute.POST(
    new NextRequest(`${APP}/api/auth/logout`, {
      method: "POST",
      headers: { origin, cookie },
    }),
  )
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", APP)
  jar.clear()
  for (const fn of Object.values(db)) fn.mockReset()
})

describe("session cookie", () => {
  it("is host-locked in production", () => {
    vi.stubEnv("NODE_ENV", "production")
    expect(getSessionCookieName()).toBe("__Host-session")
  })

  it("ignores the old session_id cookie", async () => {
    jar.set("session_id", "old")
    expect(await getAuthSession()).toBeNull()
    expect(db.getSession).not.toHaveBeenCalled()
  })

  it("does not take a database error for being signed out", async () => {
    jar.set("session", "abc")
    db.getSession.mockRejectedValue(new Error("db down"))
    await expect(getAuthSession()).rejects.toThrow("db down")
  })
})

describe("POST /api/auth/logout", () => {
  it("cannot be called with GET", () => {
    expect("GET" in logoutRoute).toBe(false)
  })

  it("refuses another origin and keeps the session", async () => {
    const res = await logout("https://evil.test", "session=abc")
    expect(res.status).toBe(403)
    expect(db.deleteSession).not.toHaveBeenCalled()
  })

  it("ends the session and sends the browser to a GET of /login", async () => {
    const res = await logout(APP, "session=abc")
    expect(res.status).toBe(303)
    expect(res.headers.get("location")).toBe(`${APP}/login`)
    expect(db.deleteSession).toHaveBeenCalledWith("abc")
    expect(res.headers.getSetCookie().join("\n")).toMatch(cleared)
  })

  it("still clears the cookie when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    db.deleteSession.mockRejectedValue(new Error("db down"))
    const res = await logout(APP, "session=abc")
    expect(res.status).toBe(303)
    expect(res.headers.getSetCookie().join("\n")).toMatch(cleared)
  })
})
