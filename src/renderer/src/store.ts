import { create } from 'zustand'
import { createEmptyData, createSampleData, defaultSettings } from '@shared/defaults'
import { applySaleToHoldings, findHoldingGroup } from '@shared/holdings'
import { METALS, type AppData, type Currency, type FetchWarning, type Holding, type Language, type Metal, type PriceQuote, type RetailQuote, type SaleRecord, type Settings, type SourceConfig, type UpdateCheckResult, type VaultInfo } from '@shared/types'
import {
  activityStartDate,
  addDaysKey,
  todayKey,
  type FxSeriesMap,
  type PriceSeriesMap
} from '@shared/valuation'
import { errorText } from './lib/format'
import { getLanguage, setLanguage, t } from './lib/i18n'
import {
  cacheUpdate,
  markUpdateNotified,
  readCachedUpdate,
  wasUpdateNotified
} from './lib/updates'
import { updateErrorText } from './lib/updateMessages'
import { applyTheme, resolveTheme } from './lib/theme'

export type Page = 'portfolio' | 'history' | 'settings'
export type SaveState = 'idle' | 'saving' | 'saved' | 'error'
export type ToastKind = 'info' | 'success' | 'error'

export interface UpdateState {
  checking: boolean
  result: UpdateCheckResult | null
}

export interface Toast {
  id: number
  kind: ToastKind
  message: string
}

export interface MarketState {
  quotes: Partial<Record<Metal, PriceQuote>>
  history: PriceSeriesMap
  historySources: Partial<Record<Metal, { id: string; name: string }>>
  fx: FxSeriesMap
  retail: Record<string, RetailQuote>
  warnings: FetchWarning[]
  fetchedAt: string | null
  loading: boolean
  error: string | null
}

interface AppStore {
  boot: 'loading' | 'ready'
  locked: boolean
  sessionPath: string | null
  data: AppData | null
  language: Language
  page: Page
  market: MarketState
  recent: VaultInfo[]
  recentLoading: boolean
  saveState: SaveState
  lastSavedAt: string | null
  appVersion: string
  update: UpdateState
  toasts: Toast[]
  startupError: string | null
  refreshQueued: 'market' | 'quotes' | null

  start: () => Promise<void>
  createVault: (path: string, password: string) => Promise<void>
  unlockVault: (path: string, password: string) => Promise<void>
  lock: () => Promise<void>
  loadRecent: () => Promise<void>
  deleteRecent: (path: string) => Promise<void>
  setPage: (page: Page) => void
  setUiLanguage: (language: Language) => void
  checkForUpdates: (manual?: boolean) => Promise<void>
  maybeCheckForUpdates: () => Promise<void>
  saveNow: () => Promise<void>
  refreshMarket: () => Promise<void>
  refreshQuotes: () => Promise<void>
  addHolding: (holding: Holding) => void
  updateHolding: (holding: Holding) => void
  deleteHolding: (id: string) => void
  sellHolding: (groupKey: string, quantity: number, sale: SaleRecord) => void
  loadSample: () => void
  updateSettings: (patch: Partial<Pick<Settings, 'currency' | 'theme' | 'refreshMinutes' | 'retailEnabled' | 'language' | 'visibleMetals' | 'overviewRange' | 'updateCheckHours' | 'updateFeedUrl'>>) => void
  setSources: (sources: SourceConfig[]) => void
  addSource: (source: SourceConfig) => void
  updateSource: (id: string, patch: Partial<SourceConfig>) => void
  removeSource: (id: string) => void
  resetSources: () => void
  pushToast: (message: string, kind?: ToastKind) => void
  dismissToast: (id: number) => void
}

function emptyMarket(): MarketState {
  return {
    quotes: {},
    history: {},
    historySources: {},
    fx: {},
    retail: {},
    warnings: [],
    fetchedAt: null,
    loading: false,
    error: null
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
let saveChain: Promise<void> = Promise.resolve()
let toastId = 0

export const useApp = create<AppStore>((set, get) => ({
  boot: 'loading',
  locked: true,
  sessionPath: null,
  data: null,
  language: getLanguage(),
  page: 'portfolio',
  market: emptyMarket(),
  recent: [],
  recentLoading: false,
  saveState: 'idle',
  lastSavedAt: null,
  appVersion: '',
  update: { checking: false, result: readCachedUpdate() },
  toasts: [],
  startupError: null,
  refreshQueued: null,

  async start() {
    set({ boot: 'loading', startupError: null })
    try {
      const info = await window.api.app.info().catch(() => null)
      if (info) {
        const cached = get().update.result
        const result = cached && cached.currentVersion === info.version ? cached : null
        set({
          appVersion: info.version,
          update: { ...get().update, result }
        })
      }
      const session = await window.api.vault.session()
      if (session) {
        set({
          boot: 'ready',
          locked: false,
          sessionPath: session.path,
          data: session.data,
          language: session.data.settings.language,
          saveState: 'saved',
          lastSavedAt: session.data.updatedAt
        })
        setLanguage(session.data.settings.language)
        applyTheme(session.data.settings.theme)
        void get().refreshMarket()
        void get().maybeCheckForUpdates()
      } else {
        set({ boot: 'ready', locked: true })
        void get().loadRecent()
      }
    } catch (error) {
      set({ boot: 'ready', locked: true, startupError: errorText(error) })
      void get().loadRecent()
    }
  },

  async createVault(path, password) {
    const data = createEmptyData()
    data.settings.language = get().language
    const session = await window.api.vault.create({ path, password, data })
    set({
      boot: 'ready',
      locked: false,
      sessionPath: session.path,
      data: session.data,
      language: session.data.settings.language,
      page: 'portfolio',
      saveState: 'saved',
      lastSavedAt: session.data.updatedAt,
      market: emptyMarket(),
      startupError: null
    })
    applyTheme(session.data.settings.theme)
    setLanguage(session.data.settings.language)
    void get().refreshMarket()
    void get().maybeCheckForUpdates()
    get().pushToast(t('portfolio.created'), 'success')
  },

  async unlockVault(path, password) {
    const session = await window.api.vault.unlock({ path, password })
    set({
      boot: 'ready',
      locked: false,
      sessionPath: session.path,
      data: session.data,
      language: session.data.settings.language,
      page: 'portfolio',
      saveState: 'saved',
      lastSavedAt: session.data.updatedAt,
      market: emptyMarket(),
      startupError: null
    })
    applyTheme(session.data.settings.theme)
    setLanguage(session.data.settings.language)
    void get().refreshMarket()
    void get().maybeCheckForUpdates()
  },

  async lock() {
    if (saveTimer) {
      clearTimeout(saveTimer)
      saveTimer = null
    }
    if (get().data) {
      await persistNow()
      if (useApp.getState().saveState === 'error') {
        throw new Error(t('errors.lockSaveFailed'))
      }
    }
    await window.api.vault.lock()
    set({
      locked: true,
      sessionPath: null,
      data: null,
      market: emptyMarket(),
      saveState: 'idle',
      lastSavedAt: null
    })
    void get().loadRecent()
  },

  async loadRecent() {
    set({ recentLoading: true })
    try {
      const recent = await window.api.vault.recent()
      set({ recent, recentLoading: false })
    } catch {
      set({ recent: [], recentLoading: false })
    }
  },

  async deleteRecent(path) {
    await window.api.vault.forget(path)
    set((state) => ({ recent: state.recent.filter((entry) => entry.path !== path) }))
  },

  setPage(page) {
    set({ page })
  },

  setUiLanguage(language) {
    setLanguage(language)
    set({ language })
  },

  async checkForUpdates(manual = false) {
    const { data, update } = get()
    if (!data || update.checking) return
    set({ update: { ...update, checking: true } })
    let result: UpdateCheckResult
    try {
      result = await window.api.updates.check(data.settings.updateFeedUrl)
    } catch (error) {
      result = {
        checkedAt: new Date().toISOString(),
        currentVersion: get().appVersion || '0.0.0',
        feedUrl: data.settings.updateFeedUrl,
        updateAvailable: false,
        errorCode: 'network',
        errorDetail: errorText(error)
      }
    }
    cacheUpdate(result)
    set({ update: { checking: false, result } })

    if (result.errorCode) {
      if (manual) {
        get().pushToast(
          t('updates.checkFailedToast', { message: updateErrorText(result, t) }),
          'error'
        )
      }
      return
    }
    if (result.updateAvailable && result.latestVersion) {
      if (manual || !wasUpdateNotified(result.latestVersion)) {
        markUpdateNotified(result.latestVersion)
        get().pushToast(
          t('updates.availableToast', { version: result.latestVersion }),
          'info'
        )
      }
    } else if (manual) {
      get().pushToast(t('updates.upToDateToast'), 'success')
    }
  },

  async maybeCheckForUpdates() {
    const { data, sessionPath, update } = get()
    if (!data || !sessionPath || update.checking) return
    const hours = data.settings.updateCheckHours
    if (hours <= 0) return
    const last =
      update.result && update.result.feedUrl === data.settings.updateFeedUrl.trim()
        ? Date.parse(update.result.checkedAt)
        : Number.NaN
    if (Number.isFinite(last) && Date.now() - last < hours * 3_600_000) return
    await get().checkForUpdates(false)
  },

  async saveNow() {
    if (saveTimer) {
      clearTimeout(saveTimer)
      saveTimer = null
    }
    await persistNow()
  },
  async refreshMarket() {
    const state = get()
    const { data } = state
    if (!data || !state.sessionPath) return
    if (state.market.loading) {
      set({ refreshQueued: 'market' })
      return
    }

    set((current) => ({
      refreshQueued: null,
      market: { ...current.market, loading: true, error: null }
    }))
    const today = todayKey()
    const start = activityStartDate(data.holdings) ?? addDaysKey(today, -365)
    const from = addDaysKey(start, -14)
    const retailIds = data.settings.retailEnabled
      ? [
          ...new Set(
            data.holdings
              .filter((holding) => holding.priceMode !== 'melt')
              .map((holding) => holding.catalogId)
              .filter((id): id is string => Boolean(id))
          )
        ]
      : []
    const currencies = [
      ...new Set<Currency>([
        data.settings.currency,
        ...data.holdings
          .map((holding) => holding.purchase?.currency)
          .filter((currency): currency is Currency => Boolean(currency)),
        ...(retailIds.length > 0 ? (['EUR'] as Currency[]) : [])
      ])
    ]
    const fxCurrencies = currencies.filter((currency) => currency !== 'USD')

    try {
      const [quotesResult, fxResult, historyResults, retailResult] = await Promise.all([
        window.api.market.quotes({ metals: [...METALS], sources: data.settings.sources }),
        fxCurrencies.length > 0
          ? window.api.market.fx({ currencies: fxCurrencies, from, to: today })
          : Promise.resolve({ series: {} as FxSeriesMap, warnings: [] as FetchWarning[] }),
        Promise.all(
          METALS.map((metal) =>
            window.api.market.history({
              metal,
              from,
              to: today,
              sources: data.settings.sources
            })
          )
        ),
        retailIds.length > 0
          ? window.api.retail.quotes({ catalogIds: retailIds })
          : Promise.resolve({ quotes: {}, warnings: [] as FetchWarning[] })
      ])

      const history: PriceSeriesMap = {}
      const historySources: MarketState['historySources'] = {}
      const warnings: FetchWarning[] = [
        ...quotesResult.warnings,
        ...fxResult.warnings,
        ...retailResult.warnings
      ]
      for (const result of historyResults) {
        warnings.push(...result.warnings)
        if (result.series) {
          history[result.series.metal] = result.series.points
          historySources[result.series.metal] = {
            id: result.series.sourceId,
            name: result.series.sourceName
          }
        }
      }

      const fx: FxSeriesMap = {}
      for (const [currency, series] of Object.entries(fxResult.series)) {
        if (series) fx[currency as Currency] = series.points
      }

      const quotes: Partial<Record<Metal, PriceQuote>> = { ...quotesResult.quotes }
      for (const metal of METALS) {
        if (quotes[metal]) continue
        const points = history[metal]
        const last = points?.[points.length - 1]
        if (!last) continue
        const previous = points[points.length - 2]
        const meta = historySources[metal]
        quotes[metal] = {
          metal,
          priceUsdOz: last.value,
          ...(previous ? { previousCloseUsdOz: previous.value } : {}),
          date: last.date,
          sourceId: meta?.id ?? 'history',
          sourceName: meta?.name ?? t('common.history'),
          fetchedAt: new Date().toISOString()
        }
      }

      let error: string | null = null
      if (data.settings.currency !== 'USD' && !fxResult.series[data.settings.currency]) {
        error = t('errors.fxFailed', { currency: data.settings.currency })
      }
      if (data.holdings.length > 0 && Object.keys(history).length === 0 && Object.keys(quotes).length === 0) {
        error = t('errors.marketFailed')
      }

      const seen = new Set<string>()
      const uniqueWarnings = warnings.filter((warning) => {
        const key = `${warning.sourceId ?? ''}|${warning.metal ?? ''}|${warning.catalogId ?? ''}|${warning.message}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })

      set({
        market: {
          quotes,
          history,
          historySources,
          fx,
          retail: retailResult.quotes,
          warnings: uniqueWarnings.slice(0, 30),
          fetchedAt: new Date().toISOString(),
          loading: false,
          error
        }
      })
    } catch (error) {
      set((current) => ({
        market: {
          ...current.market,
          loading: false,
          error: errorText(error)
        }
      }))
    } finally {
      resumeQueuedRefresh()
    }
  },

  async refreshQuotes() {
    const state = get()
    const data = state.data
    if (!data || !state.sessionPath) return
    if (state.market.loading) {
      set({ refreshQueued: 'quotes' })
      return
    }
    set((current) => ({
      refreshQueued: null,
      market: { ...current.market, loading: true }
    }))
    try {
      const result = await window.api.market.quotes({
        metals: [...METALS],
        sources: data.settings.sources
      })
      const quotes: Partial<Record<Metal, PriceQuote>> = { ...state.market.quotes, ...result.quotes }
      for (const metal of METALS) {
        if (quotes[metal]) continue
        const points = state.market.history[metal]
        const last = points?.[points.length - 1]
        if (!last) continue
        const previous = points[points.length - 2]
        quotes[metal] = {
          metal,
          priceUsdOz: last.value,
          ...(previous ? { previousCloseUsdOz: previous.value } : {}),
          date: last.date,
          sourceId: 'history',
          sourceName: 'Historie',
          fetchedAt: new Date().toISOString()
        }
      }
      set((current) => ({
        market: {
          ...current.market,
          quotes,
          warnings: result.warnings,
          fetchedAt: new Date().toISOString(),
          loading: false
        }
      }))
    } catch (error) {
      set((current) => ({
        market: { ...current.market, loading: false, error: errorText(error) }
      }))
    } finally {
      resumeQueuedRefresh()
    }
  },

  addHolding(holding) {
    commit((data) => ({ ...data, holdings: [...data.holdings, holding] }))
    void get().refreshMarket()
  },

  updateHolding(holding) {
    commit((data) => ({
      ...data,
      holdings: data.holdings.map((entry) => (entry.id === holding.id ? holding : entry))
    }))
    void get().refreshMarket()
  },

  deleteHolding(id) {
    commit((data) => ({ ...data, holdings: data.holdings.filter((entry) => entry.id !== id) }))
    void get().refreshMarket()
  },

  sellHolding(groupKey, quantity, sale) {
    const data = get().data
    if (!data) throw new Error(t('errors.notLoaded'))
    const group = findHoldingGroup(data.holdings, groupKey)
    if (!group) throw new Error(t('errors.positionNotFound'))
    if (quantity > group.quantity + 1e-9) {
      throw new Error(
        t('errors.oversell', {
          available: group.quantity,
          requested: quantity
        })
      )
    }
    const nextHoldings = applySaleToHoldings(data.holdings, groupKey, quantity)
    commit((current) => ({
      ...current,
      holdings: nextHoldings,
      sales: [sale, ...(current.sales ?? [])]
    }))
    void get().refreshMarket()
  },

  loadSample() {
    const sample = createSampleData()
    commit((data) => ({ ...data, holdings: sample.holdings }))
    void get().refreshMarket()
  },

  updateSettings(patch) {
    commit((data) => ({ ...data, settings: { ...data.settings, ...patch } }))
    if (patch.theme) applyTheme(patch.theme)
    if (patch.language) get().setUiLanguage(patch.language)
    if (patch.currency || patch.retailEnabled !== undefined) void get().refreshMarket()
  },

  setSources(sources) {
    commit((data) => ({
      ...data,
      settings: { ...data.settings, sources: normalizeSources(sources) }
    }))
    void get().refreshMarket()
  },

  addSource(source) {
    commit((data) => ({
      ...data,
      settings: {
        ...data.settings,
        sources: normalizeSources([...data.settings.sources, source])
      }
    }))
    void get().refreshMarket()
  },

  updateSource(id, patch) {
    commit((data) => ({
      ...data,
      settings: {
        ...data.settings,
        sources: normalizeSources(
          data.settings.sources.map((source) =>
            source.id === id ? { ...source, ...patch, options: { ...source.options, ...(patch.options ?? {}) } } : source
          )
        )
      }
    }))
    void get().refreshMarket()
  },

  removeSource(id) {
    commit((data) => ({
      ...data,
      settings: {
        ...data.settings,
        sources: data.settings.sources.filter((source) => source.id !== id)
      }
    }))
    void get().refreshMarket()
  },

  resetSources() {
    commit((data) => ({
      ...data,
      settings: { ...data.settings, sources: defaultSettings().sources }
    }))
    void get().refreshMarket()
  },

  pushToast(message, kind = 'info') {
    const id = ++toastId
    set((state) => ({ toasts: [...state.toasts, { id, kind, message }] }))
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
    }, 6000)
  },

  dismissToast(id) {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  }
}))

function normalizeSources(sources: SourceConfig[]): SourceConfig[] {
  return [...sources]
    .sort((a, b) => a.priority - b.priority)
    .map((source, index) => ({ ...source, priority: (index + 1) * 10 }))
}

function nextUpdated(data: AppData): AppData {
  return { ...data, updatedAt: new Date().toISOString() }
}

function commit(mutator: (data: AppData) => AppData): void {
  const current = useApp.getState().data
  if (!current) return
  useApp.setState({ data: nextUpdated(mutator(current)) })
  scheduleSave()
}

function scheduleSave(): void {
  if (saveTimer) clearTimeout(saveTimer)
  useApp.setState({ saveState: 'saving' })
  saveTimer = setTimeout(() => {
    saveTimer = null
    void persistNow()
  }, 650)
}

function persistNow(): Promise<void> {
  const { data, sessionPath } = useApp.getState()
  if (!data || !sessionPath) return Promise.resolve()
  const snapshot = data
  useApp.setState({ saveState: 'saving' })
  const task = saveChain.then(async () => {
    if (!useApp.getState().sessionPath) return
    try {
      const result = await window.api.vault.save(snapshot)
      useApp.setState({ saveState: 'saved', lastSavedAt: result.savedAt })
      if (useApp.getState().data !== snapshot) {
        scheduleSave()
      }
    } catch (error) {
      useApp.setState({ saveState: 'error' })
      useApp.getState().pushToast(
        t('errors.saveFailed', { message: errorText(error) }),
        'error'
      )
    }
  })
  saveChain = task.catch(() => undefined)
  return task
}

export function useResolvedTheme(): 'dark' | 'light' {
  const theme = useApp((state) => state.data?.settings.theme ?? 'dark')
  return resolveTheme(theme)
}

export function sourceNames(data: AppData | null): string[] {
  return data?.settings.sources.filter((source) => source.enabled).map((source) => source.name) ?? []
}

function resumeQueuedRefresh(): void {
  const queued = useApp.getState().refreshQueued
  if (!queued) return
  useApp.setState({ refreshQueued: null })
  if (queued === 'market') void useApp.getState().refreshMarket()
  else void useApp.getState().refreshQuotes()
}
