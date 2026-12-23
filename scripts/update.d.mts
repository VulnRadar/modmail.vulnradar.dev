export function parseTarget(value: unknown): string | null
export function portFromStartScript(script: unknown): number | null
export function isKept(path: string): boolean
export function unsafeTarEntry(type: string, name: string): string | null
export function filesToPrune(previous: string[], next: string[]): string[]
export function blockedPath(dir: string, files: string[]): string | null
export type UpdateState = { current: string[]; incoming: string[]; pruned: string[]; previousManifest: string | null }
export function rollback(dir: string, state: UpdateState): void
export function recoverInterrupted(dir: string, log?: (message: string) => void): boolean
export function update(options?: {
  dir?: string
  env?: Record<string, string | undefined>
  log?: (message: string) => void
}): Promise<"none" | "current" | "updated" | "failed">
