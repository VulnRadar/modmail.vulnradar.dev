import { NextRequest } from "next/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { proxy } from "@/proxy"

const APP = "https://modmail.example.test"
const HOST = "modmail.example.test"

const visit = (headers: Record<string, string>, path = "/dashboard?tab=analytics") =>
  proxy(new NextRequest(`${APP}${path}`, { headers: { host: HOST, ...headers } }))

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production")
  vi.stubEnv("NEXT_PUBLIC_APP_URL", APP)
})

describe("plain http visitors", () => {
  it.each<[string, Record<string, string>]>([
    ["Cloudflare says http", { "cf-visitor": '{"scheme":"http"}' }],
    ["the proxy says http", { "x-forwarded-proto": "http" }],
    ["the first of several proxies says http", { "x-forwarded-proto": "http, https" }],
    ["an unreadable CF-Visitor falls back", { "cf-visitor": "?", "x-forwarded-proto": "http" }],
  ])("are moved to https when %s", (_name, headers) => {
    const response = visit(headers)
    expect(response.status).toBe(308)
    expect(response.headers.get("location")).toBe(`${APP}/dashboard?tab=analytics`)
  })

  it.each<[string, Record<string, string>]>([
    ["Cloudflare says https", { "cf-visitor": '{"scheme":"https"}' }],
    // The server behind Cloudflare may see http on its own leg.
    ["Cloudflare says https and the proxy http", { "cf-visitor": '{"scheme":"https"}', "x-forwarded-proto": "http" }],
    ["the proxy says https", { "x-forwarded-proto": "https" }],
    ["the request is for another host", { host: "localhost:3000", "x-forwarded-proto": "http" }],
  ])("are left alone when %s", (_name, headers) => {
    expect(visit(headers).headers.get("location")).toBeNull()
  })

  it("never leave for another site", () => {
    const response = visit({ "x-forwarded-proto": "http" }, "//evil.test/path")
    expect(new URL(response.headers.get("location")!).host).toBe(HOST)
  })

  it("are left alone outside production", () => {
    vi.stubEnv("NODE_ENV", "development")
    expect(visit({ "x-forwarded-proto": "http" }).headers.get("location")).toBeNull()
  })
})
