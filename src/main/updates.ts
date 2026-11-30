import type { UpdateCheckErrorCode, UpdateCheckResult } from '../shared/types'
import { compareVersions, parseUpdateManifest } from '../shared/update'
import { appVersion } from './version'

const REQUEST_TIMEOUT_MS = 12_000

function failed(
  base: Pick<UpdateCheckResult, 'checkedAt' | 'currentVersion' | 'feedUrl'>,
  errorCode: UpdateCheckErrorCode,
  errorDetail?: string
): UpdateCheckResult {
  return {
    ...base,
    updateAvailable: false,
    errorCode,
    ...(errorDetail ? { errorDetail } : {})
  }
}

export async function checkForUpdates(feedUrl: string): Promise<UpdateCheckResult> {
  const checkedAt = new Date().toISOString()
  const currentVersion = appVersion()
  const trimmed = feedUrl.trim()
  const base = { checkedAt, currentVersion, feedUrl: trimmed }

  if (!trimmed) return failed(base, 'no-feed')

  let target: URL
  try {
    target = new URL(trimmed)
  } catch {
    return failed(base, 'invalid-url')
  }
  if (target.protocol !== 'https:' && target.protocol !== 'http:') {
    return failed(base, 'invalid-url')
  }

  try {
    const response = await fetch(target, {
      headers: {
        Accept: 'application/json',
        'User-Agent': `value/${currentVersion}`
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })
    if (!response.ok) {
      return failed(base, 'http', String(response.status))
    }
    const body = await response.text()
    let json: unknown
    try {
      json = JSON.parse(body)
    } catch {
      return failed(base, 'invalid-manifest')
    }
    const manifest = parseUpdateManifest(json)
    if (!manifest) return failed(base, 'invalid-manifest')

    return {
      ...base,
      latestVersion: manifest.version,
      updateAvailable: compareVersions(manifest.version, currentVersion) > 0,
      ...(manifest.url ? { downloadUrl: manifest.url } : {}),
      ...(manifest.notes ? { notes: manifest.notes.slice(0, 4000) } : {}),
      ...(manifest.publishedAt ? { publishedAt: manifest.publishedAt } : {})
    }
  } catch (error) {
    const detail =
      error instanceof Error
        ? error.name === 'TimeoutError' || error.name === 'AbortError'
          ? 'timeout'
          : error.message
        : String(error)
    return failed(base, 'network', detail)
  }
}
