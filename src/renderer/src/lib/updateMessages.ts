import type { UpdateCheckResult } from '@shared/types'
import type { TranslateFn } from './useI18n'

export function updateErrorText(result: UpdateCheckResult, t: TranslateFn): string {
  switch (result.errorCode) {
    case 'no-feed':
      return t('updates.error.noFeed')
    case 'invalid-url':
      return t('updates.error.invalidUrl')
    case 'http':
      return t('updates.error.http', { status: result.errorDetail ?? '?' })
    case 'network':
      return t('updates.error.network')
    case 'invalid-manifest':
      return t('updates.error.invalidManifest')
    default:
      return t('updates.error.unknown')
  }
}
