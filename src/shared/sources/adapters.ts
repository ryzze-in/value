import { METALS, type Metal, type PricePoint } from '../types'
import { addDaysKey, normalizePoints, todayKey } from '../valuation'
import {
  COMMON_HEADERS,
  type AdapterDefinition,
  type AdapterOptionField,
  type HttpRequestSpec,
  type ParsedQuote
} from './types'
import {
  applyUrlTokens,
  assertNotHtml,
  dateWithin,
  delimiterFromName,
  getPath,
  headersFromText,
  metalListFromOption,
  normalizeToUsdPerOunce,
  parseCsvPoints,
  parseDateValue,
  toFiniteNumber,
  type DateFormat
} from './utils'

const METAL_CODES: Record<Metal, string> = { gold: 'XAU', silver: 'XAG', platinum: 'XPT' }

function opt(
  source: { options: Record<string, string> },
  key: string,
  fallback = ''
): string {
  const value = source.options[key]
  return value !== undefined && value.trim() !== '' ? value.trim() : fallback
}

function request(url: string, extraHeaders?: Record<string, string>): HttpRequestSpec {
  return { url, headers: { ...COMMON_HEADERS, ...(extraHeaders ?? {}) } }
}

function lastCloseFromYahoo(json: unknown): number | undefined {
  const closes = getPath(json, 'chart.result.0.indicators.quote.0.close')
  if (!Array.isArray(closes)) return undefined
  for (let index = closes.length - 1; index >= 0; index -= 1) {
    const value = toFiniteNumber(closes[index])
    if (value !== undefined) return value
  }
  return undefined
}

function previousCloseFromYahoo(json: unknown, quoteDate: string): number | undefined {
  const timestamps = getPath(json, 'chart.result.0.timestamp')
  const closes = getPath(json, 'chart.result.0.indicators.quote.0.close')
  if (!Array.isArray(timestamps) || !Array.isArray(closes)) return undefined
  const entries: Array<{ date: string; value: number }> = []
  for (let index = 0; index < timestamps.length; index += 1) {
    const timestamp = toFiniteNumber(timestamps[index])
    const close = toFiniteNumber(closes[index])
    if (timestamp === undefined || close === undefined) continue
    entries.push({
      date: new Date(timestamp * 1000).toISOString().slice(0, 10),
      value: close
    })
  }
  if (entries.length === 0) return undefined
  const last = entries[entries.length - 1]
  if (!last) return undefined
  if (last.date === quoteDate && entries.length > 1) {
    return entries[entries.length - 2]?.value
  }
  return last.value
}

const yahooFields: AdapterOptionField[] = [
  {
    key: 'symbolGold',
    label: 'Yahoo-Symbol Gold',
    placeholder: 'GC=F',
    help: 'Gold-Futures (COMEX). Alternativ ein eigenes Symbol eintragen.'
  },
  {
    key: 'symbolSilver',
    label: 'Yahoo-Symbol Silber',
    placeholder: 'SI=F',
    help: 'Silber-Futures (COMEX).'
  },
  {
    key: 'symbolPlatinum',
    label: 'Yahoo-Symbol Platin',
    placeholder: 'PL=F',
    help: 'Platin-Futures (NYMEX).'
  }
]

const yahoo: AdapterDefinition = {
  id: 'yahoo',
  name: 'Yahoo Finance',
  description:
    'Kostenlose Tageshistorie und aktuelle Kurse für Gold-, Silber- und Platin-Futures. Kein API-Schlüssel, inoffizielle Schnittstelle.',
  website: 'https://finance.yahoo.com/commodities',
  supportsCurrent: true,
  supportsHistory: true,
  metals: [...METALS],
  fields: yahooFields,
  buildCurrent(source, metal) {
    const symbol = opt(source, `symbol${capitalize(metal)}`, defaultYahooSymbol(metal))
    return request(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=5d&interval=1d&includePrePost=false`
    )
  },
  buildHistory(source, metal, from, to) {
    const symbol = opt(source, `symbol${capitalize(metal)}`, defaultYahooSymbol(metal))
    const fromUnix = Math.floor(Date.parse(`${from}T00:00:00.000Z`) / 1000)
    const toUnix = Math.floor(Date.parse(`${to}T23:59:59.000Z`) / 1000)
    return request(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?period1=${fromUnix}&period2=${toUnix}&interval=1d&includePrePost=false&events=div%2Csplit`
    )
  },
  parseCurrent(_source, _metal, body) {
    assertNotHtml(body)
    const json: unknown = JSON.parse(body)
    const result = getPath(json, 'chart.result.0')
    if (!result) {
      const description = getPath(json, 'chart.error.description', 'Unbekannter Yahoo-Fehler')
      throw new Error(String(description))
    }
    const price =
      toFiniteNumber(getPath(result, 'meta.regularMarketPrice')) ?? lastCloseFromYahoo(json)
    if (price === undefined) throw new Error('Yahoo liefert keinen aktuellen Preis.')
    const marketTime = toFiniteNumber(getPath(result, 'meta.regularMarketTime'))
    const date = marketTime
      ? new Date(marketTime * 1000).toISOString().slice(0, 10)
      : todayKey()
    const previous =
      previousCloseFromYahoo(json, date) ??
      toFiniteNumber(getPath(result, 'meta.chartPreviousClose')) ??
      toFiniteNumber(getPath(result, 'meta.previousClose'))
    return {
      priceUsdOz: price,
      date,
      ...(previous !== undefined ? { previousCloseUsdOz: previous } : {})
    }
  },
  parseHistory(_source, _metal, body, from, to) {
    assertNotHtml(body)
    const json: unknown = JSON.parse(body)
    const result = getPath(json, 'chart.result.0')
    if (!result) {
      const description = getPath(json, 'chart.error.description', 'Unbekannter Yahoo-Fehler')
      throw new Error(String(description))
    }
    const timestamps = getPath(result, 'timestamp')
    const closes = getPath(result, 'indicators.quote.0.close')
    if (!Array.isArray(timestamps) || !Array.isArray(closes)) {
      throw new Error('Yahoo-Antwort enthält keine Kursreihe.')
    }
    const points: PricePoint[] = []
    for (let index = 0; index < timestamps.length; index += 1) {
      const timestamp = toFiniteNumber(timestamps[index])
      const close = toFiniteNumber(closes[index])
      if (timestamp === undefined || close === undefined || close <= 0) continue
      const date = new Date(timestamp * 1000).toISOString().slice(0, 10)
      if (!dateWithin(date, from, to)) continue
      points.push({ date, value: close })
    }
    return normalizePoints(points)
  }
}

function capitalize(metal: Metal): string {
  return metal.charAt(0).toUpperCase() + metal.slice(1)
}

function defaultYahooSymbol(metal: Metal): string {
  return metal === 'gold' ? 'GC=F' : metal === 'silver' ? 'SI=F' : 'PL=F'
}

const goldApi: AdapterDefinition = {
  id: 'gold-api',
  name: 'Gold-API.com',
  description:
    'Kostenlose aktuelle Spotpreise für Gold, Silber und Platin, ohne API-Schlüssel. Liefert keine Historie.',
  website: 'https://gold-api.com',
  supportsCurrent: true,
  supportsHistory: false,
  metals: [...METALS],
  fields: [
    {
      key: 'baseUrl',
      label: 'Basis-URL',
      placeholder: 'https://api.gold-api.com',
      help: 'Nur ändern, wenn die API unter einer anderen Adresse erreichbar ist.'
    }
  ],
  buildCurrent(source, metal) {
    const base = opt(source, 'baseUrl', 'https://api.gold-api.com').replace(/\/+$/, '')
    return request(`${base}/price/${METAL_CODES[metal]}`)
  },
  buildHistory() {
    return null
  },
  parseCurrent(_source, _metal, body) {
    assertNotHtml(body)
    const json: unknown = JSON.parse(body)
    const price = toFiniteNumber(getPath(json, 'price'))
    if (price === undefined) throw new Error('Gold-API liefert keinen Preis.')
    const updatedAt = getPath(json, 'updatedAt')
    const date = parseDateValue(updatedAt, 'iso') ?? todayKey()
    return { priceUsdOz: price, date }
  },
  parseHistory() {
    return []
  }
}

const goldpriceOrg: AdapterDefinition = {
  id: 'goldprice-org',
  name: 'Goldprice.org',
  description:
    'Kostenlose aktuelle Gold- und Silberpreise in USD. Platin wird nicht unterstützt; als Fallback gedacht.',
  website: 'https://goldprice.org',
  supportsCurrent: true,
  supportsHistory: false,
  metals: ['gold', 'silver'],
  fields: [],
  buildCurrent() {
    return request('https://data-asg.goldprice.org/dbXRates/USD', {
      Referer: 'https://goldprice.org/',
      Origin: 'https://goldprice.org'
    })
  },
  buildHistory() {
    return null
  },
  parseCurrent(_source, metal, body) {
    assertNotHtml(body)
    const json: unknown = JSON.parse(body)
    const price = toFiniteNumber(getPath(json, 'items.0.xauPrice'))
    const silver = toFiniteNumber(getPath(json, 'items.0.xagPrice'))
    const value = metal === 'gold' ? price : metal === 'silver' ? silver : undefined
    if (value === undefined) throw new Error('Goldprice.org liefert für dieses Metall keinen Preis.')
    const previous =
      metal === 'gold'
        ? toFiniteNumber(getPath(json, 'items.0.xauClose'))
        : toFiniteNumber(getPath(json, 'items.0.xagClose'))
    const timestamp = toFiniteNumber(getPath(json, 'ts'))
    const date = timestamp
      ? new Date(timestamp > 10_000_000_000 ? timestamp : timestamp * 1000)
          .toISOString()
          .slice(0, 10)
      : todayKey()
    return {
      priceUsdOz: value,
      date,
      ...(previous !== undefined ? { previousCloseUsdOz: previous } : {})
    }
  },
  parseHistory() {
    return []
  }
}

function defaultStooqSymbol(metal: Metal): string {
  return metal === 'gold' ? 'xauusd' : metal === 'silver' ? 'xagusd' : 'xptusd'
}

const stooq: AdapterDefinition = {
  id: 'stooq',
  name: 'Stooq (CSV)',
  description:
    'Kostenlose Tageshistorie für Gold, Silber und Platin als CSV. Stooq schützt die Seite teilweise mit einer Cloudflare-Challenge; dann schlägt die Abfrage fehl.',
  website: 'https://stooq.com',
  supportsCurrent: true,
  supportsHistory: true,
  metals: [...METALS],
  fields: [
    {
      key: 'symbolGold',
      label: 'Stooq-Symbol Gold',
      placeholder: 'xauusd'
    },
    {
      key: 'symbolSilver',
      label: 'Stooq-Symbol Silber',
      placeholder: 'xagusd'
    },
    {
      key: 'symbolPlatinum',
      label: 'Stooq-Symbol Platin',
      placeholder: 'xptusd'
    }
  ],
  buildCurrent(source, metal) {
    return stooq.buildHistory(source, metal, addDaysKey(todayKey(), -10), todayKey())
  },
  buildHistory(source, metal, from, to) {
    const symbol = opt(source, `symbol${capitalize(metal)}`, defaultStooqSymbol(metal))
    const fromStamp = from.replaceAll('-', '')
    const toStamp = to.replaceAll('-', '')
    return request(
      `https://stooq.com/q/d/l/?s=${encodeURIComponent(symbol)}&i=d&d1=${fromStamp}&d2=${toStamp}`,
      { Accept: 'text/csv, text/plain, */*' }
    )
  },
  parseCurrent(source, metal, body) {
    const points = stooq.parseHistory(source, metal, body, addDaysKey(todayKey(), -10), todayKey())
    const last = points[points.length - 1]
    if (!last) throw new Error('Stooq liefert keine aktuellen Daten.')
    return { priceUsdOz: last.value, date: last.date }
  },
  parseHistory(_source, _metal, body, from, to) {
    assertNotHtml(body)
    if (/no data/i.test(body.slice(0, 200))) {
      throw new Error('Stooq hat für diesen Zeitraum keine Daten geliefert.')
    }
    const points = parseCsvPoints({
      body,
      delimiter: ',',
      hasHeader: true,
      dateColumn: 'Date',
      valueColumn: 'Close',
      dateFormat: 'auto',
      unit: 'oz',
      from,
      to
    })
    if (points.length === 0) throw new Error('Stooq-CSV enthält keine gültigen Kurse.')
    return points
  }
}

const genericJsonFields: AdapterOptionField[] = [
  {
    key: 'currentUrl',
    label: 'URL für aktuellen Kurs (optional)',
    placeholder: 'https://api.example.com/spot/{metal}',
    help: 'Platzhalter: {metal} (XAU/XAG/XPT), {metalLower}, {from}, {to}, {fromUnix}, {toUnix}, {today}.',
    type: 'text'
  },
  {
    key: 'historyUrl',
    label: 'URL für Historie (optional)',
    placeholder: 'https://api.example.com/history/{metal}?from={from}&to={to}',
    help: 'Fehlt die aktuelle URL, wird der letzte Historienwert als aktueller Kurs genutzt.',
    type: 'text'
  },
  {
    key: 'currentPath',
    label: 'JSON-Pfad zum aktuellen Preis',
    placeholder: 'data.price',
    help: 'Punktnotation, z. B. data.rates.XAU oder price. Leer = ganzes Dokument.'
  },
  {
    key: 'historyPath',
    label: 'JSON-Pfad zur Historienliste',
    placeholder: 'data.prices',
    help: 'Punktnotation zur Array-Position. Leer = Antwort ist selbst ein Array.'
  },
  {
    key: 'datePath',
    label: 'Feldname Datum',
    placeholder: 'date',
    help: 'Pfad relativ zu einem Historien-Eintrag; beim aktuellen Kurs relativ zum Dokument.'
  },
  {
    key: 'valuePath',
    label: 'Feldname Preis',
    placeholder: 'close',
    help: 'Pfad relativ zu einem Historien-Eintrag. Leer = Eintrag ist selbst die Zahl.'
  },
  {
    key: 'previousPath',
    label: 'Feldname Vortagesschluss (optional)',
    placeholder: 'previousClose'
  },
  {
    key: 'dateFormat',
    label: 'Datumsformat',
    type: 'select',
    options: [
      { value: 'auto', label: 'Automatisch' },
      { value: 'iso', label: 'ISO / YYYY-MM-DD' },
      { value: 'unix', label: 'Unix-Sekunden' },
      { value: 'unix-ms', label: 'Unix-Millisekunden' },
      { value: 'dd.mm.yyyy', label: 'DD.MM.YYYY' },
      { value: 'mm/dd/yyyy', label: 'MM/DD/YYYY' }
    ]
  },
  {
    key: 'unit',
    label: 'Einheit des Preises',
    type: 'select',
    options: [
      { value: 'oz', label: 'USD je Feinunze' },
      { value: 'g', label: 'USD je Gramm' },
      { value: 'kg', label: 'USD je Kilogramm' }
    ]
  },
  {
    key: 'metals',
    label: 'Unterstützte Metalle',
    placeholder: 'gold,silver,platinum',
    help: 'Kommagetrennt. Nicht unterstützte Metalle werden übersprungen.'
  },
  {
    key: 'headers',
    label: 'HTTP-Header (optional)',
    type: 'textarea',
    placeholder: 'Authorization: Bearer …\nX-Api-Key: …',
    help: 'Eine Kopfzeile pro Zeile im Format Name: Wert.'
  }
]

const genericJson: AdapterDefinition = {
  id: 'generic-json',
  name: 'Eigene JSON-API',
  description:
    'Beliebige JSON-Schnittstelle mit konfigurierbaren Pfaden. Preise müssen in USD je Feinunze, Gramm oder Kilogramm vorliegen.',
  supportsCurrent: true,
  supportsHistory: true,
  metals: [...METALS],
  fields: genericJsonFields,
  buildCurrent(source, metal) {
    const metals = metalListFromOption(source.options.metals)
    if (metals && !metals.includes(metal)) return null
    const currentUrl = opt(source, 'currentUrl')
    if (currentUrl) {
      return request(
        applyUrlTokens(currentUrl, metal, addDaysKey(todayKey(), -10), todayKey(), METAL_CODES),
        headersFromText(source.options.headers)
      )
    }
    const historyUrl = opt(source, 'historyUrl')
    if (!historyUrl) return null
    return request(
      applyUrlTokens(
        historyUrl,
        metal,
        addDaysKey(todayKey(), -10),
        todayKey(),
        METAL_CODES
      ),
      headersFromText(source.options.headers)
    )
  },
  buildHistory(source, metal, from, to) {
    const metals = metalListFromOption(source.options.metals)
    if (metals && !metals.includes(metal)) return null
    const historyUrl = opt(source, 'historyUrl')
    if (!historyUrl) return null
    return request(
      applyUrlTokens(historyUrl, metal, from, to, METAL_CODES),
      headersFromText(source.options.headers)
    )
  },
  parseCurrent(source, metal, body) {
    assertNotHtml(body)
    const json: unknown = JSON.parse(body)
    if (!opt(source, 'currentUrl')) {
      const points = genericJson.parseHistory(
        source,
        metal,
        body,
        addDaysKey(todayKey(), -10),
        todayKey()
      )
      const last = points[points.length - 1]
      if (!last) throw new Error('Die JSON-Historie enthält keinen aktuellen Wert.')
      return { priceUsdOz: last.value, date: last.date }
    }
    const format = (opt(source, 'dateFormat', 'auto') || 'auto') as DateFormat
    const rawValue = getPath(json, opt(source, 'currentPath', 'price'))
    const price = toFiniteNumber(rawValue)
    if (price === undefined) throw new Error('Konnte im JSON keinen Preis finden.')
    const rawDate = getPath(json, opt(source, 'datePath', 'date'))
    const date = parseDateValue(rawDate, format) ?? todayKey()
    const previous = toFiniteNumber(getPath(json, opt(source, 'previousPath')))
    return {
      priceUsdOz: normalizeToUsdPerOunce(price, opt(source, 'unit', 'oz')),
      date,
      ...(previous !== undefined
        ? { previousCloseUsdOz: normalizeToUsdPerOunce(previous, opt(source, 'unit', 'oz')) }
        : {})
    }
  },
  parseHistory(source, metal, body, from, to) {
    assertNotHtml(body)
    const json: unknown = JSON.parse(body)
    const historyPath = opt(source, 'historyPath')
    const list = historyPath ? getPath(json, historyPath) : json
    if (!Array.isArray(list)) {
      throw new Error('Der konfigurierte JSON-Pfad verweist nicht auf eine Liste.')
    }
    const format = (opt(source, 'dateFormat', 'auto') || 'auto') as DateFormat
    const unit = opt(source, 'unit', 'oz')
    const datePath = opt(source, 'datePath', 'date')
    const valuePath = opt(source, 'valuePath', 'close')
    const points: PricePoint[] = []
    for (const entry of list) {
      const rawDate = datePath ? getPath(entry, datePath) : entry
      const rawValue = valuePath ? getPath(entry, valuePath) : entry
      const date = parseDateValue(rawDate, format)
      const value = toFiniteNumber(rawValue)
      if (!date || value === undefined || value <= 0) continue
      if (!dateWithin(date, from, to)) continue
      points.push({ date, value: normalizeToUsdPerOunce(value, unit) })
    }
    if (points.length === 0) throw new Error('Die JSON-Historie enthält keine gültigen Kurse.')
    return normalizePoints(points)
  }
}

const genericCsvFields: AdapterOptionField[] = [
  {
    key: 'currentUrl',
    label: 'URL für aktuellen Kurs (optional)',
    placeholder: 'https://api.example.com/spot.csv?metal={metal}',
    help: 'Platzhalter wie bei der JSON-Quelle.'
  },
  {
    key: 'historyUrl',
    label: 'URL für Historie (optional)',
    placeholder: 'https://api.example.com/history.csv?from={from}&to={to}',
    help: 'Fehlt die aktuelle URL, wird die letzte Zeile der Historie genutzt.'
  },
  {
    key: 'delimiter',
    label: 'Trennzeichen',
    type: 'select',
    options: [
      { value: ',', label: 'Komma' },
      { value: ';', label: 'Semikolon' },
      { value: 'tab', label: 'Tab' },
      { value: '|', label: 'Pipe' }
    ]
  },
  {
    key: 'hasHeader',
    label: 'Erste Zeile ist Kopfzeile',
    type: 'select',
    options: [
      { value: 'true', label: 'Ja' },
      { value: 'false', label: 'Nein' }
    ]
  },
  {
    key: 'dateColumn',
    label: 'Spalte Datum',
    placeholder: 'Date',
    help: 'Spaltenname oder 0-basierter Index.'
  },
  {
    key: 'valueColumn',
    label: 'Spalte Preis',
    placeholder: 'Close',
    help: 'Spaltenname oder 0-basierter Index.'
  },
  {
    key: 'dateFormat',
    label: 'Datumsformat',
    type: 'select',
    options: [
      { value: 'auto', label: 'Automatisch' },
      { value: 'iso', label: 'ISO / YYYY-MM-DD' },
      { value: 'dd.mm.yyyy', label: 'DD.MM.YYYY' },
      { value: 'mm/dd/yyyy', label: 'MM/DD/YYYY' }
    ]
  },
  {
    key: 'unit',
    label: 'Einheit des Preises',
    type: 'select',
    options: [
      { value: 'oz', label: 'USD je Feinunze' },
      { value: 'g', label: 'USD je Gramm' },
      { value: 'kg', label: 'USD je Kilogramm' }
    ]
  },
  {
    key: 'metals',
    label: 'Unterstützte Metalle',
    placeholder: 'gold,silver,platinum',
    help: 'Kommagetrennt.'
  },
  {
    key: 'headers',
    label: 'HTTP-Header (optional)',
    type: 'textarea',
    placeholder: 'Authorization: Bearer …',
    help: 'Eine Kopfzeile pro Zeile im Format Name: Wert.'
  }
]

const genericCsv: AdapterDefinition = {
  id: 'generic-csv',
  name: 'Eigene CSV-Quelle',
  description:
    'Beliebige CSV-Schnittstelle mit konfigurierbaren Spalten. Preise müssen in USD je Feinunze, Gramm oder Kilogramm vorliegen.',
  supportsCurrent: true,
  supportsHistory: true,
  metals: [...METALS],
  fields: genericCsvFields,
  buildCurrent(source, metal) {
    const metals = metalListFromOption(source.options.metals)
    if (metals && !metals.includes(metal)) return null
    const currentUrl = opt(source, 'currentUrl')
    if (currentUrl) {
      return request(
        applyUrlTokens(currentUrl, metal, addDaysKey(todayKey(), -10), todayKey(), METAL_CODES),
        headersFromText(source.options.headers)
      )
    }
    const historyUrl = opt(source, 'historyUrl')
    if (!historyUrl) return null
    return request(
      applyUrlTokens(historyUrl, metal, addDaysKey(todayKey(), -10), todayKey(), METAL_CODES),
      headersFromText(source.options.headers)
    )
  },
  buildHistory(source, metal, from, to) {
    const metals = metalListFromOption(source.options.metals)
    if (metals && !metals.includes(metal)) return null
    const historyUrl = opt(source, 'historyUrl')
    if (!historyUrl) return null
    return request(
      applyUrlTokens(historyUrl, metal, from, to, METAL_CODES),
      headersFromText(source.options.headers)
    )
  },
  parseCurrent(source, metal, body) {
    assertNotHtml(body)
    const points = genericCsv.parseHistory(
      source,
      metal,
      body,
      addDaysKey(todayKey(), -10),
      todayKey()
    )
    const last = points[points.length - 1]
    if (!last) throw new Error('Die CSV-Quelle enthält keinen aktuellen Wert.')
    return { priceUsdOz: last.value, date: last.date }
  },
  parseHistory(source, metal, body, from, to) {
    assertNotHtml(body)
    const points = parseCsvPoints({
      body,
      delimiter: delimiterFromName(opt(source, 'delimiter', ',')),
      hasHeader: opt(source, 'hasHeader', 'true') !== 'false',
      dateColumn: opt(source, 'dateColumn', 'Date'),
      valueColumn: opt(source, 'valueColumn', 'Close'),
      dateFormat: (opt(source, 'dateFormat', 'auto') || 'auto') as DateFormat,
      unit: opt(source, 'unit', 'oz'),
      from,
      to
    })
    if (points.length === 0) throw new Error('Die CSV-Quelle enthält keine gültigen Kurse.')
    return points
  }
}

export const ADAPTERS: AdapterDefinition[] = [
  yahoo,
  goldApi,
  goldpriceOrg,
  stooq,
  genericJson,
  genericCsv
]

export function getAdapter(id: string): AdapterDefinition {
  const adapter = ADAPTERS.find((entry) => entry.id === id)
  if (!adapter) throw new Error(`Unbekannter Quellentyp: ${id}`)
  return adapter
}

export function adapterDefaultOptions(id: string): Record<string, string> {
  switch (id) {
    case 'yahoo':
      return {
        symbolGold: 'GC=F',
        symbolSilver: 'SI=F',
        symbolPlatinum: 'PL=F'
      }
    case 'gold-api':
      return { baseUrl: 'https://api.gold-api.com' }
    case 'stooq':
      return {
        symbolGold: 'xauusd',
        symbolSilver: 'xagusd',
        symbolPlatinum: 'xptusd'
      }
    case 'generic-json':
      return {
        currentUrl: '',
        historyUrl: '',
        currentPath: 'price',
        historyPath: 'data',
        datePath: 'date',
        valuePath: 'close',
        previousPath: '',
        dateFormat: 'auto',
        unit: 'oz',
        metals: 'gold,silver,platinum',
        headers: ''
      }
    case 'generic-csv':
      return {
        currentUrl: '',
        historyUrl: '',
        delimiter: ',',
        hasHeader: 'true',
        dateColumn: 'Date',
        valueColumn: 'Close',
        dateFormat: 'auto',
        unit: 'oz',
        metals: 'gold,silver,platinum',
        headers: ''
      }
    default:
      return {}
  }
}

export function adapterSupportsMetal(adapter: AdapterDefinition, metal: Metal): boolean {
  return adapter.metals.includes(metal)
}

export { METAL_CODES }
