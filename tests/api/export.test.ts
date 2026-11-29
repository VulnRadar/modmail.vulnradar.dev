import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const db = vi.hoisted(() => ({
  getTicketsWithMessages: vi.fn(),
  getAnalytics: vi.fn(),
}))
const log = vi.hoisted(() => ({ logAdminAction: vi.fn() }))
const auth = vi.hoisted(() => ({ getAuthSession: vi.fn() }))

vi.mock("@/lib/db-queries", () => db)
vi.mock("@/lib/activity-log", () => log)
vi.mock("@/lib/auth", () => auth)

import { GET } from "@/app/api/export/route"

const APP = "https://modmail.example.test"
const call = (query = "", site: string | null = "same-origin") =>
  GET(
    new NextRequest(`${APP}/api/export${query}`, {
      headers: site ? { "sec-fetch-site": site } : {},
    }),
  )

const ticket = (id: string, name: string, userId: string) => ({
  id,
  channel_name: name,
  user_id: userId,
  user_name: "alex",
  closed_by: "sam",
  message_count: 1,
  created_at: new Date("2026-11-01T10:00:00Z"),
  closed_at: new Date("2026-11-01T11:00:00Z"),
  messages: [],
})

const signedIn = (isAdmin: boolean) =>
  auth.getAuthSession.mockResolvedValue({
    user: { id: "100", username: "alex", avatar: null },
    isAdmin,
  })

beforeEach(() => {
  for (const fn of [...Object.values(db), log.logAdminAction]) fn.mockReset()
  auth.getAuthSession.mockReset()
  db.getTicketsWithMessages.mockResolvedValue([
    ticket("1", "alex-0001", "100"),
    ticket("2", "billing-0002", "100"),
  ])
  db.getAnalytics.mockResolvedValue({ stats: { totalTickets: 2 } })
})

describe("GET /api/export", () => {
  it("refuses a visitor who is not signed in", async () => {
    auth.getAuthSession.mockResolvedValue(null)
    expect((await call()).status).toBe(401)
    expect(db.getTicketsWithMessages).not.toHaveBeenCalled()
  })

  it("gives a user only their own tickets, as a download", async () => {
    signedIn(false)
    const res = await call()
    expect(res.status).toBe(200)
    expect(db.getTicketsWithMessages).toHaveBeenCalledWith("100")
    expect(res.headers.get("content-disposition")).toMatch(
      /^attachment; filename="modmail-mine-\d{4}-\d\d-\d\d\.json"$/,
    )
    expect(res.headers.get("cache-control")).toBe("no-store")
    expect(await res.json()).toHaveLength(2)
    expect(log.logAdminAction).not.toHaveBeenCalled()
  })

  it("holds only what the search shows", async () => {
    signedIn(false)
    const body = await (await call("?q=billing")).json()
    expect(body.map((row: { id: string }) => row.id)).toEqual(["2"])
  })

  it.each(["all", "analytics"])("refuses scope %s to a non-admin", async (scope) => {
    signedIn(false)
    expect((await call(`?scope=${scope}`)).status).toBe(403)
    expect(db.getTicketsWithMessages).not.toHaveBeenCalled()
    expect(db.getAnalytics).not.toHaveBeenCalled()
  })

  it.each(["all", "analytics"])("logs an admin exporting %s", async (scope) => {
    signedIn(true)
    expect((await call(`?scope=${scope}`)).status).toBe(200)
    expect(log.logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ id: "100" }),
      expect.any(Headers),
      expect.objectContaining({ actionType: "tickets_exported" }),
    )
  })

  it("exports one person's tickets and records whose", async () => {
    signedIn(true)
    expect((await call("?scope=user&user=200")).status).toBe(200)
    expect(db.getTicketsWithMessages).toHaveBeenCalledWith("200")
    expect(log.logAdminAction).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Headers),
      expect.objectContaining({ targetUserId: "200" }),
    )
  })

  it("refuses one person's export to a non-admin or without a person", async () => {
    signedIn(false)
    expect((await call("?scope=user&user=200")).status).toBe(403)
    signedIn(true)
    expect((await call("?scope=user")).status).toBe(400)
    expect(db.getTicketsWithMessages).not.toHaveBeenCalled()
  })

  it.each(["cross-site", "same-site", "none", null])(
    "refuses an admin export started elsewhere (%s)",
    async (site) => {
      signedIn(true)
      expect((await call("?scope=all", site)).status).toBe(403)
      expect(db.getTicketsWithMessages).not.toHaveBeenCalled()
    },
  )

  it("sends nothing when the export cannot be recorded", async () => {
    signedIn(true)
    vi.spyOn(console, "error").mockImplementation(() => {})
    log.logAdminAction.mockRejectedValue(new Error("db down"))
    const res = await call("?scope=all")
    expect(res.status).toBe(500)
    expect(res.headers.get("content-disposition")).toBeNull()
  })

  it("refuses an unknown scope", async () => {
    signedIn(true)
    expect((await call("?scope=everything")).status).toBe(400)
  })
})
