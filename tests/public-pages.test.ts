import { readFileSync } from "node:fs"
import { expect, it } from "vitest"
import sitemap from "@/app/sitemap"

const PRIVATE = /\/(dashboard|api)\b/

it("lists no private page in llms.txt or the sitemap", () => {
  const text = readFileSync("public/llms.txt", "utf8")
  const links = [...text.matchAll(/\]\((.+?)\)/g)].map((match) => match[1])
  expect(text).toMatch(/^# .+\n\n> .+\n/)
  expect(links).toContain("https://modmail.vulnradar.dev/")
  expect([...links, ...sitemap().map((page) => page.url)].filter((url) => PRIVATE.test(url))).toEqual([])
})

// The checks run daily, so this fails a month ahead. A new date reaches the
// live site only with a release.
it("keeps security.txt valid for at least another month", () => {
  const text = readFileSync("public/.well-known/security.txt", "utf8")
  const expires = Date.parse(text.match(/^Expires: (.+)$/m)![1])
  const days = (expires - Date.now()) / 86_400_000
  expect(days).toBeGreaterThan(30)
  // The standard advises less than a year.
  expect(days).toBeLessThan(366)
})
