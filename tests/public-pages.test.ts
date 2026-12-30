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
