# December 2026 snapshot

Data is at county resolution in the 50 states and DC. The manifest identifies fetched files by URL and checksum. Generalized geometry and distances are for exploration only.

| Input | Use and limits | Rights |
|---|---|---|
| [Census](https://www.census.gov/data/developers/about/terms-of-service.html) 2023 cartographic boundaries and Gazetteer | 1:500,000 counties, TIGER-derived. TopoJSON shares arcs, simplifies and requantizes. 65,679 place and ZIP Code Tabulation Area entries are assigned using internal points and the nearest county polygon. A place can cross county lines. Search shows one representative county. ZIP areas omit some postal codes. | US federal public data |
| [2019–23 ACS 5-year summary files](https://www.census.gov/programs-surveys/acs/data/summary-file.html) | B01003 population, B25077 owner-occupied median value, B25064 median gross rent, B19013 median income, B08013 aggregate travel minutes divided by B08303 workers traveling to work. All use estimate 001. Density uses land area. Estimates have sampling uncertainty. Missing tables and negative sentinels are unavailable. | US federal public data |
| [NOAA NCEI nClimDiv](https://www.ncei.noaa.gov/pub/data/cirs/climdiv/) | 1991–2020 special period 0010, December 7 2026 release. County mean daily highs and lows averaged equally across JJA and DJF. Precipitation sums all months. Translate NOAA state numbers before joining county FIPS. No climate score in Hawaii, Connecticut planning regions, DC or Lexington city, VA. | [NOAA public data](https://www.noaa.gov/disclaimer) |
| [OurAirports](https://ourairports.com/data/) | 95 US large airports reporting scheduled service. Great-circle miles to the nearest from the county centroid, falling back to a representative point inside the polygon. This is a coarse proxy, especially in large counties. | Public domain per provider |
| [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) | 1:50m land, provinces and lakes for national map context. Alaska and Hawaii are insets. | Public domain |

The national view uses a D3 Albers USA projection and cached Canvas paths. The MapLibre view uses unprojected source coordinates for town labels and county colors. Missing observations do not contribute to the weighted average. Incomplete profiles cannot rank or receive 100. A missed mandatory criterion excludes the county. The confidence description reports metric breadth, not statistical precision. Scores are preference matches, not forecasts or appraisals.

## Future source review

These are candidates only. Confirm access, vintage, exact geography, licensing and redistribution of each release before importing it. No candidate data below is bundled.

- Zillow Research home and rent indices can add current market trends where published. Review commercial and redistribution conditions. PRISM grids could fill climate gaps after licensing and overlap checks.
- EPA Smart Location Database block groups, OSM points and trails, and agency-specific GTFS stops need geography crosswalks. Check EPA source credits, OSM ODbL attribution and share-alike obligations, and each feed's terms.
- FAA airport points and BTS route records could replace airport-size proxies with traffic and connectivity. Check coverage of domestic versus international flights.
- MIT Election Lab county returns need an election vintage, boundary concordance and dataset license review. BLS county employment measures require suppression handling.
- FEMA National Risk Index county and tract files need vintage and underlying source checks. National Park Service boundaries and USGS elevation grids need access-point and terrain methodology.
- FCC Broadband Data Collection availability is distinct from subscription. Verify publication rights separately from any restricted location fabric.
