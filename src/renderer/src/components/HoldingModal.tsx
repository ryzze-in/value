import { useEffect, useMemo, useState } from 'react'
import { Banknote, Coins, Info, Loader2, Save, ShoppingCart, X } from 'lucide-react'
import { catalogItem, type CatalogItem } from '@shared/catalog'
import { groupHoldings } from '@shared/holdings'
import { hasGoldDeReference } from '@shared/retail'
import {
  CURRENCIES,
  CURRENCY_LABELS,
  ITEM_KINDS,
  METALS,
  TROY_OUNCE_GRAMS,
  type Currency,
  type Holding,
  type ItemKind,
  type Metal,
  type RetailQuote,
  type SaleRecord
} from '@shared/types'
import { eurToCurrency, todayKey } from '@shared/valuation'
import { useApp } from '../store'
import { displayMetalPrice } from '../lib/derive'
import { errorText, formatGrams, formatMoney, formatNumber, formatPercent } from '../lib/format'
import { useI18n } from '../lib/useI18n'
import { catalogDisplayName } from '../lib/catalogNames'
import { CatalogCombobox } from './CatalogCombobox'
import { MetalBadge } from './MetalBadge'

function parseNumber(value: string): number {
  let text = value.trim().replace(/\s/g, '')
  if (!text) return Number.NaN
  const lastComma = text.lastIndexOf(',')
  const lastDot = text.lastIndexOf('.')
  if (lastComma >= 0 && lastDot >= 0) {
    if (lastComma > lastDot) text = text.replace(/\./g, '').replace(',', '.')
    else text = text.replace(/,/g, '')
  } else if (lastComma >= 0) {
    text = text.replace(',', '.')
  }
  return Number(text)
}

function purityToPercent(purity: number): string {
  return (purity * 100).toFixed(2).replace(/\.?0+$/, '')
}

function initialForm(holding: Holding | undefined, defaultCurrency: Currency): FormState {
  if (!holding) {
    return {
      catalogId: '',
      metal: 'gold',
      kind: 'coin',
      name: '',
      quantity: '1',
      fineWeight: '',
      purity: '99.99',
      premium: '0',
      priceMode: 'melt',
      purchaseEnabled: false,
      purchaseDate: todayKey(),
      purchaseTotal: '',
      purchaseCurrency: defaultCurrency,
      note: ''
    }
  }
  return {
    catalogId: holding.catalogId ?? '',
    metal: holding.metal,
    kind: holding.kind,
    name: holding.name,
    quantity: String(holding.quantity),
    fineWeight: String(holding.fineWeightG),
    purity: purityToPercent(holding.purity),
    premium: String(holding.premiumPct),
    priceMode:
      holding.priceMode ?? (hasGoldDeReference(holding.catalogId) ? 'ask' : 'melt'),
    purchaseEnabled: Boolean(holding.purchase),
    purchaseDate: holding.purchase?.date ?? todayKey(),
    purchaseTotal: holding.purchase ? String(holding.purchase.total) : '',
    purchaseCurrency: holding.purchase?.currency ?? defaultCurrency,
    note: holding.note ?? ''
  }
}

interface FormState {
  catalogId: string
  metal: Metal
  kind: ItemKind
  name: string
  quantity: string
  fineWeight: string
  purity: string
  premium: string
  priceMode: 'melt' | 'ask' | 'bid'
  purchaseEnabled: boolean
  purchaseDate: string
  purchaseTotal: string
  purchaseCurrency: Currency
  note: string
}

export function HoldingModal({
  open,
  holding,
  onClose
}: {
  open: boolean
  holding?: Holding
  onClose: () => void
}): React.JSX.Element | null {
  const data = useApp((state) => state.data)
  const market = useApp((state) => state.market)
  const addHolding = useApp((state) => state.addHolding)
  const updateHolding = useApp((state) => state.updateHolding)
  const sellHolding = useApp((state) => state.sellHolding)
  const pushToast = useApp((state) => state.pushToast)
  const { t } = useI18n()
  const currency = data?.settings.currency ?? 'EUR'
  const retailEnabled = data?.settings.retailEnabled ?? true
  const [form, setForm] = useState<FormState>(() => initialForm(holding, currency))
  const [transaction, setTransaction] = useState<'buy' | 'sell'>('buy')
  const [saleGroupKey, setSaleGroupKey] = useState('')
  const [saleQuantity, setSaleQuantity] = useState('1')
  const [saleDate, setSaleDate] = useState(todayKey())
  const [saleCurrency, setSaleCurrency] = useState<Currency>(currency)
  const [saleTotal, setSaleTotal] = useState('')
  const [saleTotalTouched, setSaleTotalTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [retailQuote, setRetailQuote] = useState<RetailQuote | undefined>(
    holding?.catalogId ? market.retail[holding.catalogId] : undefined
  )
  const [retailLoading, setRetailLoading] = useState(false)
  const [retailError, setRetailError] = useState<string | null>(null)

  const groups = useMemo(() => groupHoldings(data?.holdings ?? []), [data?.holdings])
  const saleGroup = useMemo(
    () => groups.find((group) => group.key === saleGroupKey),
    [groups, saleGroupKey]
  )

  useEffect(() => {
    if (open) {
      const initial = initialForm(holding, currency)
      if (!retailEnabled) initial.priceMode = 'melt'
      setForm(initial)
      setTransaction('buy')
      setSaleGroupKey('')
      setSaleQuantity('1')
      setSaleDate(todayKey())
      setSaleCurrency(currency)
      setSaleTotal('')
      setSaleTotalTouched(false)
      setError(null)
      setSaving(false)
      setRetailQuote(holding?.catalogId ? market.retail[holding.catalogId] : undefined)
      setRetailError(null)
    }
  }, [open, holding, currency])

  useEffect(() => {
    if (!open) return
    const catalogId = form.catalogId
    if (!catalogId) {
      setRetailQuote(undefined)
      setRetailLoading(false)
      setRetailError(null)
      return
    }
    if (!retailEnabled) {
      setRetailQuote(undefined)
      setRetailLoading(false)
      setRetailError(t('holding.priceUnavailable'))
      return
    }
    const cached = market.retail[catalogId]
    if (cached) {
      setRetailQuote(cached)
      setRetailLoading(false)
      setRetailError(null)
      return
    }
    if (!hasGoldDeReference(catalogId)) {
      setRetailQuote(undefined)
      setRetailLoading(false)
      setRetailError(null)
      return
    }
    let cancelled = false
    setRetailLoading(true)
    setRetailError(null)
    void window.api.retail
      .quotes({ catalogIds: [catalogId] })
      .then((result) => {
        if (cancelled) return
        const quote = result.quotes[catalogId]
        setRetailQuote(quote)
        if (!quote) {
          setRetailError(
            result.warnings[0]?.message ?? t('holding.priceUnavailable')
          )
        }
      })
      .catch((quoteError) => {
        if (!cancelled) {
          setRetailQuote(undefined)
          setRetailError(errorText(quoteError))
        }
      })
      .finally(() => {
        if (!cancelled) setRetailLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, form.catalogId, market.retail, retailEnabled])

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const selectedCatalog = catalogItem(form.catalogId)
  const price = displayMetalPrice(market.quotes[form.metal], currency, market.fx)
  const quantity = parseNumber(form.quantity)
  const fineWeight = parseNumber(form.fineWeight)
  const premium = parseNumber(form.premium)
  const retailUnit =
    form.priceMode === 'ask'
      ? retailQuote?.ask
      : form.priceMode === 'bid'
        ? retailQuote?.bid
        : undefined
  const retailDisplay =
    retailUnit !== undefined
      ? eurToCurrency(retailUnit, currency, todayKey(), market.fx)
      : undefined
  const meltPreview =
    price && Number.isFinite(quantity) && Number.isFinite(fineWeight) && Number.isFinite(premium)
      ? quantity *
        (fineWeight / TROY_OUNCE_GRAMS) *
        price.perOz *
        (1 + premium / 100)
      : undefined
  const previewValue =
    form.priceMode !== 'melt' && retailDisplay !== undefined && Number.isFinite(quantity)
      ? quantity * retailDisplay
      : meltPreview

  const saleQuantityNumber = parseNumber(saleQuantity)
  const saleSpot = saleGroup
    ? displayMetalPrice(market.quotes[saleGroup.metal], currency, market.fx)
    : undefined
  const saleBasisUnit = saleGroup
    ? form.priceMode === 'melt'
      ? saleSpot
        ? (saleGroup.fineWeightG / TROY_OUNCE_GRAMS) * saleSpot.perOz
        : undefined
      : form.priceMode === 'bid'
        ? retailQuote?.bid !== undefined
          ? eurToCurrency(retailQuote.bid, currency, todayKey(), market.fx)
          : undefined
        : retailQuote?.ask !== undefined
          ? eurToCurrency(retailQuote.ask, currency, todayKey(), market.fx)
          : undefined
    : undefined
  const saleCalculatedTotal =
    saleBasisUnit !== undefined && Number.isFinite(saleQuantityNumber) && saleQuantityNumber > 0
      ? saleBasisUnit * saleQuantityNumber
      : undefined
  const saleTotalNumber = parseNumber(saleTotal)
  const salePreviewTotal = Number.isFinite(saleTotalNumber) ? saleTotalNumber : saleCalculatedTotal
  const saleRemaining =
    saleGroup && Number.isFinite(saleQuantityNumber)
      ? saleGroup.quantity - saleQuantityNumber
      : undefined
  const saleStockError =
    saleGroup !== undefined &&
    Number.isFinite(saleQuantityNumber) &&
    saleQuantityNumber > saleGroup.quantity + 1e-9

  useEffect(() => {
    if (transaction !== 'sell' || saleTotalTouched) return
    if (saleCalculatedTotal !== undefined) {
      setSaleTotal(saleCalculatedTotal.toFixed(2).replace('.', ','))
    } else {
      setSaleTotal('')
    }
  }, [transaction, saleCalculatedTotal, saleTotalTouched])

  useEffect(() => {
    if (transaction !== 'sell' || retailLoading || !retailQuote) return
    if (form.priceMode === 'bid' && retailQuote.bid === undefined) {
      setForm((current) => ({ ...current, priceMode: 'melt' }))
    }
  }, [transaction, retailLoading, retailQuote, form.priceMode])

  function displayRetail(value: number): number | undefined {
    return eurToCurrency(value, currency, todayKey(), market.fx)
  }

  if (!open) return null

  function update<K extends keyof FormState>(key: K, value: FormState[K]): void {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function selectCatalog(entry: CatalogItem | undefined): void {
    if (!entry) {
      setForm((current) => ({ ...current, catalogId: '', priceMode: 'melt' }))
      setRetailQuote(undefined)
      setRetailError(null)
      return
    }
    const retailAvailable = hasGoldDeReference(entry.id)
    setRetailQuote(market.retail[entry.id])
    setRetailError(null)
    setForm((current) => ({
      ...current,
      catalogId: entry.id,
      metal: entry.metal,
      kind: entry.kind,
      name: catalogDisplayName(entry.id, entry.name, t),
      fineWeight: String(entry.fineWeightG),
      purity: purityToPercent(entry.purity),
      priceMode: retailAvailable && retailEnabled ? 'ask' : 'melt'
    }))
  }

  function selectMetal(metal: Metal): void {
    const entry = catalogItem(form.catalogId)
    setForm((current) => ({
      ...current,
      metal,
      catalogId: entry && entry.metal === metal ? current.catalogId : '',
      ...(entry && entry.metal !== metal
        ? { name: '', fineWeight: '', kind: 'coin' as const }
        : {})
    }))
  }

  function selectSaleGroup(key: string): void {
    const group = groups.find((entry) => entry.key === key)
    setSaleGroupKey(key)
    setSaleQuantity('1')
    setSaleTotal('')
    setSaleTotalTouched(false)
    setSaleDate(todayKey())
    setSaleCurrency(currency)
    setRetailQuote(group?.catalogId ? market.retail[group.catalogId] : undefined)
    setRetailError(null)
    if (group) {
      const retailAvailable =
        retailEnabled && hasGoldDeReference(group.catalogId)
      setForm((current) => ({
        ...current,
        catalogId: group.catalogId ?? '',
        metal: group.metal,
        kind: group.kind,
        name: catalogDisplayName(group.catalogId, group.name, t),        fineWeight: String(group.fineWeightG),
        purity: purityToPercent(group.purity),
        priceMode: retailAvailable ? 'bid' : 'melt'
      }))
    } else {
      setForm((current) => ({ ...current, catalogId: '' }))
    }
  }

  function changeTransaction(next: 'buy' | 'sell'): void {
    if (holding) return
    setError(null)
    setTransaction(next)
    if (next === 'buy') {
      setForm((current) => ({
        ...current,
        priceMode:
          retailEnabled && hasGoldDeReference(current.catalogId) ? 'ask' : 'melt'
      }))
      return
    }
    setSaleQuantity('1')
    setSaleDate(todayKey())
    setSaleCurrency(currency)
    setSaleTotal('')
    setSaleTotalTouched(false)
    if (groups.length === 1 && groups[0]) {
      selectSaleGroup(groups[0].key)
    } else {
      setSaleGroupKey('')
      setForm((current) => ({ ...current, catalogId: '', priceMode: 'bid' }))
      setRetailQuote(undefined)
      setRetailError(null)
    }
  }

  function submitSale(): void {
    if (!saleGroup) {
      setError(t('holding.saleErrorPosition'))
      return
    }
    if (!Number.isFinite(saleQuantityNumber) || saleQuantityNumber <= 0) {
      setError(t('holding.saleErrorQuantity'))
      return
    }
    if (saleQuantityNumber > saleGroup.quantity + 1e-9) {
      setError(
        t('holding.saleErrorOversell', {
          available: formatNumber(saleGroup.quantity, 4),
          requested: formatNumber(saleQuantityNumber, 4)
        })
      )
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(saleDate) || saleDate > todayKey()) {
      setError(t('holding.saleErrorDate'))
      return
    }
    if (!Number.isFinite(saleTotalNumber) || saleTotalNumber < 0) {
      setError(t('holding.saleErrorProceeds'))
      return
    }

    const sale: SaleRecord = {
      id: crypto.randomUUID(),
      date: saleDate,
      name: catalogDisplayName(saleGroup.catalogId, saleGroup.name, t),
      kind: saleGroup.kind,
      metal: saleGroup.metal,
      ...(saleGroup.catalogId ? { catalogId: saleGroup.catalogId } : {}),
      quantity: saleQuantityNumber,
      fineWeightG: saleGroup.fineWeightG,
      proceeds: saleTotalNumber,
      currency: saleCurrency,
      priceMode: form.priceMode,
      createdAt: new Date().toISOString()
    }

    setSaving(true)
    try {
      sellHolding(saleGroup.key, saleQuantityNumber, sale)
      pushToast(
        t('portfolio.saleRecorded', {
          quantity: formatNumber(saleQuantityNumber, 4),
          name: catalogDisplayName(saleGroup.catalogId, saleGroup.name, t)
        }),
        'success'
      )
      onClose()
    } catch (saleError) {
      setError(errorText(saleError))
    } finally {
      setSaving(false)
    }
  }

  function submitBuy(): void {
    if (!form.name.trim()) {
      setError(t('holding.errorName'))
      return
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError(t('holding.errorQuantity'))
      return
    }
    if (!Number.isFinite(fineWeight) || fineWeight <= 0) {
      setError(t('holding.errorFineWeight'))
      return
    }
    const purity = parseNumber(form.purity) / 100
    if (!Number.isFinite(purity) || purity <= 0 || purity > 1) {
      setError(t('holding.errorPurity'))
      return
    }
    if (!Number.isFinite(premium) || premium < -100 || premium > 1000) {
      setError(t('holding.errorPremium'))
      return
    }
    let purchase: Holding['purchase']
    if (form.purchaseEnabled) {
      const total = parseNumber(form.purchaseTotal)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(form.purchaseDate)) {
        setError(t('holding.errorPurchaseDate'))
        return
      }
      if (!Number.isFinite(total) || total < 0) {
        setError(t('holding.errorPurchasePrice'))
        return
      }
      purchase = {
        date: form.purchaseDate,
        total,
        currency: form.purchaseCurrency
      }
    }

    const next: Holding = {
      id: holding?.id ?? crypto.randomUUID(),
      name: form.name.trim(),
      kind: form.kind,
      metal: form.metal,
      ...(selectedCatalog ? { catalogId: selectedCatalog.id } : {}),
      quantity,
      fineWeightG: fineWeight,
      purity,
      premiumPct: premium,
      priceMode: form.priceMode,
      ...(purchase ? { purchase } : {}),
      ...(form.note.trim() ? { note: form.note.trim() } : {}),
      addedAt:
        holding?.addedAt ??
        (purchase ? `${purchase.date}T12:00:00.000Z` : new Date().toISOString())
    }

    setSaving(true)
    try {
      if (holding) {
        updateHolding(next)
        pushToast(t('portfolio.positionUpdated'), 'success')
      } else {
        addHolding(next)
        pushToast(t('portfolio.positionAdded'), 'success')
      }
      onClose()
    } catch (saveError) {
      setError(errorText(saveError))
    } finally {
      setSaving(false)
    }
  }

  function submit(): void {
    setError(null)
    if (transaction === 'sell') submitSale()
    else submitBuy()
  }

  const totalFine =
    Number.isFinite(quantity) && Number.isFinite(fineWeight) ? quantity * fineWeight : 0
  const saleFineTotal =
    saleGroup && Number.isFinite(saleQuantityNumber)
      ? saleQuantityNumber * saleGroup.fineWeightG
      : undefined

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="modal holding-modal"
        role="dialog"
        aria-modal="true"
        aria-label={holding ? t('holding.titleEdit') : t('holding.titleAdd')}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label={t('common.close')}
        >
          <X size={18} />
        </button>
        <div className="modal-heading">
          <span className="modal-icon">
            {transaction === 'sell' && !holding ? <Banknote size={20} /> : <Coins size={20} />}
          </span>
          <div>
            <span className="eyebrow">
              {holding
                ? t('holding.eyebrowEdit')
                : transaction === 'sell'
                  ? t('holding.eyebrowSell')
                  : t('holding.eyebrowNew')}
            </span>
            <h2>
              {holding
                ? t('holding.titleEdit')
                : transaction === 'sell'
                  ? t('holding.titleSell')
                  : t('holding.titleAdd')}
            </h2>
          </div>
        </div>

        {!holding && (
          <div className="transaction-toggle">
            <div className="segmented full" role="group" aria-label={`${t('holding.buy')} / ${t('holding.sell')}`}>
              <button
                type="button"
                className={transaction === 'buy' ? 'active' : ''}
                onClick={() => changeTransaction('buy')}
              >
                <ShoppingCart size={15} />
                {t('holding.buy')}
              </button>
              <button
                type="button"
                className={transaction === 'sell' ? 'active' : ''}
                onClick={() => changeTransaction('sell')}
                disabled={groups.length === 0}
                title={groups.length === 0 ? t('holding.noPositionsToSell') : undefined}
              >
                <Banknote size={15} />
                {t('holding.sell')}
              </button>
            </div>
            <span className="transaction-hint">
              {transaction === 'sell' ? t('holding.sellHint') : t('holding.buyHint')}
            </span>
          </div>
        )}

        {transaction === 'buy' || holding ? (
          <>
            <div className="form-section">
              <div className="form-section-title">{t('holding.article')}</div>
              <div className="form-grid">
                <div className="field span-2">
                  <label>{t('holding.searchLabel')}</label>
                  <CatalogCombobox
                    value={form.catalogId}
                    retail={market.retail}
                    retailEnabled={retailEnabled}
                    onSelect={selectCatalog}
                  />
                  <span className="field-hint">{t('holding.searchHint')}</span>
                </div>

                <div className="field">
                  <label htmlFor="holding-metal">{t('holding.metal')}</label>
                  <select
                    id="holding-metal"
                    value={form.metal}
                    disabled={Boolean(selectedCatalog)}
                    onChange={(event) => selectMetal(event.target.value as Metal)}
                  >
                    {METALS.map((metal) => (
                      <option key={metal} value={metal}>
                        {t(`metal.${metal}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="holding-kind">{t('holding.kind')}</label>
                  <select
                    id="holding-kind"
                    value={form.kind}
                    disabled={Boolean(selectedCatalog)}
                    onChange={(event) => update('kind', event.target.value as ItemKind)}
                  >
                    {ITEM_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {kind === 'coin' ? t('kind.coin') : t('kind.bar')}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field span-2">
                  <label htmlFor="holding-name">{t('holding.name')}</label>
                  <input
                    id="holding-name"
                    value={form.name}
                    onChange={(event) => update('name', event.target.value)}
                    placeholder={t('holding.namePlaceholder')}
                  />
                </div>

                <div className="field">
                  <label htmlFor="holding-quantity">{t('holding.quantity')}</label>
                  <input
                    id="holding-quantity"
                    inputMode="decimal"
                    value={form.quantity}
                    onChange={(event) => update('quantity', event.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="holding-weight">{t('holding.fineWeight')}</label>
                  <input
                    id="holding-weight"
                    inputMode="decimal"
                    value={form.fineWeight}
                    onChange={(event) => update('fineWeight', event.target.value)}
                    placeholder={t('holding.fineWeightPlaceholder')}
                  />
                </div>
                <div className="field">
                  <label htmlFor="holding-purity">{t('holding.purity')}</label>
                  <input
                    id="holding-purity"
                    inputMode="decimal"
                    value={form.purity}
                    onChange={(event) => update('purity', event.target.value)}
                    placeholder={t('holding.purityPlaceholder')}
                  />
                </div>
                <div className="field">
                  <label htmlFor="holding-premium">{t('holding.premium')}</label>
                  <input
                    id="holding-premium"
                    inputMode="decimal"
                    value={form.premium}
                    disabled={form.priceMode !== 'melt'}
                    onChange={(event) => update('premium', event.target.value)}
                    placeholder="0"
                  />
                  <span className="field-hint">
                    {form.priceMode === 'melt'
                      ? t('holding.premiumHint')
                      : t('holding.premiumDisabled')}
                  </span>
                </div>

                <div className="field span-2">
                  <label htmlFor="holding-price-mode">{t('holding.priceMode')}</label>
                  <select
                    id="holding-price-mode"
                    value={form.priceMode}
                    onChange={(event) =>
                      update('priceMode', event.target.value as FormState['priceMode'])
                    }
                  >
                    <option value="melt">{t('holding.priceMode.melt')}</option>
                    <option
                      value="ask"
                      disabled={!retailEnabled || !hasGoldDeReference(form.catalogId)}
                    >
                      {t('holding.priceMode.ask')}
                    </option>
                    <option
                      value="bid"
                      disabled={
                        !retailEnabled ||
                        !hasGoldDeReference(form.catalogId) ||
                        retailQuote?.bid === undefined
                      }
                    >
                      {t('holding.priceMode.bid')}
                    </option>
                  </select>
                  <span className="field-hint">
                    {retailLoading ? (
                      <span className="price-loading">
                        <Loader2 size={12} className="spin" /> {t('holding.priceLoading')}
                      </span>
                    ) : retailQuote ? (
                      <>
                        {t('holding.priceInfo', {
                          ask: formatMoney(displayRetail(retailQuote.ask), currency),
                          bid:
                            retailQuote.bid !== undefined
                              ? formatMoney(displayRetail(retailQuote.bid), currency)
                              : '–'
                        })}
                        {retailQuote.bid === undefined ? t('holding.priceNoBid') : ''}
                      </>
                    ) : form.catalogId && hasGoldDeReference(form.catalogId) ? (
                      retailError ?? t('holding.priceUnavailable')
                    ) : (
                      t('holding.freePosition')
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="preview-strip">
              <div>
                <span>{t('holding.fineTotal')}</span>
                <strong>{formatGrams(totalFine)}</strong>
              </div>
              <div>
                <span>
                  {form.priceMode === 'melt' || retailDisplay === undefined
                    ? t('holding.currentMelt')
                    : form.priceMode === 'bid'
                      ? t('holding.dealerBidValue')
                      : t('holding.dealerAskValue')}
                </span>
                <strong>{formatMoney(previewValue, currency)}</strong>
              </div>
              <div className="preview-note">
                <Info size={13} />
                <span>
                  {form.priceMode === 'melt'
                    ? t('holding.pricesPremium')
                    : retailDisplay === undefined
                      ? t('holding.dealerUnavailable')
                      : t('holding.currentDealer')}
                </span>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-title-row">
                <div>
                  <div className="form-section-title">{t('holding.purchaseData')}</div>
                  <p className="form-section-note">{t('holding.purchaseHint')}</p>
                </div>
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={form.purchaseEnabled}
                    onChange={(event) => update('purchaseEnabled', event.target.checked)}
                  />
                  <span />
                </label>
              </div>

              {form.purchaseEnabled && (
                <div className="form-grid purchase-grid">
                  <div className="field">
                    <label htmlFor="holding-purchase-date">{t('holding.purchaseDate')}</label>
                    <input
                      id="holding-purchase-date"
                      type="date"
                      value={form.purchaseDate}
                      max={todayKey()}
                      onChange={(event) => update('purchaseDate', event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="holding-purchase-total">{t('holding.purchaseTotal')}</label>
                    <input
                      id="holding-purchase-total"
                      inputMode="decimal"
                      value={form.purchaseTotal}
                      onChange={(event) => update('purchaseTotal', event.target.value)}
                      placeholder={t('common.numberPlaceholder')}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="holding-purchase-currency">{t('common.currency')}</label>
                    <select
                      id="holding-purchase-currency"
                      value={form.purchaseCurrency}
                      onChange={(event) =>
                        update('purchaseCurrency', event.target.value as Currency)
                      }
                    >
                      {CURRENCIES.map((entry) => (
                        <option key={entry} value={entry}>
                          {t(`currency.${entry}`)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="field">
              <label htmlFor="holding-note">{t('holding.note')}</label>
              <input
                id="holding-note"
                value={form.note}
                onChange={(event) => update('note', event.target.value)}
                placeholder={t('holding.notePlaceholder')}
              />
            </div>
          </>
        ) : (
          <>
            <div className="form-section">
              <div className="form-section-title">{t('holding.salePosition')}</div>
              <div className="form-grid">
                <div className="field span-2">
                  <label htmlFor="sale-position">{t('holding.selectPosition')}</label>
                  <select
                    id="sale-position"
                    value={saleGroupKey}
                    onChange={(event) => selectSaleGroup(event.target.value)}
                  >
                    <option value="">{t('holding.selectPositionPlaceholder')}</option>
                    {groups.map((group) => (
                      <option key={group.key} value={group.key}>
                        {catalogDisplayName(group.catalogId, group.name, t)} ·{' '}
                        {formatNumber(group.quantity, 4)} {t('common.pieces')} ·{' '}
                        {formatGrams(group.fineWeightTotal)}
                      </option>
                    ))}
                  </select>
                </div>

                {saleGroup && (
                  <div className="selected-position span-2">
                    <MetalBadge metal={saleGroup.metal} size={34} />
                    <div>
                      <strong>{catalogDisplayName(saleGroup.catalogId, saleGroup.name, t)}</strong>
                      <span>
                        {saleGroup.kind === 'coin' ? t('kind.coin') : t('kind.bar')} ·{' '}
                        {formatPercent(saleGroup.purity * 100, { digits: 2 })} ·{' '}
                        {formatGrams(saleGroup.fineWeightG)} {t('common.fine')}
                      </span>
                    </div>
                  </div>
                )}

                <div className="field">
                  <label htmlFor="sale-quantity">{t('holding.saleQuantity')}</label>
                  <span className={`stock-hint ${saleStockError ? 'negative' : ''}`}>
                    {saleGroup
                      ? t('holding.currentStock', {
                          quantity: formatNumber(saleGroup.quantity, 4),
                          grams: formatGrams(saleGroup.fineWeightTotal)
                        })
                      : t('holding.stockUnavailable')}
                  </span>
                  <input
                    id="sale-quantity"
                    inputMode="decimal"
                    value={saleQuantity}
                    onChange={(event) => setSaleQuantity(event.target.value)}
                  />
                  {saleStockError && saleGroup && (
                    <span className="field-hint negative">
                      {t('holding.onlyAvailable', {
                        quantity: formatNumber(saleGroup.quantity, 4)
                      })}
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="sale-price-mode">{t('holding.priceBasisSale')}</label>
                  <select
                    id="sale-price-mode"
                    value={form.priceMode}
                    onChange={(event) => {
                      update('priceMode', event.target.value as FormState['priceMode'])
                      setSaleTotalTouched(false)
                    }}
                  >
                    <option
                      value="bid"
                      disabled={
                        !retailEnabled ||
                        !hasGoldDeReference(form.catalogId) ||
                        retailQuote?.bid === undefined
                      }
                    >
                      {t('holding.priceBasisBid')}
                    </option>
                    <option
                      value="ask"
                      disabled={!retailEnabled || !hasGoldDeReference(form.catalogId)}
                    >
                      {t('holding.priceBasisAsk')}
                    </option>
                    <option value="melt">{t('holding.priceBasisMelt')}</option>
                  </select>
                  <span className="field-hint">
                    {retailLoading ? (
                      <span className="price-loading">
                        <Loader2 size={12} className="spin" /> {t('holding.priceLoading')}
                      </span>
                    ) : retailQuote ? (
                      t('holding.priceInfo', {
                        ask: formatMoney(displayRetail(retailQuote.ask), currency),
                        bid:
                          retailQuote.bid !== undefined
                            ? formatMoney(displayRetail(retailQuote.bid), currency)
                            : '–'
                      })
                    ) : form.catalogId && hasGoldDeReference(form.catalogId) ? (
                      retailError ?? t('holding.priceUnavailable')
                    ) : (
                      t('holding.priceBasisHint')
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="preview-strip sale-preview">
              <div>
                <span>{t('holding.saleQuantity')}</span>
                <strong>
                  {Number.isFinite(saleQuantityNumber)
                    ? `${formatNumber(saleQuantityNumber, 4)} ${t('common.pieces')} · ${formatGrams(saleFineTotal)}`
                    : '–'}
                </strong>
              </div>
              <div>
                <span>{t('holding.saleProceeds')}</span>
                <strong>{formatMoney(salePreviewTotal, saleCurrency)}</strong>
              </div>
              <div>
                <span>{t('holding.remaining')}</span>
                <strong>
                  {saleRemaining === undefined
                    ? '–'
                    : `${formatNumber(Math.max(0, saleRemaining), 4)} ${t('common.pieces')}`}
                </strong>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-title">{t('holding.saleData')}</div>
              <div className="form-grid purchase-grid">
                <div className="field">
                  <label htmlFor="sale-date">{t('holding.saleDate')}</label>
                  <input
                    id="sale-date"
                    type="date"
                    value={saleDate}
                    max={todayKey()}
                    onChange={(event) => setSaleDate(event.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="sale-total">{t('holding.saleTotal')}</label>
                  <input
                    id="sale-total"
                    inputMode="decimal"
                    value={saleTotal}
                    onChange={(event) => {
                      setSaleTotal(event.target.value)
                      setSaleTotalTouched(true)
                    }}
                    placeholder={t('common.numberPlaceholder')}
                  />
                  <span className="field-hint">
                    {saleTotalTouched && saleCalculatedTotal !== undefined ? (
                      <button
                        type="button"
                        className="link-button"
                        onClick={() => setSaleTotalTouched(false)}
                      >
                        {t('holding.saleTakeSuggestion', {
                          value: formatMoney(saleCalculatedTotal, saleCurrency)
                        })}
                      </button>
                    ) : (
                      t('holding.saleSuggestion')
                    )}
                  </span>
                </div>
                <div className="field">
                  <label htmlFor="sale-currency">{t('common.currency')}</label>
                  <select
                    id="sale-currency"
                    value={saleCurrency}
                    onChange={(event) => setSaleCurrency(event.target.value as Currency)}
                  >
                    {CURRENCIES.map((entry) => (
                      <option key={entry} value={entry}>
                        {t(`currency.${entry}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </>
        )}

        {error && <div className="inline-alert">{error}</div>}

        <div className="modal-actions">
          <button type="button" className="button ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="button primary"
            onClick={submit}
            disabled={
              saving ||
              (transaction === 'sell' &&
                (!saleGroup ||
                  saleStockError ||
                  !Number.isFinite(saleQuantityNumber) ||
                  saleQuantityNumber <= 0))
            }
          >
            {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
            {holding
              ? t('holding.saveChanges')
              : transaction === 'sell'
                ? t('holding.saleButton')
                : t('holding.saveBuy')}
          </button>
        </div>
      </div>
    </div>
  )
}
