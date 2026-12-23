import { afterEach, describe, expect, it, vi } from "vitest"
import { spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { delimiter, join } from "node:path"
import { blockedPath, filesToPrune, isKept, parseTarget, portFromStartScript, recoverInterrupted, rollback, unsafeTarEntry, update } from "../../scripts/update.mjs"
import { resolvePort } from "../../scripts/start.mjs"

describe("update target", () => {
  it("accepts a plain version tag and nothing else", () => {
    expect(parseTarget(" v2.0.4\n")).toBe("v2.0.4")
    expect(parseTarget("")).toBeNull()
    expect(parseTarget(undefined)).toBeNull()
    for (const bad of ["2.0.4", "v2.0", "v2.0.4-rc1", "main", "v2.0.4; rm -rf /", "../v2.0.4"]) {
      expect(() => parseTarget(bad)).toThrow()
    }
  })
})

describe("port memory", () => {
  it("reads the port from an old start script", () => {
    expect(portFromStartScript("next start -p 25568")).toBe(25568)
    expect(portFromStartScript("next start --port=25568")).toBe(25568)
    expect(portFromStartScript("next start --port 8080 -H 0.0.0.0")).toBe(8080)
    expect(portFromStartScript("next start")).toBeNull()
    expect(portFromStartScript("next start -p 99999")).toBeNull()
    expect(portFromStartScript(undefined)).toBeNull()
  })

  it("starts on the port the server was given, never 3000 by accident", () => {
    expect(resolvePort({ PORT: "4000", SERVER_PORT: "25568" }, "9000")).toBe(4000)
    expect(resolvePort({ SERVER_PORT: "25565" }, "25568\n")).toBe(25568)
    expect(resolvePort({ SERVER_PORT: "25568" }, "")).toBe(25568)
    expect(resolvePort({}, "25568\n")).toBe(25568)
    expect(resolvePort({}, "")).toBe(3000)
    expect(resolvePort({ PORT: "abc", SERVER_PORT: "0" }, "70000")).toBe(3000)
    expect(resolvePort({ PORT: "0x50", SERVER_PORT: "1e3" }, "")).toBe(3000)
  })
})

describe("files kept and removed", () => {
  it("never touches secrets, packages, the build or the updater's notes", () => {
    for (const path of [".env", ".env.local", "node_modules/next/index.js", ".next/BUILD_ID", ".update-to", ".port", ".git/HEAD"]) {
      expect(isKept(path)).toBe(true)
    }
    for (const path of ["package.json", "app/page.tsx", "scripts/update.mjs", "environment.md"]) {
      expect(isKept(path)).toBe(false)
    }
  })

  it("removes only files an earlier release shipped and this one dropped", () => {
    expect(filesToPrune(["a.ts", "b.ts", ".env"], ["a.ts"])).toEqual(["b.ts"])
    expect(filesToPrune([], ["a.ts"])).toEqual([])
  })
})

describe("download contents", () => {
  it("accepts ordinary files and folders", () => {
    expect(unsafeTarEntry("-", "repo-abc/package.json")).toBeNull()
    expect(unsafeTarEntry("d", "repo-abc/app/")).toBeNull()
    expect(unsafeTarEntry("-", "repo-abc/environment..md")).toBeNull()
  })

  it("refuses links, special files and paths that leave the folder", () => {
    expect(unsafeTarEntry("l", "repo-abc/link")).not.toBeNull()
    expect(unsafeTarEntry("h", "repo-abc/hard")).not.toBeNull()
    expect(unsafeTarEntry("c", "repo-abc/device")).not.toBeNull()
    expect(unsafeTarEntry("-", "/etc/passwd")).not.toBeNull()
    expect(unsafeTarEntry("-", "C:/Windows/x")).not.toBeNull()
    expect(unsafeTarEntry("-", "repo-abc/../../outside")).not.toBeNull()
    expect(unsafeTarEntry("-", "repo-abc\\..\\outside")).not.toBeNull()
  })
})

// A site folder with a half-done update: the new files were copied in, then it was stopped.
function stoppedSite() {
  const dir = mkdtempSync(join(tmpdir(), "modmail-update-"))
  const put = (path: string, text: string) => {
    mkdirSync(join(dir, path, ".."), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  put("package.json", "NEW")
  put("app/new-only.ts", "new")
  put("app/changed.ts", "NEW")
  put(".env.local", "SECRET=keep")
  put(".update-manifest.json", "NEW MANIFEST")
  put(".update-backup/package.json", "OLD")
  put(".update-backup/app/changed.ts", "OLD")
  put(".update-backup/app/dropped.ts", "OLD")
  put(".update-backup/node_modules/pkg/index.js", "old package")
  put("node_modules/partial/index.js", "half installed")
  const state = {
    current: ["package.json", "app/changed.ts", "app/dropped.ts"],
    incoming: ["package.json", "app/changed.ts", "app/new-only.ts"],
    pruned: ["app/dropped.ts"],
    previousManifest: "OLD MANIFEST",
  }
  writeFileSync(join(dir, ".update-pending"), JSON.stringify(state))
  return { dir, state, read: (path: string) => readFileSync(join(dir, path), "utf8") }
}

describe("a stopped or failed update", () => {
  it("puts back replaced and removed files, drops added ones, and keeps the secrets", () => {
    const { dir, state, read } = stoppedSite()
    rollback(dir, state)
    expect(read("package.json")).toBe("OLD")
    expect(read("app/changed.ts")).toBe("OLD")
    expect(read("app/dropped.ts")).toBe("OLD")
    expect(existsSync(join(dir, "app/new-only.ts"))).toBe(false)
    expect(read(".update-manifest.json")).toBe("OLD MANIFEST")
    expect(read(".env.local")).toBe("SECRET=keep")
    expect(read("node_modules/pkg/index.js")).toBe("old package")
    expect(existsSync(join(dir, "node_modules/partial"))).toBe(false)
    expect(existsSync(join(dir, ".update-pending"))).toBe(false)
    rmSync(dir, { recursive: true, force: true })
  })

  it("leaves files alone that never changed, so one that cannot be written does not block the undo", () => {
    const { dir, state, read } = stoppedSite()
    const same = join(dir, "app/changed.ts")
    writeFileSync(same, "OLD")
    utimesSync(same, 1000, 1000)
    rollback(dir, state)
    expect(statSync(same).mtimeMs).toBe(1_000_000)
    expect(read("package.json")).toBe("OLD")
    rmSync(dir, { recursive: true, force: true })
  })

  it("is undone even when the stop left a read-only half copy behind", () => {
    const { dir, read } = stoppedSite()
    mkdirSync(join(dir, ".update-tmp"))
    writeFileSync(join(dir, ".update-tmp/part"), "half", { mode: 0o444 })
    expect(recoverInterrupted(dir, () => {})).toBe(true)
    expect(read("package.json")).toBe("OLD")
    rmSync(dir, { recursive: true, force: true })
  })

  it("is undone at the next start, before anything else", () => {
    const { dir, read } = stoppedSite()
    const messages: string[] = []
    expect(recoverInterrupted(dir, (message) => messages.push(message))).toBe(true)
    expect(read("package.json")).toBe("OLD")
    expect(messages[0]).toMatch(/stopped half way/)
    expect(recoverInterrupted(dir, () => {})).toBe(false)
    rmSync(dir, { recursive: true, force: true })
  })

  it("does nothing, and does not fail, when no update is asked for or the request is not a version", async () => {
    const dir = mkdtempSync(join(tmpdir(), "modmail-update-"))
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "vulnradar-modmail-web", version: "2.0.4" }))
    const quiet = () => {}
    expect(await update({ dir, env: {}, log: quiet })).toBe("none")
    expect(await update({ dir, env: { MODMAIL_UPDATE_TO: "v2.0.4" }, log: quiet })).toBe("current")
    expect(await update({ dir, env: { MODMAIL_UPDATE_TO: "latest" }, log: quiet })).toBe("failed")
    writeFileSync(join(dir, ".update-to"), "2.0.5")
    expect(await update({ dir, env: { MODMAIL_UPDATE_TO: "" }, log: quiet })).toBe("failed")
    rmSync(dir, { recursive: true, force: true })
  })
})

// The whole update with a stand-in release, stand-in GitHub answers and a stand-in npm.
function liveSite(npm: { posix: string; windows: string }) {
  const root = mkdtempSync(join(tmpdir(), "modmail-live-"))
  const put = (path: string, text: string, mode?: number) => {
    mkdirSync(join(root, path, ".."), { recursive: true })
    writeFileSync(join(root, path), text, { mode })
  }
  const scripts = { prebuild: "node scripts/update.mjs", start: "node scripts/start.mjs" }
  put("site/package.json", JSON.stringify({ name: "vulnradar-modmail-web", version: "2.0.4", scripts }))
  put("site/app/page.ts", "old")
  put("site/.env.local", "SECRET=keep")
  put("site/node_modules/pkg/index.js", "old package")
  put("repo-abc/package.json", JSON.stringify({ name: "vulnradar-modmail-web", version: "2.0.9", scripts }))
  put("repo-abc/package-lock.json", "{}")
  put("repo-abc/app/page.ts", "new")
  put("repo-abc/app/added.ts", "new")
  put("bin/npm", `#!/bin/sh\n${npm.posix}\n`, 0o755)
  put("bin/npm.cmd", `@echo off\r\n${npm.windows}\r\n`)
  expect(spawnSync("tar", ["-czf", "release.tar.gz", "repo-abc"], { cwd: root }).status).toBe(0)

  const commit = "a".repeat(40)
  const tagger = { email: "142326052+RejectModders@users.noreply.github.com" }
  vi.stubGlobal("fetch", async (url: string) => {
    if (url.includes("/git/ref/")) return Response.json({ object: { type: "tag", sha: "b" } })
    if (url.includes("/git/tags/")) return Response.json({ tag: "v2.0.9", verification: { verified: true }, tagger, object: { type: "commit", sha: commit } })
    return new Response(readFileSync(join(root, "release.tar.gz")))
  })

  const env: Record<string, string | undefined> = { ...process.env, MODMAIL_UPDATE_TO: "v2.0.9" }
  const pathKey = Object.keys(env).find((key) => key.toUpperCase() === "PATH") ?? "PATH"
  env[pathKey] = join(root, "bin") + delimiter + env[pathKey]
  const dir = join(root, "site")
  const messages: string[] = []
  return {
    dir,
    messages,
    run: () => update({ dir, env, log: (message) => messages.push(message) }),
    read: (path: string) => readFileSync(join(dir, path), "utf8"),
    clean: () => rmSync(root, { recursive: true, force: true }),
  }
}

const NPM_WORKS = { posix: "mkdir -p node_modules/pkg && echo new > node_modules/pkg/index.js", windows: "mkdir node_modules\\pkg\r\necho new> node_modules\\pkg\\index.js" }
const NPM_FAILS = { posix: "mkdir -p node_modules/half; exit 1", windows: "mkdir node_modules\\half\r\nexit /b 1" }

// Real tar and child processes, which take a while on a busy machine.
describe("a whole update", { timeout: 60_000 }, () => {
  afterEach(() => vi.unstubAllGlobals())

  it("installs the release and keeps the secrets", async () => {
    const site = liveSite(NPM_WORKS)
    expect(await site.run()).toBe("updated")
    expect(site.read("app/page.ts")).toBe("new")
    expect(site.read("node_modules/pkg/index.js").trim()).toBe("new")
    expect(site.read(".env.local")).toBe("SECRET=keep")
    for (const left of [".update-pending", ".update-tmp", ".update-backup/node_modules"]) expect(existsSync(join(site.dir, left))).toBe(false)
    site.clean()
  })

  it("puts everything back when the install fails", async () => {
    const site = liveSite(NPM_FAILS)
    expect(await site.run()).toBe("failed")
    expect(site.read("app/page.ts")).toBe("old")
    expect(existsSync(join(site.dir, "app/added.ts"))).toBe(false)
    expect(site.read("node_modules/pkg/index.js")).toBe("old package")
    expect(existsSync(join(site.dir, "node_modules/half"))).toBe(false)
    expect(existsSync(join(site.dir, ".update-pending"))).toBe(false)
    site.clean()
  })

  it("refuses to write through a linked folder and leaves its files alone", async () => {
    const site = liveSite(NPM_FAILS)
    const outside = join(site.dir, "../outside")
    mkdirSync(outside)
    writeFileSync(join(outside, "page.ts"), "operator")
    rmSync(join(site.dir, "app"), { recursive: true })
    symlinkSync(outside, join(site.dir, "app"), "junction")
    expect(await site.run()).toBe("failed")
    expect(site.messages.join("\n")).toMatch(/"app" in the site folder is a link/)
    expect(readFileSync(join(outside, "page.ts"), "utf8")).toBe("operator")
    expect(site.read("node_modules/pkg/index.js")).toBe("old package")
    site.clean()
  })

  it("refuses when a file and a folder share a name", () => {
    const site = liveSite(NPM_WORKS)
    expect(blockedPath(site.dir, ["app/page.ts", "app/new/deep.ts"])).toBeNull()
    expect(blockedPath(site.dir, ["app"])).toBe("app")
    expect(blockedPath(site.dir, ["app/page.ts/inside.ts"])).toBe("app/page.ts")
    site.clean()
  })

  // Needs folder permissions that Windows and root ignore.
  it.skipIf(process.platform === "win32" || process.getuid?.() === 0)("keeps a finished update when the old packages cannot be deleted", async () => {
    const site = liveSite({ ...NPM_WORKS, posix: `${NPM_WORKS.posix} && chmod 555 .update-backup/node_modules/pkg` })
    expect(await site.run()).toBe("updated")
    expect(site.read("app/page.ts")).toBe("new")
    expect(site.read("node_modules/pkg/index.js").trim()).toBe("new")
    expect(site.messages.join("\n")).toMatch(/Could not delete the old packages/)
    spawnSync("chmod", ["-R", "u+w", site.dir])
    site.clean()
  })
})
