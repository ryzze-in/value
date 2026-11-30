import type { UpdateCheckResult } from '@shared/types'

const RESULT_KEY = 'value.update.result'
const NOTIFIED_KEY = 'value.update.notifiedVersion'

export function readCachedUpdate(): UpdateCheckResult | null {
  if (typeof localStorage === 'undefined') return null
  const raw = localStorage.getItem(RESULT_KEY)
  if (!raw) return null
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const record = value as Record<string, unknown>
    if (
      typeof record.checkedAt !== 'string' ||
      typeof record.currentVersion !== 'string' ||
      typeof record.feedUrl !== 'string' ||
      typeof record.updateAvailable !== 'boolean'
    ) {
      return null
    }
    return value as UpdateCheckResult
  } catch {
    return null
  }
}

export function cacheUpdate(result: UpdateCheckResult): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(RESULT_KEY, JSON.stringify(result))
  } catch {
    // A full or blocked localStorage must not break the update check.
  }
}

export function markUpdateNotified(version: string): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(NOTIFIED_KEY, version)
}

export function wasUpdateNotified(version: string): boolean {
  if (typeof localStorage === 'undefined') return false
  return localStorage.getItem(NOTIFIED_KEY) === version
}
