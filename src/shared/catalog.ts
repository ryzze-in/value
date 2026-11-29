import { TROY_OUNCE_GRAMS, type ItemKind, type Metal } from './types'

export interface CatalogItem {
  id: string
  name: string
  metal: Metal
  kind: ItemKind
  /** Fine metal content per unit, grams. */
  fineWeightG: number
  purity: number
  keywords?: string[]
  popular?: boolean
}

const oz = (value: number): number => Math.round(value * TROY_OUNCE_GRAMS * 10000) / 10000
const round4 = (value: number): number => Math.round(value * 10000) / 10000

const goldCoins: CatalogItem[] = [
  {
    id: 'gold-krugerrand-1oz',
    name: 'Krügerrand 1 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9167,
    keywords: ['südafrika', 'south africa', 'krüger'],
    popular: true
  },
  {
    id: 'gold-krugerrand-12oz',
    name: 'Krügerrand 1/2 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.5),
    purity: 0.9167,
    keywords: ['südafrika', 'south africa']
  },
  {
    id: 'gold-krugerrand-14oz',
    name: 'Krügerrand 1/4 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.25),
    purity: 0.9167,
    keywords: ['südafrika', 'south africa']
  },
  {
    id: 'gold-krugerrand-110oz',
    name: 'Krügerrand 1/10 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.1),
    purity: 0.9167,
    keywords: ['südafrika', 'south africa']
  },
  {
    id: 'gold-arche-noah-1oz',
    name: 'Arche Noah 1 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9999,
    keywords: ['armenien', 'armenia', 'noah'],
    popular: true
  },
  {
    id: 'gold-arche-noah-12oz',
    name: 'Arche Noah 1/2 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.5),
    purity: 0.9999,
    keywords: ['armenien', 'armenia', 'noah']
  },
  {
    id: 'gold-arche-noah-14oz',
    name: 'Arche Noah 1/4 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.25),
    purity: 0.9999,
    keywords: ['armenien', 'armenia', 'noah']
  },
  {
    id: 'gold-maple-1oz',
    name: 'Maple Leaf 1 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9999,
    keywords: ['kanada', 'canada', 'ahornblatt'],
    popular: true
  },
  {
    id: 'gold-maple-12oz',
    name: 'Maple Leaf 1/2 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.5),
    purity: 0.9999,
    keywords: ['kanada', 'canada']
  },
  {
    id: 'gold-maple-14oz',
    name: 'Maple Leaf 1/4 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.25),
    purity: 0.9999,
    keywords: ['kanada', 'canada']
  },
  {
    id: 'gold-maple-110oz',
    name: 'Maple Leaf 1/10 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.1),
    purity: 0.9999,
    keywords: ['kanada', 'canada']
  },
  {
    id: 'gold-eagle-1oz',
    name: 'American Eagle 1 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9167,
    keywords: ['usa', 'vereinigte staaten'],
    popular: true
  },
  {
    id: 'gold-eagle-12oz',
    name: 'American Eagle 1/2 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.5),
    purity: 0.9167,
    keywords: ['usa']
  },
  {
    id: 'gold-eagle-14oz',
    name: 'American Eagle 1/4 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.25),
    purity: 0.9167,
    keywords: ['usa']
  },
  {
    id: 'gold-eagle-110oz',
    name: 'American Eagle 1/10 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.1),
    purity: 0.9167,
    keywords: ['usa']
  },
  {
    id: 'gold-philharmonic-1oz',
    name: 'Wiener Philharmoniker 1 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9999,
    keywords: ['österreich', 'austria', 'wien'],
    popular: true
  },
  {
    id: 'gold-philharmonic-12oz',
    name: 'Wiener Philharmoniker 1/2 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.5),
    purity: 0.9999,
    keywords: ['österreich', 'austria']
  },
  {
    id: 'gold-philharmonic-14oz',
    name: 'Wiener Philharmoniker 1/4 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.25),
    purity: 0.9999,
    keywords: ['österreich', 'austria']
  },
  {
    id: 'gold-philharmonic-110oz',
    name: 'Wiener Philharmoniker 1/10 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.1),
    purity: 0.9999,
    keywords: ['österreich', 'austria']
  },
  {
    id: 'gold-britannia-1oz',
    name: 'Britannia 1 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9999,
    keywords: ['uk', 'england', 'großbritannien'],
    popular: true
  },
  {
    id: 'gold-britannia-12oz',
    name: 'Britannia 1/2 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.5),
    purity: 0.9999,
    keywords: ['uk', 'england']
  },
  {
    id: 'gold-britannia-14oz',
    name: 'Britannia 1/4 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.25),
    purity: 0.9999,
    keywords: ['uk', 'england']
  },
  {
    id: 'gold-britannia-110oz',
    name: 'Britannia 1/10 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(0.1),
    purity: 0.9999,
    keywords: ['uk', 'england']
  },
  {
    id: 'gold-kangaroo-1oz',
    name: 'Australian Kangaroo 1 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9999,
    keywords: ['australien', 'australia', 'känguru', 'nugget']
  },
  {
    id: 'gold-buffalo-1oz',
    name: 'American Buffalo 1 oz',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9999,
    keywords: ['usa', 'büffel']
  },
  {
    id: 'gold-panda-30g',
    name: 'Chinese Panda 30 g',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: 30,
    purity: 0.999,
    keywords: ['china', 'panda'],
    popular: true
  },
  {
    id: 'gold-panda-1oz',
    name: 'Chinese Panda 1 oz (bis 2015)',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.999,
    keywords: ['china', 'panda']
  },
  {
    id: 'gold-sovereign',
    name: 'Sovereign',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: round4(7.3224),
    purity: 0.9167,
    keywords: ['uk', 'england', 'großbritannien', 'pound']
  },
  {
    id: 'gold-half-sovereign',
    name: 'Half Sovereign',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: round4(3.6612),
    purity: 0.9167,
    keywords: ['uk', 'england', 'großbritannien']
  },
  {
    id: 'gold-ducat',
    name: 'Dukat (Österreich)',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: round4(3.442),
    purity: 0.986,
    keywords: ['österreich', 'austria', 'dukat']
  },
  {
    id: 'gold-krone-20',
    name: '20 Kronen (Österreich)',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: round4(6.0976),
    purity: 0.9,
    keywords: ['österreich', 'austria', 'krone']
  },
  {
    id: 'gold-krone-100',
    name: '100 Kronen (Österreich)',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: round4(30.4878),
    purity: 0.9,
    keywords: ['österreich', 'austria', 'krone']
  },
  {
    id: 'gold-vreneli-20',
    name: 'Vreneli 20 Franken',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: round4(5.8064),
    purity: 0.9,
    keywords: ['schweiz', 'switzerland', 'helvetia']
  },
  {
    id: 'gold-vreneli-10',
    name: 'Vreneli 10 Franken',
    metal: 'gold',
    kind: 'coin',
    fineWeightG: round4(2.9032),
    purity: 0.9,
    keywords: ['schweiz', 'switzerland']
  }
]

const goldBars: CatalogItem[] = [
  { grams: 1 },
  { grams: 2 },
  { grams: 5 },
  { grams: 10 },
  { grams: 20 },
  { grams: 50 },
  { grams: 100 },
  { grams: 250 },
  { grams: 500 },
  { grams: 1000 }
].map(({ grams }) => ({
  id: `gold-bar-${grams}g`,
  name: `Goldbarren ${grams} g`,
  metal: 'gold' as const,
  kind: 'bar' as const,
  fineWeightG: grams,
  purity: 0.9999,
  popular: grams === 1 || grams === 10 || grams === 100
}))

goldBars.push({
  id: 'gold-bar-1oz',
  name: 'Goldbarren 1 oz',
  metal: 'gold',
  kind: 'bar',
  fineWeightG: oz(1),
  purity: 0.9999
})

const silverCoins: CatalogItem[] = [
  {
    id: 'silver-maple-1oz',
    name: 'Maple Leaf 1 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9999,
    keywords: ['kanada', 'canada'],
    popular: true
  },
  {
    id: 'silver-arche-noah-1oz',
    name: 'Arche Noah 1 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.999,
    keywords: ['armenien', 'armenia', 'noah'],
    popular: true
  },
  {
    id: 'silver-arche-noah-12oz',
    name: 'Arche Noah 1/2 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(0.5),
    purity: 0.999,
    keywords: ['armenien', 'armenia', 'noah']
  },
  {
    id: 'silver-arche-noah-14oz',
    name: 'Arche Noah 1/4 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(0.25),
    purity: 0.999,
    keywords: ['armenien', 'armenia', 'noah']
  },
  {
    id: 'silver-arche-noah-5oz',
    name: 'Arche Noah 5 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(5),
    purity: 0.999,
    keywords: ['armenien', 'armenia', 'noah']
  },
  {
    id: 'silver-arche-noah-10oz',
    name: 'Arche Noah 10 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(10),
    purity: 0.999,
    keywords: ['armenien', 'armenia', 'noah']
  },
  {
    id: 'silver-arche-noah-1kg',
    name: 'Arche Noah 1 kg',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: 1000,
    purity: 0.999,
    keywords: ['armenien', 'armenia', 'noah']
  },
  {
    id: 'silver-eagle-1oz',
    name: 'American Eagle 1 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.999,
    keywords: ['usa'],
    popular: true
  },
  {
    id: 'silver-philharmonic-1oz',
    name: 'Wiener Philharmoniker 1 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.999,
    keywords: ['österreich', 'austria'],
    popular: true
  },
  {
    id: 'silver-britannia-1oz',
    name: 'Britannia 1 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.999,
    keywords: ['uk', 'england']
  },
  {
    id: 'silver-kookaburra-1oz',
    name: 'Kookaburra 1 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.999,
    keywords: ['australien', 'australia']
  },
  {
    id: 'silver-koala-1oz',
    name: 'Koala 1 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.999,
    keywords: ['australien', 'australia']
  },
  {
    id: 'silver-panda-30g',
    name: 'Chinese Panda 30 g',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: 30,
    purity: 0.999,
    keywords: ['china', 'panda']
  },
  {
    id: 'silver-krugerrand-1oz',
    name: 'Silber-Krügerrand 1 oz',
    metal: 'silver',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.999,
    keywords: ['südafrika', 'south africa']
  }
]

const silverBars: CatalogItem[] = [
  { grams: 50 },
  { grams: 100 },
  { grams: 250 },
  { grams: 500 },
  { grams: 1000 }
].map(({ grams }) => ({
  id: `silver-bar-${grams}g`,
  name: `Silberbarren ${grams} g`,
  metal: 'silver' as const,
  kind: 'bar' as const,
  fineWeightG: grams,
  purity: 0.999,
  popular: grams === 100 || grams === 1000
}))

silverBars.push({
  id: 'silver-bar-1oz',
  name: 'Silberbarren 1 oz',
  metal: 'silver',
  kind: 'bar',
  fineWeightG: oz(1),
  purity: 0.999,
  popular: true
})

const platinumCoins: CatalogItem[] = [
  {
    id: 'platinum-maple-1oz',
    name: 'Maple Leaf 1 oz',
    metal: 'platinum',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9995,
    keywords: ['kanada', 'canada'],
    popular: true
  },
  {
    id: 'platinum-eagle-1oz',
    name: 'American Eagle 1 oz',
    metal: 'platinum',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9995,
    keywords: ['usa']
  },
  {
    id: 'platinum-britannia-1oz',
    name: 'Britannia 1 oz',
    metal: 'platinum',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9995,
    keywords: ['uk', 'england']
  },
  {
    id: 'platinum-philharmonic-1oz',
    name: 'Wiener Philharmoniker 1 oz',
    metal: 'platinum',
    kind: 'coin',
    fineWeightG: oz(1),
    purity: 0.9995,
    keywords: ['österreich', 'austria']
  }
]

const platinumBars: CatalogItem[] = [
  { grams: 50 },
  { grams: 100 },
  { grams: 250 },
  { grams: 500 },
  { grams: 1000 }
].map(({ grams }) => ({
  id: `platinum-bar-${grams}g`,
  name: `Platinbarren ${grams} g`,
  metal: 'platinum' as const,
  kind: 'bar' as const,
  fineWeightG: grams,
  purity: 0.9995
}))

platinumBars.push({
  id: 'platinum-bar-1oz',
  name: 'Platinbarren 1 oz',
  metal: 'platinum',
  kind: 'bar',
  fineWeightG: oz(1),
  purity: 0.9995
})

export const CATALOG: CatalogItem[] = [
  ...goldCoins,
  ...goldBars,
  ...silverCoins,
  ...silverBars,
  ...platinumCoins,
  ...platinumBars
]

export function catalogItem(id: string | undefined): CatalogItem | undefined {
  if (!id) return undefined
  return CATALOG.find((entry) => entry.id === id)
}

export function searchCatalog(query: string, metal?: Metal): CatalogItem[] {
  const normalized = query.trim().toLowerCase()
  return CATALOG.filter((entry) => {
    if (metal && entry.metal !== metal) return false
    if (!normalized) return true
    const haystack = [entry.name, entry.id, ...(entry.keywords ?? [])].join(' ').toLowerCase()
    return haystack.includes(normalized)
  })
}
