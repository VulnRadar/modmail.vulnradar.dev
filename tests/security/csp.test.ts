import { NextRequest } from "next/server"
import { describe, expect, it, vi } from "vitest"
import nextConfig from "@/next.config.mjs"
import { proxy } from "@/proxy"

const visit = (headers: Record<string, string> = {}) => proxy(new NextRequest("https://modmail.example.test/", { headers }))
const policy = (response: Response) => response.headers.get("content-security-policy") ?? ""
const scripts = (response: Response) => /script-src ([^;]+)/.exec(policy(response))?.[1] ?? ""

describe("content security policy", () => {
  it("allows only scripts with this request's nonce, never any inline script", () => {
    vi.stubEnv("NODE_ENV", "production")
    const first = scripts(visit())
    expect(first).toMatch(/'nonce-[0-9a-f-]{36}'/)
    expect(first).not.toMatch(/unsafe-inline|unsafe-eval/)
    expect(scripts(visit())).not.toBe(first)
  })

  it("gives the page the same nonce, whatever the visitor sends", () => {
    const response = visit({ "x-nonce": "chosen", "content-security-policy": "script-src 'nonce-chosen'" })
    const nonce = response.headers.get("x-middleware-request-x-nonce")
    expect(nonce).not.toBe("chosen")
    expect(scripts(response)).toContain(`'nonce-${nonce}'`)
    expect(response.headers.get("x-middleware-request-content-security-policy")).toBe(policy(response))
  })

  it("is set in one place, because two policies would both apply", async () => {
    expect(JSON.stringify(await nextConfig.headers?.())).not.toMatch(/content-security-policy/i)
  })
})
