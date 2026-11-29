import { describe, expect, it } from "vitest"
import { createRateLimiter } from "@/lib/security/rate-limit"

describe("createRateLimiter", () => {
  it("allows the limit, then blocks until the window ends", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 })
    expect(limiter.check("a", 0).allowed).toBe(true)
    expect(limiter.check("a", 1_000).allowed).toBe(true)
    expect(limiter.check("a", 2_000)).toEqual({
      allowed: false,
      retryAfterSeconds: 58,
    })
    expect(limiter.check("a", 60_000).allowed).toBe(true)
  })

  it("counts each key on its own", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000 })
    expect(limiter.check("a", 0).allowed).toBe(true)
    expect(limiter.check("b", 0).allowed).toBe(true)
    expect(limiter.check("a", 0).allowed).toBe(false)
  })

  it("does not grow without bound", () => {
    const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, maxKeys: 3 })
    for (const key of ["a", "b", "c", "d"]) limiter.check(key, 0)
    // "d" is still counted; "a" was dropped to make room and starts again.
    expect(limiter.check("d", 0).allowed).toBe(false)
    expect(limiter.check("a", 0).allowed).toBe(true)
  })
})
