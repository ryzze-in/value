import { z } from 'zod'
import {
  CURRENCIES,
  ITEM_KINDS,
  LANGUAGES,
  METALS,
  OVERVIEW_RANGES,
  SOURCE_ADAPTERS,
  THEMES,
  type AppData,
  type SourceConfig
} from './types'
import { DEFAULT_UPDATE_FEED_URL } from './update'

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum muss YYYY-MM-DD entsprechen')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  }, 'Ungültiges Kalenderdatum')

const isoDateTime = z
  .string()
  .min(1)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Ungültiger Zeitstempel')

const currencySchema = z.enum(CURRENCIES)
const metalSchema = z.enum(METALS)

export const SourceConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  adapter: z.enum(SOURCE_ADAPTERS),
  enabled: z.boolean(),
  priority: z.number().int().min(0).max(10000),
  options: z.record(z.string(), z.string())
})

export const PurchaseSchema = z.object({
  date: isoDate,
  total: z.number().finite().min(0),
  currency: currencySchema
})

export const SaleSchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  name: z.string().min(1).max(200),
  kind: z.enum(ITEM_KINDS),
  metal: metalSchema,
  catalogId: z.string().optional(),
  quantity: z.number().finite().positive(),
  fineWeightG: z.number().finite().positive(),
  proceeds: z.number().finite().min(0),
  currency: currencySchema,
  priceMode: z.enum(['melt', 'ask', 'bid']),
  createdAt: isoDateTime
})

export const HoldingSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(200),
  kind: z.enum(ITEM_KINDS),
  metal: metalSchema,
  catalogId: z.string().optional(),
  quantity: z.number().finite().positive(),
  fineWeightG: z.number().finite().positive(),
  purity: z.number().finite().gt(0).max(1),
  premiumPct: z.number().finite().min(-100).max(1000),
  priceMode: z.enum(['melt', 'ask', 'bid']).optional(),
  purchase: PurchaseSchema.optional(),
  note: z.string().max(2000).optional(),
  addedAt: isoDateTime
})

export const SettingsSchema = z.object({
  currency: currencySchema,
  theme: z.enum(THEMES),
  language: z.enum(LANGUAGES).default('en'),
  refreshMinutes: z.number().int().min(0).max(1440),
  retailEnabled: z.boolean().default(true),
  visibleMetals: z.array(metalSchema).min(1).default([...METALS]),
  overviewRange: z.enum(OVERVIEW_RANGES).default('3M'),
  updateCheckHours: z.number().int().min(0).max(8760).default(24),
  updateFeedUrl: z.string().trim().max(1000).default(DEFAULT_UPDATE_FEED_URL),
  sources: z.array(SourceConfigSchema).max(50)
})

export const AppDataSchema = z.object({
  schemaVersion: z.literal(1),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  settings: SettingsSchema,
  holdings: z.array(HoldingSchema).max(5000),
  sales: z.array(SaleSchema).max(5000).default([])
})

export function parseAppData(input: unknown): AppData {
  const result = AppDataSchema.safeParse(input)
  if (!result.success) {
    throw new Error(`Ungültige Portfoliodaten: ${z.prettifyError(result.error)}`)
  }
  return result.data as AppData
}

export function ensureUniqueSourceIds(sources: SourceConfig[]): SourceConfig[] {
  const seen = new Set<string>()
  const result: SourceConfig[] = []
  for (const source of sources) {
    let id = source.id
    let suffix = 2
    while (seen.has(id)) {
      id = `${source.id}-${suffix++}`
    }
    seen.add(id)
    result.push({ ...source, id })
  }
  return result
}
