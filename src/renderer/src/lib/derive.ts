import type { AppData, Currency, Holding, Metal, OverviewRange, PriceQuote } from '@shared/types'
import { TROY_OUNCE_GRAMS } from '@shared/types'
import {
  activityStartDate,
  addDaysKey,
  computeHistory,
  computeSummary,
  downsample,
  fxRateAt,
  todayKey,
  type FxSeriesMap,
  type HistoryPoint,
  type HoldingValuation,
  type PortfolioSummary,
  valuateHolding
} from '@shared/valuation'
import type { MarketState } from '../store'

export function deriveSummary(data: AppData, market: MarketState): PortfolioSummary {
  return computeSummary({
    holdings: data.holdings,
    quotes: market.quotes,
    prices: market.history,
    fx: market.fx,
    displayCurrency: data.settings.currency,
    date: todayKey(),
    retail: data.settings.retailEnabled ? market.retail : {}
  })
}

export function deriveValuations(data: AppData, market: MarketState): HoldingValuation[] {
  const today = todayKey()
  return data.holdings
    .map((holding) =>
      valuateHolding(
        holding,
        today,
        data.settings.currency,
        market.history,
        market.fx,
        market.quotes,
        data.settings.retailEnabled ? market.retail : {}
      )
    )
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
}

export type HistoryRange = '1M' | '6M' | '1Y' | '5Y' | 'MAX'

export function historyRangeStart(
  range: HistoryRange,
  holdings: Holding[],
  today = todayKey()
): string {
  switch (range) {
    case '1M':
      return addDaysKey(today, -31)
    case '6M':
      return addDaysKey(today, -183)
    case '1Y':
      return addDaysKey(today, -365)
    case '5Y':
      return addDaysKey(today, -1826)
    case 'MAX':
      return activityStartDate(holdings) ?? addDaysKey(today, -3650)
  }
}

export function overviewRangeStart(
  range: OverviewRange,
  holdings: Holding[],
  today = todayKey()
): string {
  switch (range) {
    case '1M':
      return addDaysKey(today, -31)
    case '3M':
      return addDaysKey(today, -92)
    case '6M':
      return addDaysKey(today, -183)
    case '1Y':
      return addDaysKey(today, -365)
    case '5Y':
      return addDaysKey(today, -1826)
    case 'MAX':
      return activityStartDate(holdings) ?? addDaysKey(today, -3650)
  }
}

export function deriveHistory(
  data: AppData,
  market: MarketState,
  from: string,
  to = todayKey()
): HistoryPoint[] {
  return computeHistory({
    holdings: data.holdings,
    prices: market.history,
    fx: market.fx,
    displayCurrency: data.settings.currency,
    from,
    to,
    quotes: market.quotes,
    retail: data.settings.retailEnabled ? market.retail : {},
    includeInvested: true
  })
}

export interface DisplayMetalPrice {
  perOz: number
  perGram: number
  previousPerOz?: number
  changePct?: number
  changeAbs?: number
  currency: Currency
}

export function displayMetalPrice(
  quote: PriceQuote | undefined,
  currency: Currency,
  fx: FxSeriesMap,
  date = todayKey()
): DisplayMetalPrice | undefined {
  if (!quote) return undefined
  const rate = fxRateAt(currency, date, fx)
  if (rate === undefined) return undefined
  const perOz = quote.priceUsdOz * rate
  const previous = quote.previousCloseUsdOz !== undefined ? quote.previousCloseUsdOz * rate : undefined
  return {
    perOz,
    perGram: perOz / TROY_OUNCE_GRAMS,
    ...(previous !== undefined ? { previousPerOz: previous } : {}),
    ...(previous !== undefined && previous > 0
      ? { changePct: (perOz / previous - 1) * 100, changeAbs: perOz - previous }
      : {}),
    currency
  }
}

export function sparklinePoints(
  market: MarketState,
  metal: Metal,
  days = 90
): Array<{ date: string; value: number }> {
  const points = market.history[metal]
  if (!points) return []
  const cutoff = addDaysKey(todayKey(), -days)
  const filtered = points.filter((point) => point.date >= cutoff)
  return downsample(filtered, 60)
}

export function metalSourceLabel(market: MarketState, metal: Metal): string | undefined {
  return market.historySources[metal]?.name ?? market.quotes[metal]?.sourceName
}
