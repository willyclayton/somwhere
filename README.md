# Somewhere

[Find where you belong](https://willyclayton.github.io/somwhere/)

Explore 32,037 Census places, 33,642 ZIP areas and 3,144 US counties and county equivalents. The eight starting priorities cover public transit, nonstop flights, winter, outdoor activities, mountains, mild days, sports and housing. Toggle any preference, adjust its goal and importance, or set a dealbreaker. The $300,000 home value goal is an editable starting point.

Open **Active** to adjust current goals or **All filters** to search all 23 by topic. Turning off a preference in Active or resetting the list offers an undo action. On phones, the bottom bar switches directly between Map, Preferences, Matches and Saved. The **How it works** guide links to each area.

Select a ranked card or table row for the score breakdown and nearby housing costs. On desktop, hovering over a result or focusing it with the keyboard highlights the place on the map. Map colors show counties, and the numbered pins follow the active list. Town and ZIP rankings require at least 10,000 residents and complete data. Turn off **One per state** to see more matches. Search includes smaller places. Data and scoring live in the browser. No API key, database, location permission or account is needed to browse.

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

## Refresh data

The checked-in snapshot is enough to build. For a fresh download use Python 3.12 in a virtual environment, run `npm ci`, install `python -m pip install -r data/requirements.txt`, then run `python data/export.py` followed by `python data/lifestyle.py`. Both scripts run from the repository root. The pipeline reuses .cache/inputs. Move that directory aside before a full refresh. Allow about 3 GB of free workspace. Annual updates require changing the Census year and verifying county identifiers across all tables. Review null counts, sample counties, changed source URLs and SHA-256 digests in data/manifest.json and data/lifestyle-manifest.json. Update the local sports market list when teams move. The two exports must match in vintage and order. Re-run the checks and Pages build before committing.

Census URLs are vintage-specific. OurAirports, Natural Earth and NOAA's current directory can change. Keep a private copy of raw inputs if bit-for-bit regeneration is required. See [data notes](data/README.md) for terms, limitations and the next sources to evaluate.
