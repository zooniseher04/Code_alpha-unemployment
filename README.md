# India Unemployment Insights

Interactive data-journalism analytics dashboard built for **CodeAlpha Data Science Internship — Task 2: Unemployment Analysis**.

## Overview

Explores 14 months of monthly labour market data across 28 Indian states and union territories (**May 2019 – June 2020**, 740 rows, Rural & Urban splits), highlighting the economic shock of the March–May 2020 nationwide lockdown and early June recovery. The dataset is bundled directly in `src/data/embeddedCsv.ts` and requires **zero environment variables** or backend services.

### Key Capabilities
- **Client-Side Data Cleaning & Audit:** Parses `dd-mm-yyyy` dates, strips whitespace, derives pandemic period flags (`Pre-Covid`, `Covid-hit`, `Recovery`), and audits missing months, `0.0%` reporting artifacts, and small-workforce spikes.
- **Employment-Weighted Metrics & Guardrails:** Computes employment-weighted averages by default (with a one-click toggle for simple mean), balanced-panel employment deltas, and workforce/coverage guardrails (`>=500,000` avg employed + complete Pre/Covid coverage) before ranking states.
- **Interactive Explorers:** Multi-metric Trend Explorer with lockdown shading, Pre-vs-Covid diverging & slope charts, clickable State × Month heatmap (zero horizontal scroll), April 2020 India Tile Map, State Profile drawer, Rural vs Urban split, Seasonality box plots with explicit sample caveats, and LFPR vs Unemployment scatter with linear fit (`r`).
- **Custom CSV Upload & Exports:** Drag-and-drop any compatible CSV file to recompute all KPIs, charts, and dynamically generated findings, plus CSV export and high-DPI PNG downloads for every chart card.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Typecheck, Build & Preview

```bash
npm run lint
npm run build
npm run preview
```

## Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket (or use the Vercel CLI).
2. Import the project in [Vercel](https://vercel.com/new) — `vercel.json` is preconfigured with SPA rewrites and immutable `/assets` cache headers:
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Environment Variables:** None required
3. Or deploy directly from the command line:

```bash
npm i -g vercel
vercel --prod
```

## Dataset Schema

Required CSV columns:
- `Region` (state or union territory)
- `Date` (`dd-mm-yyyy`, month-end)
- `Frequency` (`Monthly`)
- `Estimated Unemployment Rate (%)`
- `Estimated Employed`
- `Estimated Labour Participation Rate (%)`
- `Area` (`Rural` or `Urban`)
