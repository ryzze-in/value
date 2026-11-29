# Datenquellen und Parser

Stand der Recherche: **29. November 2026**. Ziel waren kostenlos nutzbare Quellen für
Gold, Silber und Platin (aktuell + Tageshistorie), ohne zwingenden API-Schlüssel, plus
Wechselkurse für die Umrechnung in EUR/CHF/GBP.

## Anforderungen

- Aktuelle Preise für **XAU (Gold)**, **XAG (Silber)**, **XPT (Platin)**.
- Tageshistorie möglichst lang, mindestens einige Jahre.
- Keine Registrierung für den Out-of-the-Box-Betrieb.
- Preise in **USD je Feinunze** (oder in eine solche Einheit normalisierbar).
- Rechtlich vertretbare Nutzung für eine private Desktop-App.

## Bewertete Quellen

| Quelle | Daten | Kosten/Key | Historie | Bewertung |
| --- | --- | --- | --- | --- |
| **Yahoo Finance Chart API** | Futures GC=F, SI=F, PL=F | kostenlos, kein Key | täglich, bis ~2000 | **Standardquelle**. Inoffiziell, Rate-Limits/ToS beachten. Futures können vom Spot abweichen. |
| **Gold-API.com** | Spot XAU/XAG/XPT | kostenlos, kein Key | nein | **Fallback für aktuelle Kurse**. Sehr einfache JSON-Antwort. |
| **GOLD.DE** | Händler-Verkauf/Ankauf je Münz-/Barrentyp | kostenlos, kein Key | nein (Produktpreise) | **Händlerpreisquelle**. HTML-Preisvergleich; pro Stückelung abrufbar. |
| **Goldprice.org** | Spot XAU/XAG | kostenlos, kein Key | nein | **Fallback für Gold/Silber**. Benötigt Browser-User-Agent und Referer. |
| **Stooq CSV** | XAUUSD/XAGUSD/XPTUSD | kostenlos, kein Key | täglich, lang | Parser vorhanden, standardmäßig **deaktiviert**: Cloudflare-Challenge blockte Abrufe am 29.11.2026. |
| **LBMA / ICE IBA** | London Benchmarks | **lizenzpflichtig** | ja | Nicht integriert. Ohne Lizenz keine Nutzung/Weitergabe der Benchmarkdaten. |
| **NBP (Polen)** | Goldpreis PLN/g | kostenlos | seit 2013 | Offizielle API, aber nur Gold und PLN. Müsste über NBP-USD/PLN normalisiert werden; Kandidat für eine spätere Quelle. |
| **Metals-API** | XAU/XAG/XPT + Historie | Free-Tier mit Key | ja | Kandidat für „Eigene JSON-Quelle“ mit `Authorization`-Header; Kontingente prüfen. |
| **GoldAPI.io** | XAU/XAG/XPT/XPD | Free-Tier mit Key | täglich | Kandidat; Free-Tier ca. 150 Requests/Monat. |
| **MetalpriceAPI** | Metalle + FX | Free-Tier mit Key | ja | Kandidat; Key erforderlich. |
| **Metal Sentinel (RapidAPI)** | Metalle + Historie | Free-Tier mit Key | ja | Kandidat; RapidAPI-Header nötig. |
| **goldprice.dev** | Spot/Futures, 30 Tage Historie | keylos limitiert; Free-Key | 30 Tage | Attraktiv, aber Historie kurz und Attribution nötig; nicht als Standard eingebaut. |
| **Frankfurter / ECB** | FX-Referenzkurse | kostenlos, kein Key | seit 1999 | **Fest integriert** für Währungsumrechnung. |

### Warum nicht LBMA?

Die LBMA-Seite verweist für historische Tabellen auf das MyLBMA-Portal und macht klar,
dass für die Nutzung der Benchmarkdaten eine Lizenz von ICE Benchmark Administration
erforderlich ist. Eine Integration ohne Lizenz wäre rechtlich nicht sauber. Deshalb nutzt
value standardmäßig COMEX-Futures von Yahoo als Näherung und erlaubt dem Nutzer, später
eine lizenzierte Quelle über die Einstellungen zu ergänzen.

### Warum ist Stooq deaktiviert?

Stooq liefert eigentlich saubere CSV-Historie:

```
https://stooq.com/q/d/l/?s=xauusd&i=d&d1=20260101&d2=20261129
```

Am 29.11.2026 antwortete der Server jedoch mit einer JavaScript-/Cloudflare-Challenge
statt CSV. Der Parser ist trotzdem implementiert (inklusive klarer Fehlermeldung), damit
die Quelle genutzt werden kann, wenn Stooq wieder direkt erreichbar ist. In den
Einstellungen lässt sie sich aktivieren.

## Integrierte Adapter

### 1. Yahoo Finance (`yahoo`)

Aktuell:

```
GET https://query1.finance.yahoo.com/v8/finance/chart/GC=F?range=5d&interval=1d
```

Historie:

```
GET https://query1.finance.yahoo.com/v8/finance/chart/{symbol}
    ?period1={unixFrom}&period2={unixTo}&interval=1d
```

Standard-Symbole:

- Gold: `GC=F` (COMEX Gold Futures)
- Silber: `SI=F` (COMEX Silver Futures)
- Platin: `PL=F` (NYMEX Platinum Futures)

Parser:

- `chart.result[0].timestamp[]` + `indicators.quote[0].close[]` → Tagespunkte.
- `meta.regularMarketPrice` für den aktuellen Kurs.
- Vortagesschluss: letzter gültiger Close **vor** dem aktuellen Handelstag aus derselben
  5-Tage-Reihe (nicht `chartPreviousClose`, das sich auf den Range-Anfang bezieht).
- `null`-Closes werden übersprungen; Zeitstempel werden als UTC-Datum abgelegt.

Hinweise:

- Futures-Kurse enthalten eine Laufzeitprämie und weichen vom Spotpreis ab.
- Die API ist inoffiziell; bei Änderungen schlägt die Quelle fehl und value nutzt den
  nächsten Adapter.

### 2. Gold-API.com (`gold-api`)

```
GET https://api.gold-api.com/price/XAU
GET https://api.gold-api.com/price/XAG
GET https://api.gold-api.com/price/XPT
```

Antwort enthält `price` (USD/oz) und `updatedAt`. Keine Historie. Wird als Fallback für
aktuelle Kurse verwendet.

### 3. Goldprice.org (`goldprice-org`)

```
GET https://data-asg.goldprice.org/dbXRates/USD
Header: User-Agent, Referer: https://goldprice.org/, Origin: https://goldprice.org
```

Antwort: `items[0].xauPrice`, `items[0].xagPrice`, `xauClose`, `xagClose`, `ts`.
Nur Gold und Silber; Platin wird übersprungen.

### 4. Stooq (`stooq`)

```
GET https://stooq.com/q/d/l/?s={symbol}&i=d&d1=YYYYMMDD&d2=YYYYMMDD
```

CSV-Spalten: `Date,Open,High,Low,Close,Volume`. Parser nimmt `Date` und `Close`.
Aktueller Kurs = letzte Zeile der letzten 10 Tage. Cloudflare-Challenge wird als
HTML erkannt und als verständlicher Fehler gemeldet.

### 5. Eigene JSON-Quelle (`generic-json`)

Konfigurierbar über Einstellungen:

- `currentUrl`, `historyUrl` mit Platzhaltern
  `{metal}`, `{metalLower}`, `{from}`, `{to}`, `{fromUnix}`, `{toUnix}`, `{today}`
- `currentPath`, `historyPath`, `datePath`, `valuePath`, `previousPath`
- `dateFormat`: `auto`, `iso`, `unix`, `unix-ms`, `dd.mm.yyyy`, `mm/dd/yyyy`
- `unit`: `oz`, `g`, `kg` (wird auf USD/Feinunze normalisiert)
- `metals`: kommaseparierte Liste
- `headers`: `Name: Wert` pro Zeile

Beispiel:

```json
{
  "currentUrl": "https://api.example.com/spot/{metal}",
  "currentPath": "data.price",
  "historyUrl": "https://api.example.com/history/{metal}?from={from}&to={to}",
  "historyPath": "data.prices",
  "datePath": "date",
  "valuePath": "close",
  "unit": "oz"
}
```

### 6. Eigene CSV-Quelle (`generic-csv`)

Konfigurierbar: `delimiter`, `hasHeader`, `dateColumn`, `valueColumn`, `dateFormat`,
`unit`, `metals`, `headers`. Spalten können per Name oder 0-basiertem Index angegeben
werden. Zahlen mit deutschem oder englischem Dezimaltrennzeichen werden erkannt.

### 7. GOLD.DE Händlerpreise (`goldde-retail`)

GOLD.DE stellt für jede Produktseite einen Preisvergleich auf. Die Seite wird mit dem
Parameter `stkl` in der gewünschten Stückelung abgerufen:

```
GET https://www.gold.de/kaufen/goldmuenzen/maple-leaf/?stkl=1%20oz
GET https://www.gold.de/kaufen/goldbarren/100-gramm/
GET https://www.gold.de/kaufen/platinbarren/?stkl=50%20g
```

Der Parser wertet die Angebotszeilen (`div.pv-row`) aus. Jede Zeile enthält in einem
`data-iframe`-Attribut die Parameter:

```
preis=3383.5500&preis_ankauf=3341.6600
```

- `preis` = Händlerverkaufspreis (Ask, was der Händler verlangt)
- `preis_ankauf` = Händlerankaufspreis (Bid, was der Händler beim Ankauf zahlt; `0` =
  nicht verfügbar)
- `pv-stkl` enthält die Stückelung (`Einheit: 1 oz`, `Gewicht: 100 g`)
- `pVsuvTXT` enthält Qualitätshinweise wie `2. Wahl`, `gebraucht`, `Proof`

value nimmt je Einheit den **günstigsten Verkaufspreis** und den **höchsten Ankaufspreis**
über alle passenden Standard-Angebote. `2. Wahl`, Proof/Polierte Platte und beschädigte
Angebote werden ausgeschlossen; unplausible Ankaufspreise über dem Verkaufspreis werden
verworfen. Über 70 Katalogartikel sind auf Produktseiten und Stückelungen abgebildet; die
Zuordnung liegt in `src/shared/retail.ts`.

Wichtige Einschränkungen:

- Die Seite ist ein Händler-Preisvergleich, kein amtlicher Benchmark. Preise sind
  indikativ und können sich zwischen Abruf und Anzeige ändern.
- Es gibt keine frei verfügbare historische Händlerpreisreihe. Für den Wertverlauf wird
  deshalb das aktuelle Verhältnis von Händlerpreis zu Metallwert auf die historischen
  Metallwerte angewendet. Das ist eine Näherung, keine echte Händlerpreis-Historie.
- Die GOLD.DE-AJAX-Schnittstelle (`/ajax/preisvergleich23.php`) war am 29.11.2026 nicht
  erreichbar (403). Deshalb nutzt value die statische Produktseite mit `?stkl=`.
- Bei sehr vielen Positionen werden entsprechend viele Produktseiten geladen; ein Cache
  (20 Minuten) reduziert die Abrufe.
- Die Nutzung erfolgt auf eigene Verantwortung; GOLD.DE kann Preise, Seitenstruktur oder
  Nutzungsbedingungen jederzeit ändern. Schlägt der Abruf fehl, bleibt der Metallwert als
  Fallback verfügbar.

### 8. Frankfurter / ECB (`fest integriert`)

```
GET https://api.frankfurter.dev/v1/{from}..{to}?base=USD&symbols=EUR,CHF,GBP
```

Die Antwort ist datumsweise verschachtelt: `rates[date][currency]` = Einheiten der
Währung pro USD. value speichert daraus eine Zeitreihe pro Währung und füllt Lücken
mit dem letzten bekannten Kurs auf. Der Zeitraum wird auf frühestens 1999-01-04
begrenzt.

## Fallback-Logik

1. Quellen werden nach `priority` aufsteigend sortiert (in der UI: von oben nach unten).
2. Für **aktuelle Kurse** wird pro Metall die erste Quelle verwendet, die das Metall
   unterstützt und erfolgreich antwortet.
3. Für die **Historie** gilt dasselbe; schlägt die erste Quelle fehl, wird die nächste
   probiert.
4. Fehlermeldungen werden gesammelt und in der UI als einklappbare Quellenhinweise
   angezeigt. Ein Fehlschlag einer Quelle verhindert die Nutzung der nächsten nicht.
5. Fehlt ein aktueller Kurs, aber es gibt eine Historie, wird der letzte Historienwert
   als aktueller Wert verwendet (inkl. Vortagesschluss).
6. **Händlerpreise** werden unabhängig von den Spotquellen nur für Katalogpositionen
   geladen. Ist die Option in den Einstellungen deaktiviert oder schlägt der Abruf fehl,
   fällt die Bewertung auf den Metallwert zurück.

## Cache

- HTTP-Antworten werden unter dem Electron-`userData`-Verzeichnis gecacht
  (`market-cache.json`), nicht in der verschlüsselten Portfoliodatei.
- TTL: aktuelle Kurse 5 Minuten, Historie 45 Minuten (bei laufendem Zeitraum) bzw.
  7 Tage (abgeschlossene Zeiträume), FX 12 Stunden.
- Maximal 400 Einträge; abgelaufene Einträge werden beim Laden verworfen.
- Der Cache enthält nur öffentliche Kursdaten, keine Portfolio- oder Passwortdaten.

## Rechtliches / Attribution

- **Yahoo Finance:** inoffizielle Schnittstelle; Nutzung auf eigenes Risiko. Für eine
  kommerzielle Verteilung sollte eine lizenzierte Datenquelle angebunden werden.
- **Gold-API.com / Goldprice.org / Stooq:** Nutzung nach den Bedingungen der Anbieter;
  Quellen werden in der App genannt.
- **Frankfurter:** Daten basieren auf ECB-Referenzkursen; keine Gewähr.
- **LBMA/ICE:** ohne Lizenz nicht verwenden.
- Die App ist keine Anlageberatung und garantiert keine Kursrichtigkeit.

## Quellen-URLs (Recherche)

- Yahoo Chart: <https://query1.finance.yahoo.com/v8/finance/chart/GC=F>
- Gold-API: <https://api.gold-api.com/price/XAU>
- GOLD.DE: <https://www.gold.de/kaufen/goldmuenzen/maple-leaf/>
- Goldprice.org: <https://data-asg.goldprice.org/dbXRates/USD>
- Stooq CSV: <https://stooq.com/q/d/l/?s=xauusd&i=d>
- Frankfurter: <https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR>
- LBMA Preise: <https://www.lbma.org.uk/prices-and-data/lbma-precious-metal-prices>
- NBP Gold: <https://api.nbp.pl/api/cenyzlota/last/5/?format=json>
