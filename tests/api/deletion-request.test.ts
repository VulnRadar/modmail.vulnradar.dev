import { beforeEach, describe, expect, it, vi } from "vitest"

const client = vi.hoisted(() => ({ query: vi.fn() }))
const database = vi.hoisted(() => ({
  withTransaction: vi.fn((work: (c: typeof client) => unknown) => work(client)),
}))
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

const statements = () => client.query.mock.calls.map(([sql]) => sql as string)
const inserts = () => client.query.mock.calls.filter(([sql]) => sql.includes("INSERT INTO deletion_requests"))

// What the database answers: whether the person still exists, and whether a request is waiting.
const holds = ({ person = true, waiting = false } = {}) =>
  client.query.mockImplementation(async (sql: string) => ({
    rowCount: sql.includes("FROM users") ? Number(person) : sql.includes("SELECT") ? Number(waiting) : 1,
  }))

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", APP)
  client.query.mockReset()
  database.withTransaction.mockClear()
  holds()
  auth.getAuthSession.mockResolvedValue({ user: { id: "42", username: "alex" }, isAdmin: false })
})

describe("asking for your data to be deleted", () => {
  it("records a pending request for the signed-in person only", async () => {
    const response = await ask({ reason: "  Closing my account.  ", userId: "999" })

    expect(response.status).toBe(200)
    expect(inserts()).toHaveLength(1)
    expect(inserts()[0][1]).toEqual(["42", "Closing my account."])
  })

  it("locks the person before looking for a waiting request, in one transaction", async () => {
    await ask({})

    expect(database.withTransaction).toHaveBeenCalledTimes(1)
    expect(statements()[0]).toMatch(/FROM users WHERE id = \$1 FOR UPDATE/)
    expect(statements()[1]).toMatch(/FROM deletion_requests/)
  })

  it("works without a reason", async () => {
    expect((await ask({})).status).toBe(200)
    expect(inserts()[0][1]).toEqual(["42", null])
  })

  it("keeps one request waiting at a time", async () => {
    holds({ waiting: true })

    expect((await ask({ reason: "again" })).status).toBe(400)
    expect(inserts()).toHaveLength(0)
  })

  it("records nothing for a person whose data was just deleted", async () => {
    holds({ person: false })

    expect((await ask({})).status).toBe(401)
    expect(inserts()).toHaveLength(0)
  })

  it("refuses someone who is not signed in", async () => {
    auth.getAuthSession.mockResolvedValue(null)

    expect((await ask({})).status).toBe(401)
    expect(database.withTransaction).not.toHaveBeenCalled()
  })
})
