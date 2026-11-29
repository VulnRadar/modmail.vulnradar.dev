import { beforeEach, describe, expect, it, vi } from "vitest"

const client = vi.hoisted(() => ({ query: vi.fn() }))
const log = vi.hoisted(() => ({ logAdminAction: vi.fn() }))

vi.mock("@/lib/db", () => ({
  withTransaction: (work: (c: typeof client) => unknown) => work(client),
}))
vi.mock("@/lib/activity-log", () => log)
vi.mock("@/lib/auth", () => ({
  getAuthSession: async () => ({
    user: { id: "1", username: "admin", avatar: null },
    isAdmin: true,
  }),
}))

import { PATCH } from "@/app/api/admin/deletion-requests/route"

const APP = "https://modmail.example.test"
const call = (body: unknown) =>
  PATCH(
    new Request(`${APP}/api/admin/deletion-requests`, {
      method: "PATCH",
      headers: { origin: APP },
      body: JSON.stringify(body),
    }),
  )
const statements = () => client.query.mock.calls.map(([sql]) => String(sql))

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", APP)
  client.query.mockReset()
  log.logAdminAction.mockReset()
  client.query.mockResolvedValue({ rows: [{ user_id: "100", username: "alex" }] })
})

describe("reviewing a deletion request", () => {
  it("acts only on a pending request, locked for the transaction", async () => {
    client.query.mockResolvedValue({ rows: [] })
    const res = await call({ requestId: 7, action: "approve" })
    expect(res.status).toBe(409)
    expect(statements()).toHaveLength(1)
    expect(statements()[0]).toMatch(/status = 'pending'[\s\S]*FOR UPDATE/)
    expect(log.logAdminAction).not.toHaveBeenCalled()
  })

  it("deletes the person's data when approved", async () => {
    expect((await call({ requestId: 7, action: "approve" })).status).toBe(200)
    const deletes = statements().filter((sql) => sql.startsWith("DELETE"))
    expect(deletes.map((sql) => sql.split(" ")[2])).toEqual([
      "ticket_messages",
      "tickets",
      "sessions",
      "users",
    ])
  })

  it("still reports success if only the log entry fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    log.logAdminAction.mockRejectedValue(new Error("db down"))
    expect((await call({ requestId: 7, action: "approve" })).status).toBe(200)
  })

  it("keeps the data when refused", async () => {
    const res = await call({ requestId: 7, action: "deny", adminReason: "legal hold" })
    expect(res.status).toBe(200)
    expect(statements().some((sql) => sql.startsWith("DELETE"))).toBe(false)
  })

  it.each([
    { requestId: 7, action: "deny" },
    { requestId: 7, action: "deny", adminReason: "   " },
    { requestId: "7", action: "approve" },
    { requestId: 7, action: "erase" },
  ])("rejects %j", async (body) => {
    expect((await call(body)).status).toBe(400)
    expect(client.query).not.toHaveBeenCalled()
  })
})
