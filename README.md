# NaturistMap (Arbeitstitel)

Mehrsprachiges Verzeichnis für FKK-Strände, Naturisten-Campingplätze, Resorts und Saunen in Europa.
Statische Seite, gebaut mit einem eigenen kleinen Generator ohne externe Abhängigkeiten, gehostet bei Cloudflare.

## Aufbau

| Datei / Ordner | Inhalt |
|---|---|
| `config.json` | Seitenname, Domain, Sprachen, Kategorien, Impressumsdaten |
| `data/places.json` | Alle Orte (später aus einem Google Sheet) |
| `src/i18n.json` | Alle Texte der Oberfläche in jeder Sprache, Ländernamen |
| `src/styles.css` | Design |
| `src/map.js` | Karte (Leaflet + OpenStreetMap) und Kategorie-Filter |
| `build.mjs` | Erzeugt aus allem die fertige Seite in `dist/` |

Erzeugte Seiten je Sprache:

- Startseite: `/{sprache}/`
- Länderseiten: `/{sprache}/{land}/`, z. B. `/de/kroatien/`
- Ortsseiten: `/{sprache}/{land}/{ort}/`, z. B. `/de/kroatien/koversada/`
- Impressum und Datenschutz
- `sitemap.xml` mit hreflang-Verweisen, `robots.txt`

## Lokal bauen

```bash
npm run build      # schreibt die Seite nach dist/
npm run serve      # baut und startet einen lokalen Server auf Port 4321
```

## Cloudflare einrichten (einmalig)

1. Bei Cloudflare anmelden → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Das Repository `naturists` auswählen.
3. Build-Einstellungen:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `dist`
4. **Save and Deploy**. Danach baut Cloudflare die Seite bei jeder Änderung im Repository automatisch neu.
5. Unter **Custom domains** die eigene Domain verbinden.

## Einen Ort hinzufügen

Neuer Eintrag in `data/places.json`:

```json
{
  "id": "eindeutiger-name",
  "name": "Anzeigename",
  "type": "beach | campsite | resort | sauna",
  "country": "ISO-Ländercode, z. B. HR",
  "region": "Region",
  "town": "Ort",
  "lat": 45.1351,
  "lng": 13.6051,
  "website": "https://…",
  "verified": false,
  "description": { "de": "…", "en": "…" }
}
```

Fehlt eine Beschreibung in einer Sprache, wird die englische verwendet.

## Grundsätze

- Familienfreundlich: keine Fotos von Menschen, keine Nacktbilder, keine Erotik.
- Einträge sind erst nach Prüfung `"verified": true`. Die aktuellen Einträge sind Beispieldaten mit ungefähren Koordinaten.

## Offene Punkte

- Endgültiger Name und Domain (`config.json` → `siteName`, `baseUrl`)
- Daten aus Google Sheet laden statt aus `data/places.json`
- Koordinaten und Webseiten der Beispielorte prüfen
- Datenschutzerklärung
- Kartenkacheln: für mehr Traffic eigenen Kachel-Anbieter statt openstreetmap.org
