import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'

let cachedVersion: string | undefined

/** Reads the real application version, also in unpackaged development builds. */
export function appVersion(): string {
  if (cachedVersion) return cachedVersion
  try {
    const raw = readFileSync(join(__dirname, '../../package.json'), 'utf8')
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && typeof (parsed as { version?: unknown }).version === 'string') {
      cachedVersion = (parsed as { version: string }).version
      return cachedVersion
    }
  } catch {
    // Fall back to Electron's application metadata.
  }
  cachedVersion = app.getVersion()
  return cachedVersion
}
