import { useApp } from '../store'
import { translate, LANGUAGE_META } from './i18n'
import type { Language } from '@shared/types'

export type TranslateFn = (key: string, vars?: Record<string, string | number>) => string

export function useI18n(): { language: Language; locale: string; t: TranslateFn } {
  const language = useApp((state) => state.data?.settings.language ?? state.language)
  return {
    language,
    locale: LANGUAGE_META[language].locale,
    t: (key, vars) => translate(language, key, vars)
  }
}
