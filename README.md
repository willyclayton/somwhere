# Somewhere

[Find where you belong](https://willyclayton.github.io/somwhere/)

Explore 3,144 US counties and county equivalents. Set preferences for housing, climate, transportation, income and community. Search for a place or ZIP area, select a county to inspect its data, and bookmark or share a scoring setup. Data and scoring live in the browser. No API key, database, location permission or account is needed to browse.

## Local development

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. Open http://localhost:3000. Use `npm run build` and `npm start` for a regular Next.js production server or deploy the repository on Vercel with its Next.js defaults. The generated MapLibre worker is copied from the locked dependency before dev and build.

## Checks and GitHub Pages

Run from the project root on Linux or macOS.

```sh
npm run lint
npm run typecheck
npm test
npm run pages
python data/browser.py
```

The last step uses Python Playwright and Chromium. Install with `python -m pip install playwright` and `python -m playwright install chromium` if needed. It serves only the Pages assets on loopback, checks desktop and mobile interactions, and saves captures under .cache. Set TEST_URL to exercise a deployed copy.

Pages serves main from the repository root at /somwhere/. After changing the app, run `npm run pages` and commit the regenerated index.html, 404.html, icon.svg, _next directory (including deletions), .nojekyll and public assets alongside source. The Pages command replaces the generated _next directory. The site uses public/ directly to avoid duplicating the national exports. The build under out/ is intermediate. For a renamed repository update basePath in next.config.mjs and the brand asset in app/page.tsx. Use a normal Next.js build for root-domain Vercel deployments.

## Refresh county data

The checked-in snapshot is enough to build. For a fresh download use Python 3.12 in a virtual environment, run `npm ci`, install `python -m pip install -r data/requirements.txt`, then run `python data/export.py`. The pipeline reuses .cache/inputs. Move that directory aside before a full refresh. Allow about 600 MB of free workspace. Annual updates require changing the Census year and verifying county identifiers across all tables. Review null counts, sample counties, changed source URLs and SHA-256 digests in data/manifest.json. Re-run the checks and Pages build before committing.

Census URLs are vintage-specific. OurAirports, Natural Earth and NOAA's current directory can change. Keep a private copy of raw inputs if bit-for-bit regeneration is required. See [data notes](data/README.md) for terms, limitations and the next sources to evaluate.
