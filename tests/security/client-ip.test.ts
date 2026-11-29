import { describe, expect, it, vi } from "vitest"
import { rateLimitKey } from "@/lib/security/client-ip"

const key = (headers: Record<string, string>) =>
  rateLimitKey(new Headers(headers))

describe("rateLimitKey", () => {
  it("reads Cloudflare's header by default", () => {
    expect(key({ "cf-connecting-ip": " 203.0.113.1 " })).toBe("203.0.113.1")
  })

  it("ignores address headers a visitor can set", () => {
    expect(
      key({ "x-real-ip": "203.0.113.2", "x-forwarded-for": "203.0.113.3" }),
    ).toBeNull()
  })

  it("reads the header named in CLIENT_IP_HEADER instead", () => {
    vi.stubEnv("CLIENT_IP_HEADER", "x-real-ip")
    expect(
      key({
        "cf-connecting-ip": "203.0.113.1",
        "x-real-ip": "203.0.113.2",
      }),
    ).toBe("203.0.113.2")
  })

  it("returns null when the header is empty or missing", () => {
    expect(key({})).toBeNull()
    expect(key({ "cf-connecting-ip": " " })).toBeNull()
  })

  it("caps an over-long value", () => {
    expect(key({ "cf-connecting-ip": "x".repeat(500) })).toHaveLength(64)
  })
})
