import type { Metal, PricePoint, SourceConfig } from '../types'

export interface HttpRequestSpec {
  url: string
  headers: Record<string, string>
}

export interface ParsedQuote {
  priceUsdOz: number
  date: string
  previousCloseUsdOz?: number
}

export interface AdapterOptionField {
  key: string
  label: string
  placeholder?: string
  help?: string
  type?: 'text' | 'textarea' | 'select'
  options?: Array<{ value: string; label: string }>
  required?: boolean
}

export interface AdapterDefinition {
  id: SourceConfig['adapter']
  name: string
  description: string
  website?: string
  supportsCurrent: boolean
  supportsHistory: boolean
  metals: Metal[]
  fields: AdapterOptionField[]
  buildCurrent: (source: SourceConfig, metal: Metal) => HttpRequestSpec | null
  buildHistory: (
    source: SourceConfig,
    metal: Metal,
    from: string,
    to: string
  ) => HttpRequestSpec | null
  parseCurrent: (source: SourceConfig, metal: Metal, body: string) => ParsedQuote
  parseHistory: (
    source: SourceConfig,
    metal: Metal,
    body: string,
    from: string,
    to: string
  ) => PricePoint[]
}

export const COMMON_HEADERS: Record<string, string> = {
  Accept: 'application/json, text/plain, */*',
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 value/0.3'
}
