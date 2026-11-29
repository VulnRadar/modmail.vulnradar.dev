import { describe, expect, it } from "vitest"
import { createState, statesMatch } from "@/lib/security/oauth-state"

describe("OAuth state", () => {
  it("is long and different every time", () => {
    const first = createState()
    expect(first.length).toBeGreaterThanOrEqual(32)
    expect(createState()).not.toBe(first)
  })

  it("matches only the same value", () => {
    const state = createState()
    expect(statesMatch(state, state)).toBe(true)
    expect(statesMatch(state, createState())).toBe(false)
    expect(statesMatch(state, state.slice(1))).toBe(false)
  })

  it.each([
    [undefined, "abc"],
    ["abc", null],
    ["", ""],
    [undefined, null],
  ])("refuses a missing value (%j, %j)", (cookie, query) => {
    expect(statesMatch(cookie, query)).toBe(false)
  })
})
