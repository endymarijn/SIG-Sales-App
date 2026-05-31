# SIG Sales App

Sales dashboard voor Solar Installatie Groep verkoopteam.

---

## 📁 Mappenstructuur

```
SIG-Sales-App/
│
├── index.html                    ← Startpunt van de app (open dit in browser)
│
├── css/
│   └── styles.css                ← Alle gedeelde stijlen
│
├── js/
│   ├── utils.js                  ← Opslag (localStorage), formatters, Huispedia API
│   ├── data.js                   ← Statische data: batterijmodellen, WP-tabellen, productmappen
│   ├── calc.js                   ← Berekeningen: commissie, thuisbatterij, warmtepomp
│   ├── reports.js                ← PDF/HTML rapport downloads: batterij & warmtepomp
│   │
│   └── components/
│       ├── login.js              ← Inlog- en registratiescherm
│       ├── sidebar.js            ← Navigatie (links in beeld)
│       ├── koppelbar.js          ← Koppel rekentool-resultaat aan een afspraak
│       ├── afspraken.js          ← Afsprakenoverzicht + modal (Google Agenda sync)
│       ├── batterij.js           ← Thuisbatterij calculator (basis)
│       ├── warmtepomp.js         ← Warmtepomp calculator (9-stappen)
│       ├── dashboard.js          ← Statistieken + grafieken
│       └── app.js                ← React root (altijd als laatste geladen)
│
└── tools/
    └── batterij-rekentool.html   ← Uitgebreide batterij rekentool
                                    (standalone, opent in nieuw tabblad)
```

> **Laadvolgorde** in `index.html` is bewust: utils → data → calc → reports → componenten → app.
> Verander de volgorde van `<script>`-tags niet, tenzij je weet wat je doet.

---

## 🚀 Lokaal testen in VS Code

### Methode 1: Live Server (aanbevolen)

1. Installeer de extensie **Live Server** van Ritwick Dey  
   (`Ctrl+Shift+X` → zoek "Live Server" → Install)
2. Rechtermuisklik op `index.html` → **"Open with Live Server"**
3. Browser opent op `http://localhost:5500`
4. Wijzigingen in bestanden worden automatisch herladen

### Methode 2: Python HTTP server (geen extensie nodig)

```bash
# Navigeer naar de projectmap
cd SIG-Sales-App

# Python 3
python -m http.server 8080

# Open in browser: http://localhost:8080
```

> ⚠️ **Open de app nooit direct als bestand** (`file:///...`).
> Door CORS-beperkingen werken de `fetch()`-aanroepen (Huispedia, openpostcode.nl)
> dan niet. Gebruik altijd een lokale server.

---

## ✅ Functies checklist testen

Open de app via Live Server en controleer per onderdeel:

| Onderdeel | Wat testen | Verwacht resultaat |
|---|---|---|
| **Login** | Registreer met `naam@solarinstallatiegroep.nl` + wachtwoord | Doorgestuurd naar dashboard |
| **Dashboard** | Voeg afspraken toe met status "getekend", kijk of grafieken updaten | Commissie-totalen kloppen |
| **Afspraken** | Voeg handmatige afspraak toe met meerdere producten | Commissie-berekening klopt per product |
| **Agenda-tags** | Maak afspraak met titel `TB+WP Jan Jansen` | 🔋 Thuisbatterij + 🌡️ Warmtepomp tags verschijnen |
| **Batterij calc** | Vul alle velden in, wissel financieringstype | Terugverdientijden en besparing updaten live |
| **WP calc** | Vul oppervlakte in, wissel woningtype/isolatie | kW-berekening en fase-advies klopt |
| **Koppelbar** | Gebruik koppelbar in WP/batterij calc | Situatiedata opgeslagen bij afspraak |
| **Rapport download** | Klik "Download klantrapport" in calculator | HTML-rapport downloadt en opent printvenster |
| **Huispedia** | Vul postcode + huisnummer in bij afspraak → "Haal woninginformatie op" | Woningwaarde/bouwjaar/energielabel ingevuld |
| **Rekentool** | Klik "Batterij rekentool ↗" in sidebar | `tools/batterij-rekentool.html` opent in nieuw tabblad |

---

## 📅 Google Agenda — product-tags

Wanneer een afspraak gesynchroniseerd wordt vanuit Google Agenda, worden
producten automatisch herkend op basis van afkortingen in de agendatitel:

| Afkorting | Product |
|---|---|
| `TB` | 🔋 Thuisbatterij |
| `WP` | 🌡️ Warmtepomp |
| `ZP` | ☀️ Zonnepanelen |

**Voorbeelden van geldige titels:**
- `TB Jan Jansen` → Thuisbatterij
- `WP+TB Pietersen` → Warmtepomp + Thuisbatterij
- `ZP/WP Familie de Vries` → Zonnepanelen + Warmtepomp
- `TB WP ZP Hendriks` → alle drie

De tags worden herkend zolang `TB`, `WP` of `ZP` als **losse afkorting** voorkomen
(niet als deel van een ander woord, bijv. `TBSP` telt niet).

---

## 🔧 Nieuwe functionaliteit toevoegen

### Nieuw component
1. Maak `js/components/jouwcomponent.js`
2. Definieer je functie: `function JouwComponent({user}){ ... }`
3. Voeg `<script src="js/components/jouwcomponent.js"></script>` toe in `index.html`
   **vóór** `app.js`
4. Voeg de pagina toe in `app.js` en een menu-item in `sidebar.js`

### Nieuwe berekening
- Berekeningsfuncties horen in `js/calc.js`
- Data/constanten horen in `js/data.js`
- Rapporten (download-HTML) horen in `js/reports.js`

### Nieuw product naast TB/WP/ZP
1. Voeg het toe in `PROD_TAGS` en `PROD_ICONS` in `js/data.js`
2. Voeg de agenda-tag toe in `parseProductsFromCalTitle()` in `js/components/afspraken.js`
3. Voeg het toe in de "Product toevoegen"-lijst in `AfspraakModal`

---

## 💾 Data opslag

Alle data wordt opgeslagen in `localStorage` van de browser via de `store`-helper in `utils.js`.
De sleutels hebben het prefix `sig_` om conflicten te vermijden.

| Sleutel | Inhoud |
|---|---|
| `sig_users` | Alle gebruikersaccounts (email + wachtwoord) |
| `sig_afspraken_{email}` | Afspraken van een specifieke gebruiker |
| `sig_cur_user` | Huidig ingelogde gebruiker |
| `sig_gcal_{email}` | Google Agenda OAuth configuratie |
| `sig_lsync_{email}` | Tijdstip laatste Google Agenda sync |

> Data blijft bewaard na pagina sluiten, maar is **per browser/apparaat**.
> Exporteer/importeer functionaliteit kan later worden toegevoegd.
