import {
  TROY_OUNCE_GRAMS,
  METALS,
  type Currency,
  type FxPoint,
  type Holding,
  type Metal,
  type PricePoint,
  type PriceQuote,
  type RetailQuote
} from './types'

export type PriceSeriesMap = Partial<Record<Metal, PricePoint[]>>
export type FxSeriesMap = Partial<Record<Currency, FxPoint[]>>
export type QuoteMap = Partial<Record<Metal, PriceQuote>>
export type RetailQuoteMap = Record<string, RetailQuote>

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function dateKeyOf(value: string | Date): string {
  if (typeof value === 'string') {
    return isIsoDate(value) ? value : value.slice(0, 10)
  }
  return value.toISOString().slice(0, 10)
}

export function todayKey(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDaysKey(date: string, days: number): string {
  const parsed = new Date(`${date}T12:00:00.000Z`)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

export function daysBetween(a: string, b: string): number {
  const from = Date.parse(`${a}T00:00:00.000Z`)
  const to = Date.parse(`${b}T00:00:00.000Z`)
  return Math.round((to - from) / 86_400_000)
}

export function earliestDate(...dates: Array<string | undefined>): string | undefined {
  const valid = dates.filter((value): value is string => Boolean(value)).sort()
  return valid[0]
}

export function normalizePoints<T extends { date: string; value: number }>(points: T[]): T[] {
  const byDate = new Map<string, T>()
  for (const point of points) {
    if (!isIsoDate(point.date) || !Number.isFinite(point.value) || point.value <= 0) continue
    byDate.set(point.date, point)
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

/** Last known value on or before `date`. */
export function valueAt(
  points: Array<{ date: string; value: number }> | undefined,
  date: string
): number | undefined {
  if (!points || points.length === 0) return undefined
  let low = 0
  let high = points.length - 1
  let found: number | undefined
  while (low <= high) {
    const mid = (low + high) >> 1
    const point = points[mid]
    if (!point) break
    if (point.date <= date) {
      found = point.value
      low = mid + 1
    } else {
      high = mid - 1
    }
  }
  return found
}

export function pointAt(
  points: Array<{ date: string; value: number }> | undefined,
  date: string
): { date: string; value: number } | undefined {
  if (!points || points.length === 0) return undefined
  let low = 0
  let high = points.length - 1
  let found: { date: string; value: number } | undefined
  while (low <= high) {
    const mid = (low + high) >> 1
    const point = points[mid]
    if (!point) break
    if (point.date <= date) {
      found = point
      low = mid + 1
    } else {
      high = mid - 1
    }
  }
  return found
}

export function latestPoint(
  points: Array<{ date: string; value: number }> | undefined
): { date: string; value: number } | undefined {
  return points?.[points.length - 1]
}

export function previousPoint(
  points: Array<{ date: string; value: number }> | undefined
): { date: string; value: number } | undefined {
  return points && points.length > 1 ? points[points.length - 2] : undefined
}

/** Units of `currency` per USD on the given date. USD is always 1. */
export function fxRateAt(
  currency: Currency,
  date: string,
  fx: FxSeriesMap
): number | undefined {
  if (currency === 'USD') return 1
  return valueAt(fx[currency], date)
}

export function convertCurrency(
  amount: number,
  from: Currency,
  to: Currency,
  date: string,
  fx: FxSeriesMap
): number | undefined {
  if (from === to) return amount
  const fromRate = fxRateAt(from, date, fx)
  const toRate = fxRateAt(to, date, fx)
  if (fromRate === undefined || toRate === undefined || fromRate <= 0) return undefined
  return (amount / fromRate) * toRate
}

/** Converts a EUR amount into the display currency using ECB rates. */
export function eurToCurrency(
  amount: number,
  displayCurrency: Currency,
  date: string,
  fx: FxSeriesMap
): number | undefined {
  if (displayCurrency === 'EUR') return amount
  const eurRate = fxRateAt('EUR', date, fx)
  const displayRate = fxRateAt(displayCurrency, date, fx)
  if (eurRate === undefined || displayRate === undefined || eurRate <= 0) return undefined
  return (amount / eurRate) * displayRate
}

export function retailQuoteForHolding(
  holding: Holding,
  retail: RetailQuoteMap | undefined
): RetailQuote | undefined {
  if (!holding.catalogId || !retail) return undefined
  return retail[holding.catalogId]
}

export function retailUnitPriceEur(
  holding: Holding,
  quote: RetailQuote | undefined
): number | undefined {
  if (!quote) return undefined
  if (holding.priceMode === 'bid') return quote.bid
  return quote.ask
}

export function retailValueFactor(
  holding: Holding,
  quote: RetailQuote | undefined,
  date: string,
  displayCurrency: Currency,
  priceUsdOz: number | undefined,
  fx: FxSeriesMap
): number | undefined {
  const unitPrice = retailUnitPriceEur(holding, quote)
  if (unitPrice === undefined || priceUsdOz === undefined) return undefined
  const displayRate = fxRateAt(displayCurrency, date, fx)
  const retailDisplay = eurToCurrency(unitPrice, displayCurrency, date, fx)
  if (displayRate === undefined || retailDisplay === undefined || displayRate <= 0) return undefined
  const baseMelt = (holding.fineWeightG / TROY_OUNCE_GRAMS) * priceUsdOz * displayRate
  if (baseMelt <= 0) return undefined
  const factor = retailDisplay / baseMelt
  return Number.isFinite(factor) && factor > 0 ? factor : undefined
}

export function metalPriceUsdOzAt(
  metal: Metal,
  date: string,
  prices: PriceSeriesMap,
  quotes?: QuoteMap
): number | undefined {
  const quote = quotes?.[metal]
  if (quote && quote.date <= date) return quote.priceUsdOz
  return valueAt(prices[metal], date)
}

export function meltValueUsd(holding: Holding, priceUsdOz: number): number {
  return (
    holding.quantity *
    (holding.fineWeightG / TROY_OUNCE_GRAMS) *
    priceUsdOz *
    (1 + holding.premiumPct / 100)
  )
}

export function holdingValueOn(
  holding: Holding,
  date: string,
  displayCurrency: Currency,
  prices: PriceSeriesMap,
  fx: FxSeriesMap,
  quotes?: QuoteMap
): number | undefined {
  const price = metalPriceUsdOzAt(holding.metal, date, prices, quotes)
  if (price === undefined) return undefined
  const rate = fxRateAt(displayCurrency, date, fx)
  if (rate === undefined) return undefined
  return meltValueUsd(holding, price) * rate
}

export function holdingStartDate(holding: Holding): string {
  return holding.purchase?.date ?? dateKeyOf(holding.addedAt)
}

export function purchaseCostIn(
  holding: Holding,
  displayCurrency: Currency,
  fx: FxSeriesMap
): number | undefined {
  if (!holding.purchase) return undefined
  return convertCurrency(
    holding.purchase.total,
    holding.purchase.currency,
    displayCurrency,
    holding.purchase.date,
    fx
  )
}

export interface HoldingValuation {
  holding: Holding
  value: number | undefined
  cost: number | undefined
  gain: number | undefined
  gainPct: number | undefined
  priceUsdOz: number | undefined
  fineWeightTotal: number
  retailAsk?: number
  retailBid?: number
  retailAskDisplay?: number
  retailBidDisplay?: number
  /** Multiplier applied to the melt value for retail-based valuation. */
  valueFactor: number
  valueSource: 'melt' | 'ask' | 'bid'
}

export function valuateHolding(
  holding: Holding,
  date: string,
  displayCurrency: Currency,
  prices: PriceSeriesMap,
  fx: FxSeriesMap,
  quotes?: QuoteMap,
  retail?: RetailQuoteMap
): HoldingValuation {
  const priceUsdOz = metalPriceUsdOzAt(holding.metal, date, prices, quotes)
  const quote = retailQuoteForHolding(holding, retail)
  const displayRate = fxRateAt(displayCurrency, date, fx)
  const baseMelt =
    priceUsdOz !== undefined && displayRate !== undefined
      ? holding.quantity *
        (holding.fineWeightG / TROY_OUNCE_GRAMS) *
        priceUsdOz *
        displayRate
      : undefined
  const wantsRetail = holding.priceMode !== 'melt'
  const unitPrice = wantsRetail ? retailUnitPriceEur(holding, quote) : undefined
  const retailValue =
    unitPrice !== undefined
      ? (() => {
          const converted = eurToCurrency(unitPrice, displayCurrency, date, fx)
          return converted === undefined ? undefined : holding.quantity * converted
        })()
      : undefined
  const factor =
    baseMelt !== undefined && baseMelt > 0 && retailValue !== undefined
      ? retailValue / baseMelt
      : 1
  const meltValue =
    priceUsdOz === undefined
      ? undefined
      : holdingValueOn(holding, date, displayCurrency, prices, fx, quotes)
  const value =
    wantsRetail && retailValue !== undefined ? retailValue : meltValue
  const cost = purchaseCostIn(holding, displayCurrency, fx)
  const gain = value !== undefined && cost !== undefined ? value - cost : undefined
  const askDisplay =
    quote !== undefined
      ? eurToCurrency(quote.ask, displayCurrency, date, fx)
      : undefined
  const bidDisplay =
    quote?.bid !== undefined
      ? eurToCurrency(quote.bid, displayCurrency, date, fx)
      : undefined
  return {
    holding,
    value,
    cost,
    gain,
    gainPct: gain !== undefined && cost ? (gain / cost) * 100 : undefined,
    priceUsdOz,
    fineWeightTotal: holding.quantity * holding.fineWeightG,
    ...(quote ? { retailAsk: quote.ask, ...(quote.bid !== undefined ? { retailBid: quote.bid } : {}) } : {}),
    ...(askDisplay !== undefined ? { retailAskDisplay: askDisplay } : {}),
    ...(bidDisplay !== undefined ? { retailBidDisplay: bidDisplay } : {}),
    valueFactor: factor,
    valueSource:
      wantsRetail && retailValue !== undefined
        ? holding.priceMode === 'bid'
          ? 'bid'
          : 'ask'
        : 'melt'
  }
}

export interface MetalAllocation {
  metal: Metal
  value: number
  grams: number
  pct: number
}

export interface PortfolioSummary {
  currentValue: number
  invested: number
  investedCount: number
  totalCount: number
  gain: number | undefined
  gainPct: number | undefined
  dayChange: number | undefined
  dayChangePct: number | undefined
  allocations: MetalAllocation[]
  fineWeightByMetal: Record<Metal, number>
  fineWeightTotal: number
  itemCount: number
  quoteCurrency: Currency
  date: string
}

export function computeSummary(args: {
  holdings: Holding[]
  quotes: QuoteMap
  prices: PriceSeriesMap
  fx: FxSeriesMap
  displayCurrency: Currency
  date: string
  retail?: RetailQuoteMap
}): PortfolioSummary {
  const { holdings, quotes, prices, fx, displayCurrency, date, retail } = args
  const allocations = new Map<Metal, { value: number; grams: number }>()
  for (const metal of METALS) allocations.set(metal, { value: 0, grams: 0 })
  const fineWeightByMetal = Object.fromEntries(METALS.map((metal) => [metal, 0])) as Record<
    Metal,
    number
  >

  let currentValue = 0
  let invested = 0
  let investedCount = 0
  let gain = 0
  let gainKnown = true
  let dayChange = 0
  let dayChangeKnown = holdings.length > 0
  let totalForDayChange = 0

  for (const holding of holdings) {
    const valuation = valuateHolding(
      holding,
      date,
      displayCurrency,
      prices,
      fx,
      quotes,
      retail
    )
    fineWeightByMetal[holding.metal] += valuation.fineWeightTotal
    if (valuation.value !== undefined) {
      currentValue += valuation.value
      const bucket = allocations.get(holding.metal)
      if (bucket) {
        bucket.value += valuation.value
        bucket.grams += valuation.fineWeightTotal
      }
    }
    if (valuation.cost !== undefined) {
      invested += valuation.cost
      investedCount += 1
      if (valuation.gain !== undefined) gain += valuation.gain
      else gainKnown = false
    } else if (holding.purchase) {
      gainKnown = false
    }

    const quote = quotes[holding.metal]
    const previousClose =
      quote?.previousCloseUsdOz ??
      (quote
        ? valueAt(prices[holding.metal], addDaysKey(quote.date, -1))
        : previousPoint(prices[holding.metal])?.value)
    if (
      quote &&
      previousClose !== undefined &&
      valuation.priceUsdOz !== undefined &&
      valuation.value !== undefined
    ) {
      const rate = fxRateAt(displayCurrency, date, fx)
      if (rate !== undefined) {
        const premiumFactor =
          valuation.valueSource === 'melt' ? 1 + holding.premiumPct / 100 : 1
        const delta =
          holding.quantity *
          (holding.fineWeightG / TROY_OUNCE_GRAMS) *
          (valuation.priceUsdOz - previousClose) *
          premiumFactor *
          rate *
          valuation.valueFactor
        dayChange += delta
        totalForDayChange += valuation.value
      } else {
        dayChangeKnown = false
      }
    } else {
      dayChangeKnown = false
    }
  }

  const fineWeightTotal = METALS.reduce((sum, metal) => sum + fineWeightByMetal[metal], 0)
  const allocationList: MetalAllocation[] = METALS.map((metal) => {
    const bucket = allocations.get(metal) ?? { value: 0, grams: 0 }
    return {
      metal,
      value: bucket.value,
      grams: bucket.grams,
      pct: currentValue > 0 ? (bucket.value / currentValue) * 100 : 0
    }
  }).filter((entry) => entry.value > 0)

  const knownGain = gainKnown && investedCount > 0 ? gain : undefined

  return {
    currentValue,
    invested,
    investedCount,
    totalCount: holdings.length,
    gain: knownGain,
    gainPct:
      knownGain !== undefined && invested > 0 ? (knownGain / invested) * 100 : undefined,
    dayChange: dayChangeKnown && totalForDayChange > 0 ? dayChange : undefined,
    dayChangePct:
      dayChangeKnown && totalForDayChange > 0
        ? (dayChange / (totalForDayChange - dayChange)) * 100
        : undefined,
    allocations: allocationList,
    fineWeightByMetal,
    fineWeightTotal,
    itemCount: holdings.length,
    quoteCurrency: displayCurrency,
    date
  }
}

export interface HistoryPoint {
  date: string
  value: number
  invested?: number
}

export function computeHistory(args: {
  holdings: Holding[]
  prices: PriceSeriesMap
  fx: FxSeriesMap
  displayCurrency: Currency
  from: string
  to: string
  quotes?: QuoteMap
  retail?: RetailQuoteMap
  includeInvested?: boolean
}): HistoryPoint[] {
  const { holdings, prices, fx, displayCurrency, from, to, quotes, retail, includeInvested } = args
  if (holdings.length === 0) return []

  const retailFactors = new Map<string, number>()
  for (const holding of holdings) {
    if (holding.priceMode === 'melt') continue
    const quote = retailQuoteForHolding(holding, retail)
    if (!quote) continue
    const referencePrice = metalPriceUsdOzAt(holding.metal, to, prices, quotes)
    const factor = retailValueFactor(
      holding,
      quote,
      to,
      displayCurrency,
      referencePrice,
      fx
    )
    if (factor !== undefined) retailFactors.set(holding.id, factor)
  }

  const metals = new Set(holdings.map((holding) => holding.metal))
  const dates = new Set<string>()
  for (const metal of metals) {
    for (const point of prices[metal] ?? []) {
      if (point.date >= from && point.date <= to) dates.add(point.date)
    }
    const quote = quotes?.[metal]
    if (quote && quote.date >= from && quote.date <= to) dates.add(quote.date)
  }
  if (quotes && Object.keys(quotes).length > 0) {
    const quoteDates = Object.values(quotes)
      .map((quote) => quote?.date)
      .filter((date): date is string => Boolean(date))
      .sort()
    const latest = quoteDates[quoteDates.length - 1]
    if (latest && latest >= from && latest <= to) dates.add(latest)
  }

  const sortedDates = [...dates].sort()
  if (sortedDates.length === 0) return []

  const history: HistoryPoint[] = []

  for (const date of sortedDates) {
    const active = holdings.filter((holding) => holdingStartDate(holding) <= date)
    if (active.length === 0) continue

    let value = 0
    let valid = true
    for (const holding of active) {
      const price = metalPriceUsdOzAt(holding.metal, date, prices, quotes)
      const rate = fxRateAt(displayCurrency, date, fx)
      if (price === undefined || rate === undefined) {
        valid = false
        break
      }
      const base =
        holding.quantity *
        (holding.fineWeightG / TROY_OUNCE_GRAMS) *
        price *
        rate
      const factor = retailFactors.get(holding.id)
      if (factor !== undefined) {
        value += base * factor
      } else {
        value += base * (1 + holding.premiumPct / 100)
      }
    }
    if (!valid) continue

    let invested: number | undefined
    if (includeInvested) {
      invested = 0
      for (const holding of holdings) {
        if (!holding.purchase || holding.purchase.date > date) continue
        const cost = purchaseCostIn(holding, displayCurrency, fx)
        if (cost === undefined) {
          invested = undefined
          break
        }
        invested += cost
      }
    }

    history.push({ date, value, ...(invested !== undefined ? { invested } : {}) })
  }

  return history
}

export function downsample<T>(points: T[], maxPoints: number): T[] {
  if (points.length <= maxPoints || maxPoints < 3) return points
  const result: T[] = []
  const step = (points.length - 1) / (maxPoints - 1)
  for (let index = 0; index < maxPoints; index += 1) {
    const point = points[Math.round(index * step)]
    if (point !== undefined) result.push(point)
  }
  return result
}

export function seriesSince<T extends { date: string }>(points: T[], from: string): T[] {
  return points.filter((point) => point.date >= from)
}

export interface SeriesChange {
  first: number
  last: number
  changeAbs: number
  changePct: number
}

export function seriesChange(points: Array<{ value: number }>): SeriesChange | undefined {
  if (points.length < 2) return undefined
  const first = points[0]?.value
  const last = points[points.length - 1]?.value
  if (
    first === undefined ||
    last === undefined ||
    !Number.isFinite(first) ||
    !Number.isFinite(last) ||
    first <= 0
  ) {
    return undefined
  }
  return {
    first,
    last,
    changeAbs: last - first,
    changePct: (last / first - 1) * 100
  }
}

export function activityStartDate(holdings: Holding[]): string | undefined {
  return earliestDate(...holdings.map((holding) => holdingStartDate(holding)))
}

export function holdingGrams(holding: Holding): number {
  return holding.quantity * holding.fineWeightG
}

export function totalGramsByMetal(holdings: Holding[]): Record<Metal, number> {
  const result = Object.fromEntries(METALS.map((metal) => [metal, 0])) as Record<Metal, number>
  for (const holding of holdings) result[holding.metal] += holdingGrams(holding)
  return result
}
