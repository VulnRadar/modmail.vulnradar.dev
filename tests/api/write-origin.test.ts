import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

const database = vi.hoisted(() => ({
  query: vi.fn(),
  queryOne: vi.fn(),
  withTransaction: vi.fn(),
}))
const log = vi.hoisted(() => ({ logAdminAction: vi.fn() }))

vi.mock("@/lib/db", () => database)
vi.mock("@/lib/activity-log", () => log)
vi.mock("@/lib/auth", () => ({
  getAuthSession: async () => ({
    user: { id: "1", username: "admin", avatar: null },
    isAdmin: true,
  }),
}))

import { POST as markViewed } from "@/app/api/admin/activity-logs/mark-viewed/route"
import { PATCH as review } from "@/app/api/admin/deletion-requests/route"
import { POST as requestDeletion } from "@/app/api/deletion-requests/route"

const APP = "https://modmail.example.test"
const body = JSON.stringify({ requestId: 1, action: "deny", adminReason: "no" })

const routes = [
  ["request deletion", "POST", requestDeletion],
  ["review a deletion request", "PATCH", review],
  ["mark logs viewed", "POST", markViewed],
] as const

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", APP)
  for (const fn of [...Object.values(database), log.logAdminAction]) {
    fn.mockReset()
  }
})

describe.each(routes)("%s", (_name, method, handler) => {
  const call = (headers: Record<string, string>) =>
    handler(new NextRequest(`${APP}/api/x`, { method, headers, body }))

  it.each<[string, Record<string, string>]>([
    ["another origin", { origin: "https://evil.test" }],
    ["no origin", {}],
  ])("refuses %s without touching the database", async (_case, headers) => {
    const res = await call(headers)
    expect(res.status).toBe(403)
    for (const fn of Object.values(database)) expect(fn).not.toHaveBeenCalled()
    expect(log.logAdminAction).not.toHaveBeenCalled()
  })

  it("accepts the site's own origin", async () => {
    database.queryOne.mockResolvedValue(null)
    database.withTransaction.mockResolvedValue({ userId: "2", username: "alex" })
    const res = await call({ origin: APP, "content-type": "application/json" })
    expect(res.status).toBe(200)
  })
})
