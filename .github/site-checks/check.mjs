// node check.mjs pages <url>       axe, sideways scroll and script errors on every page
// node check.mjs lighthouse <url>  Lighthouse on the public pages, phone and desktop
//
// "pages" signs in with the sessions from seed.sql, so it only works on a local
// build with that data. CHROME is the browser to use.
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import lighthouse, { desktopConfig } from "lighthouse"
import puppeteer from "puppeteer-core"

const [mode, base] = process.argv.slice(2)
if (!["pages", "lighthouse"].includes(mode) || !base) {
  console.error("Usage: node check.mjs pages|lighthouse <url>")
  process.exit(2)
}

let problems = 0
const report = (name, found) => {
  problems += found.length
  console.log(`${found.length ? "FAIL" : "ok  "} ${name}`)
  for (const text of found) console.log(`     ${text}`)
}

// [path, session, expected status]
const PAGES = [
  ["/"],
  ["/login"],
  ["/login?error=access_denied"],
  ["/no-such-page", undefined, 404],
  ["/dashboard", "q-user"],
  ["/dashboard", "q-empty"],
  ["/dashboard/tickets/t2", "q-user"],
  ["/dashboard/requests", "q-user"],
  ["/dashboard/requests", "q-denied"],
  ["/dashboard/requests", "q-empty"],
  ["/dashboard/help", "q-user"],
  ["/dashboard/admin", "q-admin"],
  ["/dashboard/admin?view=users", "q-admin"],
  ["/dashboard/admin?tab=analytics", "q-admin"],
  ["/dashboard/admin?tab=requests", "q-admin"],
  ["/dashboard/admin?tab=activity", "q-admin"],
]
const SIZES = {
  phone: { width: 360, height: 740, isMobile: true, hasTouch: true },
  desktop: { width: 1280, height: 800 },
}

const violations = (page) =>
  page.evaluate(async () =>
    (await window.axe.run()).violations.map(
      (rule) => `${rule.impact} ${rule.id}: ${rule.help} (${rule.nodes.map((node) => node.target).join(", ")})`,
    ),
  )

// Opens the first "are you sure?" pop-up and closes it with the keyboard.
// Nothing is confirmed.
const DIALOG_BUTTON = 'button[aria-haspopup="dialog"]:not([disabled])'
let dialogs = 0
async function checkDialog(page) {
  dialogs++
  await page.click(DIALOG_BUTTON)
  const dialog = await page.waitForSelector('[role="alertdialog"]', { visible: true, timeout: 5000 }).catch(() => null)
  if (!dialog) return ["the pop-up did not open"]
  // Mid-fade colours would fail the contrast rule.
  await page.waitForFunction(() => document.getAnimations().length === 0, { timeout: 5000 })

  const found = (await violations(page)).map((text) => `pop-up: ${text}`)
  if (!(await dialog.evaluate((node) => node.contains(document.activeElement)))) found.push("pop-up: focus stays behind it")
  await page.keyboard.press("Escape")
  const closed = await page.waitForSelector('[role="alertdialog"]', { hidden: true, timeout: 5000 }).catch(() => "open")
  if (closed === "open") return [...found, "pop-up: Escape does not close it"]
  const returned = (button) => document.activeElement === document.querySelector(button)
  await page.waitForFunction(returned, { timeout: 2000 }, DIALOG_BUTTON).catch(() => found.push("pop-up: focus does not return to its button"))
  return found
}

async function checkPage(browser, axe, theme, size, [path, session, status = 200]) {
  const context = await browser.createBrowserContext()
  try {
    if (session) {
      await context.setCookie({
        name: "__Host-session", value: session, domain: new URL(base).hostname, path: "/", secure: true, httpOnly: true,
      })
    }
    const page = await context.newPage()
    const found = []
    page.on("pageerror", (error) => found.push(`script error: ${error}`))
    page.on("console", (message) => {
      // The browser logs the 404 itself as an error.
      if (message.type() === "error" && status === 200) found.push(`console: ${message.text()}`)
    })
    await page.setViewport(SIZES[size])
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: theme },
      { name: "prefers-reduced-motion", value: "reduce" },
    ])
    const response = await page.goto(new URL(path, base).href, { waitUntil: "networkidle0" })

    // Without these, a failed sign-in would quietly check the sign-in page.
    if (response.status() !== status) found.push(`status ${response.status()}, expected ${status}`)
    const { pathname, search } = new URL(page.url())
    if (pathname + search !== path) found.push(`ended up on ${pathname + search}`)

    await page.evaluate(axe)
    const seen = await page.evaluate(async () => ({
      dark: document.documentElement.classList.contains("dark"),
      extra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }))
    found.push(...(await violations(page)))
    if (seen.dark !== (theme === "dark")) found.push(`not in the ${theme} theme`)
    if (seen.extra > 0) found.push(`scrolls sideways by ${seen.extra}px`)
    if (await page.$(DIALOG_BUTTON)) found.push(...(await checkDialog(page)))
    report(`${theme} ${size} ${path}${session ? ` as ${session}` : ""}`, found)
  } finally {
    await context.close()
  }
}

const median = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)]

async function checkLighthouse(browser, path, size) {
  const runs = []
  let failures = 0
  while (runs.length < 3) {
    const page = await browser.newPage()
    const { lhr } = await lighthouse(new URL(path, base).href, { logLevel: "error" }, size === "desktop" ? desktopConfig : undefined, page)
    await page.close()
    if (!lhr.runtimeError) runs.push(lhr)
    // Now and then Lighthouse fails to record a page and asks to be run again.
    else if (++failures > 2) throw new Error(`${path}: ${lhr.runtimeError.message}`)
  }
  const score = (id) => Math.round(median(runs.map((lhr) => lhr.categories[id].score)) * 100)
  const number = (id) => median(runs.map((lhr) => lhr.audits[id].numericValue))
  const lcp = number("largest-contentful-paint")
  const cls = number("cumulative-layout-shift")
  const scores = {
    performance: [score("performance"), 90],
    accessibility: [score("accessibility"), 100],
    "best-practices": [score("best-practices"), 100],
    // The sign-in page asks not to be indexed, which costs it this score.
    ...(path === "/" && { seo: [score("seo"), 100] }),
  }
  const found = Object.entries(scores)
    .filter(([, [got, least]]) => got < least)
    .map(([id, [got, least]]) => `${id} ${got}, at least ${least} expected`)
  if (lcp > 2500) found.push(`largest paint after ${Math.round(lcp)} ms, at most 2500 expected`)
  if (cls > 0.1) found.push(`layout shift ${cls.toFixed(2)}, at most 0.1 expected`)
  const all = Object.entries(scores).map(([id, [got]]) => `${id} ${got}`).join(", ")
  const speeds = runs.map((lhr) => Math.round(lhr.categories.performance.score * 100)).join("/")
  report(`${size} ${path}: ${all}, largest paint ${Math.round(lcp)} ms, shift ${cls.toFixed(2)} (speed per run ${speeds})`, found)
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true })
try {
  if (mode === "pages") {
    const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8")
    for (const theme of ["light", "dark"]) {
      for (const size of Object.keys(SIZES)) {
        for (const entry of PAGES) await checkPage(browser, axe, theme, size, entry)
      }
    }
    report(`opened ${dialogs} pop-ups`, dialogs ? [] : ["no page had one, so none was checked"])
  } else {
    for (const path of ["/", "/login"]) {
      for (const size of Object.keys(SIZES)) await checkLighthouse(browser, path, size)
    }
  }
} finally {
  await browser.close()
}
console.log(problems ? `\n${problems} problems` : "\nNo problems")
process.exitCode = problems ? 1 : 0
