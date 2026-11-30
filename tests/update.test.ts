import { describe, expect, it } from 'vitest'
import {
  DEFAULT_UPDATE_FEED_URL,
  compareVersions,
  normalizeVersion,
  parseUpdateManifest
} from '../src/shared/update'

describe('update manifest', () => {
  it('normalizes versions with an optional v prefix', () => {
    expect(normalizeVersion('v0.6.0')).toBe('0.6.0')
    expect(normalizeVersion(' 1.2 ')).toBe('1.2')
    expect(normalizeVersion('1.2.3-beta.1')).toBe('1.2.3-beta.1')
    expect(normalizeVersion('latest')).toBeUndefined()
    expect(normalizeVersion('1.2.3.4')).toBeUndefined()
  })

  it('compares versions numerically', () => {
    expect(compareVersions('0.6.0', '0.5.0')).toBeGreaterThan(0)
    expect(compareVersions('0.5.0', '0.6.0')).toBeLessThan(0)
    expect(compareVersions('v0.5.0', '0.5')).toBe(0)
    expect(compareVersions('1.0.0-beta.1', '1.0.0')).toBeLessThan(0)
    expect(compareVersions('1.0.0', '1.0.0-beta.1')).toBeGreaterThan(0)
  })

  it('parses a compact update manifest', () => {
    expect(
      parseUpdateManifest({
        version: '0.6.0',
        url: 'https://example.com/value-0.6.0-setup.exe',
        notes: 'Neue Update-Prüfung',
        publishedAt: '2026-12-01'
      })
    ).toEqual({
      version: '0.6.0',
      url: 'https://example.com/value-0.6.0-setup.exe',
      notes: 'Neue Update-Prüfung',
      publishedAt: '2026-12-01'
    })
  })

  it('parses a GitHub release response', () => {
    expect(
      parseUpdateManifest({
        tag_name: 'v0.6.0',
        html_url: 'https://github.com/ryzze-in/value/releases/tag/v0.6.0',
        body: 'Release notes',
        published_at: '2026-12-01T10:00:00Z',
        assets: [
          {
            name: 'value-0.6.0-setup.exe.blockmap',
            browser_download_url: 'https://example.com/value-0.6.0-setup.exe.blockmap'
          },
          {
            name: 'value-0.6.0-setup.exe',
            browser_download_url: 'https://example.com/value-0.6.0-setup.exe'
          }
        ]
      })
    ).toEqual({
      version: '0.6.0',
      url: 'https://example.com/value-0.6.0-setup.exe',
      notes: 'Release notes',
      publishedAt: '2026-12-01T10:00:00Z'
    })
  })

  it('uses a downloadable asset when no release page is present', () => {
    const manifest = parseUpdateManifest({
      tag_name: '0.6.0',
      assets: [
        {
          name: 'value-0.6.0-portable.exe',
          browser_download_url: 'https://example.com/value-0.6.0-portable.exe'
        }
      ]
    })
    expect(manifest?.url).toBe('https://example.com/value-0.6.0-portable.exe')
  })

  it('rejects invalid manifests', () => {
    expect(parseUpdateManifest(null)).toBeUndefined()
    expect(parseUpdateManifest({ foo: 'bar' })).toBeUndefined()
    expect(parseUpdateManifest({ version: 'latest' })).toBeUndefined()
  })

  it('ships a default feed URL', () => {
    expect(DEFAULT_UPDATE_FEED_URL).toMatch(/^https:\/\//)
  })
})
