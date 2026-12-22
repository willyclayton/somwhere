# Somewhere
Find where you belong.

## Architecture
Next.js App Router and TypeScript serve a statically deployable explorer. Zustand owns local preferences, selection and bookmarks. The browser joins a small county fact table to generalized boundaries on five-digit FIPS and recomputes weighted matches locally. Use a projected national overview with Alaska and Hawaii insets. Keep the scoring module independent of rendering. Introduce a PostGIS source of truth and PMTiles vector tiles as geometry volume grows.

## Milestones
1. **Implemented** — county MVP. Inspect baseline (README only, done), verify Census boundaries and ACS housing, income, population, commute and density. Use NOAA county averages and OurAirports. Build Python export, interactive map, adjustable preferences, rankings, profiles and saved places. Verify data, scoring, desktop and mobile layouts and production build.
2. **In progress** — town and ZIP scorecards, place search, regional services, outdoor activities and elections. Add tract and place boundaries, neighborhood walkability and hazards. Preserve the geographic level of each input.
3. **In progress** — launch with eight personal priorities. Keep seven other interests and existing filters optional, with saved settings and sharing. Next are comparisons against home, couples, language interpretation, similarity and hidden gems.
4. Production operations — automated refresh, accessibility and performance budgets, broader regression tests and deployment checks.

## Data policy
Use public records only with known terms. Preserve missing values and vintage. Distinguish estimates, derived metrics and station proxies. Keep unsupported preferences out of scoring. Document sources, refresh and gaps alongside the export.

## Progress

The export joins all 3,144 geographies, including 3,128 with NOAA monthly records. The national overview uses a Canvas Albers projection for the insets. A MapLibre regional view shows clickable towns over county colors. Weighted ranking, optional state diversity, detailed explanations, monthly charts, saved places, location lookup and URL sharing are available. Lint, type checks, scoring tests, production export and Chromium desktop/mobile smoke tests passed locally. Static deployment targets the existing GitHub Pages main/root configuration.

### Local scorecards

- Added the second Python export for 32,037 Census places and 33,642 ZIP Code Tabulation Areas. It reuses the county pipeline, matches ACS GEOIDs, joins transit service to urban areas and computes spherical distances to station, terrain, transport, recreation and sports records. Source URLs and checksums are in the two manifests under data/.
- Load the compressed inputs once. Cache local facts by ID, score the selected list and the county map in the browser, and score smaller places when opened. Town and ZIP lists start at 10,000 residents. The default view takes the best match per state. Map pins use list positions and map polygons retain their county values.
- Shipped 23 adjustable criteria, including the eight-priority starting profile. Ranked cards, full table rows, search, saved places and map labels in the regional view lead to scorecards. Each explains strength, trade-off, coverage, effective weights, points and scope. Local comparisons show nearby housing costs.

### Navigation and discovery

The first screen now separates active preferences from all 23 searchable filters, labels scorecards and sorting, and links desktop card hover and keyboard focus to the map. The optional guide opens each main task. Mobile navigation stays available while users edit preferences, browse matches, or review a scorecard. Browser coverage includes guide links, filter search, undo, sorting and direct mobile navigation.

Tracts, stop-level headways, driving times, measured icing, satellite imagery, additional data categories, radar comparisons, couples, natural language, similarity, hidden gems and automated updates remain planned. See data/README.md for source-specific gaps.
