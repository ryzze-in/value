import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  hasTranslationKey,
  missingTranslationKeys
} from '../src/renderer/src/lib/i18n'

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })
}

describe('translations', () => {
  it('has the same keys in every language', () => {
    expect(missingTranslationKeys('en')).toEqual([])
    expect(missingTranslationKeys('es')).toEqual([])
    expect(missingTranslationKeys('fr')).toEqual([])
  })

  it('contains every statically referenced translation key', () => {
    const files = walk('src/renderer/src').filter(
      (file) => file.endsWith('.ts') || file.endsWith('.tsx')
    )
    const missing = new Set<string>()
    for (const file of files) {
      if (file.endsWith('i18n.ts')) continue
      const source = readFileSync(file, 'utf8')
      for (const match of source.matchAll(/\bt\('([^']+)'/g)) {
        const key = match[1]
        if (key && !hasTranslationKey(key)) missing.add(key)
      }
    }
    expect([...missing]).toEqual([])
  })
})
