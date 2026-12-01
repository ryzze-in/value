# value

**Privates Edelmetall-Portfolio für den Desktop – verschlüsselt, lokal, plattformübergreifend.**

value verwaltet Münzen und Barren aus Gold, Silber und Platin, berechnet den aktuellen
Metall- oder Händlerwert aus Online-Kursen und zeigt – bei hinterlegten Kaufdaten – Einstand,
Gewinn und Wertverlauf. Alle Portfoliodaten liegen in einer einzelnen, passwortgeschützten
Datei, die sich über OneDrive, Dropbox, pCloud oder einen beliebigen anderen Dateidienst
synchronisieren lässt.

![Portfolio-Übersicht](docs/screenshots/dashboard.png)

| Wertverlauf | Einstellungen |
| --- | --- |
| ![Wertverlauf](docs/screenshots/history.png) | ![Einstellungen](docs/screenshots/settings.png) |

| Anmeldung | Autovervollständigung |
| --- | --- |
| ![Willkommen](docs/screenshots/welcome.png) | ![Autovervollständigung](docs/screenshots/autocomplete.png) |

| Position mit Händlerpreis | Verkauf erfassen |
| --- | --- |
| ![Position erfassen](docs/screenshots/holding.png) | ![Verkauf erfassen](docs/screenshots/sale.png) |

| Verkaufshistorie |
| --- |
| ![Verkaufshistorie](docs/screenshots/sales.png) |

Die Screenshots zeigen die deutsche Oberfläche. Die Sprache lässt sich in den Einstellungen
auf Deutsch, Englisch, Spanisch oder Französisch umstellen:

| English | Español |
| --- | --- |
| ![Englische Oberfläche](docs/screenshots/language-en.png) | ![Spanische Einstellungen](docs/screenshots/language-es.png) |

| Français |
| --- |
| ![Französische Oberfläche](docs/screenshots/language-fr.png) |

## Funktionen

- **Bestand erfassen:** typische Münzen und Barren (Krügerrand, Maple Leaf, Arche Noah,
  Philharmoniker, Britannia, Panda, Sovereign, Vreneli u. a.) sowie freie Positionen –
  mit **Autovervollständigung** für Münz- und Barrentypen.
- **Händlerpreise pro Typ:** aktuelle Verkaufs- und Ankaufspreise von GOLD.DE für die
  Katalogartikel (z. B. Maple Leaf, Arche Noah) – automatisch für Katalogpositionen,
  pro Position auf Metallwert oder Ankaufspreis umstellbar.
- **Kauf & Verkauf:** Beim Erfassen wird zwischen Kauf und Verkauf unterschieden. Ein
  Verkauf reduziert den bestehenden Bestand, prüft die verfügbare Menge und protokolliert
  den Verkaufserlös. Bei Verkauf wird der Händlerankaufspreis, bei Kauf der
  Händlerverkaufspreis vorausgewählt.
- **Feingewicht & Aufschlag:** Bewertung nach Feingewicht; Sammler-/Händleraufschlag pro
  Position optional.
- **Aktueller Wert:** Spotpreise für Gold, Silber und Platin, umgerechnet in EUR, USD, CHF
  oder GBP über tägliche ECB-Referenzkurse.
- **Kaufdaten:** Kaufdatum und Gesamtpreis optional. Daraus ergeben sich Einstand,
  Buchgewinn/-verlust und Rendite.
- **Wertverlauf:** historische Portfolioentwicklung mit Einstandslinie, Zeiträume 1 M, 6 M,
  1 J, 5 J und Max.
- **Übersichts-Zeitraum:** Das Chart auf der Übersichtsseite lässt sich zwischen 1 M, 3 M,
  6 M, 1 J, 5 J und Max umschalten. Die Auswahl wird automatisch in der verschlüsselten
  Datei gespeichert und beim nächsten Start wiederhergestellt. Derselbe Zeitraum gilt auch
  für die Sparklines der Metallkarten; Prozent- und Absolutveränderung dort beziehen sich
  auf den gewählten Zeitraum.
- **Sprachen:** Deutsch, English, Español und Français – inklusive Datums-, Zahlen- und
  Währungsformat. Englisch ist der Standard neuer Installationen; der Sprachumschalter ist
  auch auf der Loginseite verfügbar. Die Sprache wird pro Portfoliodatei gespeichert und
  hat nach dem Entsperren Vorrang vor der Geräteauswahl.
- **Angezeigte Metalle:** In den Einstellungen lässt sich festlegen, welche Spotpreis-Karten
  (Gold, Silber, Platin) auf der Übersichtsseite erscheinen. Portfoliowert und Allokation
  bleiben davon unberührt.
- **Update-Prüfung:** Die App kann automatisch nach neuen Versionen suchen – täglich,
  alle 12 Stunden, alle 3 Tage, wöchentlich oder gar nicht. Zusätzlich gibt es einen
  Button „Jetzt auf Updates prüfen“, die Anzeige der installierten und neuesten Version
  sowie den Zeitpunkt der letzten Prüfung. Die Update-Quelle ist eine öffentliche
  JSON-URL; das GitHub-Release-Format wird ebenfalls unterstützt.
- **Datenquellenverwaltung:** Quellen priorisieren, aktivieren, testen, bearbeiten und eigene
  JSON-/CSV-Schnittstellen hinzufügen.
- **Verschlüsselte Einzeldatei:** AES-256-GCM mit scrypt-Schlüsselableitung; automatische
  Speicherung und `.bak`-Sicherung.
- **Lokal & offline:** keine Konten, keine Cloud, keine Telemetrie. Nur Kursabfragen gehen
  ins Internet.

## Datenquellen

| Quelle | Zweck | Schlüssel | Standard |
| --- | --- | --- | --- |
| Yahoo Finance | Tageshistorie + Kurse (GC=F, SI=F, PL=F) | nein | aktiv |
| GOLD.DE | Händler-Verkaufs-/Ankaufspreise je Münz-/Barrentyp | nein | aktiv |
| Gold-API.com | aktuelle Spotpreise XAU/XAG/XPT | nein | aktiv (Fallback) |
| Goldprice.org | aktuelle Spotpreise Gold/Silber | nein | aktiv (Fallback) |
| Stooq (CSV) | Tageshistorie | nein | inaktiv (Bot-Schutz) |
| Frankfurter / ECB | historische Wechselkurse | nein | fest integriert |

Ausführliche Bewertung, Parser-Details und rechtliche Hinweise:
[docs/datenquellen.md](docs/datenquellen.md).

> Kurse sind indikativ, keine Anlageberatung. Yahoo-Futures können vom Spotpreis abweichen.
> GOLD.DE-Händlerpreise sind Preisvergleichsangaben und können sich ändern.
> LBMA-Benchmarks sind lizenzpflichtig und nicht enthalten.

## Installation (Entwicklung)

Voraussetzungen: **Node.js ≥ 22.12**, npm ≥ 10.

```powershell
npm install
npm run dev
```

Weitere Skripte:

```powershell
npm test          # Unit-Tests (Parser, Verschlüsselung, Bewertung)
npm run typecheck # TypeScript-Prüfung
npm run build     # Produktions-Build nach out/
npm run dist      # Windows-Installer + Portable unter release/
npm run dist:mac  # macOS DMG
npm run dist:linux# Linux AppImage
```

Der Electron-Binary-Download (ca. 160 MB) erfolgt automatisch beim `npm install`
(postinstall). Für aktuelle Kurse und Historie wird eine Internetverbindung benötigt.

### Fertige Windows-Builds

```powershell
npm run dist
```

erzeugt unter `release/`:

- `value-1.0.1-setup.exe` – Installer
- `value-1.0.1-portable.exe` – portable Anwendung

Die Builds sind nicht code-signiert; Windows SmartScreen kann daher warnen.
Falls `electron-builder` den Electron-Download nicht abschließen kann, lässt sich die
bereits installierte Distribution verwenden:

```powershell
npx electron-builder --win --config.electronDist=node_modules/electron/dist
```

## Erste Schritte

1. **Neues Portfolio** anlegen und einen Speicherort wählen. Für Synchronisation empfiehlt
   sich ein Ordner in OneDrive/Dropbox/pCloud.
2. Ein **Passwort** vergeben. Es schützt die Datei und kann nicht wiederhergestellt werden.
3. **Position hinzufügen:** Münze/Barren über die Autovervollständigung suchen oder eigene
   Werte eingeben, Anzahl und Feingewicht prüfen. Bei Katalogartikeln wird der aktuelle
   GOLD.DE-Händlerpreis geladen.
4. **Kauf oder Verkauf wählen:** Beim Kauf wird der Händlerverkaufspreis vorausgewählt.
   Beim Verkauf wird der aktuelle Bestand angezeigt, die Menge geprüft und der
   Händlerankaufspreis vorausgewählt.
5. **Bewertung wählen:** Metallwert (Spot + Aufschlag), Händlerverkaufs- oder
   Händlerankaufspreis.
6. Optional **Kaufdaten** aktivieren: Datum, Gesamtpreis und Währung.
7. Fertig – Dashboard, Preiskarten und Wertverlauf aktualisieren sich automatisch.

Zum Ausprobieren lässt sich im leeren Portfolio ein **Beispielportfolio** laden.

## Verschlüsselung & Dateiformat

Die Datei `*.value` ist ein JSON-Umschlag:

```json
{
  "format": "value-portfolio",
  "version": 1,
  "kdf": { "name": "scrypt", "n": 32768, "r": 8, "p": 1, "salt": "…" },
  "cipher": { "name": "aes-256-gcm", "iv": "…", "tag": "…" },
  "payload": "…"
}
```

- **Schlüsselableitung:** scrypt (N = 32768, r = 8, p = 1), 32-Byte-Schlüssel,
  16-Byte-Salt.
- **Verschlüsselung:** AES-256-GCM, 12-Byte-IV, 16-Byte-Auth-Tag, AAD
  `value-portfolio:v1`.
- Der Schlüssel wird nur im Hauptprozess gehalten, solange das Portfolio entsperrt ist.
  Das Passwort selbst wird **nie** gespeichert oder übertragen.
- Beim Speichern wird zuerst eine `.bak`-Kopie der vorherigen Version angelegt, dann
  atomar über eine temporäre Datei ersetzt.
- **Keine Wiederherstellung:** Passwort verloren = Daten verloren. Bitte zusätzlich
  regelmäßig Backups der Datei anlegen.

### Synchronisation

Die Datei ist bewusst ein einzelnes Artefakt. Sie kann in einem synchronisierten Ordner
liegen. Wichtig:

- Nicht gleichzeitig auf mehreren Geräten bearbeiten (Last-Write-Wins-Konflikte).
- Bei Konflikten die Synchronisations-Versionen prüfen; `.bak` und der Cloud-Dateiversionsverlauf
  helfen.
- Der App-Name, die Quelldefinitionen und die Einstellungen liegen **innerhalb** der
  verschlüsselten Datei und werden mit synchronisiert.
- Der Kurs-Cache liegt separat unter dem Electron-Benutzerdatenverzeichnis und enthält keine
  Portfolioinhalte.

## Eigene Datenquellen

Unter **Einstellungen → Datenquellen → Quelle hinzufügen** stehen die Typen
„Eigene JSON-API“ und „Eigene CSV-Quelle“ zur Verfügung.

URL-Platzhalter: `{metal}` (XAU/XAG/XPT), `{metalLower}`, `{from}`, `{to}`,
`{fromUnix}`, `{toUnix}`, `{today}`.

Beispiel JSON:

```json
{
  "currentUrl": "https://api.example.com/spot/{metal}",
  "historyUrl": "https://api.example.com/history/{metal}?start={from}&end={to}",
  "currentPath": "data.price",
  "historyPath": "data.prices",
  "datePath": "date",
  "valuePath": "close",
  "dateFormat": "auto",
  "unit": "oz",
  "metals": "gold,silver,platinum",
  "headers": "Authorization: Bearer TOKEN"
}
```

- Preise werden als **USD je Feinunze, Gramm oder Kilogramm** erwartet (`unit`).
- `datePath`/`valuePath` gelten bei der Historie relativ zu jedem Listeneintrag, beim
  aktuellen Kurs relativ zum Wurzelobjekt.
- Eigene Quellen werden erst nach einem erfolgreichen Test als zuverlässig markiert; die
  Reihenfolge in der Liste ist die Fallback-Reihenfolge.

## Architektur

```
src/
  main/        Electron-Hauptprozess: Fenster, IPC, Vault, HTTP/Cache
    vault.ts   AES-GCM/scrypt, atomisches Speichern, Sessions
    market.ts  Quellen-Fallback, Kurse, Historie, FX, Cache
    ipc.ts     typisierte IPC-Endpunkte
  preload/     contextBridge-API für den Renderer
  shared/      Domänenlogik (auch von Tests genutzt)
    catalog.ts Münz-/Barrenkatalog
    holdings.ts Positionsgruppen und FIFO-Verkäufe
    retail.ts  GOLD.DE-Zuordnung und HTML-Parser für Händlerpreise
    valuation.ts Bewertung, Zusammenfassung, Verlauf
    schema.ts  Zod-Validierung der Portfoliodatei
    sources/   Adapter und Parser
  renderer/    React-UI (Dashboard, Verlauf, Einstellungen)
    lib/i18n.ts Übersetzungen (DE/EN/ES/FR) und Formatierung
tests/         Vitest-Unit-Tests
docs/          Quellenrecherche und Screenshots
```

Technik: Electron 45, React 19, TypeScript, Vite/electron-vite, Zustand, Recharts, Zod.

## Tests

```powershell
npm test
```

Abgedeckt: Vault-Roundtrip, falsches Passwort, Passwortwechsel, Backup, Parsergenauigkeit
(Yahoo, Gold-API, Goldprice, Stooq, GOLD.DE-Händlerpreise, generische JSON-/CSV-Quellen),
Währungsumrechnung, Bewertung, Tagesveränderung, Verlauf, Schema-Validierung sowie die
Vollständigkeit aller Übersetzungsschlüssel in allen vier Sprachen.

## Sprachen

Die Oberfläche ist auf Deutsch, Englisch, Spanisch und Französisch verfügbar. Die Auswahl
unter **Einstellungen → Sprache** wirkt sofort und wird zusammen mit dem Portfolio
gespeichert. Bereits auf der Loginseite lässt sich die Sprache umschalten; diese
Geräteauswahl bleibt über Neustarts erhalten und wird beim Anlegen eines neuen Portfolios
übernommen. Bei einem bestehenden Portfolio hat nach dem Entsperren die in der Datei
gespeicherte Sprache Vorrang. Zahlen, Datum und Währung folgen dem jeweiligen Locale
(z. B. `22.025,13 €` vs. `€22,025.13`).

## Update-Prüfung

Unter **Einstellungen → Updates** lässt sich die automatische Prüfung konfigurieren
(Aus, alle 12 Stunden, täglich, alle 3 Tage, wöchentlich). Beim Start und während die App
geöffnet ist, wird eine fällige Prüfung ausgeführt. Der Button **Jetzt auf Updates prüfen**
funktioniert unabhängig von der automatischen Einstellung. Angezeigt werden die installierte
Version, die neueste gefundene Version, der Zeitpunkt der letzten Prüfung und – falls
vorhanden – ein Download-Link.

Die Update-Quelle ist eine öffentliche JSON-URL. Standardmäßig wird die GitHub-Release-API
von `ryzze-in/value` verwendet. Da das Repository privat ist, muss für den produktiven
Betrieb eine öffentlich erreichbare Manifest-URL eingetragen werden. Unterstützt wird ein
kompaktes Manifest:

```json
{
  "version": "1.0.1",
  "url": "https://example.com/value-1.0.1-setup.exe",
  "notes": "Änderungen dieser Version",
  "publishedAt": "2026-12-01"
}
```

Alternativ kann die Antwort einer GitHub-Release-API (Felder `tag_name`, `html_url`,
`body`, `published_at`, `assets`) direkt verwendet werden.

Das Manifest verwendet `url` für den Download-Link. Der Schlüssel `update_url` wird nicht
verwendet. `npm run update:manifest` erzeugt `release/latest.json` aus der aktuellen
`package.json` und prüft die generierten Manifeste auf unerwünschte `update_url`-Einträge.

## Bekannte Grenzen / Roadmap

- Standardhistorie nutzt COMEX-Futures (Yahoo) als Näherung; Spot-Historie über eine
  lizenzierte Quelle wäre genauer.
- Händlerpreise werden aktuell von GOLD.DE geladen; die historische Entwicklung nutzt
  das aktuelle Aufgeld als Näherung, da keine freie Händlerpreis-Historie verfügbar ist.
- Verkäufe reduzieren den aktuellen Bestand und werden mit Erlös protokolliert. Der
  Wertverlauf wird aus dem aktuellen Bestand berechnet und rekonstruiert keine
  historischen Verkaufsbestände.
- Edelmetall-Steuern, Gebühren und Splits sind noch nicht modelliert.
- Noch keine Import-/Export-Funktion (CSV/PDF) und keine Mehrwährungsposition pro Kauf
  jenseits der vier unterstützten Währungen.
- Kein automatischer Abgleich von Seriennummern oder Zertifikaten.
- Kein Cloud-Sync-Dienst integriert – bewusst als Datei gelöst.

## Lizenz / Status

Privates Projekt unter `ryzze-in/value`. Version 1.0.1. Nutzung auf eigene Verantwortung;
Datenquellen unterliegen den Bedingungen der jeweiligen Anbieter.
