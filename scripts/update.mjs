// Moves the site to the release named in MODMAIL_UPDATE_TO, or in the file
// `.update-to` in the site folder (for example `v2.0.4`). With neither, it does
// nothing, so `npm run build` is unchanged for everyone else.
//
// Built for a Pterodactyl server: it runs as the `prebuild` step of the egg's
// own `npm install; npm run build && npm run start`, so it needs no shell, no
// root, no git and no extra tools beyond `tar`. It never builds or restarts;
// the egg does that right after.
//
// Trust: the tag must be annotated, signed, shown as verified by GitHub, and
// made by one of TRUSTED_TAGGERS. The files are then fetched by the exact
// commit the tag points at, so they cannot change afterwards.
//
// A failed update never keeps the site down: the old files and packages are put
// back and the old version starts. An update that was stopped half way (the
// panel's Stop button) is undone the same way at the next start.
import { spawnSync } from "node:child_process"
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join, relative, sep } from "node:path"
import { pathToFileURL } from "node:url"

const REPO = "VulnRadar/modmail.vulnradar.dev"
const PACKAGE_NAME = "vulnradar-modmail-web"
const TRUSTED_TAGGERS = ["142326052+RejectModders@users.noreply.github.com"]
const MAX_BYTES = 100 * 1024 * 1024
const TAG_PATTERN = /^v\d+\.\d+\.\d+$/
const COMMIT_PATTERN = /^[0-9a-f]{40}$/
// A release without these would remove the updater and reset the port, so it is refused.
const REQUIRED_SCRIPTS = { prebuild: "node scripts/update.mjs", start: "node scripts/start.mjs" }

// Never replaced or removed: secrets, installed packages, the build, and the
// updater's own notes.
const KEEP = [".env", ".git", "node_modules", ".next", ".update-to", ".update-pending", ".update-manifest.json", ".update-tmp", ".update-backup", ".port"]

export function parseTarget(value) {
  const tag = String(value ?? "").trim()
  if (!tag) return null
  if (!TAG_PATTERN.test(tag)) throw new Error(`"${tag}" is not a version like v2.0.4`)
  return tag
}

// `next start -p 25568` and `--port=25568` both name a port.
export function portFromStartScript(script) {
  const match = /(?:^|\s)(?:-p|--port)(?:\s+|=)(\d{2,5})(?:\s|$)/.exec(String(script ?? ""))
  const port = match ? Number(match[1]) : NaN
  return port >= 1 && port <= 65535 ? port : null
}

export function isKept(path) {
  const first = path.split(/[\\/]/)[0]
  return KEEP.includes(first) || first.startsWith(".env")
}

// One archive entry: its type letter (first character of `tar -tv`) and its path.
// Refuses links, devices and paths that leave the folder.
export function unsafeTarEntry(type, name) {
  if (type !== "-" && type !== "d") return `a ${type === "l" || type === "h" ? "link" : "special file"}: ${name}`
  if (!name || name.startsWith("/") || /^[A-Za-z]:/.test(name) || name.split(/[\\/]/).includes("..")) {
    return `a path outside the folder: ${name}`
  }
  return null
}

function walk(root, dir = root, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    const rel = relative(root, full).split(sep).join("/")
    if (isKept(rel)) continue
    if (entry.isDirectory()) walk(root, full, out)
    else out.push(rel)
  }
  return out
}

// Files the previous release had and this one does not. Only files this
// updater put there are removed, never ones the operator added.
export function filesToPrune(previous, next) {
  const keep = new Set(next)
  return previous.filter((file) => !keep.has(file) && !isKept(file))
}

// The first path that cannot be replaced and put back safely: a link, or a file
// where a folder is needed (or the other way round). Writing through a link
// would change files outside the backup.
export function blockedPath(dir, files) {
  for (const file of files) {
    const parts = file.split("/")
    for (let length = 1; length <= parts.length; length++) {
      const path = parts.slice(0, length).join("/")
      const found = lstatSync(join(dir, path), { throwIfNoEntry: false })
      if (!found) break
      if (length < parts.length ? !found.isDirectory() : !found.isFile()) return path
    }
  }
  return null
}

// Each file is copied aside and then renamed over the old one, so a stop never
// leaves half a package.json, which would keep npm from ever running this again.
function copyFiles(dir, from, to, files) {
  const part = join(dir, ".update-tmp", "part")
  mkdirSync(join(part, ".."), { recursive: true })
  // A stop can leave a read-only one behind, which could not be written over.
  rmSync(part, { force: true })
  for (const file of files) {
    mkdirSync(join(to, file, ".."), { recursive: true })
    copyFileSync(join(from, file), part)
    renameSync(part, join(to, file))
  }
}

function sameFile(a, b) {
  return existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b))
}

// Undoes a half-done update from what `.update-pending` recorded: files the
// update added are removed, files it replaced or removed come back from the
// backup, the old file list is restored, and the old packages are moved back.
// Files that never changed are left alone, so one that cannot be written does not block the rest.
export function rollback(dir, state) {
  const backup = join(dir, ".update-backup")
  const wrote = new Set(state.incoming)
  const touched = state.current.filter((file) => wrote.has(file) || state.pruned.includes(file))
  for (const file of state.incoming) if (!state.current.includes(file)) rmSync(join(dir, file), { force: true })
  copyFiles(dir, backup, dir, touched.filter((file) => !sameFile(join(backup, file), join(dir, file))))
  const manifest = join(dir, ".update-manifest.json")
  if (state.previousManifest === null) rmSync(manifest, { force: true })
  else writeFileSync(manifest, state.previousManifest)
  if (existsSync(join(backup, "node_modules"))) {
    rmSync(join(dir, "node_modules"), { recursive: true, force: true })
    renameSync(join(backup, "node_modules"), join(dir, "node_modules"))
  }
  rmSync(join(dir, ".update-pending"), { force: true })
}

export function recoverInterrupted(dir, log = console.log) {
  const pending = join(dir, ".update-pending")
  if (!existsSync(pending)) return false
  log("[update] An earlier update was stopped half way. Putting the old files back.")
  rollback(dir, JSON.parse(readFileSync(pending, "utf8")))
  return true
}

async function github(path) {
  const response = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    headers: { accept: "application/vnd.github+json", "user-agent": "modmail-updater" },
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new Error(`GitHub answered ${response.status} for ${path}`)
  return response.json()
}

async function verifiedCommit(tag) {
  const ref = await github(`git/ref/tags/${tag}`)
  if (ref.object.type !== "tag") throw new Error(`${tag} is not a signed tag`)
  const object = await github(`git/tags/${ref.object.sha}`)
  if (object.tag !== tag) throw new Error(`${tag} points at a tag named ${object.tag}`)
  if (!object.verification?.verified) {
    throw new Error(`GitHub does not show ${tag} as verified (${object.verification?.reason})`)
  }
  if (!TRUSTED_TAGGERS.includes(object.tagger?.email)) {
    throw new Error(`${tag} was not tagged by a trusted person`)
  }
  if (object.object.type !== "commit" || !COMMIT_PATTERN.test(object.object.sha)) {
    throw new Error(`${tag} does not point at a commit`)
  }
  return object.object.sha
}

async function download(commit, file) {
  const response = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${commit}`, {
    signal: AbortSignal.timeout(120_000),
  })
  if (!response.ok) throw new Error(`Download answered ${response.status}`)
  if (Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("The download is larger than expected")
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length > MAX_BYTES) throw new Error("The download is larger than expected")
  writeFileSync(file, bytes)
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: "utf8", shell: process.platform === "win32", ...options })
  if (result.status !== 0) throw new Error(`${command} ${args[0] ?? ""} failed: ${(result.stderr || result.stdout || "").trim().slice(0, 400)}`)
  return result.stdout
}

// Runs inside `folder` with relative names, so a drive letter or colon in the path never reaches tar.
function extract(folder) {
  const inFolder = (args) => run("tar", args, { cwd: folder })
  const types = inFolder(["-tvzf", "release.tar.gz"]).split("\n").filter(Boolean).map((line) => line[0])
  const names = inFolder(["-tzf", "release.tar.gz"]).split("\n").filter(Boolean)
  if (types.length !== names.length) throw new Error("The download listing does not add up")
  const bad = names.map((name, index) => unsafeTarEntry(types[index], name)).find(Boolean)
  if (bad) throw new Error(`The download holds ${bad}`)
  mkdirSync(join(folder, "src"), { recursive: true })
  inFolder(["-xzf", "release.tar.gz", "-C", "src", "--strip-components=1"])
}

export async function update({ dir = process.cwd(), env = process.env, log = console.log } = {}) {
  const tmp = join(dir, ".update-tmp")
  const backup = join(dir, ".update-backup")
  const manifestPath = join(dir, ".update-manifest.json")
  const pendingPath = join(dir, ".update-pending")

  try {
    recoverInterrupted(dir, log)
  } catch (error) {
    // The site is in an unknown state; stop the egg rather than build it.
    throw Object.assign(new Error(`Could not undo the stopped update: ${error.message}`), { fatal: true })
  }

  let state = null
  try {
    const requested = env.MODMAIL_UPDATE_TO?.trim() || (existsSync(join(dir, ".update-to")) ? readFileSync(join(dir, ".update-to"), "utf8") : "")
    const tag = parseTarget(requested)
    if (!tag) return "none"

    const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
    if (`v${pkg.version}` === tag) {
      log(`[update] Already on ${tag}.`)
      return "current"
    }

    rmSync(tmp, { recursive: true, force: true })
    log(`[update] ${pkg.version} -> ${tag}: checking the tag.`)
    const commit = await verifiedCommit(tag)
    mkdirSync(tmp, { recursive: true })
    await download(commit, join(tmp, "release.tar.gz"))
    extract(tmp)

    const next = JSON.parse(readFileSync(join(tmp, "src", "package.json"), "utf8"))
    if (next.name !== PACKAGE_NAME || `v${next.version}` !== tag) {
      throw new Error(`The download is ${next.name} ${next.version}, not ${PACKAGE_NAME} ${tag}`)
    }
    for (const [script, command] of Object.entries(REQUIRED_SCRIPTS)) {
      if (next.scripts?.[script] !== command) throw new Error(`${tag} does not carry the updater (its ${script} script differs), so it cannot be installed this way`)
    }
    if (!existsSync(join(tmp, "src", "package-lock.json"))) throw new Error("The download has no package-lock.json")

    // The port the site runs on survives: the old start script's -p is kept in .port.
    const port = portFromStartScript(pkg.scripts?.start)
    if (port && !existsSync(join(dir, ".port"))) writeFileSync(join(dir, ".port"), `${port}\n`)

    const current = walk(dir)
    const incoming = walk(join(tmp, "src"))
    const previousManifest = existsSync(manifestPath) ? readFileSync(manifestPath, "utf8") : null
    const pruned = filesToPrune(previousManifest ? JSON.parse(previousManifest).files : [], incoming).filter((file) => current.includes(file))
    const blocked = blockedPath(dir, [...incoming, ...pruned])
    if (blocked) throw new Error(`"${blocked}" in the site folder is a link, or a file where the release has a folder (or the other way round). Move it away first`)
    rmSync(backup, { recursive: true, force: true })
    mkdirSync(backup, { recursive: true })
    copyFiles(dir, dir, backup, current.filter((file) => incoming.includes(file) || pruned.includes(file)))

    // Recorded before anything changes, so a stop at any point can be undone at the next start.
    state = { current, incoming, pruned, previousManifest }
    // Moved into place whole: a note cut off half way could not be read back.
    writeFileSync(join(tmp, "pending"), JSON.stringify(state))
    renameSync(join(tmp, "pending"), pendingPath)

    // The old packages are moved aside, not deleted, so a failed install can put them back at once.
    // This comes first: the egg's own `npm install` runs before the undo and would change them.
    if (existsSync(join(dir, "node_modules"))) renameSync(join(dir, "node_modules"), join(backup, "node_modules"))
    copyFiles(dir, join(tmp, "src"), dir, incoming)
    for (const file of pruned) rmSync(join(dir, file), { force: true })
    writeFileSync(manifestPath, JSON.stringify({ version: next.version, files: incoming }))

    run("npm", ["ci", "--no-audit", "--no-fund"], { cwd: dir, stdio: "inherit", env: { ...env, MODMAIL_UPDATE_TO: "" } })

    rmSync(pendingPath, { force: true })
    // The update is complete: a problem while cleaning up must not undo it.
    state = null
    try {
      rmSync(join(backup, "node_modules"), { recursive: true, force: true })
    } catch (error) {
      log(`[update] Could not delete the old packages in .update-backup: ${error.message}`)
    }
    log(`[update] Now on ${tag} (${commit.slice(0, 7)}). The build and start come next.`)
    return "updated"
  } catch (error) {
    log(`[update] Not updated: ${error.message}`)
    if (state) {
      try {
        rollback(dir, state)
        log("[update] The old version is back. Put the version you want in .update-to to try again.")
      } catch (restoreError) {
        throw Object.assign(new Error(`The old version could not be restored: ${restoreError.message}`), { fatal: true })
      }
    }
    return "failed"
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  update().then(
    () => process.exit(0),
    (error) => {
      console.error(`[update] ${error.message}`)
      // Only a site left in an unknown state stops the egg; any other problem lets the old version start.
      process.exit(error.fatal ? 1 : 0)
    },
  )
}
