import type { Metal, PricePoint } from '../types'
import { isIsoDate, normalizePoints, todayKey } from '../valuation'

/** Case-insensitive dot-path lookup: `data.prices.0.close`, `data["x"]` is not supported. */
export function getPath(root: unknown, path: string | undefined, fallback?: unknown): unknown {
  if (!path) return root ?? fallback
  const parts = path
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .map((part) => part.trim())
    .filter(Boolean)
  let current: unknown = root
  for (const part of parts) {
    if (current === null || current === undefined) return fallback
    if (typeof current !== 'object') return fallback
    current = (current as Record<string, unknown>)[part]
  }
  return current ?? fallback
}

export function toFiniteNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined
  if (typeof value !== 'string') return undefined
  let text = value.trim().replace(/\u00a0/g, '').replace(/\s+/g, '')
  if (!text) return undefined
  text = text.replace(/[^\d.,eE+-]/g, '')
  const lastComma = text.lastIndexOf(',')
  const lastDot = text.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) text = text.replace(/\./g, '').replace(',', '.')
    else text = text.replace(/,/g, '')
  } else if (lastComma >= 0) {
    if (/^-?\d{1,3}(,\d{3})+$/.test(text)) text = text.replace(/,/g, '')
    else text = text.replace(',', '.')
  }
  const parsed = Number(text)
  return Number.isFinite(parsed) ? parsed : undefined
}

export type DateFormat = 'auto' | 'iso' | 'unix' | 'unix-ms' | 'dd.mm.yyyy' | 'mm/dd/yyyy'

export function parseDateValue(value: unknown, format: DateFormat = 'auto'): string | undefined {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'number' || (typeof value === 'string' && /^\d{10,13}$/.test(value.trim()))) {
    const numeric = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(numeric)) return undefined
    const milliseconds = format === 'unix-ms' || numeric > 10_000_000_000 ? numeric : numeric * 1000
    const date = new Date(milliseconds)
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10)
  }
  const text = String(value).trim()
  if (!text) return undefined
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  const german = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/)
  if (german) {
    const [, day, month, year] = german
    return `${year}-${month?.padStart(2, '0')}-${day?.padStart(2, '0')}`
  }
  const american = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (american) {
    const [, month, day, year] = american
    return `${year}-${month?.padStart(2, '0')}-${day?.padStart(2, '0')}`
  }
  if (format !== 'unix' && format !== 'unix-ms') {
    const parsed = new Date(text)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10)
  }
  return undefined
}

export function normalizeToUsdPerOunce(value: number, unit: string | undefined): number {
  switch ((unit ?? 'oz').toLowerCase()) {
    case 'g':
    case 'gram':
    case 'grams':
      return value * 31.1034768
    case 'kg':
    case 'kilogram':
    case 'kilograms':
      return value * 1000 * 31.1034768
    default:
      return value
  }
}

function parseDelimited(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  let index = 0

  while (index < text.length) {
    const char = text[index] ?? ''
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
      index += 1
      continue
    }

    if (char === '"') {
      quoted = true
      index += 1
      continue
    }
    if (char === delimiter) {
      row.push(field)
      field = ''
      index += 1
      continue
    }
    if (char === '\r') {
      row.push(field)
      field = ''
      rows.push(row)
      row = []
      index += text[index + 1] === '\n' ? 2 : 1
      continue
    }
    if (char === '\n') {
      row.push(field)
      field = ''
      rows.push(row)
      row = []
      index += 1
      continue
    }
    field += char
    index += 1
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((entry) => entry.some((cell) => cell.trim() !== ''))
}

export function delimiterFromName(name: string | undefined): string {
  switch ((name ?? ',').toLowerCase()) {
    case 'tab':
    case '\\t':
      return '\t'
    case 'semicolon':
    case ';':
      return ';'
    case 'pipe':
    case '|':
      return '|'
    default:
      return ','
  }
}

export interface CsvTable {
  header: string[] | null
  rows: string[][]
}

export function parseCsv(text: string, delimiter: string, hasHeader = true): CsvTable {
  const clean = text.replace(/^\uFEFF/, '')
  const rows = parseDelimited(clean, delimiter)
  if (!hasHeader) return { header: null, rows }
  const header = rows.shift()?.map((cell) => cell.trim()) ?? null
  return { header, rows }
}

export function columnIndex(
  header: string[] | null,
  spec: string,
  fallback: number
): number {
  const value = spec.trim()
  if (!value) return fallback
  if (/^\d+$/.test(value)) return Number(value)
  const index = header?.findIndex((cell) => cell.toLowerCase() === value.toLowerCase()) ?? -1
  if (index >= 0) return index
  const partial = header?.findIndex((cell) => cell.toLowerCase().includes(value.toLowerCase())) ?? -1
  return partial >= 0 ? partial : fallback
}

export function parseCsvPoints(args: {
  body: string
  delimiter: string
  hasHeader: boolean
  dateColumn: string
  valueColumn: string
  dateFormat: DateFormat
  unit: string
  from: string
  to: string
}): PricePoint[] {
  const { header, rows } = parseCsv(args.body, args.delimiter, args.hasHeader)
  const dateIndex = columnIndex(header, args.dateColumn, 0)
  const valueIndex = columnIndex(header, args.valueColumn, 1)
  const points: PricePoint[] = []
  for (const row of rows) {
    const date = parseDateValue(row[dateIndex], args.dateFormat)
    const raw = toFiniteNumber(row[valueIndex])
    if (!date || raw === undefined || raw <= 0) continue
    if (date < args.from || date > args.to) continue
    points.push({ date, value: normalizeToUsdPerOunce(raw, args.unit) })
  }
  return normalizePoints(points)
}

export function rangeFilter(points: PricePoint[], from: string, to: string): PricePoint[] {
  return normalizePoints(points).filter((point) => point.date >= from && point.date <= to)
}

export function headersFromText(text: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {}
  if (!text) return headers
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const separator = trimmed.indexOf(':')
    if (separator <= 0) continue
    const key = trimmed.slice(0, separator).trim()
    const value = trimmed.slice(separator + 1).trim()
    if (key) headers[key] = value
  }
  return headers
}

export function applyUrlTokens(
  template: string,
  metal: Metal,
  from: string,
  to: string,
  metalCodes: Record<Metal, string>
): string {
  const fromUnix = Math.floor(Date.parse(`${from}T00:00:00.000Z`) / 1000)
  const toUnix = Math.floor(Date.parse(`${to}T23:59:59.000Z`) / 1000)
  return template
    .replaceAll('{metal}', metalCodes[metal])
    .replaceAll('{metalLower}', metal)
    .replaceAll('{from}', from)
    .replaceAll('{to}', to)
    .replaceAll('{fromUnix}', String(fromUnix))
    .replaceAll('{toUnix}', String(toUnix))
    .replaceAll('{today}', todayKey())
}

export function assertNotHtml(body: string): void {
  const start = body.trimStart().slice(0, 200).toLowerCase()
  if (start.startsWith('<!doctype') || start.startsWith('<html') || start.includes('just a moment')) {
    throw new Error('Die Quelle hat statt Daten eine HTML-Seite geliefert (Bot-Schutz oder Login nötig).')
  }
}

export function metalListFromOption(value: string | undefined): Metal[] | null {
  if (!value?.trim()) return null
  const valid = new Set<Metal>(['gold', 'silver', 'platinum'])
  const parts = value
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter((part): part is Metal => valid.has(part as Metal))
  return parts.length > 0 ? parts : null
}

export function dateWithin(value: string, from: string, to: string): boolean {
  return isIsoDate(value) && value >= from && value <= to
}
