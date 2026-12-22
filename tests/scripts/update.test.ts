import { describe, expect, it } from "vitest"
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { filesToPrune, isKept, parseTarget, portFromStartScript, recoverInterrupted, rollback, unsafeTarEntry, update } from "../../scripts/update.mjs"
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
    expect(resolvePort({ SERVER_PORT: "25568" }, "9000\n")).toBe(25568)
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
