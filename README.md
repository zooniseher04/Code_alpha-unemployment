# India Unemployment Insights

Interactive data-journalism analytics dashboard built for **CodeAlpha Data Science Internship — Task 2: Unemployment Analysis**.

## Overview

Explores 14 months of monthly labour market data across 28 Indian states and union territories (**May 2019 – June 2020**, 740 rows, Rural & Urban splits), highlighting the economic shock of the March–May 2020 nationwide lockdown and early June recovery.

### Key Capabilities
- **Client-Side Data Cleaning & Audit:** Parses `dd-mm-yyyy` dates, strips whitespace, derives pandemic period flags (`Pre-Covid`, `Covid-hit`, `Recovery`), and audits missing months, `0.0%` reporting artifacts, and small-workforce spikes.
- **Employment-Weighted Metrics:** Computes employment-weighted national and regional averages by default, with a one-click toggle to compare against unweighted row averages.
- **Interactive Explorers:** Multi-metric Trend Explorer with lockdown shading, Pre-vs-Covid diverging & slope charts, clickable State × Month heatmap with a State Profile drawer, Rural vs Urban split, Seasonality box plots with explicit sample caveats, and LFPR vs Unemployment bubble scatter.
- **Custom CSV Upload & Exports:** Drag-and-drop any compatible CSV file to recompute all KPIs, charts, and dynamically generated policy recommendations, plus CSV table export and high-DPI PNG chart exports.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Build & Lint

```bash
npm run lint
npm run build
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
