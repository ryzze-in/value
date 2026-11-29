import { app } from 'electron'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getAdapter } from '../shared/sources/adapters'
import type { HttpRequestSpec } from '../shared/sources/types'
import { catalogItem } from '../shared/catalog'
import { goldDeReference, goldDeUrl, parseGoldDePage } from '../shared/retail'
import type {
  Currency,
  FetchWarning,
  FxPoint,
  FxRequestArgs,
  FxResult,
  HistoryRequestArgs,
  HistoryResult,
  Metal,
  PricePoint,
  PriceQuote,
  QuotesRequestArgs,
  QuotesResult,
  RetailQuote,
  RetailRequestArgs,
  RetailResult,
  SourceConfig,
  SourceTestArgs,
  SourceTestResult
} from '../shared/types'
import { normalizePoints, todayKey } from '../shared/valuation'

interface CacheEntry {
  fetchedAt: number
  body: string
}

const MAX_BODY_BYTES = 16 * 1024 * 1024
const QUOTE_TTL = 5 * 60 * 1000
const HISTORY_TTL = 45 * 60 * 1000
const FX_TTL = 12 * 60 * 60 * 1000

class MarketCache {
  private entries = new Map<string, CacheEntry>()
  private loaded = false
  private saveTimer: NodeJS.Timeout | null = null
  private readonly file: string

  constructor(userDataPath: string) {
    this.file = join(userDataPath, 'market-cache.json')
  }

  private async load(): Promise<void> {
    if (this.loaded) return
    this.loaded = true
    try {
      const raw = JSON.parse(await readFile(this.file, 'utf8')) as Record<string, CacheEntry>
      const now = Date.now()
      for (const [key, entry] of Object.entries(raw)) {
        if (
          entry &&
          typeof entry.fetchedAt === 'number' &&
          typeof entry.body === 'string' &&
          now - entry.fetchedAt < 30 * 24 * 60 * 60 * 1000
        ) {
          this.entries.set(key, entry)
        }
      }
    } catch {
      this.entries.clear()
    }
  }

  async get(key: string, ttl: number): Promise<string | undefined> {
    await this.load()
    const entry = this.entries.get(key)
    if (!entry) return undefined
    if (Date.now() - entry.fetchedAt > ttl) {
      this.entries.delete(key)
      return undefined
    }
    return entry.body
  }

  async set(key: string, body: string): Promise<void> {
    await this.load()
    this.entries.set(key, { fetchedAt: Date.now(), body })
    this.prune()
    this.scheduleSave()
  }

  private prune(): void {
    if (this.entries.size <= 400) return
    const oldest = [...this.entries.entries()]
      .sort((a, b) => a[1].fetchedAt - b[1].fetchedAt)
      .slice(0, this.entries.size - 400)
    for (const [key] of oldest) this.entries.delete(key)
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      void this.persist()
    }, 800)
  }

  private async persist(): Promise<void> {
    try {
      await mkdir(app.getPath('userData'), { recursive: true })
      const data = JSON.stringify(Object.fromEntries(this.entries))
      const tmp = `${this.file}.${process.pid}.tmp`
      await writeFile(tmp, data, 'utf8')
      await rename(tmp, this.file)
    } catch {
      // Cache failures must never break the app.
    }
  }
}

let cache: MarketCache | null = null

function getCache(): MarketCache {
  if (!cache) cache = new MarketCache(app.getPath('userData'))
  return cache
}

const inFlight = new Map<string, Promise<string>>()

function cacheKey(spec: HttpRequestSpec): string {
  return createHash('sha1')
    .update(spec.url)
    .update('\n')
    .update(JSON.stringify(spec.headers))
    .digest('hex')
}

async function fetchText(spec: HttpRequestSpec): Promise<string> {
  const response = await fetch(spec.url, {
    headers: spec.headers,
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000)
  })
  if (!response.ok) {
    const body = await response.text().catch(() => '')
    const hint = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160)
    throw new Error(`HTTP ${response.status}${hint ? ` – ${hint}` : ''}`)
  }
  const length = Number(response.headers.get('content-length') ?? 0)
  if (length > MAX_BODY_BYTES) throw new Error('Antwort ist zu groß.')
  const body = await response.text()
  if (body.length > MAX_BODY_BYTES) throw new Error('Antwort ist zu groß.')
  return body
}

async function fetchCached(
  spec: HttpRequestSpec,
  ttl: number,
  fresh = false
): Promise<string> {
  const key = cacheKey(spec)
  if (!fresh) {
    const cached = await getCache().get(key, ttl)
    if (cached !== undefined) return cached
  }
  const running = inFlight.get(key)
  if (running) return running
  const promise = fetchText(spec)
    .then(async (body) => {
      await getCache().set(key, body)
      return body
    })
    .finally(() => {
      inFlight.delete(key)
    })
  inFlight.set(key, promise)
  return promise
}

function sortedSources(sources: SourceConfig[]): SourceConfig[] {
  return [...sources].filter((source) => source.enabled).sort((a, b) => a.priority - b.priority)
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === 'TimeoutError') return 'Zeitüberschreitung bei der Abfrage.'
    return error.message
  }
  return String(error)
}

function warningFor(source: SourceConfig, metal: Metal | undefined, error: unknown): FetchWarning {
  return {
    sourceId: source.id,
    ...(metal ? { metal } : {}),
    message: `${source.name}: ${errorMessage(error)}`
  }
}

export async function fetchQuotes(args: QuotesRequestArgs): Promise<QuotesResult> {
  const warnings: FetchWarning[] = []
  const quotes: QuotesResult['quotes'] = {}
  const sources = sortedSources(args.sources)

  for (const metal of args.metals) {
    let found = false
    for (const source of sources) {
      const adapter = getAdapter(source.adapter)
      if (!adapter.supportsCurrent || !adapter.metals.includes(metal)) continue
      let spec: HttpRequestSpec | null = null
      try {
        spec = adapter.buildCurrent(source, metal)
      } catch (error) {
        warnings.push(warningFor(source, metal, error))
        continue
      }
      if (!spec) continue
      try {
        const body = await fetchCached(spec, QUOTE_TTL)
        const parsed = adapter.parseCurrent(source, metal, body)
        if (!Number.isFinite(parsed.priceUsdOz) || parsed.priceUsdOz <= 0) {
          throw new Error('Ungültiger Preis in der Antwort.')
        }
        quotes[metal] = {
          metal,
          priceUsdOz: parsed.priceUsdOz,
          ...(parsed.previousCloseUsdOz !== undefined
            ? { previousCloseUsdOz: parsed.previousCloseUsdOz }
            : {}),
          date: parsed.date,
          sourceId: source.id,
          sourceName: source.name,
          fetchedAt: new Date().toISOString()
        }
        found = true
        break
      } catch (error) {
        warnings.push(warningFor(source, metal, error))
      }
    }
    if (!found) {
      warnings.push({ metal, message: `Für ${metal} liefert keine aktivierte Quelle einen Kurs.` })
    }
  }

  return { quotes, warnings }
}

export async function fetchHistory(args: HistoryRequestArgs): Promise<HistoryResult> {
  const warnings: FetchWarning[] = []
  const sources = sortedSources(args.sources)
  const ttl = args.to >= todayKey() ? HISTORY_TTL : 7 * 24 * 60 * 60 * 1000

  for (const source of sources) {
    const adapter = getAdapter(source.adapter)
    if (!adapter.supportsHistory || !adapter.metals.includes(args.metal)) continue
    let spec: HttpRequestSpec | null = null
    try {
      spec = adapter.buildHistory(source, args.metal, args.from, args.to)
    } catch (error) {
      warnings.push(warningFor(source, args.metal, error))
      continue
    }
    if (!spec) continue
    try {
      const body = await fetchCached(spec, ttl)
      const points = adapter.parseHistory(source, args.metal, body, args.from, args.to)
      if (points.length === 0) throw new Error('Keine Kursdaten im Zeitraum.')
      const sorted: PricePoint[] = normalizePoints(points)
      return {
        series: {
          metal: args.metal,
          points: sorted,
          sourceId: source.id,
          sourceName: source.name
        },
        warnings
      }
    } catch (error) {
      warnings.push(warningFor(source, args.metal, error))
    }
  }

  return { series: null, warnings }
}

interface FrankfurterResponse {
  base?: string
  date?: string
  start_date?: string
  end_date?: string
  rates?: Record<string, number | Record<string, number>>
}

export async function fetchFx(args: FxRequestArgs): Promise<FxResult> {
  const wanted = [...new Set(args.currencies.filter((currency) => currency !== 'USD'))]
  const warnings: FetchWarning[] = []
  const series: FxResult['series'] = {}
  if (wanted.length === 0) return { series, warnings }

  let from = args.from < '1999-01-04' ? '1999-01-04' : args.from
  const to = args.to
  if (from >= to) {
    from = new Date(Date.parse(`${to}T12:00:00.000Z`) - 7 * 86_400_000)
      .toISOString()
      .slice(0, 10)
  }

  const url =
    `https://api.frankfurter.dev/v1/${from}..${to}` +
    `?base=USD&symbols=${encodeURIComponent(wanted.join(','))}`
  const spec: HttpRequestSpec = {
    url,
    headers: {
      Accept: 'application/json',
      'User-Agent': 'value/0.2 (private portfolio app)'
    }
  }

  let payload: FrankfurterResponse
  try {
    const body = await fetchCached(spec, FX_TTL)
    payload = JSON.parse(body) as FrankfurterResponse
  } catch (error) {
    warnings.push({ message: `Wechselkurse (ECB/Frankfurter): ${errorMessage(error)}` })
    return { series, warnings }
  }

  const rates = payload.rates
  if (!rates) {
    warnings.push({ message: 'Wechselkurs-Antwort enthält keine Kurse.' })
    return { series, warnings }
  }

  const dateKeyed = Object.values(rates).some((value) => typeof value === 'object')
  for (const currency of wanted) {
    const points: FxPoint[] = []
    if (dateKeyed) {
      for (const [date, value] of Object.entries(rates)) {
        if (typeof value !== 'object' || value === null) continue
        const rate = value[currency]
        if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
          points.push({ date, value: rate })
        }
      }
    } else {
      const rate = rates[currency]
      if (typeof rate === 'number' && Number.isFinite(rate) && rate > 0) {
        points.push({ date: payload.date ?? to, value: rate })
      }
    }
    if (points.length === 0) {
      warnings.push({ message: `Kein Wechselkurs für ${currency} verfügbar.` })
      continue
    }
    series[currency] = {
      currency,
      points: normalizePoints(points)
    }
  }

  return { series, warnings }
}

const RETAIL_TTL = 20 * 60 * 1000

export async function fetchRetailQuotes(args: RetailRequestArgs): Promise<RetailResult> {
  const ids = [...new Set(args.catalogIds)].filter((id) => goldDeReference(id) !== undefined)
  const quotes: Record<string, RetailQuote> = {}
  const warnings: FetchWarning[] = []
  const queue = [...ids]

  async function worker(): Promise<void> {
    while (queue.length > 0) {
      const catalogId = queue.shift()
      if (!catalogId) break
      const reference = goldDeReference(catalogId)
      if (!reference) continue
      try {
        const spec: HttpRequestSpec = {
          url: goldDeUrl(reference),
          headers: {
            Accept: 'text/html,application/xhtml+xml',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 value/0.2',
            Referer: 'https://www.gold.de/'
          }
        }
        const body = await fetchCached(spec, RETAIL_TTL)
        const parsed = parseGoldDePage(body, reference.unit)
        quotes[catalogId] = {
          catalogId,
          ask: parsed.ask,
          ...(parsed.bid !== undefined ? { bid: parsed.bid } : {}),
          currency: 'EUR',
          ...(parsed.date ? { date: parsed.date } : {}),
          sourceName: 'GOLD.DE',
          url: reference.url,
          fetchedAt: new Date().toISOString()
        }
      } catch (error) {
        warnings.push({
          catalogId,
          sourceId: 'goldde-retail',
          message: `GOLD.DE (${catalogItem(catalogId)?.name ?? catalogId}): ${errorMessage(error)}`
        })
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(4, Math.max(1, ids.length)) }, () => worker())
  )
  return { quotes, warnings }
}

export async function testSource(args: SourceTestArgs): Promise<SourceTestResult> {
  const started = Date.now()
  const adapter = getAdapter(args.source.adapter)
  const metal = args.metal
  if (!adapter.metals.includes(metal)) {
    return { ok: false, message: `Diese Quelle unterstützt ${metal} nicht.` }
  }

  if (adapter.supportsCurrent) {
    const spec = adapter.buildCurrent(args.source, metal)
    if (spec) {
      try {
        const body = await fetchCached(spec, 0, true)
        const quote = adapter.parseCurrent(args.source, metal, body)
        return {
          ok: true,
          message: `Aktueller Kurs von ${args.source.name} geladen.`,
          priceUsdOz: quote.priceUsdOz,
          date: quote.date,
          kind: 'current',
          elapsedMs: Date.now() - started
        }
      } catch (error) {
        if (!adapter.supportsHistory) {
          return { ok: false, message: errorMessage(error), elapsedMs: Date.now() - started }
        }
      }
    }
  }

  if (adapter.supportsHistory) {
    const to = todayKey()
    const from = new Date(Date.parse(`${to}T12:00:00.000Z`) - 30 * 86_400_000)
      .toISOString()
      .slice(0, 10)
    const spec = adapter.buildHistory(args.source, metal, from, to)
    if (spec) {
      try {
        const body = await fetchCached(spec, 0, true)
        const points = adapter.parseHistory(args.source, metal, body, from, to)
        const last = points[points.length - 1]
        if (!last) return { ok: false, message: 'Keine Kursdaten erhalten.' }
        return {
          ok: true,
          message: `Historie von ${args.source.name} geladen (${points.length} Kurse).`,
          priceUsdOz: last.value,
          date: last.date,
          kind: 'history',
          elapsedMs: Date.now() - started
        }
      } catch (error) {
        return { ok: false, message: errorMessage(error), elapsedMs: Date.now() - started }
      }
    }
  }

  return {
    ok: false,
    message: 'Für diese Quelle ist keine passende URL konfiguriert.',
    elapsedMs: Date.now() - started
  }
}
