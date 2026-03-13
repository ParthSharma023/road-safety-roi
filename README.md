# NMDOT Safety Countermeasure Analysis Tool

A web-based tool for analyzing road safety countermeasures and running benefit-cost analysis (BCA) using real crash data. Built for the New Mexico Department of Transportation.

**Live demo:** https://lively-stone-07d5c250f.2.azurestaticapps.net

---

## What It Does

Traffic engineers need to evaluate whether safety improvements (guardrails, rumble strips, signal upgrades, etc.) are worth the cost. This tool makes that process interactive and data-driven.

**4 tabs:**

| Tab | What it does |
|-----|-------------|
| **CMF Explorer** | Search and filter 9,777 crash modification factor studies from the FHWA national database |
| **Shortlist** | Save and compare multiple countermeasures side-by-side |
| **BCA Calculator** | Run a full benefit-cost analysis with adjustable inputs |
| **Results** | Visualize cash flows and benefits vs. costs over the project life |

---

## Tech Stack

- **Vanilla JS** — no framework, no build step
- **Chart.js** — cash flow timeline + benefits vs. costs bar chart
- **PapaParse** — client-side CSV parsing (9,777 row dataset loads in-browser)
- **Azure Static Web Apps** — hosting + deployment
- `localStorage` for persisting the countermeasure shortlist between sessions

---

## Key Concepts (for context)

- **CMF (Crash Modification Factor)** — a multiplier representing crash reduction. CMF of 0.80 = 20% fewer crashes.
- **Composite CMF** — when multiple countermeasures are combined: CMF₁ × CMF₂ × CMF₃
- **KABCO** — crash severity scale (K=Fatal, A=Serious, B=Minor, C=Possible, O=Property damage). Each level has a USDOT dollar value used to calculate monetized benefits.
- **PVAF** — Present Value Annuity Factor, used to discount future benefits/costs to today's dollars

---

## Run Locally

No install needed. Just serve the files:

```bash
# Python
python3 -m http.server 8080

# Node
npx serve .
```

Then open `http://localhost:8080`

> Note: The CMF data loads via `fetch()`, so it needs a local server (not `file://`).

---

## Data Sources

- `data/cmf_data.csv` — 9,777 studies from the [FHWA CMF Clearinghouse](https://cmfclearinghouse.org)
- `data/kabco_costs.csv` — USDOT unit crash costs (2024 values)
- `data/cmf_categories.csv` — 17 countermeasure categories

---

## Project Structure

```
nmdot-webapp/
├── index.html        # App shell + all tab HTML
├── app.js            # State management, tab nav, UI wiring
├── calculator.js     # BCA math engine (PVAF, NPV, BCR, cash flows)
├── cmf.js            # CSV loading, filtering, aggregation
├── charts.js         # Chart.js rendering (cash flow + BCA bar)
├── styles.css        # All styles
└── data/
    ├── cmf_data.csv
    ├── kabco_costs.csv
    └── cmf_categories.csv
```
