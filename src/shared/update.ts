export const DEFAULT_UPDATE_FEED_URL =
  'https://api.github.com/repos/ryzze-in/value/releases/latest'

export interface UpdateManifest {
  version: string
  url?: string
  notes?: string
  publishedAt?: string
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function normalizeVersion(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().replace(/^v/i, '')
  if (!/^\d+(?:\.\d+){0,2}(?:[-+][0-9A-Za-z.-]+)?$/.test(trimmed)) return undefined
  return trimmed
}

function versionParts(value: string): { core: number[]; prerelease?: string } | undefined {
  const normalized = normalizeVersion(value)
  if (!normalized) return undefined
  const coreText = normalized.split(/[+-]/, 1)[0] ?? normalized
  const prereleaseStart = normalized.indexOf('-')
  const prerelease =
    prereleaseStart >= 0
      ? normalized.slice(prereleaseStart + 1).split('+')[0] || undefined
      : undefined
  const core = coreText.split('.').map(Number)
  if (core.some((part) => !Number.isFinite(part))) return undefined
  while (core.length < 3) core.push(0)
  return { core, ...(prerelease ? { prerelease } : {}) }
}

/** Returns a positive number when a is newer than b, negative when older, 0 when equal. */
export function compareVersions(a: string, b: string): number {
  const left = versionParts(a)
  const right = versionParts(b)
  if (!left || !right) return 0
  for (let index = 0; index < 3; index += 1) {
    const difference = (left.core[index] ?? 0) - (right.core[index] ?? 0)
    if (difference !== 0) return difference
  }
  if (left.prerelease && !right.prerelease) return -1
  if (!left.prerelease && right.prerelease) return 1
  if (left.prerelease && right.prerelease) {
    return left.prerelease.localeCompare(right.prerelease)
  }
  return 0
}

function safeUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined
  } catch {
    return undefined
  }
}

function assetUrl(assets: unknown): string | undefined {
  if (!Array.isArray(assets)) return undefined
  const urls = assets
    .map((asset) => {
      if (!asset || typeof asset !== 'object') return undefined
      return safeUrl((asset as Record<string, unknown>).browser_download_url)
    })
    .filter((url): url is string => Boolean(url))
  return (
    urls.find((url) => /value-.*(setup|portable)\.exe$/i.test(url)) ??
    urls.find((url) => /\.(exe|msi|dmg|appimage)$/i.test(url)) ??
    urls[0]
  )
}

/**
 * Accepts both a compact value update manifest and a GitHub release response.
 *
 * Compact: { "version": "0.6.0", "url": "https://…", "notes": "…", "publishedAt": "…" }
 * GitHub:  { "tag_name": "v0.6.0", "html_url": "https://…", "body": "…", "published_at": "…" }
 */
export function parseUpdateManifest(json: unknown): UpdateManifest | undefined {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return undefined
  const record = json as Record<string, unknown>
  const version = normalizeVersion(
    record.tag_name ?? record.version ?? record.latest ?? record.tag ?? record.name
  )
  if (!version) return undefined
  const url =
    safeUrl(record.downloadUrl) ??
    safeUrl(record.download_url) ??
    assetUrl(record.assets) ??
    safeUrl(record.html_url) ??
    safeUrl(record.url)
  const notes = text(record.notes) ?? text(record.body) ?? text(record.changelog)
  const publishedAt =
    text(record.publishedAt) ?? text(record.published_at) ?? text(record.date)
  return {
    version,
    ...(url ? { url } : {}),
    ...(notes ? { notes } : {}),
    ...(publishedAt ? { publishedAt } : {})
  }
}
