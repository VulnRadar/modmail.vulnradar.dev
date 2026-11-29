import { describe, expect, it } from "vitest"
import { isSameOrigin } from "@/lib/security/origin"

const APP = "https://modmail.example.test"

function post(origin?: string) {
  return new Request(`${APP}/api/x`, {
    method: "POST",
    headers: origin === undefined ? {} : { origin },
  })
}

describe("isSameOrigin", () => {
  it("accepts the app's own origin", () => {
    expect(isSameOrigin(post(APP), APP)).toBe(true)
  })

  it("ignores a trailing slash or path in the configured address", () => {
    expect(isSameOrigin(post(APP), `${APP}/`)).toBe(true)
    expect(isSameOrigin(post(APP), `${APP}/dashboard`)).toBe(true)
  })

  it.each([
    "https://evil.test",
    "https://other.example.test",
    "http://modmail.example.test",
    "https://modmail.example.test.evil.test",
    "null",
    "",
  ])("refuses %j", (origin) => {
    expect(isSameOrigin(post(origin), APP)).toBe(false)
  })

  it("refuses a request without an Origin header", () => {
    expect(isSameOrigin(post(), APP)).toBe(false)
  })

  it("refuses everything when the configured address is not a URL", () => {
    expect(isSameOrigin(post(APP), "modmail.example.test")).toBe(false)
  })
})
