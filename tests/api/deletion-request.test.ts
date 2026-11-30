import { beforeEach, describe, expect, it, vi } from "vitest"

const database = vi.hoisted(() => ({ queryOne: vi.fn() }))
const auth = vi.hoisted(() => ({ getAuthSession: vi.fn() }))

vi.mock("@/lib/db", () => database)
vi.mock("@/lib/auth", () => auth)

import { POST } from "@/app/api/deletion-requests/route"

const APP = "https://modmail.example.test"
const ask = (body: unknown) =>
  POST(
    new Request(`${APP}/api/deletion-requests`, {
      method: "POST",
      headers: { origin: APP },
      body: JSON.stringify(body),
    }),
  )

const inserts = () => database.queryOne.mock.calls.filter(([sql]) => sql.includes("INSERT INTO deletion_requests"))

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", APP)
  database.queryOne.mockReset().mockResolvedValue(null)
  auth.getAuthSession.mockResolvedValue({ user: { id: "42", username: "alex" }, isAdmin: false })
})

describe("asking for your data to be deleted", () => {
  it("records a pending request for the signed-in person only", async () => {
    const response = await ask({ reason: "  Closing my account.  ", userId: "999" })

    expect(response.status).toBe(200)
    expect(inserts()).toHaveLength(1)
    expect(inserts()[0][1]).toEqual(["42", "Closing my account."])
  })

  it("works without a reason", async () => {
    expect((await ask({})).status).toBe(200)
    expect(inserts()[0][1]).toEqual(["42", null])
  })

  it("keeps one request waiting at a time", async () => {
    database.queryOne.mockResolvedValueOnce({ id: 7 })

    const response = await ask({ reason: "again" })

    expect(response.status).toBe(400)
    expect(inserts()).toHaveLength(0)
  })

  it("refuses someone who is not signed in", async () => {
    auth.getAuthSession.mockResolvedValue(null)

    expect((await ask({})).status).toBe(401)
    expect(database.queryOne).not.toHaveBeenCalled()
  })
})
